-- B40 report reads, tests added after the 17 Dec 2026 mutation run (audits/mutation-17dec.md, items 13 and 19 to 25).
-- Each one pins a branch of public.admin_list_reports, public.admin_get_report or private.is_report_party that no
-- earlier test saw: the filter's shape and values (the refusal names the field and the rule), the cursor's shape, a
-- party who only drives the trip, the 12-month window and its exact edge, a lifted sanction, the lift rows left out, the
-- 20-row caps and the statuses of `related`. Test-only: nothing here changes a function. Fictitious people only;
-- everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(49);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- One statement as a persona (aal2 for MOD and ADM): its result as jsonb, or {state, message, detail} when it raises.
create function pg_temp.run_as(p_code text, p_sql text) returns jsonb
language plpgsql
as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
    v := jsonb_build_object('state', v_state, 'message', v_message, 'detail', v_detail::jsonb);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- The queue as MOD.
create function pg_temp.queue(p_filter text default '{}', p_cursor text default null, p_limit int default 25) returns jsonb
language sql as $$
  select pg_temp.run_as('MOD', format('select public.admin_list_reports(%L::jsonb, %L, %s)', p_filter, p_cursor, p_limit))
$$;

-- The refusal in one word: 'ok' when the call answered, else '<message>:<field>:<rule>'.
create function pg_temp.refusal(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'rows' then 'ok'
    else (p ->> 'message') || ':' || (p #>> '{detail,field}') || ':' || coalesce(p #>> '{detail,rule}', '-') end
$$;

create function pg_temp.ids(p_result jsonb) returns text[]
language sql immutable as $$
  select coalesce(array_agg(r ->> 'id' order by o), '{}') from jsonb_array_elements(p_result -> 'rows') with ordinality as t (r, o)
$$;

-- A cursor as the function writes it: base64 of the JSON.
create function pg_temp.cursor(p_json text) returns text
language sql immutable as $$
  select translate(encode(convert_to(p_json, 'UTF8'), 'base64'), E'\n', '')
$$;

create function pg_temp.detail(p_report text) returns jsonb
language sql as $$
  select pg_temp.run_as('MOD', format('select public.admin_get_report(%L)', p_report))
$$;

-- Item 19. The status filter is a non-empty array of known statuses (06 §9.3); anything else is refused, never ignored.
select is(pg_temp.refusal(pg_temp.queue('{"status": "open"}')), 'invalid_input:status:array', 'status as a string is refused: array');
select is(pg_temp.refusal(pg_temp.queue('{"status": {"open": true}}')), 'invalid_input:status:array', 'status as an object is refused: array');
select is(pg_temp.refusal(pg_temp.queue('{"status": []}')), 'invalid_input:status:array', 'an empty status list is refused, not an empty queue');
select is(pg_temp.refusal(pg_temp.queue('{"status": [1]}')), 'invalid_input:status:enum', 'a status that is not a string is refused: enum');
select is(pg_temp.refusal(pg_temp.queue('{"status": ["open", "bogus"]}')), 'invalid_input:status:enum', 'an unknown status is refused: enum');
select is(pg_temp.refusal(pg_temp.queue('{"status": ["open"]}')), 'ok', 'and one good status is answered');

-- Item 20. The other filters: a wrong type or an unknown value names its field; a good value filters.
select is(pg_temp.refusal(pg_temp.queue('{"source": "bogus"}')), 'invalid_input:source:enum', 'an unknown source is refused');
select is(pg_temp.refusal(pg_temp.queue('{"source": 1}')), 'invalid_input:source:enum', 'a source that is not a string is refused');
select is(pg_temp.refusal(pg_temp.queue('{"assigned": "nobody"}')), 'invalid_input:assigned:enum', 'an unknown assigned value is refused');
select is(pg_temp.refusal(pg_temp.queue('{"assigned": true}')), 'invalid_input:assigned:enum', 'an assigned value that is not a string is refused');
select is(pg_temp.refusal(pg_temp.queue('{"escalated": true}')), 'invalid_input:escalated:enum', 'an escalated value that is not a string is refused');
select is(pg_temp.refusal(pg_temp.queue('{"category": 7}')), 'invalid_input:category:enum', 'a category that is not a string is refused');
select is(pg_temp.refusal(pg_temp.queue('{"nope": 1}')), 'invalid_input:filter:key', 'an unknown key is refused: key');
select is(pg_temp.refusal(pg_temp.queue('[]')), 'invalid_input:filter:object', 'a filter that is not an object is refused: object');
select is(pg_temp.refusal(pg_temp.queue('{}', null, 0)), 'invalid_input:limit:range', 'a limit of 0 is refused: range');
insert into public.reports (id, reporter_id, target_kind, target_user_id, category, source, evidence, created_at)
values ('a3b00000-0000-4000-8000-000000000001', pg_temp.uid('U-ACC'), 'member', pg_temp.uid('U-SUS'), 'spam', 'trip',
          jsonb_build_object('schema', 1), now() - interval '3 days'),
       ('a3b00000-0000-4000-8000-000000000002', pg_temp.uid('U-REQ'), 'member', pg_temp.uid('U-SUS'), 'spam', 'profile',
          jsonb_build_object('schema', 1), now() - interval '2 days');
select is(pg_temp.ids(pg_temp.queue('{"source": "trip", "category": "spam"}')), array['a3b00000-0000-4000-8000-000000000001'],
  'a good source value keeps only the reports of that source');
select is(pg_temp.ids(pg_temp.queue('{"category": "spam", "assigned": "unassigned"}')),
  array['a3b00000-0000-4000-8000-000000000001', 'a3b00000-0000-4000-8000-000000000002'], 'a good assigned value filters (both are unassigned)');
update public.reports set assigned_to = pg_temp.uid('MOD') where id = 'a3b00000-0000-4000-8000-000000000002';
select is(pg_temp.ids(pg_temp.queue('{"category": "spam", "assigned": "unassigned"}')), array['a3b00000-0000-4000-8000-000000000001'],
  'assigned = unassigned leaves out the one taken by MOD');
select is(pg_temp.ids(pg_temp.queue('{"category": "spam", "assigned": "me"}')), array['a3b00000-0000-4000-8000-000000000002'],
  'and assigned = me keeps it');

-- Item 21. The cursor is base64 of {"e": 0 or 1, "c": a time, "i": an id}; every other shape is refused.
select is(pg_temp.refusal(pg_temp.queue('{}', pg_temp.cursor('{"e": 2, "c": "2026-01-01T00:00:00Z", "i": "a3b00000-0000-4000-8000-000000000001"}'))),
  'invalid_input:cursor:format', 'a cursor with rank 2 is refused');
select is(pg_temp.refusal(pg_temp.queue('{}', pg_temp.cursor('{"e": -1, "c": "2026-01-01T00:00:00Z", "i": "a3b00000-0000-4000-8000-000000000001"}'))),
  'invalid_input:cursor:format', 'a cursor with rank -1 is refused');
select is(pg_temp.refusal(pg_temp.queue('{}', pg_temp.cursor('{"c": "2026-01-01T00:00:00Z", "i": "a3b00000-0000-4000-8000-000000000001"}'))),
  'invalid_input:cursor:format', 'a cursor without its rank is refused');
select is(pg_temp.refusal(pg_temp.queue('{}', pg_temp.cursor('{"e": 1, "i": "a3b00000-0000-4000-8000-000000000001"}'))),
  'invalid_input:cursor:format', 'a cursor without its time is refused');
select is(pg_temp.refusal(pg_temp.queue('{}', pg_temp.cursor('{"e": 1, "c": "2026-01-01T00:00:00Z"}'))),
  'invalid_input:cursor:format', 'a cursor without its id is refused');
select is(pg_temp.refusal(pg_temp.queue('{}', pg_temp.cursor('{"e": 1, "c": "2026-01-01T00:00:00Z", "i": "nope"}'))),
  'invalid_input:cursor:format', 'a cursor with an id that is no uuid is refused');
select is(pg_temp.refusal(pg_temp.queue('{}', pg_temp.cursor('{"e": 0, "c": "2026-01-01T00:00:00Z", "i": "a3b00000-0000-4000-8000-000000000001"}'))),
  'ok', 'a cursor with rank 0 and every part is answered');
select is(pg_temp.refusal(pg_temp.queue('{}', pg_temp.cursor('{"e": 1, "c": "2026-01-01T00:00:00Z", "i": "a3b00000-0000-4000-8000-000000000001"}'))),
  'ok', 'and so is one with rank 1');

-- Item 13. A party is each of the four, alone: the reporter, the target, the trip's driver, a passenger of the trip.
select is(private.is_report_party(pg_temp.uid('U-UNR'), pg_temp.uid('U-UNR'), pg_temp.uid('U-REQ'), null), true, 'the reporter alone is a party');
select is(private.is_report_party(pg_temp.uid('U-UNR'), pg_temp.uid('U-REQ'), pg_temp.uid('U-UNR'), null), true, 'the target alone is a party');
select is(private.is_report_party(pg_temp.uid('U-UNR'), pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV'), 'a2800000-0000-4000-8000-000000000001'), false,
  'a member who is none of the four is not (the trip names others)');
select is(private.is_report_party(pg_temp.uid('U-UNR'), pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV'), null), false, 'a null trip makes nobody a party by it');
-- A staff member who drives the trip of a report on someone else is a party to it: the queue leaves it out and the detail
-- says not_found, with no audit row. MOD drives trip T2 here; U-ACC reports it (target U-DRV, as the fixture's driver).
update public.trips set driver_id = pg_temp.uid('MOD') where id = 'a2800000-0000-4000-8000-000000000002';
insert into public.reports (id, reporter_id, target_kind, target_user_id, trip_id, category, source, evidence)
values ('a3b00000-0000-4000-8000-0000000000d1', pg_temp.uid('U-ACC'), 'trip', pg_temp.uid('U-REQ'),
          'a2800000-0000-4000-8000-000000000002', 'unsafe_driving', 'trip', jsonb_build_object('schema', 1));
select is(private.is_report_party(pg_temp.uid('MOD'), pg_temp.uid('U-ACC'), pg_temp.uid('U-REQ'), 'a2800000-0000-4000-8000-000000000002'), true,
  'MOD, who drives the trip, is a party to a report on it');
select is(pg_temp.ids(pg_temp.queue('{"category": "unsafe_driving"}')), '{}'::text[], 'the queue leaves that report out for MOD');
select is(pg_temp.detail('a3b00000-0000-4000-8000-0000000000d1') ->> 'message', 'not_found', 'the detail is not_found for MOD');
select is((select count(*) from private.audit_log as a where a.action = 'report.view' and a.entity_id = 'a3b00000-0000-4000-8000-0000000000d1'),
  0::bigint, 'and writes no audit row');
select is(pg_temp.ids(pg_temp.run_as('ADM', $$select public.admin_list_reports('{"category": "unsafe_driving"}', null, 25)$$)),
  array['a3b00000-0000-4000-8000-0000000000d1'], 'an admin who drives nothing sees it');
update public.trips set driver_id = pg_temp.uid('U-DRV') where id = 'a2800000-0000-4000-8000-000000000002';

-- Item 23. reports_received_12m: a report at 11 months 29 days counts; at exactly 12 months, and at 12 months 1 day, it does not.
-- The three target U-PAST, who has none from the fixtures; the viewed one is filed now (it counts itself).
insert into public.reports (id, reporter_id, target_kind, target_user_id, category, source, evidence, created_at, status, closed_at)
values ('a3b00000-0000-4000-8000-0000000000a0', pg_temp.uid('U-ACC'), 'member', pg_temp.uid('U-PAST'), 'other', 'profile',
          jsonb_build_object('schema', 1), now(), 'open', null),
       ('a3b00000-0000-4000-8000-0000000000a1', pg_temp.uid('U-REQ'), 'member', pg_temp.uid('U-PAST'), 'other', 'profile',
          jsonb_build_object('schema', 1), now() - interval '11 months 29 days', 'dismissed', now() - interval '11 months'),
       ('a3b00000-0000-4000-8000-0000000000a2', pg_temp.uid('U-UNR'), 'member', pg_temp.uid('U-PAST'), 'other', 'profile',
          jsonb_build_object('schema', 1), now() - interval '12 months', 'dismissed', now() - interval '11 months'),
       ('a3b00000-0000-4000-8000-0000000000a3', pg_temp.uid('U-INV'), 'member', pg_temp.uid('U-PAST'), 'other', 'profile',
          jsonb_build_object('schema', 1), now() - interval '12 months 1 day', 'dismissed', now() - interval '11 months');
select is(pg_temp.detail('a3b00000-0000-4000-8000-0000000000a0') #>> '{target_history,reports_received_12m}', '2',
  'the 12-month count is this report and the one at 11 months 29 days: not the exact 12 months, not 12 months 1 day');
update public.reports set created_at = now() - interval '11 months 29 days 23 hours' where id = 'a3b00000-0000-4000-8000-0000000000a3';
select is(pg_temp.detail('a3b00000-0000-4000-8000-0000000000a0') #>> '{target_history,reports_received_12m}', '3',
  'and one at 11 months 29 days 23 hours counts');

-- Item 24. A sanction later lifted shows lifted true, another false; a lift row is never listed. U-PAST: a 7-day suspension
-- lifted by a lift row, a warning, and a ban; the history lists the three in the order of their time, newest first.
insert into public.moderation_actions (id, target_user_id, moderator_id, action, suspend_days, starts_at, ends_at, lifts_action_id,
  reason, created_at)
values ('a4b00000-0000-4000-8000-000000000001', pg_temp.uid('U-PAST'), pg_temp.uid('MOD'), 'suspend', 7, now() - interval '40 days',
          now() - interval '33 days', null, 'Repeated rude messages to a co-passenger.', now() - interval '40 days'),
       ('a4b00000-0000-4000-8000-000000000002', pg_temp.uid('U-PAST'), pg_temp.uid('MOD'), 'lift', null, now() - interval '39 days',
          null, 'a4b00000-0000-4000-8000-000000000001', 'Lifted after the appeal was upheld.', now() - interval '39 days'),
       ('a4b00000-0000-4000-8000-000000000003', pg_temp.uid('U-PAST'), pg_temp.uid('MOD'), 'warn', null, now() - interval '20 days',
          null, null, 'A warning for a rude message sent.', now() - interval '20 days'),
       ('a4b00000-0000-4000-8000-000000000004', pg_temp.uid('U-PAST'), pg_temp.uid('ADM'), 'ban', null, now() - interval '10 days',
          null, null, 'Banned after a confirmed safety report.', now() - interval '10 days');
select is((select jsonb_agg(e ->> 'action' || ':' || (e ->> 'lifted'))::text from jsonb_array_elements(
    pg_temp.detail('a3b00000-0000-4000-8000-0000000000a0') #> '{target_history,sanctions}') as t (e)),
  '["ban:false", "warn:false", "suspend:true"]',
  'the history lists ban, warn and suspend, newest first: the suspension a lift row names reads lifted, the others do not');
select is((select count(*)::int from jsonb_array_elements(
    pg_temp.detail('a3b00000-0000-4000-8000-0000000000a0') #> '{target_history,sanctions}') as t (e) where e ->> 'action' = 'lift'),
  0, 'and the lift row itself is not in the list');

-- Item 25. The caps: 21 sanctions give 20, the oldest left out; 21 other open reports give 20 `related`, the newest left out.
-- U-INV is the target: 22 open reports 1 to 22 minutes old (the viewed one is the newest) and 21 warnings.
insert into public.reports (id, reporter_id, target_kind, target_user_id, category, source, evidence, created_at)
select ('a3b00000-0000-4000-8000-0000000001' || lpad(g::text, 2, '0'))::uuid, pg_temp.uid('U-ACC'), 'member', pg_temp.uid('U-INV'),
  'other', 'profile', jsonb_build_object('schema', 1), now() - make_interval(mins => g)
from generate_series(1, 22) as g;
insert into public.moderation_actions (id, target_user_id, moderator_id, action, starts_at, reason, created_at)
select ('a4b00000-0000-4000-8000-0000000001' || lpad(g::text, 2, '0'))::uuid, pg_temp.uid('U-INV'), pg_temp.uid('MOD'), 'warn',
  now() - make_interval(mins => g), 'A warning, number ' || g || ' of the batch.', now() - make_interval(mins => g)
from generate_series(1, 21) as g;
create temp table cap as select pg_temp.detail('a3b00000-0000-4000-8000-000000000101') as d;
select is((select jsonb_array_length(d -> 'related') from cap), 20, 'twenty-one other open reports: related holds 20');
select is((select d #>> '{related,0,id}' from cap), 'a3b00000-0000-4000-8000-000000000122', 'oldest first: the 22-minute-old report leads');
select is((select d #>> '{related,19,id}' from cap), 'a3b00000-0000-4000-8000-000000000103',
  'and the newest other (2 minutes old) is the one left out, the 3-minute-old one is last');
select is((select d -> 'related' from cap)::text like '%000000000101%', false, 'the viewed report is not in its own related');
select is((select jsonb_array_length(d #> '{target_history,sanctions}') from cap), 20, 'twenty-one sanctions: the history holds 20');
select is((select d #>> '{target_history,sanctions,0,action}' from cap), 'warn', 'and they are the newest first');
select is((select count(*)::int from cap, jsonb_array_elements(d #> '{target_history,sanctions}') as t (e)
  where (e ->> 'starts_at')::timestamptz = (select min(starts_at) from public.moderation_actions where target_user_id = pg_temp.uid('U-INV'))), 0,
  'the oldest warning is the one left out');

-- Item 25, the statuses of `related`: open, in_review and escalated are in; dismissed and actioned are not. U-BLK is the target.
insert into public.reports (id, reporter_id, target_kind, target_user_id, category, source, evidence, status, closed_at, created_at)
select v.id::uuid, pg_temp.uid('U-ACC'), 'member', pg_temp.uid('U-BLK'), 'other', 'profile', jsonb_build_object('schema', 1),
  v.status::public.report_status, case when v.status in ('dismissed', 'actioned') then now() end, now() - v.age::interval
from (values ('a3b00000-0000-4000-8000-0000000002a0', 'open', '1 hour'), ('a3b00000-0000-4000-8000-0000000002a1', 'open', '50 minutes'),
  ('a3b00000-0000-4000-8000-0000000002a2', 'in_review', '40 minutes'), ('a3b00000-0000-4000-8000-0000000002a3', 'escalated', '30 minutes'),
  ('a3b00000-0000-4000-8000-0000000002a4', 'dismissed', '20 minutes'), ('a3b00000-0000-4000-8000-0000000002a5', 'actioned', '10 minutes'))
  as v (id, status, age);
select is((select jsonb_agg(e ->> 'status') from jsonb_array_elements(
    pg_temp.detail('a3b00000-0000-4000-8000-0000000002a0') -> 'related') as t (e))::text,
  '["open", "in_review", "escalated"]', 'related holds the open, the in_review and the escalated report, oldest first');
select is((pg_temp.detail('a3b00000-0000-4000-8000-0000000002a0') -> 'related')::text ~ '2a4|2a5', false,
  'and neither the dismissed nor the actioned one');

select * from finish();
rollback;
