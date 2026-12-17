-- B39 part 2, reports (design 02 §4 report_category, report_source, report_status, §6.7.2, §9, §12.1 RP1; 03 §1.4,
-- §3.17, §4.9; 06 §9.3 evidence schema v1; 08 §6.6, §13.2, §14 limits.reports_per_day): public.reports with its
-- CHECKs, its status edges and its frozen evidence; public.create_report (the ride context, the trip seen in search,
-- the dedupe, the rate limit, the evidence snapshot with role labels and target/reporter/other senders, the legal
-- hold, report.received and the audit row) and public.list_my_reports (status columns only). Who reads which row
-- is the generated matrix (supabase/tests/rls/public.reports, supabase/tests/rpc/create_report, list_my_reports).
-- Fictitious people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(101);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as the owner in a subtransaction that is always rolled back: 'ok', or the SQLSTATE.
create function pg_temp.state(p_sql text) returns text
language plpgsql as $$
declare
  v_state text;
begin
  begin
    execute p_sql;
    raise exception using errcode = 'P0U01', message = 'undo';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
  end;
  return case when v_state = 'P0U01' then 'ok' else v_state end;
end;
$$;

-- create_report as a persona: {"ok": response} or {state, message}. Kept unless p_keep is false.
create function pg_temp.report(p_code text, p_kind text, p_target text, p_category text default 'other',
  p_source text default 'profile', p_note text default null, p_incl boolean default false, p_key uuid default null,
  p_keep boolean default true) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    v := jsonb_build_object('ok', public.create_report(p_kind, p_target, p_category, p_source, p_note, p_incl, p_key));
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
    end if;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
      v := jsonb_build_object('state', v_state, 'message', v_message);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- The outcome in one word: 'ok', or the error's message.
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else p ->> 'message' end
$$;

