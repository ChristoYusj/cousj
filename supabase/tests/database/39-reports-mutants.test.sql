-- B39 report tests added after the 17 Dec 2026 mutation run (audits/mutation-17dec.md, items 1 to 8). Each test
-- guards a branch of public.create_report that no earlier test pinned: the dedupe is per reporter (03 §3.17), the
-- retention hold lands on the reported thread only (02 §6.5.1, 08 §13.2), the evidence never takes another pair's
-- thread, a trip report's target and booking, the request note of the reporter's own request, a deleting sender,
-- and the open statuses that dedupe. Each mutant of the pull request's description is killed by at least one of these tests.
-- Fictitious people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(25);
set local search_path = "$user", public, extensions;
update public.app_settings set value = '100' where key = 'limits.reports_per_day';

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- create_report as a persona: {"ok": response} or {state, message}. Kept unless p_keep is false.
create function pg_temp.report(p_code text, p_kind text, p_target text, p_category text default 'other',
  p_source text default 'profile', p_note text default null, p_incl boolean default false, p_keep boolean default true)
returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    v := jsonb_build_object('ok', public.create_report(p_kind, p_target, p_category, p_source, p_note, p_incl, null));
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

create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else p ->> 'message' end
$$;

create function pg_temp.id_of(p jsonb) returns uuid
language sql immutable as $$
  select (p #>> '{ok,report_id}')::uuid
$$;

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

-- Item 1. The dedupe is per reporter (03 §3.17): U-ACC and U-CXL both met U-DRV (C1 and C2) and report the same
-- target for the same reason. Each gets a report of their own, and each reads only their own.
create temp table d1 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'spam') as v;
create temp table d2 as select pg_temp.report('U-CXL', 'member', pg_temp.uid('U-DRV')::text, 'spam') as v;
select is((select row(pg_temp.out(d1.v), pg_temp.out(d2.v), pg_temp.id_of(d1.v) <> pg_temp.id_of(d2.v))::text from d1, d2),
  '(ok,ok,t)', 'two members reporting the same target for the same reason get two different report ids');
select is((select count(*)::int from public.reports where category = 'spam' and target_user_id = pg_temp.uid('U-DRV')), 2,
  'and two rows exist');
select is((select row(x.reporter_id = pg_temp.uid('U-ACC'), y.reporter_id = pg_temp.uid('U-CXL'))::text
  from d1, d2, pg_temp.row_of(d1.v) as x, pg_temp.row_of(d2.v) as y), '(t,t)', 'each row is its reporter''s own');
select is(pg_temp.read_as('U-CXL', format($q$select count(*)::text from jsonb_array_elements(public.list_my_reports()) as e
  where e ->> 'id' = %L$q$, (select pg_temp.id_of(v) from d1))), '0', 'U-CXL''s list does not hold U-ACC''s report');
select is(pg_temp.read_as('U-CXL', format($q$select count(*)::text from jsonb_array_elements(public.list_my_reports()) as e
  where e ->> 'id' = %L$q$, (select pg_temp.id_of(v) from d2))), '1', 'U-CXL''s list holds its own report');
select is(pg_temp.read_as('U-ACC', format($q$select count(*)::text from jsonb_array_elements(public.list_my_reports()) as e
  where e ->> 'id' = %L$q$, (select pg_temp.id_of(v) from d2))), '0', 'U-ACC''s list does not hold U-CXL''s report');
select is((select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'spam', p_keep => false) #>> '{ok,report_id}')::uuid,
  (select pg_temp.id_of(v) from d1), 'a repeat by the same reporter still returns its own open report');

-- Items 2 and 3. The extra threads: Cx1 (id ...c3) is U-DRV's thread with U-PIN on T1 (another pair, same trip, same driver);
-- Cx2 (...c4) is a thread where U-DRV is the passenger of U-UNR; Cx3 (...c5) is U-ACC's second thread with U-DRV, on T2, opened
-- after C1 but with older messages; Cx4 (...c6) is U-ACC's thread with another driver (U-UNR) on T1. Each holds one message that must never reach U-ACC's evidence.
insert into public.bookings
select (jsonb_populate_record(b, jsonb_build_object('id', v.id::uuid, 'ride_request_id', null, 'status', 'completed',
  'passenger_id', v.passenger, 'driver_id', v.driver, 'trip_id', v.trip::uuid))).*
