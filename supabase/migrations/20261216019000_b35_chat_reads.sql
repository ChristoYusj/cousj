-- B35 part 2b (design 03 §4.8; 05 M14, M42, §8; 02 §6.5, §7.1 person fields; 08 AZ-9, :587): the chat reads.
-- list_conversations (M14), list_messages (M42, newest first, before for older pages, after for the fetch that
-- follows a Realtime message.created) and mark_conversation_read (the caller's read marker, the badge). A suspended
-- member reads their threads (03 §3.15, §4.8); a member not onboarded, banned or being deleted gets account_inactive.
-- No read names closed_reason or legal_hold (08 AZ-9, :587; part 1a R1-1): a thread is 'open' or 'read_only'.

-- The caller may read chat: onboarded, and active or suspended; else assert_active_member's own refusal and reason.
create function private.assert_chat_reader(p_uid uuid) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.profile_private as pp
    where pp.user_id = p_uid and pp.onboarded_at is not null and pp.account_status in ('active', 'suspended')) then
    perform private.assert_active_member(p_uid);
  end if;
end;
$$;
revoke all on function private.assert_chat_reader(uuid) from public, anon, authenticated, service_role;

-- One thread as the caller sees it (05 M14's row and M42's header): the other member (02 §7.1's person, null for a
-- deleted, banned or suspended account), the trip (B31's form), the last message (removed or not), the unread count
-- (removed messages are not unread), the state, the
-- window, and the other member's read marker (the read mark of M42). Owner only.
create function private.conversation_view(p_viewer uuid, p_conv public.conversations) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_conv.id,
    'role', case when p_conv.driver_id = p_viewer then 'driver' else 'passenger' end,
    'other_member', private.person(p_viewer,
      case when p_conv.driver_id = p_viewer then p_conv.passenger_id else p_conv.driver_id end),
    'trip', private.request_trip(p_conv.trip_id),
    'last_message', (
      select jsonb_build_object('kind', m.kind, 'excerpt', case when m.hidden_at is null then left(m.body, 120) end,
        'quick_reply_code', case when m.hidden_at is null then m.quick_reply_code end, 'removed', m.hidden_at is not null,
        'at', m.created_at, 'is_mine', m.sender_id is not distinct from p_viewer)
      from public.messages as m where m.conversation_id = p_conv.id order by m.id desc limit 1),
    'unread_count', (
      select count(*) from public.messages as m
      where m.conversation_id = p_conv.id and m.sender_id is distinct from p_viewer and m.hidden_at is null
        and m.created_at > coalesce(case when p_conv.driver_id = p_viewer then p_conv.driver_read_at
          else p_conv.passenger_read_at end, '-infinity'::timestamptz)),
    'state', case when now() >= p_conv.read_only_at or p_conv.closed_reason in ('blocked', 'moderation')
      then 'read_only' else 'open' end,
    'opened_at', p_conv.opened_at,
    'read_only_at', p_conv.read_only_at,
    'purge_after', p_conv.purge_after,
    -- The other member's read marker goes with their person: none for a banned, suspended or deleting account
    -- (review round 2, L1).
    'other_read_at', case when private.person(p_viewer,
        case when p_conv.driver_id = p_viewer then p_conv.passenger_id else p_conv.driver_id end) is not null
      then case when p_conv.driver_id = p_viewer then p_conv.passenger_read_at else p_conv.driver_read_at end end)
$$;
revoke all on function private.conversation_view(uuid, public.conversations) from public, anon, authenticated, service_role;

-- 05 M14: the caller's threads that are not purged, open ones first, each group newest message first.
create function public.list_conversations() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_chat_reader(v_uid);
  return coalesce((
    select jsonb_agg(private.conversation_view(v_uid, c)
      order by coalesce(now() >= c.read_only_at or c.closed_reason in ('blocked', 'moderation'), false),
        coalesce(c.last_message_at, c.opened_at) desc, c.id)
    from public.conversations as c
    where (c.driver_id = v_uid or c.passenger_id = v_uid)
      and c.purge_after > now()
      and private.conversation_member(v_uid, c.id)), '[]');
end;
$$;
revoke all on function public.list_conversations() from public, anon, service_role;
grant execute on function public.list_conversations() to authenticated;
comment on function public.list_conversations() is
  'B35, 05 M14: the caller''s threads, open first, newest first, with the other member, the trip and the unread count.';