-- The report a response names.
create function pg_temp.row_of(p jsonb) returns public.reports
language sql stable as $$
  select r from public.reports as r where r.id = (p #>> '{ok,report_id}')::uuid
$$;

-- One read as a persona, its single value as text (or the SQLSTATE when refused); rolled back.
create function pg_temp.read_as(p_code text, p_sql text) returns text
language plpgsql as $$
declare
  v text;
  v_state text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    raise exception using errcode = 'P0099', message = coalesce(v, '<null>');
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v = message_text;
    when others then
      get stacked diagnostics v_state = returned_sqlstate;
      v := v_state;
  end;
  return v;
end;
$$;

-- 1. The table and its enums (02 §4, §6.7.2): RLS, one select policy, the reporter's column grant, no client write.
select has_table('public', 'reports', 'public.reports exists');
select enum_has_labels('public', 'report_category', array['harassment', 'inappropriate_message', 'unsafe_driving',
  'asked_for_cash_or_fare', 'fake_identity', 'discrimination', 'spam', 'low_rating_followup', 'payment', 'charter',
  'other'], 'report_category (02 §4, and charter from the B39 follow-ups)');
select enum_has_labels('public', 'report_source', array['profile', 'chat', 'trip', 'rating', 'urgence'],
  'report_source (02 §4)');
select enum_has_labels('public', 'report_status', array['open', 'in_review', 'escalated', 'actioned', 'dismissed'],
  'report_status (02 §4)');
select columns_are('public', 'reports', array['id', 'reporter_id', 'target_kind', 'target_user_id', 'trip_id',
  'booking_id', 'conversation_id', 'message_id', 'category', 'source', 'note', 'evidence', 'status', 'assigned_to',
  'resolution_reason', 'closed_by', 'created_at', 'updated_at', 'closed_at'], 'the report columns of 02 §6.7.2');
select ok((select c.relrowsecurity from pg_class as c where c.oid = 'public.reports'::regclass), 'RLS is on');
select policies_are('public', 'reports', array['reports_select'], 'reports: one select policy');
select is((select string_agg(a.attname, ',' order by a.attnum) from pg_attribute as a
  where a.attrelid = 'public.reports'::regclass and a.attnum > 0 and not a.attisdropped
    and has_column_privilege('authenticated', 'public.reports', a.attname, 'select')),
  'id,reporter_id,target_kind,category,source,status,created_at,closed_at',
  'authenticated may select the status columns only (02 §6.7.2 Grants)');
select ok(tests.no_write_privilege('public.reports') and not has_table_privilege('anon', 'public.reports', 'select'),
  'no client write, and anon gets nothing (DM-1, DM-2)');
select is((select string_agg(indexdef, ' | ' order by indexname) ~ 'status, created_at\).*WHERE'
    and string_agg(indexdef, ' | ') ~ 'target_user_id, created_at DESC'
    and string_agg(indexdef, ' | ') ~ 'reporter_id, created_at DESC'
    and string_agg(indexdef, ' | ') ~ '\(conversation_id\) WHERE'
  from pg_indexes where schemaname = 'public' and tablename = 'reports'), true, 'the four indexes of 02 §6.7.2');

-- 2. The CHECKs (02 §6.7.2), as the owner.
select is(pg_temp.state($q$insert into public.reports (target_kind, category, source, evidence)
  values ('member', 'other', 'profile', '{"schema": 2}')$q$), '23514', 'evidence schema must be 1');
select is(pg_temp.state($q$insert into public.reports (target_kind, category, source, evidence)
  values ('member', 'other', 'profile', '{}')$q$), '23514', 'the default {} has no schema: create_report always builds it');
select is(pg_temp.state($q$insert into public.reports (target_kind, category, source, evidence)
  values ('member', 'other', 'profile', jsonb_build_object('schema', 1, 'pad', repeat(md5(random()::text), 9000)))$q$),
  '23514', 'evidence of 256 KiB or more is refused');
select is(pg_temp.state($q$insert into public.reports (target_kind, category, source, evidence)
  values ('person', 'other', 'profile', '{"schema": 1}')$q$), '23514', 'target_kind outside member, trip, message, rating');
select is(pg_temp.state($q$insert into public.reports (target_kind, category, source, evidence, note)
  values ('member', 'other', 'profile', '{"schema": 1}', repeat('a', 2001))$q$), '23514', 'note over 2000 characters');
select is(pg_temp.state($q$insert into public.reports (target_kind, category, source, evidence, status)
  values ('member', 'other', 'profile', '{"schema": 1}', 'dismissed')$q$), '23514', 'a closed status needs closed_at');
select is(pg_temp.state($q$insert into public.reports (target_kind, category, source, evidence, closed_at)
  values ('member', 'other', 'profile', '{"schema": 1}', now())$q$), '23514', 'an open status has no closed_at');

-- 3. The status edges (02 §9) and the frozen evidence, on a row of the owner's.
insert into public.reports (id, target_kind, category, source, evidence)
values ('a3900000-0000-4000-8000-0000000000e1', 'member', 'other', 'profile', '{"schema": 1}');
select is(pg_temp.state($q$update public.reports set status = 'actioned', closed_at = now()
  where id = 'a3900000-0000-4000-8000-0000000000e1'$q$), 'PT409', 'open -> actioned is refused (invalid_state)');
select is(pg_temp.state($q$update public.reports set status = 'escalated'
  where id = 'a3900000-0000-4000-8000-0000000000e1'$q$), 'PT409', 'open -> escalated is refused');
select is(pg_temp.state($q$update public.reports set status = 'dismissed', closed_at = now()
  where id = 'a3900000-0000-4000-8000-0000000000e1'$q$), 'ok', 'open -> dismissed');
update public.reports set status = 'in_review' where id = 'a3900000-0000-4000-8000-0000000000e1';
select is(pg_temp.state($q$update public.reports set status = 'open'
  where id = 'a3900000-0000-4000-8000-0000000000e1'$q$), 'ok', 'in_review -> open (release)');
update public.reports set status = 'escalated' where id = 'a3900000-0000-4000-8000-0000000000e1';
select is(pg_temp.state($q$update public.reports set status = 'in_review'
  where id = 'a3900000-0000-4000-8000-0000000000e1'$q$), 'PT409', 'escalated -> in_review is refused');
update public.reports set status = 'actioned', closed_at = now() where id = 'a3900000-0000-4000-8000-0000000000e1';
select is(pg_temp.state($q$update public.reports set status = 'in_review', closed_at = null
  where id = 'a3900000-0000-4000-8000-0000000000e1'$q$), 'ok', 'actioned -> in_review (admin reopen)');
select is(pg_temp.state($q$update public.reports set evidence = '{"schema": 1, "messages": []}'
  where id = 'a3900000-0000-4000-8000-0000000000e1'$q$), 'PT409', 'the evidence is frozen, even for the owner');
select is(tests.call_as('U-ACC', $q$update public.reports set evidence = '{"schema": 1}'
  where id = 'a3900000-0000-4000-8000-000000000001'$q$), '42501:permission denied for table reports',
  'a member cannot update a report (no grant)');
delete from public.reports where id = 'a3900000-0000-4000-8000-0000000000e1';

-- 4. The RPC grants (03 §1.1).
select ok(has_function_privilege('authenticated',
    'public.create_report(text, text, text, text, text, boolean, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.create_report(text, text, text, text, text, boolean, uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.list_my_reports()', 'execute')
  and not has_function_privilege('anon', 'public.list_my_reports()', 'execute'),
  'authenticated executes both RPCs, anon neither');
select is((select string_agg(p.proname || ':' || p.prosecdef::text || ':' || array_to_string(p.proconfig, ','), ' ' order by p.proname)
  from pg_proc as p where p.pronamespace = 'public'::regnamespace and p.proname in ('create_report', 'list_my_reports')),
  'create_report:true:search_path="" list_my_reports:true:search_path=""', 'SECURITY DEFINER with an empty search_path');

-- 5. A member in a ride context (U-ACC, C1 with U-DRV), with the conversation: the report, its links and its evidence.
create temp table r1 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', 'chat',
  E'He keeps\u0007 texting me.', true) as v;