from public.bookings as b,
  (values ('a3900000-0000-4000-8000-0000000000b3', pg_temp.uid('U-PIN'), pg_temp.uid('U-DRV'), 'a2800000-0000-4000-8000-000000000001'),
          ('a3900000-0000-4000-8000-0000000000b4', pg_temp.uid('U-DRV'), pg_temp.uid('U-UNR'), 'a2800000-0000-4000-8000-000000000001'),
          ('a3900000-0000-4000-8000-0000000000b5', pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV'), 'a2800000-0000-4000-8000-000000000002'),
          ('a3900000-0000-4000-8000-0000000000b6', pg_temp.uid('U-ACC'), pg_temp.uid('U-UNR'), 'a2800000-0000-4000-8000-000000000001'))
    as v (id, passenger, driver, trip)
where b.id = 'a3300000-0000-4000-8000-000000000001';
insert into public.conversations
select (jsonb_populate_record(c, jsonb_build_object('id', v.id::uuid, 'booking_id', v.booking::uuid, 'trip_id', v.trip::uuid,
  'passenger_id', v.passenger, 'driver_id', v.driver, 'legal_hold', false, 'opened_at', now() + interval '1 hour',
  'last_message_at', v.last_at))).*
from public.conversations as c,
  (values ('a3900000-0000-4000-8000-0000000000c3', 'a3900000-0000-4000-8000-0000000000b3', pg_temp.uid('U-PIN'), pg_temp.uid('U-DRV'),
            'a2800000-0000-4000-8000-000000000001', now() + interval '2 hours'),
          ('a3900000-0000-4000-8000-0000000000c4', 'a3900000-0000-4000-8000-0000000000b4', pg_temp.uid('U-DRV'), pg_temp.uid('U-UNR'),
            'a2800000-0000-4000-8000-000000000001', now() + interval '2 hours'),
          ('a3900000-0000-4000-8000-0000000000c5', 'a3900000-0000-4000-8000-0000000000b5', pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV'),
            'a2800000-0000-4000-8000-000000000002', now() - interval '10 days'),
          ('a3900000-0000-4000-8000-0000000000c6', 'a3900000-0000-4000-8000-0000000000b6', pg_temp.uid('U-ACC'), pg_temp.uid('U-UNR'),
            'a2800000-0000-4000-8000-000000000001', now() + interval '2 hours'))
    as v (id, booking, passenger, driver, trip, last_at)
where c.id = 'a3500000-0000-4000-8000-000000000001';
insert into public.messages (conversation_id, sender_id, kind, body)
values ('a3900000-0000-4000-8000-0000000000c3', pg_temp.uid('U-DRV'), 'text', 'Other pair secret'),
       ('a3900000-0000-4000-8000-0000000000c4', pg_temp.uid('U-DRV'), 'text', 'Reverse thread secret'),
       ('a3900000-0000-4000-8000-0000000000c5', pg_temp.uid('U-DRV'), 'text', 'Second trip secret'),
       ('a3900000-0000-4000-8000-0000000000c6', pg_temp.uid('U-UNR'), 'text', 'Other driver secret');
update public.conversations set last_message_at = case id
  when 'a3900000-0000-4000-8000-0000000000c3' then now() + interval '2 hours'
  when 'a3900000-0000-4000-8000-0000000000c4' then now() + interval '2 hours'
  when 'a3900000-0000-4000-8000-0000000000c6' then now() + interval '2 hours'
  else now() - interval '10 days' end
where id::text like 'a3900000-0000-4000-8000-0000000000c%';
update public.conversations set legal_hold = false;

-- Item 2. Retention: a report without the yes holds nothing; with the yes it holds the one thread it captured.
create temp table h1 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'discrimination') as v;
select is((select row(pg_temp.out(h1.v), (select count(*)::int from public.conversations where legal_hold))::text from h1), '(ok,0)',
  'a member report without the yes succeeds and holds no thread');
