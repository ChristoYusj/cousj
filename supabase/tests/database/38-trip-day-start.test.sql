-- B38 part 2a, the start of the trip day (design 03 §3.1 TR-2, TR-3, TR-4; §3.5 BK-5; §3.11 step 1; §4.7 start_trip,
-- signal_at_pickup, mark_boarded; §6 trip-tick): the trip clock (scheduled → boarding at T−15 with a live seat,
-- → in_progress at the departure, → lapsed with none), the driver's Start trip, « I'm here » and the boarding mark.
-- Every tap is a timeline row (arrival_events); a replay of the same client_event_id changes nothing. T1 is moved in
-- time as the owner (its stops, bookings and request with it) so that now() falls where each case needs it. Fictitious
-- people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(79);
set local search_path = "$user", public, extensions;

-- T1, its stops, bookings and request, moved so that T1 departs at p_dep (as the owner).
create function pg_temp.move_t1(p_dep timestamptz) returns void
language plpgsql as $$
declare
  d interval;
begin
  select p_dep - t.departure_at into d from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001';
  update public.trips set departure_at = departure_at + d, latest_arrival_at = latest_arrival_at + d,
    planned_arrival_at = planned_arrival_at + d, window_end_at = window_end_at + d,
    occurrence_date = ((departure_at + d) at time zone 'Asia/Beirut')::date
  where id = 'a2800000-0000-4000-8000-000000000001';
  update public.trip_stops set planned_eta_at = planned_eta_at + d, promised_at = promised_at + d
  where trip_id = 'a2800000-0000-4000-8000-000000000001';
  update public.bookings set window_start_at = window_start_at + d, window_end_at = window_end_at + d
  where trip_id = 'a2800000-0000-4000-8000-000000000001';
  update public.ride_requests set expires_at = expires_at + d where trip_id = 'a2800000-0000-4000-8000-000000000001';
end;
$$;

-- Runs one statement as a persona and keeps its effects: 'ok', or '<SQLSTATE>:<message>' with nothing kept.
create function pg_temp.run_as(p_code text, p_sql text) returns text
language plpgsql as $$
declare
  v_state text;
  v_message text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql;
    perform pg_catalog.set_config('role', 'postgres', true);
    return 'ok';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  return v_state || ':' || v_message;
end;
$$;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$ select p.user_id from tests.personas as p where p.code = p_code $$;
-- Puts rows back by hand between cases (as the owner, with the status triggers off: no transition writes this).
create function pg_temp.reset(p_sql text) returns void
language plpgsql as $$
begin
  set local session_replication_role = replica;
  execute p_sql;
  set local session_replication_role = origin;
end;
$$;
-- The detail of the error a persona's statement raises (nothing kept).
create function pg_temp.detail_as(p_code text, p_sql text) returns jsonb
language plpgsql as $$
declare
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql;
  exception when others then
    get stacked diagnostics v_detail = pg_exception_detail;
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  return v_detail::jsonb;
end;
$$;
create function pg_temp.t1() returns public.trips
language sql stable as $$ select * from public.trips where id = 'a2800000-0000-4000-8000-000000000001' $$;
create function pg_temp.b1() returns public.bookings
language sql stable as $$ select * from public.bookings where id = 'a3300000-0000-4000-8000-000000000001' $$;

-- 1. The functions' shape (03 §1.1).
select has_function('public', f, f || ' exists')
from unnest(array['start_trip', 'signal_at_pickup', 'mark_boarded']) as f;
select has_function('private', f, f || ' exists') from unnest(array['advance_trip', 'job_advance_trips']) as f;
select is((select bool_and(p.prosecdef) from pg_catalog.pg_proc as p
    where p.oid in ('public.start_trip(uuid)'::regprocedure, 'public.signal_at_pickup(uuid, uuid)'::regprocedure,
      'public.mark_boarded(uuid, uuid)'::regprocedure, 'private.advance_trip(uuid, timestamptz)'::regprocedure,
      'private.job_advance_trips(timestamptz)'::regprocedure)), true, 'all security definer');
select is((select bool_and(p.proconfig = array['search_path=""']) from pg_catalog.pg_proc as p
    where p.oid in ('public.start_trip(uuid)'::regprocedure, 'public.signal_at_pickup(uuid, uuid)'::regprocedure,
      'public.mark_boarded(uuid, uuid)'::regprocedure, 'private.advance_trip(uuid, timestamptz)'::regprocedure,
      'private.job_advance_trips(timestamptz)'::regprocedure)), true, 'all with an empty search_path');
select is(has_function_privilege(r, f, 'execute'), false, r || ' may not execute ' || f)
from unnest(array['anon', 'authenticated', 'service_role']) as r,
  unnest(array['private.advance_trip(uuid, timestamptz)', 'private.job_advance_trips(timestamptz)']) as f;

