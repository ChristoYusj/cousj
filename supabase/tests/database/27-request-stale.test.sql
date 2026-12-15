-- B31, issue #202: a pending request past its expires_at that the minute tick (job_expire_requests) has not
-- closed yet (design 03 §3.4 RQ-5, §1.8 RC-7). The reads already treat it as gone (expires_at > now()); the writes
-- must too: create_ride_request expires it inline before its duplicate check, the pending cap ignores it,
-- search_trips' E9 does not hide the trip, and withdraw_ride_request commits the expiry and returns status
-- expired (a returned outcome, 03 §1.4) instead of writing withdrawn. The helper sends request.expired as the
-- job does, but private.emit never tells the caller about its own call (03 §3.20): in these two RPCs the
-- passenger is the caller, so it learns the outcome from the answer, and the tick, finding the row closed,
-- sends nothing later. Fictitious people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(26);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs a statement as a persona: {"ok": result} or {state, message, detail}; rolled back unless p_keep.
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
    v := jsonb_build_object('ok', v);
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
    end if;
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

create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else p ->> 'message' end
$$;

-- create_ride_request on p_trip from Jounieh's highway exit (inside CSM's pin area, as 24-request-rpcs uses it).
create function pg_temp.req(p_trip uuid, p_key uuid default null) returns text
language sql immutable as $$
  select format('select public.create_ride_request(p_trip_id => %L::uuid, p_pickup_lat => 33.9708, '
    'p_pickup_lng => 35.6176, p_pickup_label => %L, p_client_request_id => %L::uuid)', p_trip, 'Jounieh highway exit', p_key)
$$;

-- A pending request of p_code on T2 (U-DRV to CSM), written as the owner, that expired 20 seconds ago and that
-- no tick has closed yet. Returns its id.
create function pg_temp.stale(p_code text) returns uuid
language sql as $$
  insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, pickup_label, status, expires_at)
  values ('request', 'a2800000-0000-4000-8000-000000000002', pg_temp.uid(p_code), pg_temp.uid('U-DRV'),
    'Jounieh highway exit', 'pending', now() - interval '20 seconds')
  returning id
$$;

create function pg_temp.row_(p_id uuid) returns text
language sql stable as $$
  select row(r.status, r.closed_reason, coalesce(r.decided_at = now(), false))::text from public.ride_requests as r where r.id = p_id
$$;

-- The notices of one kind about one request, for one member.
create function pg_temp.notices(p_code text, p_type text, p_id uuid) returns integer
language sql stable as $$
  select count(*)::int from public.notifications as n
  where n.user_id = pg_temp.uid(p_code) and n.type = p_type and n.ctx ->> 'request_id' = p_id::text
$$;

create function pg_temp.set(p_key text, p_value jsonb) returns void
language sql as $$
  update public.app_settings set value = p_value where key = p_key
$$;