select is((select pg_temp.out(v) from r1), 'ok', 'U-ACC reports U-DRV, met through B1 and C1');
select is((select row(x.reporter_id = pg_temp.uid('U-ACC'), x.target_kind, x.target_user_id = pg_temp.uid('U-DRV'),
    x.conversation_id, x.booking_id, x.trip_id, x.message_id, x.category, x.source, x.status, x.note)::text
  from r1, pg_temp.row_of(r1.v) as x),
  '(t,member,t,a3500000-0000-4000-8000-000000000001,a3300000-0000-4000-8000-000000000001,a2800000-0000-4000-8000-000000000001,,harassment,chat,open,"He keeps texting me.")',
  'the row: the reporter, the target, C1, B1 and T1, open, the note cleaned of control characters');
select is((select (x.evidence ->> 'schema')::int from r1, pg_temp.row_of(r1.v) as x), 1, 'evidence schema 1 (06 §9.3)');
select is((select jsonb_object_keys_sorted from r1, pg_temp.row_of(r1.v) as x,
    lateral (select string_agg(k, ',' order by k) as jsonb_object_keys_sorted from jsonb_object_keys(x.evidence) as k) as s),
  'captured_at,messages,photo_path,rating,request_note,schema,target,trip', 'the keys of schema v1');
select is((select x.evidence -> 'target' from r1, pg_temp.row_of(r1.v) as x),
  jsonb_build_object('user_id', pg_temp.uid('U-DRV'), 'display_name', 'Karim Haddad', 'faculty', null),
  'the target block: what the person card shows, no role, no Verified mark');