create temp table h2 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', 'chat', null, true) as v;
select is((select string_agg(id::text, ',' order by id) from public.conversations where legal_hold),
  'a3500000-0000-4000-8000-000000000001', 'with the yes, exactly the reported thread is held: no other thread of anyone');

-- Item 3. The evidence takes the reporter's own thread with the target, not the target's other threads.
select is((select row(x.conversation_id, jsonb_array_length(x.evidence -> 'messages') > 0,
    x.evidence::text !~ '(Other pair|Reverse thread|Second trip|Other driver) secret')::text from h2, pg_temp.row_of(h2.v) as x),
  '(a3500000-0000-4000-8000-000000000001,t,t)',
  'the member report with the yes captures C1 (the pair''s latest), none of the target''s other threads');
-- The same for a message: a message of C1 captures C1 and its window only.
create temp table h3 as select pg_temp.report('U-ACC', 'message',
  (select id::text from public.messages where body = 'Hi, I will be at the roundabout at 07:41.'), 'other', 'chat', null, true) as v;
select is((select row(x.conversation_id, x.evidence::text !~ '(Other pair|Reverse thread|Second trip|Other driver) secret')::text
  from h3, pg_temp.row_of(h3.v) as x), '(a3500000-0000-4000-8000-000000000001,t)', 'a message report captures its own thread only');

-- The reporter as the driver: U-DRV reports U-ACC, and its newer thread with U-PIN stays out.
create temp table h4 as select pg_temp.report('U-DRV', 'member', pg_temp.uid('U-ACC')::text, 'payment', 'chat', null, true) as v;
select is((select row(x.conversation_id, x.evidence::text !~ '(Other pair|Reverse thread|Second trip|Other driver) secret')::text
  from h4, pg_temp.row_of(h4.v) as x), '(a3500000-0000-4000-8000-000000000001,t)',
  'the driver reporting a passenger captures the pair''s thread, not its newer thread with another passenger');

-- Items 4, 5. A trip report: the target is the trip's driver, the booking the reporter's own, and the thread the
-- reporter's thread on that trip (never U-PIN's on the same trip, nor U-ACC's own thread on T2).
update public.conversations set legal_hold = false;
create temp table t1 as select pg_temp.report('U-ACC', 'trip', 'a2800000-0000-4000-8000-000000000001', 'unsafe_driving', 'trip') as v;
create temp table t2 as select pg_temp.report('U-ACC', 'trip', 'a2800000-0000-4000-8000-000000000001', 'other', 'trip', null, true) as v;
create temp table t3 as select pg_temp.report('U-CXL', 'trip', 'a2800000-0000-4000-8000-000000000001', 'other', 'trip') as v;
select is((select row(x.target_user_id = pg_temp.uid('U-DRV'), x.trip_id, x.booking_id)::text from t1, pg_temp.row_of(t1.v) as x),
  '(t,a2800000-0000-4000-8000-000000000001,a3300000-0000-4000-8000-000000000001)',
  'a trip report names the trip''s driver as target and the reporter''s own booking B1');
select is((select x.booking_id from t3, pg_temp.row_of(t3.v) as x), 'a3300000-0000-4000-8000-000000000002',
  'another rider on the same trip gets its own booking, not B1');
select is((select row(x.conversation_id is null, jsonb_array_length(x.evidence -> 'messages'))::text from t1, pg_temp.row_of(t1.v) as x),
  '(t,0)', 'a trip report without the yes holds no thread and captures no message');
select is((select row(x.conversation_id, x.evidence::text !~ '(Other pair|Reverse thread|Second trip|Other driver) secret',
    jsonb_array_length(x.evidence -> 'messages') > 0)::text from t2, pg_temp.row_of(t2.v) as x),
  '(a3500000-0000-4000-8000-000000000001,t,t)', 'with the yes it captures the reporter''s own thread on that trip, C1');
