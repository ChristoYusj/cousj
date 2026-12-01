-- B25 (design 03 §1.2, §4.8; 05 M43, §7.2, §8; 02 §6.6.1): the inbox's three client RPCs, list_notifications,
-- mark_notifications_read and get_unread_counts. Who may execute them is the generated matrix
-- (supabase/tests/rpc/); this file proves the behaviour and the `rules` rows of security/rpc-matrix.yaml: the
-- caller's own rows only, never another member's, the keyset pages, the read marks and the bell's count.
-- register_push_token and unregister_push_token are B13a's (13-push-outbox.test.sql). Fictitious people only
-- (the personas of 08 §7.1); everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(59);
set local search_path = "$user", public, extensions;

-- What a statement raises, as {state, message, detail (parsed), hint}; {"state": "none"} when it raises nothing.
create function pg_temp.error_of(p_sql text) returns jsonb
language plpgsql
as $$
declare
  v_state text;
  v_message text;
  v_detail text;
  v_hint text;
begin
  execute p_sql;
  return '{"state": "none"}';
exception when others then
  get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail,
    v_hint = pg_exception_hint;
  return jsonb_build_object('state', v_state, 'message', v_message,
    'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb else to_jsonb(nullif(v_detail, '')) end,
    'hint', nullif(v_hint, ''));
end;
$$;