select is((select x.evidence #> '{trip,stops}' from r1, pg_temp.row_of(r1.v) as x),
  jsonb_build_array(jsonb_build_object('seq', 0, 'label', 'Driver departure'), jsonb_build_object('seq', 1, 'label', 'Pickup 1'),
    jsonb_build_object('seq', 2, 'label', (select short_name from public.campuses where code = 'CST'))),
  'the trip''s stops as role labels, the campus by its short name; the removed stop is left out');
select is((select string_agg(m ->> 'sender', ',' order by (m ->> 'id')::bigint) from r1, pg_temp.row_of(r1.v) as x,
    jsonb_array_elements(x.evidence -> 'messages') as m), 'target,reporter,reporter',
  'C1''s three messages, senders labelled target and reporter');
select is((select count(*)::int from r1, pg_temp.row_of(r1.v) as x, jsonb_array_elements(x.evidence -> 'messages') as m,
    jsonb_object_keys(m) as k where k not in ('id', 'sender', 'sent_at', 'body')), 0,
  'a message holds id, sender, sent_at and body only: no sender id');
-- Timestamps (captured_at, sent_at) are wall-clock values, so a second field of 33 or 34 with a fraction looks like a
-- Beirut latitude to the coordinate pattern (a flake, 1 run in 10-20). Strip ISO timestamps first; the coordinate
-- pattern itself is unchanged.
create function pg_temp.no_coordinate(p_text text) returns boolean language sql immutable as $$
  select regexp_replace(p_text, '[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?([+-][0-9]{2}(:?[0-9]{2})?|Z)?', '', 'g')
    !~ '3[3-4]\.[0-9]{3,}'
$$;
select ok(pg_temp.no_coordinate('{"captured_at": "2026-12-16T12:03:33.512+00:00"}'), 'a timestamp at second 33 with a fraction is not a coordinate');
select ok(not pg_temp.no_coordinate('{"captured_at": "2026-12-16T12:03:33.512+00:00", "x": 33.8938}'), 'a coordinate beside a timestamp is still caught');
select ok((select position(pg_temp.uid('U-ACC')::text in x.evidence::text) = 0
    and pg_temp.no_coordinate(x.evidence::text) and x.evidence::text !~ '"(lat|lng|lon|point|location|plate)"'
    and position('Zouk Mosbeh' in x.evidence::text) = 0 and position('Kaslik' in x.evidence::text) = 0
    and position('Jounieh' in x.evidence::text) = 0 and position('@' in x.evidence::text) = 0
  from r1, pg_temp.row_of(r1.v) as x),
  'no reporter id, coordinate, stop address, plate key or e-mail in the evidence (R-8, 06 §9.3)');
select is((select legal_hold from public.conversations where id = 'a3500000-0000-4000-8000-000000000001'), true,
  'C1 is under legal hold');
select is((select string_agg(n.user_id::text || ':' || n.type, ',') from public.notifications as n
  where n.type like 'report.%'), pg_temp.uid('U-ACC')::text || ':report.received',
  'the reporter alone is told, in the inbox (report.received); the target never');
select is((select count(*)::int from private.notification_outbox where event_type like 'report.%'), 0,
  'report.received is in-app only (03 §3.20)');
select is((select row(a.actor_id = pg_temp.uid('U-ACC'), a.action, a.entity, a.diff)::text from r1, private.audit_log as a
  where a.entity_id = r1.v #>> '{ok,report_id}'), '(t,report.create,report,"{""target_kind"": ""member""}")',
  'one audit row, with no note, category or target');

-- 5b. Round 1 (L2): a repeat that adds the yes to the conversation is a new report, one that already holds it is not.
create temp table r1b as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'unsafe_driving', 'profile') as v;
create temp table r1c as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'unsafe_driving', 'profile',
  p_incl => true) as v;
