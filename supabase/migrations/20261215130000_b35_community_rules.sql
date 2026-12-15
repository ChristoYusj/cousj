-- B35 part 2c (design 08 §9.4; 03 §4.8; BUILD-STEPS B35): the community-rules filter. The staff-only setting
-- moderation.denylist (an editable list of English, French and Arabizi terms, empty as shipped: moderators fill it in
-- from the console) and send_message, re-created from part 2a with one more step (4b): a text line holding a listed
-- term is refused with invalid_input (field body, rule community_rules).

insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
values ('moderation.denylist', '[]', '{"type":"array","items":{"type":"string"}}', 'staff', true, 'moderation', 'Core',
  'settings.moderation.denylist.help');

-- Does the text hold a listed term as whole words? The text and each term are folded the same way, in one expression:
-- look-alike letter forms made plain (NFKD: full-width and mathematical letters, ligatures; review round 2, F6), then
-- lowercased (after NFKD, so a mathematical capital lowercases too); combining marks dropped (accents: "crétin" and
-- "cretin" are one word, F2; also the combining blocks beyond U+0300-036F and the Arabic vowel marks and tatweel, F6);
-- invisible characters dropped (soft hyphen, zero-width space and joiners, direction marks, word joiner and its
-- block, byte-order mark, F1; variation selectors, tag characters, Hangul fillers, the Arabic letter mark, F6); then
-- every run of characters that are not letters or digits made one space. So case, accents, letter forms, punctuation
-- and spacing do not matter, a phrase matches across them, Arabizi digits count as letters, and a blank term matches
-- nothing. Owner only.
create function private.community_rules_hit(p_text text) returns boolean
language sql stable security definer set search_path = ''
as $$
  with f (k, n) as (
    select s.k, btrim(regexp_replace(regexp_replace(lower(normalize(s.v, nfkd)),
        '[\u00ad\u0300-\u036f\u0483-\u0489\u0610-\u061a\u061c\u0640\u064b-\u065f\u0670\u06d6-\u06dc'
        '\u06df-\u06e4\u06e7\u06e8\u06ea-\u06ed\u115f\u1160\u17b4\u17b5\u180b-\u180f\u1ab0-\u1aff'
        '\u1dc0-\u1dff\u200b-\u200f\u202a-\u202e\u20d0-\u20ff\u2060-\u206f\u3164\ufe00-\ufe0f\ufe20-\ufe2f'
        '\ufeff\uffa0\U000e0000-\U000e007f\U000e0100-\U000e01ef]', '', 'g'),
        '[^[:alnum:]]+', ' ', 'g'))
    from (select 0, coalesce(p_text, '')
      union all
      select 1, d.term
      from jsonb_array_elements_text(coalesce(private.setting('moderation.denylist'), '[]'::jsonb)) as d (term)) as s (k, v)
  )
  select exists (
    select 1 from f as x join f as y on x.k = 0 and y.k = 1
    where y.n <> '' and strpos(' ' || x.n || ' ', ' ' || y.n || ' ') > 0)
$$;
revoke all on function private.community_rules_hit(text) from public, anon, authenticated, service_role;