-- 2. The trip clock (TR-2, TR-3, TR-4), by p_now: T1 (B1 confirmed) and T2 (no seat; a pending request planted).
insert into public.ride_requests (kind, trip_id, passenger_id, pickup_point, pickup_label, expires_at)
select 'request', t.id, p.user_id, 'SRID=4326;POINT(35.6176 33.9708)', 'Jounieh highway exit',
  t.departure_at - interval '15 minutes'
from public.trips as t, tests.personas as p
where t.id = 'a2800000-0000-4000-8000-000000000002' and p.code = 'U-INV';

select is(private.job_advance_trips((pg_temp.t1()).departure_at - interval '16 minutes'), 0,
  'T−16: nothing moves');
select is((pg_temp.t1()).status::text, 'scheduled', 'T1 is still scheduled at T−16');
select is(private.job_advance_trips((pg_temp.t1()).departure_at - interval '15 minutes'), 1, 'T−15: one trip moves');
select is((pg_temp.t1()).status::text, 'boarding', 'TR-2: T1 (a live seat) boards at T−15');
select is((pg_temp.t1()).boarding_at, (pg_temp.t1()).departure_at - interval '15 minutes', 'boarding_at is p_now');
select is((select status::text from public.trips where id = 'a2800000-0000-4000-8000-000000000002'), 'scheduled',
  'T2 (no seat, two days away) does not move');
select is(private.job_advance_trips((pg_temp.t1()).departure_at - interval '15 minutes'), 0,
  'a second run at the same instant moves nothing');
select is(private.job_advance_trips((pg_temp.t1()).departure_at), 1, 'the departure: T1 moves again');
select is((pg_temp.t1()).status::text, 'in_progress', 'TR-3: the clock starts T1 at its departure');
select is((pg_temp.t1()).started_at, (pg_temp.t1()).departure_at, 'started_at is p_now');
select is((select status::text from public.trips where id = 'a2800000-0000-4000-8000-000000000002'), 'scheduled',
  'T2 still waits');
select is(private.job_trip_tick((select departure_at from public.trips where id = 'a2800000-0000-4000-8000-000000000002')) > 0,
  true, 'the minute tick runs the clock (T2 at its departure)');
select is((select status::text from public.trips where id = 'a2800000-0000-4000-8000-000000000002'), 'lapsed',
  'TR-4: T2, with no seat, lapses at its departure');
select is((select status::text from public.ride_requests
    where trip_id = 'a2800000-0000-4000-8000-000000000002' and passenger_id = pg_temp.uid('U-INV')), 'expired',
  'its pending request expires with it');
select is((select started_at from public.trips where id = 'a2800000-0000-4000-8000-000000000002'), null,
  'a lapsed trip never started');

-- A trip that reaches its departure while scheduled, with a live seat, goes straight to in_progress.
select pg_temp.reset('update public.trips set status = ''scheduled'', started_at = null, boarding_at = null
where id = ''a2800000-0000-4000-8000-000000000001''');
select is(private.job_advance_trips((pg_temp.t1()).departure_at + interval '1 minute'), 1,
  'a scheduled trip past its departure moves once');
select is((pg_temp.t1()).status::text, 'in_progress', 'TR-3 from scheduled');
select is((pg_temp.t1()).boarding_at, null, 'without a boarding_at (it never boarded)');
select pg_temp.reset('update public.trips set status = ''scheduled'', started_at = null where id = ''a2800000-0000-4000-8000-000000000001''');

-- 3. start_trip (TR-3, the driver).
select pg_temp.move_t1(now() + interval '30 minutes');
select matches(pg_temp.run_as('U-DRV', $$select public.start_trip('a2800000-0000-4000-8000-000000000001')$$),
  '^PT409:too_early$', 'T−30: too_early');
select is((pg_temp.detail_as('U-DRV', $$select public.start_trip('a2800000-0000-4000-8000-000000000001')$$)
    ->> 'opens_at')::timestamptz, (pg_temp.t1()).departure_at - interval '15 minutes',
  'its detail.opens_at is the departure − 15 min (03 §1.3)');
select pg_temp.move_t1(now() + interval '10 minutes');
select matches(pg_temp.run_as('U-ACC', $$select public.start_trip('a2800000-0000-4000-8000-000000000001')$$),
  '^PT404:not_found$', 'a passenger cannot start it: not_found');
select matches(pg_temp.run_as('U-REQ', $$select public.start_trip('a2800000-0000-4000-8000-000000000001')$$),
  '^PT404:not_found$', 'nor a stranger');