select is((select row(pg_temp.out(r1b.v), pg_temp.out(r1c.v), r1b.v #>> '{ok,report_id}' <> r1c.v #>> '{ok,report_id}',
    (select y.conversation_id is not null from pg_temp.row_of(r1c.v) as y),
    (pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'unsafe_driving', 'profile', p_incl => true,
      p_keep => false)) #>> '{ok,report_id}' = r1c.v #>> '{ok,report_id}')::text from r1b, r1c),
  '(ok,ok,t,t,t)', 'the same report with the conversation added is a new one, and then dedupes onto it');

-- 6. Without the conversation: no messages, no hold. U-REQ reports U-DRV (RQ1); U-DRV reports U-REQ, with its note.
update public.ride_requests set note = 'Can you wait two minutes?' where id = 'a3100000-0000-4000-8000-000000000001';
create temp table r2 as select pg_temp.report('U-REQ', 'member', pg_temp.uid('U-DRV')::text) as v;
select is((select row(pg_temp.out(r2.v), x.conversation_id, jsonb_array_length(x.evidence -> 'messages'),
    x.evidence -> 'trip', x.evidence ->> 'request_note')::text from r2, pg_temp.row_of(r2.v) as x),
  '(ok,,0,null,)', 'U-REQ reports U-DRV through RQ1: no conversation, no trip, its own note not captured');
create temp table r3 as select pg_temp.report('U-DRV', 'member', pg_temp.uid('U-REQ')::text, 'spam') as v;
select is((select row(pg_temp.out(r3.v), x.evidence ->> 'request_note', x.evidence #>> '{target,display_name}')::text
  from r3, pg_temp.row_of(r3.v) as x), '(ok,"Can you wait two minutes?","Jad Tannous")',
  'U-DRV reports U-REQ: the target''s request note, as the driver saw it');

-- 7. A trip: one the caller could see in search (T2, scheduled, U-DRV active), or a linked one; never its own.
update public.profiles set faculty_code = (select f.code from public.faculties as f order by f.code limit 1)
  where id = pg_temp.uid('U-DRV');
create temp table r4 as select pg_temp.report('U-UNR', 'trip', 'a2800000-0000-4000-8000-000000000002', 'other', 'trip') as v;
select is((select row(pg_temp.out(r4.v), x.target_kind, x.trip_id, x.target_user_id = pg_temp.uid('U-DRV'),
    x.evidence #>> '{trip,direction}', x.evidence #> '{trip,stops}' = jsonb_build_array(
      jsonb_build_object('seq', 0, 'label', 'Driver departure'),
      jsonb_build_object('seq', 1, 'label', (select short_name from public.campuses where code = 'CSM'))))::text
  from r4, pg_temp.row_of(r4.v) as x),
  '(ok,trip,a2800000-0000-4000-8000-000000000002,t,to_campus,t)',
  'U-UNR reports T2 seen in search: the trip and its driver, the stops as role labels');
select is((select (x.evidence -> 'trip') ?& array['trip_id', 'direction', 'departure_at', 'status', 'stops', 'notes']
  from r4, pg_temp.row_of(r4.v) as x), true, 'the trip block holds its note too (a prospect reports a trip note)');
select is((select x.evidence #> '{target,faculty}' from r4, pg_temp.row_of(r4.v) as x), 'null'::jsonb,
  'a prospect reporting a trip captures no faculty: the person card it never saw showed none (round 1, L3b)');
select is(pg_temp.out(pg_temp.report('U-DRV', 'trip', 'a2800000-0000-4000-8000-000000000001', p_keep => false)),
  'not_found', 'the driver cannot report its own trip');
select is(pg_temp.out(pg_temp.report('U-BLK', 'trip', 'a2800000-0000-4000-8000-000000000002', p_keep => false)),
  'ok', 'U-BLK, who holds a seat on T2, may report it though U-DRV blocked it (the student, 15 Dec: a block never stops a report)');
-- Round 2 (L1): a prospect has no thread, so repeating a trip report with the yes to the conversation dedupes.
create temp table r4b as select pg_temp.report('U-UNR', 'trip', 'a2800000-0000-4000-8000-000000000002', 'spam', 'trip',
  p_incl => true) as v;
select is((select pg_temp.report('U-UNR', 'trip', 'a2800000-0000-4000-8000-000000000002', 'spam', 'trip', p_incl => true,
    p_keep => false) #>> '{ok,report_id}' = r4b.v #>> '{ok,report_id}' from r4b), true,
  'a prospect repeating a trip report with the conversation yes returns the same report (no thread to add)');
select is((select y.conversation_id from r4b, pg_temp.row_of(r4b.v) as y), null, 'and it holds no conversation');
update public.trips set status = 'cancelled', cancelled_at = now() where id = 'a2800000-0000-4000-8000-000000000002';
select is(pg_temp.out(pg_temp.report('U-PIN', 'trip', 'a2800000-0000-4000-8000-000000000002', p_keep => false)),
  'not_found', 'a cancelled trip is in no search: an unlinked member cannot report it');
select is(pg_temp.out(pg_temp.report('U-CXL', 'trip', 'a2800000-0000-4000-8000-000000000001', p_keep => false)),
  'ok', 'U-CXL, whose seat on T1 was cancelled, still may report T1');
select is(pg_temp.out(pg_temp.report('U-UNR', 'trip', gen_random_uuid()::text, p_keep => false)), 'not_found',
  'an unknown trip: not_found');

-- 8. A message: the message alone, or with up to 10 before and 10 after it; never one's own; a block does not stop it.
insert into public.messages (conversation_id, sender_id, kind, body, created_at)
select 'a3500000-0000-4000-8000-000000000001', case when g % 2 = 0 then pg_temp.uid('U-DRV') else pg_temp.uid('U-ACC') end,
  'text', 'Line ' || g, now() - interval '50 minutes' + make_interval(secs => g)
from generate_series(1, 30) as g;
create temp table msg as select id from public.messages
where conversation_id = 'a3500000-0000-4000-8000-000000000001' and body = 'Line 14';
create temp table r5 as select pg_temp.report('U-ACC', 'message', (select id::text from msg), 'inappropriate_message',
  'chat', null, true) as v;
select is((select row(pg_temp.out(r5.v), x.message_id = (select id from msg), x.target_user_id = pg_temp.uid('U-DRV'),
    jsonb_array_length(x.evidence -> 'messages'))::text from r5, pg_temp.row_of(r5.v) as x), '(ok,t,t,21)',
  'U-ACC reports U-DRV''s "Line 14" with the conversation: it and the 10 before and 10 after (03 §3.17)');
select is((select string_agg(m ->> 'body', ',' order by (m ->> 'id')::bigint) from r5, pg_temp.row_of(r5.v) as x,
    jsonb_array_elements(x.evidence -> 'messages') as m),
  'Line 4,Line 5,Line 6,Line 7,Line 8,Line 9,Line 10,Line 11,Line 12,Line 13,Line 14,Line 15,Line 16,Line 17,Line 18,Line 19,Line 20,Line 21,Line 22,Line 23,Line 24',
  'the window runs in order around the message');
create temp table r6 as select pg_temp.report('U-ACC', 'message', (select id::text from msg), 'harassment', 'chat') as v;
select is((select row(pg_temp.out(r6.v), jsonb_array_length(x.evidence -> 'messages'), x.evidence #>> '{messages,0,body}',
    x.evidence #>> '{messages,0,sender}', x.conversation_id)::text from r6, pg_temp.row_of(r6.v) as x),
  '(ok,1,"Line 14",target,a3500000-0000-4000-8000-000000000001)',
  'without the conversation: the message alone, and the thread still held');
-- Critique (Opus, 16 Dec, L1): a repeat that adds the yes to a message report captures the messages around it, so
-- it is a new report; a repeat with the yes onto a report that already holds them dedupes.
select is((select row(
    pg_temp.report('U-ACC', 'message', (select id::text from msg), 'harassment', 'chat', null, true, p_keep => false)
      #>> '{ok,report_id}' <> (r6.v #>> '{ok,report_id}'),
    pg_temp.report('U-ACC', 'message', (select id::text from msg), 'inappropriate_message', 'chat', null, true,
      p_keep => false) #>> '{ok,report_id}' = (r5.v #>> '{ok,report_id}'))::text from r5, r6),
  '(t,t)', 'a message report repeated with the conversation yes is new; one that already holds it dedupes');
create temp table r7 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'spam', 'chat', null, true) as v;
select is((select jsonb_array_length(x.evidence -> 'messages') from r7, pg_temp.row_of(r7.v) as x), 33,
  'a member report with the conversation: its last messages, here all 33');
insert into public.messages (conversation_id, sender_id, kind, body)
select 'a3500000-0000-4000-8000-000000000001', pg_temp.uid('U-DRV'), 'text', 'More ' || g from generate_series(1, 30) as g;
create temp table r8 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'discrimination', 'chat', null, true) as v;
select is((select row(jsonb_array_length(x.evidence -> 'messages'), x.evidence #>> '{messages,49,body}')::text
  from r8, pg_temp.row_of(r8.v) as x), '(50,"More 30")', 'at most the last 50 messages (06 §9.3)');
-- Critique (Opus, 16 Dec, L1): a member report with the yes holds the pair's latest thread; once a newer thread
-- opens, the same report with the yes is a new one, holding the new thread.
insert into public.bookings
select (jsonb_populate_record(b, jsonb_build_object('id', 'a3900000-0000-4000-8000-0000000000b2',
  'ride_request_id', null, 'status', 'completed'))).*
from public.bookings as b where b.id = 'a3300000-0000-4000-8000-000000000001';
insert into public.conversations
select (jsonb_populate_record(c, jsonb_build_object('id', 'a3900000-0000-4000-8000-0000000000c2',
  'booking_id', 'a3900000-0000-4000-8000-0000000000b2', 'legal_hold', false,
  'last_message_at', now() + interval '1 hour'))).*
from public.conversations as c where c.id = 'a3500000-0000-4000-8000-000000000001';
select is((select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'spam', 'chat', null, true,
    p_keep => false) #>> '{ok,report_id}' <> (r7.v #>> '{ok,report_id}') from r7), true,
  'after a newer thread opens, the member report with the yes is new, so the new thread is captured and held');
-- Critique (Opus, 16 Dec, L2): the hold alone never moves updated_at, which both members read (B35's grant), so the
-- reported member cannot see a report land on the thread (08 :587).
update public.conversations set updated_at = '2026-01-01 00:00:00+00' where id = 'a3900000-0000-4000-8000-0000000000c2';
create temp table r9 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'fake_identity', 'chat',
  null, true) as v;
select is((select row(pg_temp.out(r9.v), c.legal_hold, c.updated_at = '2026-01-01 00:00:00+00')::text
  from r9, public.conversations as c where c.id = 'a3900000-0000-4000-8000-0000000000c2'), '(ok,t,t)',
  'the report holds the newer thread and its updated_at does not move');
select is(pg_temp.out(pg_temp.report('U-ACC', 'message',
    (select id::text from public.messages where body = 'Great, see you there.'), p_keep => false)), 'not_found',
  'a message the caller wrote cannot be reported');
select is(pg_temp.out(pg_temp.report('U-DRV', 'message',
    (select id::text from public.messages where body = 'Hello, where is the pickup?'), p_keep => false)), 'ok',
  'U-DRV may report U-BLK''s message across its own block (Cblk)');
select is(pg_temp.out(pg_temp.report('U-UNR', 'message', (select id::text from msg), p_keep => false)), 'not_found',
  'a stranger cannot report a message of C1');
-- Round 2 (L2): a banned sender's message is out of every context, as the member path says (02 §5.3).
update public.profile_private set account_status = 'banned' where user_id = pg_temp.uid('U-DRV');
select is(pg_temp.out(pg_temp.report('U-ACC', 'message',
    (select id::text from public.messages where body = 'Line 14'), p_keep => false)), 'not_found',
  'a banned sender''s message: not_found, as the banned member is');
update public.profile_private set account_status = 'active' where user_id = pg_temp.uid('U-DRV');
select is(pg_temp.out(pg_temp.report('U-ACC', 'message', 'not-a-number', p_keep => false)), 'invalid_input',
  'a message id must be a number');

-- 9. No ride context, a block, an inactive caller, staff: not_found (never a block or a directory, 03 §4.9).
select is(pg_temp.out(pg_temp.report('U-UNR', 'member', pg_temp.uid('U-DRV')::text, p_keep => false)), 'not_found',
  'U-UNR has met U-DRV nowhere');
select is(pg_temp.out(pg_temp.report('U-BLK', 'member', pg_temp.uid('U-DRV')::text, p_keep => false)), 'ok',
  'U-BLK, blocked by U-DRV, may still report U-DRV (the student, 15 Dec)');
select is(pg_temp.out(pg_temp.report('U-DRV', 'member', pg_temp.uid('U-BLK')::text, p_keep => false)), 'ok',
  'U-DRV, who blocked U-BLK, may report U-BLK too');
-- A member with no history is not_found, block or no block (nobody can block without a history, so a block row
-- is itself the proof of one).
select is(pg_temp.out(pg_temp.report('U-PIN', 'member', pg_temp.uid('U-DRV')::text, p_keep => false)), 'not_found',
  'no history: not_found');
select is(pg_temp.out(pg_temp.report('U-DRV', 'member', pg_temp.uid('U-PIN')::text, p_keep => false)), 'not_found',
  'the same the other way round');
-- Round 2 (M2): U-REQ's only history with U-DRV is RQ1; the block's own RQ-6 cancel ends it, and the report stays open.
update public.ride_requests set status = 'cancelled', closed_reason = 'party_inactive', decided_at = now()
  where id = 'a3100000-0000-4000-8000-000000000001';
select is(pg_temp.out(pg_temp.report('U-REQ', 'member', pg_temp.uid('U-DRV')::text, 'harassment', p_keep => false)), 'ok',
  'the same answer with the request cancelled and no block at all: a block is not what opens the door (08 AZ-9)');
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-DRV'), pg_temp.uid('U-REQ'));
select is(pg_temp.out(pg_temp.report('U-REQ', 'member', pg_temp.uid('U-DRV')::text, 'harassment', p_keep => false)), 'ok',
  'a request-only pair: the passenger reports the driver after the block cancelled the request');
select is(pg_temp.out(pg_temp.report('U-DRV', 'member', pg_temp.uid('U-REQ')::text, 'harassment', p_keep => false)), 'ok',
  'and the blocker reports the passenger');
select is(pg_temp.out(pg_temp.report('U-REQ', 'trip',
    (select trip_id::text from public.ride_requests where id = 'a3100000-0000-4000-8000-000000000001'),
    'other', 'trip', p_keep => false)), 'ok', 'and the passenger reports the trip it had requested');
select is(pg_temp.out(pg_temp.report('U-DRV', 'member', pg_temp.uid('U-DRV')::text, p_keep => false)), 'not_found',
  'nobody reports itself');
select is(pg_temp.out(pg_temp.report('MOD', 'member', pg_temp.uid('U-DRV')::text, p_keep => false)), 'not_found',
  'staff file no report as members on a stranger (DM-9)');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', gen_random_uuid()::text, p_keep => false)), 'not_found',
  'an unknown member id: not_found');
select is(pg_temp.out(pg_temp.report('U-ACC', 'rating', gen_random_uuid()::text, p_keep => false)), 'invalid_input',
  'a rating report waits for X4 (not_available)');

-- 10. The inputs (03 §4.9): 02's enums, a note of at most 1000 characters, the X4 and X5 sources behind their flags.
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'rude', p_keep => false)),
  'invalid_input', 'a category outside report_category');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'other', 'menu', p_keep => false)),
  'invalid_input', 'a source outside report_source');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'other', 'urgence', p_keep => false)),
  'invalid_input', 'the urgence source while features.urgence is off');
