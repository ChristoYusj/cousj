-- B35 part 2b, the chat reads (design 03 §4.8; 05 M14, M42, §8; 02 §6.5, §7.1 person fields): list_conversations
-- (M14: open threads first, newest first, then read-only ones; the other member, the trip, the last message, the
-- unread count, the state), list_messages (M42: a page of a thread, newest first, older with before, newer with
-- after) and mark_conversation_read (the caller's read marker). A suspended member reads; a banned one does not.
-- Who may call them is the generated matrix (supabase/tests/rpc/). Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(55);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs a statement as a persona and returns its jsonb, or {state, message, detail}; always rolled back unless p_keep.
create function pg_temp.call(p_code text, p_sql text, p_keep boolean default false) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    perform pg_catalog.set_config('role', 'postgres', true);
    perform pg_catalog.set_config('request.jwt.claims', '', true);
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = jsonb_build_object('ok', v)::text;
    end if;
    v := jsonb_build_object('ok', v);
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
      v := jsonb_build_object('state', v_state, 'message', v_message,
        'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb else to_jsonb(nullif(v_detail, '')) end);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

create function pg_temp.list(p_code text) returns jsonb
language sql as $$ select pg_temp.call(p_code, 'select public.list_conversations()') -> 'ok' $$;
create function pg_temp.item(p_code text, p_conv text) returns jsonb
language sql as $$
  select e from jsonb_array_elements(pg_temp.list(p_code)) as e where e ->> 'id' = p_conv
$$;
create function pg_temp.msgs(p_code text, p_conv text, p_args text default '') returns jsonb
language sql as $$
  select pg_temp.call(p_code, format('select public.list_messages(%L%s)', p_conv, p_args))
$$;
create function pg_temp.err(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else concat_ws(' ', p ->> 'message', p #>> '{detail,rule}') end
$$;

-- 1. The functions (03 §1.1): SECURITY DEFINER, an empty search_path, authenticated only.
select is((select string_agg(p.proname || ' ' || p.prosecdef::text || ' ' || array_to_string(p.proconfig, ','), ', ' order by p.proname)
  from pg_proc as p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('list_conversations', 'list_messages', 'mark_conversation_read')),
  'list_conversations true search_path="", list_messages true search_path="", mark_conversation_read true search_path=""',
  'the three are SECURITY DEFINER with an empty search_path');

-- 2. list_conversations for U-DRV (05 M14): C1 and Ccx, open, newest message first; Cblk, behind the block, is not listed.
select is((select jsonb_agg(e ->> 'id') from jsonb_array_elements(pg_temp.list('U-DRV')) as e),
  '["a3500000-0000-4000-8000-000000000002", "a3500000-0000-4000-8000-000000000001"]'::jsonb,
  'U-DRV: Ccx (45 min ago) then C1 (1 h ago); Cblk is hidden');
select is((select pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') #>> '{other_member,first_name}'),
  (select first_name from public.profiles where id = pg_temp.uid('U-ACC')), 'C1''s other member is U-ACC, by full name');
select is((select pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') -> 'other_member' ?& array['id', 'first_name', 'last_name', 'verified']),
  true, 'with the person fields of 02 §7.1 (id, first and last name, verified)');
select is((select pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') #>> '{trip,id}'),
  (select trip_id::text from public.conversations where id = 'a3500000-0000-4000-8000-000000000001'), 'and its trip');
select ok((select pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') #>> '{trip,campus,short_name}') is not null,
  'with the campus short name (05 M14 trip line)');
select is((select (pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') -> 'last_message') - 'at'),
  '{"kind": "quick_reply", "is_mine": false, "removed": false, "excerpt": "running_5_late", "quick_reply_code": "running_5_late"}'::jsonb,
  'the last message: U-ACC''s quick reply, not mine');
select is((select (pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') ->> 'unread_count')::int), 2,
  'U-DRV has 2 unread in C1 (U-ACC''s two)');
select is((select pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') ->> 'state'), 'open', 'C1 is open');
select ok((select (e ->> 'read_only_at')::timestamptz is not null and (e ->> 'purge_after')::timestamptz is not null
  from (select pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') as e) as x),
  'with read_only_at and purge_after (05 M14 "Deleted on")');
select ok(not (pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') ?| array['closed_reason', 'legal_hold']),
  'never closed_reason or legal_hold (08 AZ-9, :587; part 1a R1-1)');
select is((select (pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000002') ->> 'unread_count')::int), 1,
  'Ccx: 1 unread (U-CXL''s)');

-- 3. The other side, and those with no thread.
select is((select jsonb_agg(e ->> 'id') from jsonb_array_elements(pg_temp.list('U-ACC')) as e),
  '["a3500000-0000-4000-8000-000000000001"]'::jsonb, 'U-ACC: C1 only');
select is((select pg_temp.item('U-ACC', 'a3500000-0000-4000-8000-000000000001') #>> '{last_message,is_mine}'), 'true',
  'U-ACC''s own quick reply is "mine"');
select is((select (pg_temp.item('U-ACC', 'a3500000-0000-4000-8000-000000000001') ->> 'unread_count')::int), 1, 'U-ACC has 1 unread');
select is(pg_temp.list('U-UNR'), '[]'::jsonb, 'U-UNR: none');
select is(pg_temp.list('U-BLK'), '[]'::jsonb, 'U-BLK: none (Cblk is hidden from both)');
select is(pg_temp.list('MOD'), '[]'::jsonb, 'MOD: none (no staff branch, DM-9)');

-- 4. The state, the order and the window: read-only after read_only_at or when moderation closed it, listed after
-- the open ones (05 M14 Active then Past); past purge_after, gone even before the retention job runs.
savepoint ro;
update public.conversations set read_only_at = now() - interval '1 second', purge_after = now() + interval '1 day'
  where id = 'a3500000-0000-4000-8000-000000000002';
update public.conversations set last_message_at = now() where id = 'a3500000-0000-4000-8000-000000000002';
select is((select jsonb_agg(jsonb_build_array(e ->> 'id', e ->> 'state')) from jsonb_array_elements(pg_temp.list('U-DRV')) as e),
  '[["a3500000-0000-4000-8000-000000000001", "open"], ["a3500000-0000-4000-8000-000000000002", "read_only"]]'::jsonb,
  'a read-only thread comes after the open ones, even with a newer message');
update public.conversations set closed_reason = 'moderation' where id = 'a3500000-0000-4000-8000-000000000001';
select is((select pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') ->> 'state'), 'read_only',
  'closed by moderation: read_only, the reason unnamed');
update public.conversations set read_only_at = now() - interval '2 days', purge_after = now() - interval '1 second'
  where id = 'a3500000-0000-4000-8000-000000000002';
select is((select count(*)::int from jsonb_array_elements(pg_temp.list('U-DRV')) as e
  where e ->> 'id' = 'a3500000-0000-4000-8000-000000000002'), 0, 'past purge_after: not listed');
rollback to savepoint ro;

-- 5. A suspended member reads (03 §3.15, §4.8); a banned one gets account_inactive.
savepoint sus;
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '7 days'
  where user_id = pg_temp.uid('U-ACC');
select is((select jsonb_agg(e ->> 'id') from jsonb_array_elements(pg_temp.list('U-ACC')) as e),
  '["a3500000-0000-4000-8000-000000000001"]'::jsonb, 'suspended U-ACC still lists C1');
select is((select jsonb_array_length(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #> '{ok,messages}')), 3,
  'and reads its messages');
update public.profile_private set account_status = 'banned', suspended_until = null where user_id = pg_temp.uid('U-ACC');
select is(pg_temp.err(pg_temp.call('U-ACC', 'select public.list_conversations()')), 'account_inactive', 'banned: account_inactive');
select is(pg_temp.err(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001')), 'account_inactive',
  'banned: list_messages account_inactive (review round 1, F4)');
select is(pg_temp.err(pg_temp.call('U-ACC', format('select public.mark_conversation_read(%L, %s)',
  'a3500000-0000-4000-8000-000000000001', (select max(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001')))),
  'account_inactive', 'banned: mark_conversation_read account_inactive');
rollback to savepoint sus;

-- 6. list_messages (05 M42): newest first, 30 by default; before for older pages, after for newer ones (the
-- Realtime fetch, 05 §8); the other member's client_msg_id is never shown.
select is((select jsonb_agg(jsonb_build_array(m ->> 'kind', m ->> 'is_mine'))
  from jsonb_array_elements(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #> '{ok,messages}') as m),
  '[["quick_reply", "true"], ["text", "true"], ["text", "false"]]'::jsonb, 'U-ACC reads C1 newest first, mine marked');
select is((select pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #>> '{ok,has_more}'), 'false', 'one page');
select is((select pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #>> '{ok,conversation,id}'),
  'a3500000-0000-4000-8000-000000000001', 'with the thread''s header');
select is((select pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #>> '{ok,conversation,other_member,first_name}'),
  (select first_name from public.profiles where id = pg_temp.uid('U-DRV')), 'naming the other member');
select ok((select pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #> '{ok,messages,0}') ?& array['id', 'kind', 'body',
  'quick_reply_code', 'created_at', 'is_mine', 'client_msg_id'], 'each message: id, kind, body, code, time, mine, client_msg_id');
select is((select pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001', ', p_limit => 2') #>> '{ok,has_more}'), 'true',
  'p_limit 2: two, and more to come');
select is((select jsonb_array_length(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001',
    format(', p_before => %s', (select max(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001')))
  #> '{ok,messages}')), 2, 'before the newest: the two older');
select is((select jsonb_array_length(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001',
    format(', p_after => %s', (select min(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001')))
  #> '{ok,messages}')), 2, 'after the oldest: the two newer');
select is((select jsonb_build_array(r #>> '{ok,messages,0,id}', r #>> '{ok,has_more}')
    from pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001',
      format(', p_after => %s, p_limit => 1', (select min(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001'))) as r),
  (select jsonb_build_array((select id from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001'
    order by id offset 1 limit 1)::text, 'true')),
  'after with a smaller limit: the next message forward, and more to come (review round 1, F2)');
select ok(not (pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #> '{ok,conversation}' ?| array['closed_reason', 'legal_hold']),
  'the header never names closed_reason or legal_hold (F4)');
savepoint cmid;
update public.messages set client_msg_id = gen_random_uuid() where conversation_id = 'a3500000-0000-4000-8000-000000000001';
select is((select jsonb_agg(jsonb_build_array(m ->> 'is_mine', m ? 'client_msg_id' and m ->> 'client_msg_id' is not null) order by m ->> 'id')
  from jsonb_array_elements(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #> '{ok,messages}') as m),
  '[["false", false], ["true", true], ["true", true]]'::jsonb, 'only my own messages carry their client_msg_id (F4)');
rollback to savepoint cmid;
select is(pg_temp.err(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001', ', p_limit => 0')), 'invalid_input range', 'p_limit 0: invalid_input');
select is(pg_temp.err(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001', ', p_limit => 101')), 'invalid_input range', 'p_limit 101: invalid_input');
select is(pg_temp.err(pg_temp.msgs('U-UNR', 'a3500000-0000-4000-8000-000000000001')), 'not_found', 'U-UNR: not_found');
select is(pg_temp.err(pg_temp.msgs('U-BLK', 'a3500000-0000-4000-8000-000000000003')), 'not_found', 'Cblk, the blocked member: not_found');

-- 7. mark_conversation_read (03 §4.8): the caller's own marker, at the message's time, never moved back.
create temp table marked as select pg_temp.call('U-DRV', format('select public.mark_conversation_read(%L, %s)',
  'a3500000-0000-4000-8000-000000000001', (select max(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001')),
  true) as v;
select is(pg_temp.err((select v from marked)), 'ok', 'U-DRV marks C1 read up to its newest message');
select is((select (pg_temp.item('U-DRV', 'a3500000-0000-4000-8000-000000000001') ->> 'unread_count')::int), 0, 'U-DRV''s unread is 0');
select is((select row(c.driver_read_at = (select max(created_at) from public.messages where conversation_id = c.id), c.passenger_read_at)::text
  from public.conversations as c where c.id = 'a3500000-0000-4000-8000-000000000001'), '(t,)',
  'driver_read_at is that message''s time; passenger_read_at is untouched');
select is((select pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #>> '{ok,conversation,other_read_at}')::timestamptz,
  (select driver_read_at from public.conversations where id = 'a3500000-0000-4000-8000-000000000001'),
  'U-ACC sees it as other_read_at (the read mark, 05 M42)');
select is(pg_temp.err(pg_temp.call('U-DRV', format('select public.mark_conversation_read(%L, %s)',
  'a3500000-0000-4000-8000-000000000001', (select min(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001')),
  true)), 'ok', 'an older message is accepted');
select is((select driver_read_at from public.conversations where id = 'a3500000-0000-4000-8000-000000000001'),
  (select max(created_at) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001'),
  'and the marker does not move back');
select is(pg_temp.err(pg_temp.call('U-DRV', format('select public.mark_conversation_read(%L, %s)',
  'a3500000-0000-4000-8000-000000000001', (select min(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000002')))),
  'not_found', 'a message of another thread: not_found');
select is(pg_temp.err(pg_temp.call('U-UNR', format('select public.mark_conversation_read(%L, %s)',
  'a3500000-0000-4000-8000-000000000001', (select max(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001')))),
  'not_found', 'U-UNR: not_found');
select is(pg_temp.err(pg_temp.call('U-BLK', format('select public.mark_conversation_read(%L, %s)',
  'a3500000-0000-4000-8000-000000000003', (select max(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000003')))),
  'not_found', 'Cblk, the blocked member: not_found (F4)');
select is(pg_temp.err(pg_temp.call('U-DRV', format('select public.mark_conversation_read(%L, null)',
  'a3500000-0000-4000-8000-000000000001'))), 'not_found', 'a null message id: not_found (F4)');

-- 8. Review round 2 (Sonnet). L1: the other member's read marker goes with their person (null when banned, suspended
-- or deleting). L2: a message a moderator removed (03 §3.15, 02 §6.5.2 hidden_at) shows as removed, with no body
-- or code (the app shows its own i18n string), and is not unread. N2: a thread with no message.
savepoint r2;
update public.conversations set driver_read_at = now() where id = 'a3500000-0000-4000-8000-000000000001';
update public.profile_private set account_status = 'banned' where user_id = pg_temp.uid('U-DRV');
select is((select jsonb_build_array(e -> 'other_member', e -> 'other_read_at') from pg_temp.item('U-ACC', 'a3500000-0000-4000-8000-000000000001') as e),
  '[null, null]'::jsonb, 'the other member banned: no person and no read marker (L1)');
rollback to savepoint r2;
update public.messages set hidden_at = now() where conversation_id = 'a3500000-0000-4000-8000-000000000001'
  and sender_id = pg_temp.uid('U-DRV');
update public.messages set hidden_at = now() where id = (select max(id) from public.messages
  where conversation_id = 'a3500000-0000-4000-8000-000000000001');
select is((select jsonb_agg(jsonb_build_array(m -> 'removed', m -> 'body', m -> 'quick_reply_code') order by (m ->> 'id')::bigint)
  from jsonb_array_elements(pg_temp.msgs('U-ACC', 'a3500000-0000-4000-8000-000000000001') #> '{ok,messages}') as m),
  '[[true, null, null], [false, "Great, see you there.", null], [true, null, null]]'::jsonb,
  'removed messages: flagged, with no body or code (L2)');
select is((select jsonb_build_array(e #> '{last_message,removed}', e #> '{last_message,excerpt}', e #> '{last_message,quick_reply_code}',
    e -> 'unread_count') from pg_temp.item('U-ACC', 'a3500000-0000-4000-8000-000000000001') as e),
  '[true, null, null, 0]'::jsonb, 'the list row: the last message removed, no excerpt, and a removed message is not unread (L2)');
rollback to savepoint r2;
delete from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000002';
select is((select jsonb_build_array(r #> '{ok,messages}', r #> '{ok,has_more}', r #> '{ok,conversation,last_message}',
    r #> '{ok,conversation,unread_count}') from pg_temp.msgs('U-DRV', 'a3500000-0000-4000-8000-000000000002') as r),
  '[[], false, null, 0]'::jsonb, 'a thread with no message: empty, nothing more, no last message, 0 unread (N2)');

-- No `rollback to savepoint` here: pgTAP keeps its running test number in a table, so a rollback to a savepoint taken
-- before the last assertions rewinds it and finish() reports "planned 55 tests but ran 51" (pg_prove still says ok,
-- since the printed numbers come from a sequence). The closing rollback below undoes everything.
select * from finish();
rollback;