-- 1. create_ride_request (#202, first bullet): U-UNR's request on T2 expired 20 s ago, before the tick. Asking
-- again is not duplicate_request: the stale row is expired inline, with its notice, and a new one is pending.
create temp table s1 as select pg_temp.stale('U-UNR') as id;
select is(pg_temp.call('U-UNR', 'select public.list_ride_requests(''sent'')') -> 'ok'
  @> jsonb_build_array(jsonb_build_object('id', (select id from s1))), false,
  'control: the stale request is already gone from U-UNR''s Sent box (the reads say expires_at > now())');
create temp table c1 as select pg_temp.call('U-UNR', pg_temp.req('a2800000-0000-4000-8000-000000000002'), true) as r;
select is((select pg_temp.out(r) from c1), 'ok', 'U-UNR asks again for a seat on T2: no duplicate_request');
select is(pg_temp.row_((select id from s1)), '(expired,expiry,t)', 'the stale request is expired inline, closed_reason expiry (RQ-5)');
select is(pg_temp.notices('U-UNR', 'request.expired', (select id from s1)), 0,
  'the passenger, who is the caller, gets no request.expired about its own call (private.emit, 03 §3.20)');
select is((select count(*)::int from private.notification_outbox as o
  where o.dedupe_key = 'request.expired:' || (select id from s1)::text), 0, 'and no push');
select is((select row(r.status, r.passenger_id = pg_temp.uid('U-UNR'))::text from public.ride_requests as r
  where r.id = (select (c.r #>> '{ok,request_id}')::uuid from c1 as c)), '(pending,t)', 'the new request is pending');
select is(private.job_expire_requests(now()), 0, 'the next tick finds nothing left to expire on that pair');
select is(pg_temp.notices('U-UNR', 'request.expired', (select id from s1)), 0, 'nor a late notice about a row already closed');

-- 2. search_trips' E9 (#202, third bullet): a stale pending request does not hide the trip it was on.
create temp table s2 as select pg_temp.stale('U-PAST') as id;
select is((select case when r ? 'ok' then (exists (select 1 from jsonb_array_elements(r -> 'ok') as x (v)
      where x.v ->> 'trip_id' = 'a2800000-0000-4000-8000-000000000002'))::text else pg_temp.out(r) end
  from (select pg_temp.call('U-PAST', format('select public.search_trips(%L, %L::uuid, 33.9708, 35.6176, %L::date, %L::time)',
    'to_campus', t.campus_id, (t.departure_at at time zone 'Asia/Beirut')::date, '08:00')) as r
    from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000002') as s), 'true',
  'U-PAST, whose request on T2 expired before the tick, finds T2 again (04 E9 reads expires_at > now())');
select is(pg_temp.row_((select id from s2)), '(pending,,f)', 'a search writes nothing: the row waits for the tick');

-- 3. The pending cap (#202, second bullet): with request.max_pending_per_passenger = 1, U-PAST's stale request
-- does not count, so it may ask for a seat on another trip.
-- A trip of U-ACC to CSM, p_days ahead, written as the owner. Returns its id.
create function pg_temp.trip(p_days integer) returns uuid
language sql as $$
  insert into public.trips (occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at,
    latest_arrival_at, window_end_at, seats_total, status)
  values (((now() + make_interval(days => p_days)) at time zone 'Asia/Beirut')::date, pg_temp.uid('U-ACC'),
    (select id from public.campuses where code = 'CSM'), 'to_campus', 'SRID=4326;POINT(35.6267 33.9817)', 'Kaslik',
    now() + make_interval(days => p_days), now() + make_interval(days => p_days, mins => 40),
    now() + make_interval(days => p_days, mins => 70), 3, 'scheduled')
  returning id
$$;
create temp table other as select pg_temp.trip(3) as id, pg_temp.trip(4) as id2;
select pg_temp.set('request.max_pending_per_passenger', '1');
select is(pg_temp.out(pg_temp.call('U-PAST', pg_temp.req((select id from other)))), 'ok',
  'U-PAST, whose only pending request is stale, is under a cap of 1');
create temp table live as select pg_temp.call('U-PAST', pg_temp.req((select id from other)), true) as r;
select is(pg_temp.out(pg_temp.call('U-PAST', pg_temp.req((select id2 from other)))), 'rate_limited',
  'control: a live pending request still counts (rate_limited at a cap of 1)');
select pg_temp.set('request.max_pending_per_passenger', '5');

-- 4. withdraw_ride_request (#202, fourth bullet): on a stale request it writes no withdrawn and sends no
-- request.withdrawn; it commits the expiry with request.expired (RQ-5) and returns status expired.
create temp table s4 as select pg_temp.stale('U-CXL') as id;
create temp table w4 as select pg_temp.call('U-CXL', format('select public.withdraw_ride_request(%L, %L)',
  (select id from s4), 'c3100000-0000-4000-8000-0000000002a1'), true) as r;
select is((select row(r #>> '{ok,request_id}' = (select id::text from s4), r #>> '{ok,status}')::text from w4), '(t,expired)',
  'withdrawing a stale request returns status expired, not withdrawn');
select is(pg_temp.row_((select id from s4)), '(expired,expiry,t)', 'the row is expired, closed_reason expiry');
select is(pg_temp.notices('U-CXL', 'request.expired', (select id from s4)), 0,
  'the passenger, who is the caller, learns it from the answer, not a notice');
select is(pg_temp.notices('U-DRV', 'request.withdrawn', (select id from s4)), 0, 'the driver gets no request.withdrawn');
select is(pg_temp.call('U-CXL', format('select public.withdraw_ride_request(%L, %L)',
  (select id from s4), 'c3100000-0000-4000-8000-0000000002a1'), true), (select r from w4),
  'a replay with the same key returns the stored answer (03 §1.4)');
select is((select row(r ->> 'message', r #>> '{detail,state}')::text from (select pg_temp.call('U-CXL',
  format('select public.withdraw_ride_request(%L)', (select id from s4))) as r) as x), '(invalid_state,expired)',
  'a new attempt: invalid_state, the row is expired');
select is(private.job_expire_requests(now()), 1, 'the tick then expires only U-PAST''s stale row on T2');
select is(pg_temp.notices('U-CXL', 'request.expired', (select id from s4)) + pg_temp.notices('U-DRV', 'request.withdrawn',
  (select id from s4)), 0, 'and no late notice about U-CXL''s closed row');

-- 5. The helper outside a member's call (as the job, or B33's accept by the driver): the passenger is told.
create temp table s5 as select pg_temp.stale('U-CXL') as id;
select is(row(private.expire_request((select id from s5), now()), private.expire_request((select id from s5), now()))::text,
  '(t,f)', 'private.expire_request expires the row once');
select is(pg_temp.notices('U-CXL', 'request.expired', (select id from s5)), 1, 'and the passenger gets request.expired once');
select is(private.expire_request((select (c.r #>> '{ok,request_id}')::uuid from c1 as c), now()), false,
  'a pending request whose expiry is ahead is left alone');

-- 6. A live pending request is withdrawn as before (RQ-4), and nothing is expired early.
select is(pg_temp.out(pg_temp.call('U-PAST', format('select public.withdraw_ride_request(%L)',
  (select (r #>> '{ok,request_id}')::uuid from live)), true)), 'ok', 'U-PAST withdraws its live request on the other trip');
select is(pg_temp.row_((select (r #>> '{ok,request_id}')::uuid from live)), '(withdrawn,,t)', 'withdrawn, no closed_reason');
select is(pg_temp.notices('U-PAST', 'request.expired', (select (r #>> '{ok,request_id}')::uuid from live)), 0,
  'and no request.expired');

select * from finish();
rollback;