-- 05 M42: a page of one of the caller's threads, newest first: p_before for older messages, p_after for newer ones
-- (the oldest p_limit after it, has_more when more follow);
-- the header is the thread as list_conversations shows it. Another member's client_msg_id is never shown.
create function public.list_messages(
  p_conversation_id uuid,
  p_before bigint default null,
  p_after bigint default null,
  p_limit integer default 30
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_conv public.conversations;
  v_rows jsonb;
  v_count integer;
begin
  perform private.assert_chat_reader(v_uid);
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    perform private.invalid_input('limit', 'range');
  end if;
  select * into v_conv from public.conversations as c where c.id = p_conversation_id;
  if not found or v_conv.purge_after <= now() or not private.conversation_member(v_uid, v_conv.id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'conversation_id')::text, hint = 'errors.not_found';
  end if;
  -- The page is the p_limit messages next to the cursor: older ones going back (p_before or no cursor), newer ones
  -- going forward from p_after (review round 1, F2), so a gap wider than a page is walked in order. Newest first.
  select jsonb_agg(x.v order by x.id desc) filter (where x.n <= p_limit), count(*) into v_rows, v_count
  from (
    select m.id, row_number() over (order by case when p_after is not null then m.id else -m.id end) as n,
      -- A message a moderator removed (hidden_at, 03 §3.15) carries no body or code: the app shows its own string
      -- (review round 2, L2).
      jsonb_build_object('id', m.id, 'kind', m.kind, 'body', case when m.hidden_at is null then m.body end,
      'quick_reply_code', case when m.hidden_at is null then m.quick_reply_code end, 'removed', m.hidden_at is not null,
      'created_at', m.created_at, 'is_mine', m.sender_id is not distinct from v_uid,
      'client_msg_id', case when m.sender_id = v_uid then m.client_msg_id end) as v
    from public.messages as m
    where m.conversation_id = v_conv.id
      and (p_before is null or m.id < p_before)
      and (p_after is null or m.id > p_after)
    order by case when p_after is not null then m.id else -m.id end
    limit p_limit + 1
  ) as x;
  return jsonb_build_object(
    'conversation', private.conversation_view(v_uid, v_conv),
    'messages', coalesce(v_rows, '[]'),
    'has_more', coalesce(v_count, 0) > p_limit);
end;
$$;
revoke all on function public.list_messages(uuid, bigint, bigint, integer) from public, anon, service_role;
grant execute on function public.list_messages(uuid, bigint, bigint, integer) to authenticated;
comment on function public.list_messages(uuid, bigint, bigint, integer) is
  'B35, 05 M42: a page of one of the caller''s threads, newest first, with its header.';

-- 03 §4.8: the caller's read marker moves to the message's time, never back. A suspended member may mark (a read).
create function public.mark_conversation_read(p_conversation_id uuid, p_last_message_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_conv public.conversations;
  v_at timestamptz;
begin
  perform private.assert_chat_reader(v_uid);
  select * into v_conv from public.conversations as c where c.id = p_conversation_id for update;
  if not found or v_conv.purge_after <= now() or not private.conversation_member(v_uid, v_conv.id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'conversation_id')::text, hint = 'errors.not_found';
  end if;
  select m.created_at into v_at from public.messages as m where m.id = p_last_message_id and m.conversation_id = v_conv.id;
  if v_at is null then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'last_message_id')::text, hint = 'errors.not_found';
  end if;
  if v_conv.driver_id = v_uid then
    update public.conversations set driver_read_at = greatest(driver_read_at, v_at) where id = v_conv.id
    returning driver_read_at into v_at;
  else
    update public.conversations set passenger_read_at = greatest(passenger_read_at, v_at) where id = v_conv.id
    returning passenger_read_at into v_at;
  end if;
  return jsonb_build_object('read_at', v_at);
end;
$$;
revoke all on function public.mark_conversation_read(uuid, bigint) from public, anon, service_role;
grant execute on function public.mark_conversation_read(uuid, bigint) to authenticated;
comment on function public.mark_conversation_read(uuid, bigint) is
  'B35, 03 §4.8: moves the caller''s read marker in one of their threads to a message''s time, never back.';