-- 03 §4.8: send_message as part 2a built it, with the filter (step 4b).
create or replace function public.send_message(
  p_conversation_id uuid,
  p_body text default null,
  p_quick_reply text default null,
  p_client_msg_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_body text;
  v_max integer;
  v_conv public.conversations;
  v_side text;
  v_other uuid;
  v_msg public.messages;
begin
  -- Auth (03 §4.8): an active member; a suspended one reads only (account_inactive).
  perform private.assert_active_member(v_uid);

  -- The inputs, before any lock (08 §15.2): exactly one of a body and a quick reply. The body is cleaned (multi-line,
  -- no control or bidirectional characters, trimmed) and holds 1 to chat.max_chars code points; the column's CHECK
  -- holds 1,000 whatever the setting says. Nothing of the input goes into an error.
  if (p_body is null) = (p_quick_reply is null) then
    perform private.invalid_input('body', 'one_of');
  end if;
  if p_quick_reply is not null then
    if p_quick_reply not in ('at_pickup', 'running_5_late', 'running_10_late', 'cant_find_you', 'on_my_way', 'boarded') then
      perform private.invalid_input('quick_reply', 'one_of');
    end if;
    v_body := p_quick_reply; -- a quick reply's body is its code (part 1a, D14), so the row stays clean text
  else
    v_body := private.clean_text(p_body, true);
    if v_body is null then
      perform private.invalid_input('body', 'required');
    end if;
    v_max := least((private.setting('chat.max_chars') #>> '{}')::integer, 1000);
    if char_length(v_body) > v_max then
      perform private.invalid_input('body', 'max_length');
    end if;
  end if;

  -- 1. Lock the thread (03 §1.8 as built: conversations after bookings; nothing else is locked). A thread that is not
  -- the caller's, or that a block hides, is not found: the block must not be observable (decisions log, conflict 2).
  select * into v_conv from public.conversations as c where c.id = p_conversation_id for update;
  if not found or not private.conversation_member(v_uid, v_conv.id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'conversation_id')::text, hint = 'errors.not_found';
  end if;
  v_side := case when v_conv.driver_id = v_uid then 'driver' else 'passenger' end;
  v_other := case when v_side = 'driver' then v_conv.passenger_id else v_conv.driver_id end;

  -- 2. Idempotent (02 §6.5.2): a repeat of the same client_msg_id returns the first message, even once read-only.
  if p_client_msg_id is not null then
    select * into v_msg from public.messages as m
    where m.conversation_id = v_conv.id and m.sender_id = v_uid and m.client_msg_id = p_client_msg_id;
    if found then
      return jsonb_build_object('message_id', v_msg.id, 'created_at', v_msg.created_at);
    end if;
  end if;

  -- 3. Writable (03 §3.15): before read_only_at, and not closed by a block (even a lifted one: nothing is restored)
  -- or by moderation. The reason is not named (08 AZ-9): read_only alone.
  if now() >= v_conv.read_only_at or v_conv.closed_reason in ('blocked', 'moderation') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('reason', 'read_only')::text, hint = 'errors.invalid_state';
  end if;

  -- 4. The quick reply belongs to the sender's side (03 §3.15, amended Sat 28 Nov 2026).
  if p_quick_reply is not null and p_quick_reply <> all (case v_side
      when 'driver' then array['at_pickup', 'running_5_late', 'running_10_late', 'on_my_way', 'cant_find_you']
      else array['at_pickup', 'running_5_late', 'running_10_late', 'cant_find_you', 'boarded', 'on_my_way'] end) then
    perform private.invalid_input('quick_reply', 'role');
  end if;

  -- 4b. The community-rules filter (08 §9.4; B35 part 2c): a text line holding a term of moderation.denylist is refused,
  -- visibly (03 §4.8 "never blocks silently"), and nothing is stored. A quick reply is a fixed code. The hit counter
  -- and the automatic report after three hits in 24 h come with the reports table (B39; decisions log).
  if p_quick_reply is null and private.community_rules_hit(v_body) then
    perform private.invalid_input('body', 'community_rules');
  end if;

  -- 5. The limits (03 §4.8; 08 §9.3, §14): chat.max_per_minute per conversation per sender, and 300 a Beirut day per
  -- sender (08 §9.3's figure; no setting holds it).
  perform private.rl_hit('send_message', v_conv.id::text || ':' || v_uid::text,
    (private.setting('chat.max_per_minute') #>> '{}')::integer, interval '1 minute');
  perform private.rl_hit('send_message_day', v_uid::text, 300, interval '1 day');

  -- 6. The message; 1b's trigger broadcasts message.created {message_id} on conversation:<id>.
  begin
    insert into public.messages (conversation_id, sender_id, kind, body, quick_reply_code, client_msg_id)
    values (v_conv.id, v_uid, case when p_quick_reply is null then 'text' else 'quick_reply' end::public.message_kind,
      v_body, p_quick_reply, p_client_msg_id)
    returning * into v_msg;
  exception
    when check_violation then
      perform private.invalid_input('body', 'check');
  end;
  update public.conversations set last_message_at = v_msg.created_at where id = v_conv.id;

  -- 7. The other member is told (03 §4.8: message.new, push.message, one per conversation, recipient and 5 minutes);
  -- the ctx is the conversation id alone, never the body (08 §9.3). A deleted counterpart is told nothing.
  if v_other is not null then
    perform private.emit('message.new', v_other, jsonb_build_object('conversation_id', v_conv.id),
      'msg:' || v_conv.id::text || ':' || v_other::text || ':'
        || floor(extract(epoch from v_msg.created_at) / 300)::bigint::text);
  end if;
  return jsonb_build_object('message_id', v_msg.id, 'created_at', v_msg.created_at);
end;
$$;
revoke all on function public.send_message(uuid, text, text, uuid) from public, anon, service_role;
grant execute on function public.send_message(uuid, text, text, uuid) to authenticated;
comment on function public.send_message(uuid, text, text, uuid) is
  'B35, 03 §4.8: writes a text line or a quick reply in one of the caller''s threads; the other member is told.';