select is(pg_temp.run_as('U-DRV', $$select public.start_trip('a2800000-0000-4000-8000-000000000001')$$), 'ok',
  'T−10: the driver starts T1');
select is((pg_temp.t1()).status::text, 'in_progress', 'T1 is in progress');
select is((pg_temp.t1()).started_at, now(), 'started_at is the tap');
select is((select count(*)::int from public.notifications
    where user_id = pg_temp.uid('U-ACC') and type = 'trip.started' and ctx ->> 'trip_id' = 'a2800000-0000-4000-8000-000000000001'),
  1, 'U-ACC (a live seat) is told trip.started');
select is((select count(*)::int from public.notifications
    where user_id = pg_temp.uid('U-CXL') and type = 'trip.started'), 0, 'U-CXL (cancelled) is not');
select is(pg_temp.run_as('U-DRV', $$select public.start_trip('a2800000-0000-4000-8000-000000000001')$$), 'ok',
  'a second tap is accepted');
select is((select count(*)::int from public.notifications where type = 'trip.started'), 1, 'and tells nobody again');
select is((pg_temp.t1()).started_at, now(), 'started_at is unchanged');
-- A trip with no live seat cannot be started.
update public.trips set departure_at = now() + interval '5 minutes', window_end_at = now() + interval '3 hours',
  latest_arrival_at = now() + interval '1 hour', planned_arrival_at = now() + interval '40 minutes'
where id = 'a2800000-0000-4000-8000-000000000002';
select matches(pg_temp.run_as('U-DRV', $$select public.start_trip('a2800000-0000-4000-8000-000000000002')$$),
  '^PT409:invalid_state$', 'a lapsed trip: invalid_state');
-- And a scheduled one with no live seat (round 1, medium 1): T2 back to scheduled, 5 minutes away.
select pg_temp.move_t1(now() + interval '1 day'); -- out of T2's way (one driver, no overlap)
select pg_temp.reset('update public.trips set status = ''scheduled'' where id = ''a2800000-0000-4000-8000-000000000002''');
select matches(pg_temp.run_as('U-DRV', $$select public.start_trip('a2800000-0000-4000-8000-000000000002')$$),
  '^PT409:invalid_state$', 'a scheduled trip with no live seat: invalid_state');
select is((select status::text from public.trips where id = 'a2800000-0000-4000-8000-000000000002'), 'scheduled',
  'and it stays scheduled');
select pg_temp.reset('update public.trips set status = ''lapsed'' where id = ''a2800000-0000-4000-8000-000000000002''');