-- invalid_input with its field and rule (03 §1.3).
create function pg_temp.invalid(p_field text, p_rule text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('state', 'PT400', 'message', 'invalid_input',
    'detail', jsonb_build_object('field', p_field, 'rule', p_rule), 'hint', 'errors.invalid_input')
$$;

-- not_found (03 §1.3): the same answer for a missing row and another member's.
create function pg_temp.not_found() returns jsonb
language sql immutable as $$
  select jsonb_build_object('state', 'PT404', 'message', 'not_found', 'detail', null, 'hint', 'errors.not_found')
$$;

-- A persona's account id.
create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as a persona and keeps its effects: its result as jsonb, or {state, message} when it
-- raises (the raise rolls its own effects back). The caller is the owner again afterwards.
create function pg_temp.run_as(p_code text, p_sql text) returns jsonb
language plpgsql
as $$
declare
  v jsonb;
  v_state text;
  v_message text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
    v := jsonb_build_object('state', v_state, 'message', v_message);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- A page of list_notifications as {ids, has_more}: each id by its last two characters (the fixture ids below
-- end in a1 … a5, b1, c1), in the page's order.
create function pg_temp.page(p jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('ids', coalesce((select jsonb_agg(right(x.e ->> 'id', 2) order by x.o)
      from jsonb_array_elements(p -> 'notifications') with ordinality as x (e, o)), '[]'),
    'has_more', p -> 'has_more')
$$;

-- U-REQ's inbox, newest first: a5 (already read), a4, a3, a2, a1. U-INV holds b1 and U-SUS c1; the fixtures
-- give U-DRV and U-ACC one unread row each. The ctx keys are illustrative, with fictitious values.
insert into public.notifications (id, user_id, type, ctx, dedupe_key, deep_link, created_at, read_at) values
  ('a2500000-0000-4000-8000-0000000000a1', pg_temp.uid('U-REQ'), 'request.accepted', '{}', 'b25:a1', null,
    now() - interval '60 minutes', null),
  ('a2500000-0000-4000-8000-0000000000a2', pg_temp.uid('U-REQ'), 'trip.edited', '{}', 'b25:a2',
    'cousj-dev://trip/9b1c0000-0000-4000-8000-000000000001', now() - interval '40 minutes', null),
  ('a2500000-0000-4000-8000-0000000000a3', pg_temp.uid('U-REQ'), 'reminder.t60', '{}', 'b25:a3', null,
    now() - interval '20 minutes', null),
  ('a2500000-0000-4000-8000-0000000000a4', pg_temp.uid('U-REQ'), 'request.created',
    '{"member_name": "Rana Nassar", "direction": "to_campus", "departure_at": "2026-11-30T07:30:00+02:00"}',
    'b25:a4', null, now() - interval '10 minutes', null),
  ('a2500000-0000-4000-8000-0000000000a5', pg_temp.uid('U-REQ'), 'trip.cancelled', '{}', 'b25:a5', null,
    now() - interval '5 minutes', now() - interval '1 minute'),
  ('a2500000-0000-4000-8000-0000000000b1', pg_temp.uid('U-INV'), 'request.created', '{}', 'b25:b1', null,
    now() - interval '30 minutes', null),
  ('a2500000-0000-4000-8000-0000000000c1', pg_temp.uid('U-SUS'), 'moderation.suspended', '{}', 'b25:c1', null,
    now() - interval '30 minutes', null);

-- ---------------------------------------------------------------------------------------------------------
-- The template (03 §1.1): SECURITY DEFINER with an empty search_path; the two reads are stable.
select has_function('public', 'list_notifications', array['uuid', 'uuid', 'integer'],
  'list_notifications(p_before, p_after, p_limit) exists');
select has_function('public', 'mark_notifications_read', array['uuid[]'], 'mark_notifications_read(p_ids) exists');
select has_function('public', 'get_unread_counts', array[]::text[], 'get_unread_counts() exists');
select ok((select bool_and(p.prosecdef and p.proconfig @> array['search_path=""']) from pg_catalog.pg_proc as p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('list_notifications', 'mark_notifications_read', 'get_unread_counts')
    having count(*) = 3),
  'the three are SECURITY DEFINER with search_path = '''' (03 §1.1)');
select is((select array_agg(p.proname || ':' || p.provolatile::text order by p.proname) from pg_catalog.pg_proc as p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('list_notifications', 'mark_notifications_read', 'get_unread_counts')),
  array['get_unread_counts:s', 'list_notifications:s', 'mark_notifications_read:v'],
  'the reads are stable, the read mark volatile');

-- ---------------------------------------------------------------------------------------------------------
-- list_notifications (05 M43, §8): the caller's own rows, newest first, in keyset pages.
select is(pg_temp.page(pg_temp.run_as('U-REQ', $$select public.list_notifications()$$)),
  '{"ids": ["a5", "a4", "a3", "a2", "a1"], "has_more": false}', 'U-REQ reads its five rows, newest first');
select is((select array_agg(k order by k) from jsonb_object_keys(
    pg_temp.run_as('U-REQ', $$select public.list_notifications()$$) -> 'notifications' -> 0) as k),
  array['created_at', 'ctx', 'deep_link', 'id', 'read_at', 'type'],
  'a row carries 05 M43''s fields only: no user_id, no dedupe_key');
select is(pg_temp.run_as('U-REQ', $$select public.list_notifications()$$) -> 'notifications' -> 1 -> 'ctx',
  '{"member_name": "Rana Nassar", "direction": "to_campus", "departure_at": "2026-11-30T07:30:00+02:00"}',
  'the recipient gets the ctx whole (the inbox text may name people: only the recipient reads it, 03 §1.7)');
select is((select jsonb_build_object('deep_link', r.v -> 'notifications' -> 3 ->> 'deep_link',
      'a5_read', (r.v -> 'notifications' -> 0 ->> 'read_at')::timestamptz = now() - interval '1 minute',
      'a4_read', r.v -> 'notifications' -> 1 -> 'read_at',
      'a1_created', (r.v -> 'notifications' -> 4 ->> 'created_at')::timestamptz = now() - interval '60 minutes')
    from (select pg_temp.run_as('U-REQ', $$select public.list_notifications()$$) as v) as r),
  '{"deep_link": "cousj-dev://trip/9b1c0000-0000-4000-8000-000000000001", "a5_read": true, "a4_read": null, "a1_created": true}',
  'with its deep link, its read mark (null while new) and its creation time');
select is((select count(*) from jsonb_array_elements(
      pg_temp.run_as('U-REQ', $$select public.list_notifications()$$) -> 'notifications') as e
    join public.notifications as n on n.id = (e ->> 'id')::uuid where n.user_id <> pg_temp.uid('U-REQ')),
  0::bigint, 'never another member''s row');
select is(pg_temp.page(pg_temp.run_as('U-INV', $$select public.list_notifications()$$)),
  '{"ids": ["b1"], "has_more": false}', 'U-INV reads only its own row');
select is(pg_temp.run_as('U-UNR', $$select public.list_notifications()$$),
  '{"notifications": [], "has_more": false}', 'an empty inbox is an empty page');
select is(pg_temp.page(pg_temp.run_as('U-REQ', $$select public.list_notifications(p_limit => 2)$$)),
  '{"ids": ["a5", "a4"], "has_more": true}', 'a page of 2, with more after it');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_before => 'a2500000-0000-4000-8000-0000000000a4', p_limit => 2)$$)),
  '{"ids": ["a3", "a2"], "has_more": true}', 'p_before: the next older page');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_before => 'a2500000-0000-4000-8000-0000000000a2', p_limit => 2)$$)),
  '{"ids": ["a1"], "has_more": false}', 'and the last one');
-- Round 1 (finding 2): has_more is true only when a row is left over, never on a page that is exactly full.
select is(pg_temp.page(pg_temp.run_as('U-REQ', $$select public.list_notifications(p_limit => 5)$$)),
  '{"ids": ["a5", "a4", "a3", "a2", "a1"], "has_more": false}', 'a page that holds every row exactly has no more');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_before => 'a2500000-0000-4000-8000-0000000000a3', p_limit => 2)$$)),
  '{"ids": ["a2", "a1"], "has_more": false}', 'nor does an exactly full last page');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_after => 'a2500000-0000-4000-8000-0000000000a2')$$)),
  '{"ids": ["a5", "a4", "a3"], "has_more": false}', 'p_after: the rows newer than the newest cached one (05 §8)');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_after => 'a2500000-0000-4000-8000-0000000000a2', p_limit => 2)$$)),
  '{"ids": ["a5", "a4"], "has_more": true}', 'the newest of them, with has_more when more are newer than the cursor');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_after => 'a2500000-0000-4000-8000-0000000000a5')$$)),
  '{"ids": [], "has_more": false}', 'nothing newer than the newest');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ');
    select public.list_notifications('a2500000-0000-4000-8000-0000000000a4', 'a2500000-0000-4000-8000-0000000000a2')$$),
  pg_temp.invalid('cursor', 'one_of'), 'p_before and p_after together are refused');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ'); select public.list_notifications(p_limit => 0)$$),
  pg_temp.invalid('limit', 'range'), 'a limit of 0 is refused');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ'); select public.list_notifications(p_limit => 51)$$),
  pg_temp.invalid('limit', 'range'), 'a limit over 50 is refused');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ'); select public.list_notifications(p_limit => null)$$),
  pg_temp.invalid('limit', 'range'), 'a null limit is refused');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ');
    select public.list_notifications(p_before => 'a2500000-0000-4000-8000-0000000000b1')$$),
  pg_temp.not_found(), 'a cursor on another member''s row is not_found');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ');
    select public.list_notifications(p_after => 'a2500000-0000-4000-8000-0000000000b1')$$),
  pg_temp.not_found(), 'for p_after too');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ');
    select public.list_notifications(p_before => '0f000000-0000-4000-8000-000000000000')$$),
  pg_temp.not_found(), 'the same answer as for a row that does not exist (03 §1.3: never reveal)');
-- Round 1 (finding 3): on the raw result, since a refusal ({state, message}) would also read as an empty page.
select is(pg_temp.run_as('U-BAN', $$select public.list_notifications()$$), '{"notifications": [], "has_more": false}',
  'a banned member reads its inbox (03 §1.2: not deleted), not a refusal');
select is(pg_temp.run_as('U-NEW', $$select public.list_notifications()$$), '{"notifications": [], "has_more": false}',
  'so does a member not yet onboarded');
select is(pg_temp.page(pg_temp.run_as('U-SUS', $$select public.list_notifications()$$)),
  '{"ids": ["c1"], "has_more": false}', 'and a suspended one: no more refused than the own-rows policy (M09 shows the reason)');
select is((select count(*) from public.notifications as n where n.user_id = pg_temp.uid('U-REQ') and n.read_at is null),
  4::bigint, 'listing marks nothing read');

-- ---------------------------------------------------------------------------------------------------------
-- get_unread_counts (05 §7.2 ['counts']): the bell's count, the caller's unread rows only.
select is(pg_temp.run_as('U-REQ', $$select public.get_unread_counts()$$), '{"notifications": 4}',
  'U-REQ has 4 unread (a5 is read)');
select is(pg_temp.run_as('U-INV', $$select public.get_unread_counts()$$), '{"notifications": 1}',
  'U-INV counts only its own');
select is(pg_temp.run_as('U-UNR', $$select public.get_unread_counts()$$), '{"notifications": 0}',
  'an empty inbox counts 0');

-- ---------------------------------------------------------------------------------------------------------
-- mark_notifications_read (03 §4.8): read_at = now() on the caller's own unread rows; null = all.
select is(pg_temp.run_as('U-REQ', $$select public.mark_notifications_read(array['a2500000-0000-4000-8000-0000000000a1']::uuid[])$$),
  '{"marked": 1}', 'U-REQ marks a1 (a push tap, 05 §10.2)');
select is((select n.read_at from public.notifications as n where n.id = 'a2500000-0000-4000-8000-0000000000a1'),
  now(), 'a1 is read now');
select is(pg_temp.run_as('U-REQ', $$select public.get_unread_counts()$$), '{"notifications": 3}',
  'the count follows');
select is(pg_temp.run_as('U-REQ', $$select public.mark_notifications_read(array['a2500000-0000-4000-8000-0000000000a1']::uuid[])$$),
  '{"marked": 0}', 'marking it again marks nothing (natural idempotency)');
select is(pg_temp.run_as('U-REQ', $$select public.mark_notifications_read(array['a2500000-0000-4000-8000-0000000000a5']::uuid[])$$),
  '{"marked": 0}', 'a row already read is not marked again');
select is((select n.read_at from public.notifications as n where n.id = 'a2500000-0000-4000-8000-0000000000a5'),
  now() - interval '1 minute', 'and keeps its first read time');
select is(pg_temp.run_as('U-REQ', $$select public.mark_notifications_read(array['a2500000-0000-4000-8000-0000000000b1']::uuid[])$$),
  '{"marked": 0}', 'another member''s id marks nothing, and says nothing about it');
select is((select n.read_at from public.notifications as n where n.id = 'a2500000-0000-4000-8000-0000000000b1'),
  null::timestamptz, 'that row stays unread');
select is(pg_temp.run_as('U-REQ', $$select public.mark_notifications_read(array[]::uuid[])$$),
  '{"marked": 0}', 'an empty list marks nothing');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ');
    select public.mark_notifications_read(array['a2500000-0000-4000-8000-0000000000a2', null]::uuid[])$$),
  pg_temp.invalid('ids', 'format'), 'a null id is refused');
select is(pg_temp.error_of($$select tests.authenticate_as('U-REQ');
    select public.mark_notifications_read(array(select gen_random_uuid() from generate_series(1, 101)))$$),
  pg_temp.invalid('ids', 'length'), 'more than 100 ids are refused');
select is(pg_temp.run_as('U-REQ', $$select public.mark_notifications_read(array(select gen_random_uuid() from generate_series(1, 100)))$$),
  '{"marked": 0}', '100 ids are accepted');
select is(pg_temp.run_as('U-REQ', $$select public.mark_notifications_read(null)$$),
  '{"marked": 3}', 'null marks all of the caller''s unread rows (opening the inbox, 05 M43)');
select is(pg_temp.run_as('U-REQ', $$select public.get_unread_counts()$$), '{"notifications": 0}',
  'so the bell shows nothing');
select is((select array_agg(right(n.id::text, 2) order by n.id) from public.notifications as n where n.read_at is null),
  array['01', '02', 'b1', 'c1'], 'every other member''s unread row is left alone (the fixtures'' two, b1, c1)');
select is(pg_temp.run_as('U-REQ', $$select public.list_notifications()$$) -> 'notifications' -> 3 -> 'read_at',
  to_jsonb(now()), 'the list shows the read mark');
select is(pg_temp.run_as('U-SUS', $$select public.mark_notifications_read(null)$$), '{"marked": 1}',
  'a suspended member may mark its rows (03 §1.2)');
select is(pg_temp.run_as('U-BAN', $$select public.mark_notifications_read(null)$$), '{"marked": 0}',
  'and a banned one may call it');

-- ---------------------------------------------------------------------------------------------------------
-- Round 1 (finding 1): rows of one transaction share created_at (one now() for every private.emit), so the
-- keyset breaks the tie on id, descending. d1, d2 and d3 are one insert, older than U-REQ's other rows.
insert into public.notifications (id, user_id, type, ctx, dedupe_key, created_at) values
  ('a2500000-0000-4000-8000-0000000000d1', pg_temp.uid('U-REQ'), 'trip.edited', '{}', 'b25:d1', now() - interval '2 hours'),
  ('a2500000-0000-4000-8000-0000000000d2', pg_temp.uid('U-REQ'), 'trip.edited', '{}', 'b25:d2', now() - interval '2 hours'),
  ('a2500000-0000-4000-8000-0000000000d3', pg_temp.uid('U-REQ'), 'trip.edited', '{}', 'b25:d3', now() - interval '2 hours');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_before => 'a2500000-0000-4000-8000-0000000000a1', p_limit => 1)$$)),
  '{"ids": ["d3"], "has_more": true}', 'one row a page: after a1 comes d3, the highest id of the tied three');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_before => 'a2500000-0000-4000-8000-0000000000d3', p_limit => 1)$$)),
  '{"ids": ["d2"], "has_more": true}', 'then d2, at the same created_at');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_before => 'a2500000-0000-4000-8000-0000000000d2', p_limit => 1)$$)),
  '{"ids": ["d1"], "has_more": false}', 'then d1, the last');
select is(pg_temp.page(pg_temp.run_as('U-REQ',
    $$select public.list_notifications(p_after => 'a2500000-0000-4000-8000-0000000000d1')$$)),
  '{"ids": ["a5", "a4", "a3", "a2", "a1", "d3", "d2"], "has_more": false}',
  'p_after on the oldest of the tied rows returns every other row, its two twins included');

-- ---------------------------------------------------------------------------------------------------------
-- A member being deleted calls none of the three (03 §1.2: assert_not_deleted).
update public.profile_private set account_status = 'deleting' where user_id = pg_temp.uid('U-CXL');
select is(pg_temp.error_of($$select tests.authenticate_as('U-CXL'); select public.list_notifications()$$),
  '{"state": "PT403", "message": "account_inactive", "detail": {"reason": "deleting"}, "hint": "errors.account_inactive"}',
  'list_notifications: account_inactive (deleting)');
select is(pg_temp.run_as('U-CXL', $$select public.mark_notifications_read(null)$$) ->> 'message', 'account_inactive',
  'mark_notifications_read: account_inactive');
select is(pg_temp.run_as('U-CXL', $$select public.get_unread_counts()$$) ->> 'message', 'account_inactive',
  'get_unread_counts: account_inactive');

select * from finish();
rollback;
