-- B38a, get_trip and get_home return trips.driver_started_at (design 02 §7.1; 03 TR-3, T-START-1; S0-58; decided by
-- the main thread, Thu 17 Dec 2026): the driver's own Start trip tap, null until it, so the app can show « Ride
-- hasn't started yet » and the four-minute pickup range. get_trip carries it for the driver and a booked passenger
-- and not for a requester (a pending request is not a seat); get_home carries it on next_occurrence, for the driver
-- and for a passenger's held seat. The value is the column, never the clock's started_at. Fictitious people only;
-- everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(16);
set local search_path = "$user", public, extensions;
-- The fixtures are moved by hand below (as the owner), past the transition triggers; the reads need none of them.
set local session_replication_role = replica;

-- Runs get_trip as a persona: {"ok": result} or {state, message}. The call is rolled back.
create function pg_temp.trip(p_code text, p_trip text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute format('select public.get_trip(%s)', p_trip) into v;
    raise exception using errcode = 'P0099', message = 'rollback', detail = jsonb_build_object('ok', v)::text;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
      v := jsonb_build_object('state', v_state, 'message', v_message);
  end;
  return v;
end;
$$;

create function pg_temp.t1(p_code text) returns jsonb
language sql as $$
  select pg_temp.trip(p_code, '''a2800000-0000-4000-8000-000000000001''') -> 'ok'
$$;

-- Runs get_home as a persona and returns its next_occurrence (or the error object); the call is rolled back.
create function pg_temp.next_occ(p_code text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    v := public.get_home();
    raise exception using errcode = 'P0099', message = 'rollback', detail = jsonb_build_object('ok', v)::text;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := (v_detail::jsonb -> 'ok') -> 'next_occurrence';
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
      v := jsonb_build_object('state', v_state, 'message', v_message);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- 1. Before the driver's tap: the key is there and null, on every page that carries it.
select is((select (v ? 'driver_started_at')::text || ':' || coalesce(v ->> 'driver_started_at', 'null')
    from (select pg_temp.t1('U-DRV') as v) as q), 'true:null', 'the driver''s trip page: driver_started_at, null before the tap');
select is((select (v ? 'driver_started_at')::text || ':' || coalesce(v ->> 'driver_started_at', 'null')
    from (select pg_temp.t1('U-ACC') as v) as q), 'true:null', 'the passenger''s trip page: driver_started_at, null before the tap');
select is((select (v ? 'driver_started_at')::text || ':' || coalesce(v ->> 'driver_started_at', 'null')
    from (select pg_temp.next_occ('U-DRV') as v) as q), 'true:null', 'Home, the driver''s next occurrence: null before the tap');
select is((select (v ? 'driver_started_at')::text || ':' || coalesce(v ->> 'driver_started_at', 'null')
    from (select pg_temp.next_occ('U-ACC') as v) as q), 'true:null', 'Home, the passenger''s next occurrence: null before the tap');

-- 2. The clock starts the trip with no tap (TR-3): started_at is set, driver_started_at stays null.
update public.trips set status = 'in_progress', started_at = now() - interval '5 minutes'
where id = 'a2800000-0000-4000-8000-000000000001';
select is((select coalesce(v ->> 'driver_started_at', 'null') || ':' || (v ->> 'started_at' is not null)::text
    from (select pg_temp.t1('U-ACC') as v) as q), 'null:true', 'a clock start is not the driver''s tap: started_at set, driver_started_at null');

-- 3. The tap: the value is the column, to the second, on all four reads.
update public.trips set driver_started_at = now() - interval '3 minutes' where id = 'a2800000-0000-4000-8000-000000000001';
create temp table ds as select driver_started_at as at from public.trips where id = 'a2800000-0000-4000-8000-000000000001';
select is((select (pg_temp.t1('U-DRV') ->> 'driver_started_at')::timestamptz = ds.at from ds), true, 'the driver''s trip page returns the column');
select is((select (pg_temp.t1('U-ACC') ->> 'driver_started_at')::timestamptz = ds.at from ds), true, 'the passenger''s trip page returns the column');
select is((select (pg_temp.next_occ('U-DRV') ->> 'driver_started_at')::timestamptz = ds.at from ds), true, 'Home returns it for the driver');
select is((select (pg_temp.next_occ('U-ACC') ->> 'driver_started_at')::timestamptz = ds.at from ds), true, 'Home returns it for the passenger');
select is((select pg_temp.next_occ('U-ACC') ->> 'trip_id'), 'a2800000-0000-4000-8000-000000000001',
  'Home''s next occurrence is still T1 (the key was added, no row changed)');

-- 4. A seat in any later status reads it too (a boarded passenger).
update public.bookings set status = 'boarded', at_pickup_at = now() - interval '2 minutes', boarded_at = now() - interval '1 minute'
where id = 'a3300000-0000-4000-8000-000000000001';
select is((select (pg_temp.t1('U-ACC') ->> 'driver_started_at')::timestamptz = ds.at from ds), true, 'a boarded passenger reads it');

-- 5. A requester reads none of it: a pending request is not a seat.
select is((pg_temp.t1('U-REQ') ->> 'relation'), 'requester', 'U-REQ is still a requester of T1');
select ok((select not (pg_temp.t1('U-REQ') ? 'driver_started_at')), 'a requester''s page carries no driver_started_at');

-- 6. Another trip's tap never leaks: T2's value does not appear on T1's page, and the page holds exactly one.
update public.trips set driver_started_at = now() - interval '1 minute' where id = 'a2800000-0000-4000-8000-000000000002';
select is((select jsonb_path_query_array(pg_temp.t1('U-ACC'), '$.**.driver_started_at')), (
    select jsonb_build_array(to_jsonb(ds.at)) from ds),
  'U-ACC''s page holds exactly one driver_started_at: T1''s');
select is((select (pg_temp.next_occ('U-ACC') ->> 'driver_started_at')::timestamptz = ds.at from ds), true,
  'Home still returns T1''s value for the passenger while another trip has its own');

-- 7. The guards are unchanged: a block between passenger and driver is not_found, as before.
insert into public.blocks (blocker_id, blocked_id)
select p.user_id, d.user_id from tests.personas as p, tests.personas as d where p.code = 'U-ACC' and d.code = 'U-DRV';
select is((pg_temp.trip('U-ACC', '''a2800000-0000-4000-8000-000000000001''') #>> '{state}'), 'PT404',
  'a block between the passenger and the driver is still not_found');
select * from finish();
rollback;