select is((select string_agg(id::text, ',' order by id) from public.conversations where legal_hold),
  'a3500000-0000-4000-8000-000000000001', 'and holds that thread only');
-- The target is the trip's driver, whoever that is: T2 gets another driver.
update public.trips set driver_id = pg_temp.uid('U-UNR') where id = 'a2800000-0000-4000-8000-000000000002';
create temp table t4 as select pg_temp.report('U-ACC', 'trip', 'a2800000-0000-4000-8000-000000000002', 'fake_identity', 'trip') as v;
select is((select row(pg_temp.out(t4.v), x.target_user_id = pg_temp.uid('U-UNR'))::text from t4, pg_temp.row_of(t4.v) as x), '(ok,t)',
  'the target of a trip report is that trip''s driver (sanctions follow target_user_id)');
update public.trips set driver_id = pg_temp.uid('U-DRV') where id = 'a2800000-0000-4000-8000-000000000002';

-- Item 6. The request note is the target's note to the reporter. U-REQ also wrote a newer note to U-UNR.
update public.ride_requests set note = 'Can you wait two minutes?' where id = 'a3100000-0000-4000-8000-000000000001';
insert into public.ride_requests
select (jsonb_populate_record(r, jsonb_build_object('id', 'a3900000-0000-4000-8000-0000000000f1', 'driver_id', pg_temp.uid('U-UNR'),
  'trip_id', 'a2800000-0000-4000-8000-000000000002', 'note', 'Note to someone else', 'created_at', now() + interval '1 hour'))).*
from public.ride_requests as r where r.id = 'a3100000-0000-4000-8000-000000000001';
create temp table n1 as select pg_temp.report('U-DRV', 'member', pg_temp.uid('U-REQ')::text, 'harassment') as v;
select is((select x.evidence ->> 'request_note' from n1, pg_temp.row_of(n1.v) as x), 'Can you wait two minutes?',
  'the target''s request note is the one written to the reporter, not a newer one to another driver');

-- Item 7. A message from a member being deleted is out of every context, as a banned one is.
update public.profile_private set account_status = 'deleting' where user_id = pg_temp.uid('U-DRV');
select is(pg_temp.out(pg_temp.report('U-ACC', 'message',
    (select id::text from public.messages where body = 'Hi, I will be at the roundabout at 07:41.'), p_keep => false)),
  'not_found', 'a message of a deleting sender: not_found');
update public.profile_private set account_status = 'active' where user_id = pg_temp.uid('U-DRV');
select is(pg_temp.out(pg_temp.report('U-ACC', 'message',
    (select id::text from public.messages where body = 'Hi, I will be at the roundabout at 07:41.'), 'payment', p_keep => false)),
  'ok', 'and the same message is reportable once the sender is active again');

-- Item 8. The statuses that dedupe: open, in_review and escalated return the open report; a closed one allows a new one.
create temp table s1 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'fake_identity') as v;
update public.reports set status = 'in_review' where id = (select pg_temp.id_of(v) from s1);
select is((select pg_temp.id_of(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'fake_identity', p_keep => false))
  = pg_temp.id_of(s1.v) from s1), true, 'an in_review report is still open: a repeat returns it');
update public.reports set status = 'escalated' where id = (select pg_temp.id_of(v) from s1);
select is((select pg_temp.id_of(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'fake_identity', p_keep => false))
  = pg_temp.id_of(s1.v) from s1), true, 'an escalated report is still open: a repeat returns it');
update public.reports set status = 'actioned', closed_at = now() where id = (select pg_temp.id_of(v) from s1);
select is((select pg_temp.id_of(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'fake_identity', p_keep => false))
  <> pg_temp.id_of(s1.v) from s1), true, 'an actioned report is closed: the same report is a new one');
create temp table s2 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'payment') as v;
update public.reports set status = 'dismissed', closed_at = now() where id = (select pg_temp.id_of(v) from s2);
select is((select pg_temp.id_of(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'payment', p_keep => false))
  <> pg_temp.id_of(s2.v) from s2), true, 'a dismissed report is closed too');

select * from finish();
rollback;