-- 4. signal_at_pickup (« I'm here », 03 §3.11 step 1). T1 back to scheduled, departing in 2 minutes: B1's pickup
-- (promised at the departure + 11 min) is 13 minutes away, so its T−15 has passed.
select pg_temp.reset('update public.trips set status = ''scheduled'', started_at = null where id = ''a2800000-0000-4000-8000-000000000001''');
select pg_temp.move_t1(now() + interval '20 minutes');
select matches(pg_temp.run_as('U-DRV', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000001')$$), '^PT409:too_early$', 'the pickup 31 minutes away: too_early');
select is((pg_temp.detail_as('U-DRV', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000001')$$) ->> 'opens_at')::timestamptz,
  (pg_temp.t1()).departure_at + interval '11 minutes' - interval '15 minutes',
  'its detail.opens_at is B1''s promised pickup − 15 min');
select pg_temp.move_t1(now() + interval '2 minutes');
select matches(pg_temp.run_as('U-ACC', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000001')$$), '^PT404:not_found$', 'the passenger cannot signal it');
select matches(pg_temp.run_as('U-DRV', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000002',
    'c1000000-0000-4000-8000-000000000001')$$), '^PT409:invalid_state$', 'a cancelled seat: invalid_state');
select matches(pg_temp.run_as('U-DRV', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000001',
    null)$$), '^PT400:invalid_input$', 'a client_event_id is required');
select is(pg_temp.run_as('U-DRV', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000001')$$), 'ok', 'the driver signals « I''m here » on B1');
select is((pg_temp.t1()).status::text, 'boarding', 'the scheduled trip past T−15 was advanced first (TR-2)');
select is((pg_temp.b1()).at_pickup_at, now(), 'at_pickup_at is set');
select is((select count(*)::int from public.arrival_events where booking_id = 'a3300000-0000-4000-8000-000000000001'
    and kind = 'at_pickup' and source = 'driver_tap' and client_event_id = 'c1000000-0000-4000-8000-000000000001'
    and actor_id = pg_temp.uid('U-DRV')), 1, 'one at_pickup event, the driver''s tap');
select is((select count(*)::int from public.notifications where user_id = pg_temp.uid('U-ACC') and type = 'driver.at_pickup'),
  1, 'U-ACC is told driver.at_pickup');
select is(pg_temp.run_as('U-DRV', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000001')$$), 'ok', 'a replay is accepted');
select is((select count(*)::int from public.arrival_events where booking_id = 'a3300000-0000-4000-8000-000000000001'
    and client_event_id = 'c1000000-0000-4000-8000-000000000001'), 1, 'and stores nothing more');
select is(pg_temp.run_as('U-DRV', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000002')$$), 'ok', 'a second tap (a new event id) is accepted');
select is((select count(*)::int from public.arrival_events where booking_id = 'a3300000-0000-4000-8000-000000000001'
    and kind = 'at_pickup' and client_event_id is not null), 1,
  'but stores nothing more: one signal per booking (security review, low 1)');
select is((select count(*)::int from public.notifications where user_id = pg_temp.uid('U-ACC') and type = 'driver.at_pickup'),
  1, 'but the passenger is told once');

-- 5. mark_boarded (BK-5, the driver or the passenger).
select matches(pg_temp.run_as('U-CXL', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001')$$), '^PT404:not_found$', 'a co-passenger cannot mark B1');
select matches(pg_temp.run_as('U-ACC', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    null)$$), '^PT400:invalid_input$', 'a client_event_id is required');
select is(pg_temp.run_as('U-ACC', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001')$$), 'ok', 'the passenger marks B1 boarded');
select is((pg_temp.b1()).status::text, 'boarded', 'B1 is boarded');
select is((pg_temp.b1()).boarded_at, now(), 'boarded_at is the tap');
select is((select source from public.arrival_events where booking_id = 'a3300000-0000-4000-8000-000000000001'
    and kind = 'boarded'), 'passenger_tap', 'one boarded event, the passenger''s tap');
select is(pg_temp.run_as('U-DRV', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000002')$$), 'ok', 'the driver''s mark after it is accepted');
select is((select count(*)::int from public.arrival_events where booking_id = 'a3300000-0000-4000-8000-000000000001'
    and kind = 'boarded'), 1, 'and changes nothing (already boarded)');
select matches(pg_temp.run_as('U-DRV', $$select public.signal_at_pickup('a3300000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000009')$$), '^PT409:invalid_state$', '« I''m here » on a boarded seat: invalid_state');
select is(pg_temp.run_as('U-ACC', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001')$$), 'ok', 'a replay of the passenger''s own boarding is accepted');
select is(pg_temp.run_as('U-DRV', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000001')$$), 'ok',
  'an id already stored by another tap on the booking is a replay, not a raw unique violation (round 1, low 2)');
select is((select count(*)::int from public.arrival_events where booking_id = 'a3300000-0000-4000-8000-000000000001'
    and client_event_id is not null), 2, 'still one at_pickup and one boarded event');
select is((pg_temp.t1()).seats_booked, 1::smallint, 'a boarded seat is still a live seat');

-- Too early to board on a boarding trip (round 1, medium 1): T1 10 minutes away boards, B1's pickup is 21 away.
select pg_temp.reset('update public.bookings set status = ''confirmed'', boarded_at = null where id = ''a3300000-0000-4000-8000-000000000001''');
select pg_temp.reset('update public.trips set status = ''scheduled'', boarding_at = null where id = ''a2800000-0000-4000-8000-000000000001''');
select pg_temp.move_t1(now() + interval '10 minutes');
select matches(pg_temp.run_as('U-ACC', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000004')$$), '^PT409:too_early$', 'boarding, but B1''s pickup − 15 min not reached: too_early');
select is((pg_temp.detail_as('U-ACC', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000004')$$) ->> 'opens_at')::timestamptz,
  (pg_temp.t1()).departure_at + interval '11 minutes' - interval '15 minutes', 'its detail.opens_at');

-- Too early to board: T1 an hour away.
select pg_temp.reset('update public.bookings set status = ''confirmed'', boarded_at = null where id = ''a3300000-0000-4000-8000-000000000001''');
select pg_temp.reset('update public.trips set status = ''scheduled'', boarding_at = null where id = ''a2800000-0000-4000-8000-000000000001''');
select pg_temp.move_t1(now() + interval '1 hour');
select matches(pg_temp.run_as('U-ACC', $$select public.mark_boarded('a3300000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000003')$$), '^PT409:invalid_state$', 'a trip not yet boarding: invalid_state');

-- The suspended and the not-onboarded are refused before anything else (03 §1.2).
select matches(pg_temp.run_as('U-SUS', $$select public.start_trip('a2800000-0000-4000-8000-000000000001')$$),
  '^PT403:account_inactive$', 'a suspended member: account_inactive');

select * from finish();
rollback;