select is(pg_temp.out(pg_temp.report('U-ACC', 'person', pg_temp.uid('U-DRV')::text, p_keep => false)), 'invalid_input',
  'a target kind outside member, trip, message, rating');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'payment', 'profile',
  repeat('x', 1001), p_keep => false)), 'invalid_input', 'a note of 1001 characters');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'payment', 'profile',
  repeat('x', 1000), p_keep => false)), 'ok', 'a note of 1000 characters');

-- 11. The dedupe and the idempotency key (03 §1.4, §3.17).
select is((select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', 'profile') #>> '{ok,report_id}'),
  (select v #>> '{ok,report_id}' from r1), 'an identical open report (same target and category) returns the existing id');
select is((select count(*)::int from public.reports where reporter_id = pg_temp.uid('U-ACC') and category = 'harassment'
  and target_kind = 'member'), 1, 'and adds no row');
update public.reports set status = 'dismissed', closed_at = now() where id = (select (v #>> '{ok,report_id}')::uuid from r1);
select isnt((select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment') #>> '{ok,report_id}'),
  (select v #>> '{ok,report_id}' from r1), 'once that report is closed, the same report is a new one');
create temp table k1 as select pg_temp.report('U-CXL', 'member', pg_temp.uid('U-DRV')::text, 'unsafe_driving', 'profile',
  null, false, 'a3900000-0000-4000-8000-00000000c001') as v;
select is(pg_temp.report('U-CXL', 'member', pg_temp.uid('U-DRV')::text, 'unsafe_driving', 'profile', null, false,
  'a3900000-0000-4000-8000-00000000c001'), (select v from k1), 'a replay with the same key returns the stored response');
select is(pg_temp.out(pg_temp.report('U-CXL', 'member', pg_temp.uid('U-DRV')::text, 'spam', 'profile', null, false,
  'a3900000-0000-4000-8000-00000000c001')), 'idempotency_key_reused', 'the same key with other arguments');

-- 12. The rate limit (limits.reports_per_day, 08 §14): set to 2 here; U-CXL has filed one today.
update public.app_settings set value = '2' where key = 'limits.reports_per_day';
select is(pg_temp.out(pg_temp.report('U-CXL', 'member', pg_temp.uid('U-DRV')::text, 'fake_identity')), 'ok',
  'the second report of the Beirut day');
select is(pg_temp.out(pg_temp.report('U-CXL', 'member', pg_temp.uid('U-DRV')::text, 'payment', p_keep => false)),
  'rate_limited', 'the third is rate_limited');

-- 13. What the reporter reads: list_my_reports and the table, status columns only; the reported member nothing.
select is(pg_temp.read_as('U-ACC', $q$select string_agg(distinct k, ',' order by k)
  from jsonb_array_elements(public.list_my_reports()) as e, jsonb_object_keys(e) as k$q$),
  'category,closed_at,created_at,id,source,status,target_kind', 'list_my_reports: the status columns, no target, no evidence');
select is(pg_temp.read_as('U-ACC', $q$select count(*)::text from jsonb_array_elements(public.list_my_reports()) as e
  where e ->> 'id' = 'a3900000-0000-4000-8000-000000000001'$q$), '1', 'U-ACC''s list holds RP1 (02 §12.1)');
select is(pg_temp.read_as('U-ACC', $q$select count(*)::text from jsonb_array_elements(public.list_my_reports()) as e
  where (e ->> 'id')::uuid not in (select id from public.reports)$q$), '0', 'every listed id is one of its own rows');
select is(pg_temp.read_as('U-PIN', $q$select jsonb_array_length(public.list_my_reports())::text$q$), '0',
  'U-PIN filed nothing: an empty list');
select is(pg_temp.read_as('U-DRV', format($q$select count(*)::text from jsonb_array_elements(public.list_my_reports()) as e
  where e ->> 'id' = %L$q$, (select v #>> '{ok,report_id}' from r1))), '0',
  'U-DRV, the reported member, never sees the report on him');
select is(pg_temp.read_as('U-ACC', 'select evidence::text from public.reports limit 1'), '42501',
  'the reporter cannot read the evidence');
select is(pg_temp.read_as('U-DRV', format('select count(*)::text from public.reports where id = %L',
  (select v #>> '{ok,report_id}' from r1))), '0', 'the reported member reads no row of it');

select * from finish();
rollback;
