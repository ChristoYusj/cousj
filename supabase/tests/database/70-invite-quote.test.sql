-- B32 part 4 (design 03 §3.7, §4.3, §4.5; 02 §6.4.2; 08 V-3 as amended by S0-96, V-5, V-6, §9.1, AC-01): the invite
-- quote. trip-quote's mode `invite` starts with public.begin_invite_quote (the member's own call: the trip's driver
-- quoting an open pin that matches the trip, or the pin's owner quoting the pending invite on it), reads
-- svc.invite_quote_context, and stores through svc.store_route_quote (its `invite` mode is the next part). Who may
-- call each function is the generated matrix (supabase/tests/rpc); this file proves the rules. Fictitious people and
-- public corners only; everything rolls back.
-- covers: public.begin_invite_quote, public.begin_invite_quote_for_request, svc.invite_quote_context
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(49);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs a statement as a persona (the service when p_code is 'svc'): {"ok": result}, or {state, message, detail}.
-- Always rolled back.
create function pg_temp.call(p_code text, p_sql text) returns jsonb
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
    raise exception using errcode = 'P0099', message = 'rollback', detail = jsonb_build_object('ok', v)::text;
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

-- The same, but kept when it succeeds.
create function pg_temp.run(p_code text, p_sql text) returns jsonb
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
  exception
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

create temp table k (name text primary key, v uuid) on commit drop;
grant all on k to public;
insert into k values ('t1', 'a2800000-0000-4000-8000-000000000001'), ('r1', 'a3200000-0000-4000-8000-000000000001'),
  ('r2', 'a3200000-0000-4000-8000-000000000002'), ('r3', 'a3200000-0000-4000-8000-000000000003'),
  ('iv1', 'a3100000-0000-4000-8000-000000000002');
create function pg_temp.k(p text) returns uuid language sql stable as $$ select v from k where name = p $$;

create function pg_temp.begin(p_code text, p_trip uuid, p_pin uuid) returns jsonb
language sql as $$
  select pg_temp.call(p_code, format('select public.begin_invite_quote(%L, %L)', p_trip, p_pin))
$$;
create function pg_temp.ctx(p_trip uuid, p_pin uuid) returns jsonb
language sql as $$
  select pg_temp.call('svc', format('select svc.invite_quote_context(%L, %L)', p_trip, p_pin))
$$;

-- IV1, U-DRV's pending invite to U-INV on T1, from R1 (as 58-invites builds it): no point, the area's locality.
insert into public.ride_requests (id, kind, trip_id, passenger_id, driver_id, scope, passenger_request_id, pickup_point,
  pickup_label, status, expires_at)
select 'a3100000-0000-4000-8000-000000000002', 'invite', t.id, p.passenger_id, t.driver_id, 'occurrence', p.id, null,
  coalesce(private.point_area(p.pin) ->> 'locality', '—'), 'pending',
  least(t.departure_at - interval '15 minutes', now() + interval '12 hours', p.expires_at)
from public.trips as t join public.passenger_requests as p on p.id = 'a3200000-0000-4000-8000-000000000001'
where t.id = 'a2800000-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------------------------------------------
-- 1. begin_invite_quote: the driver quoting a matching open pin, the owner quoting the invite on its pin.
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) -> 'ok',
  jsonb_build_object('requested_by', pg_temp.uid('U-DRV'), 'trip_id', pg_temp.k('t1'), 'pin_id', pg_temp.k('r2')),
  'U-DRV quotes R2 on T1: {requested_by, trip_id, pin_id}');
select is(pg_temp.begin('U-INV', pg_temp.k('t1'), pg_temp.k('r1')) -> 'ok',
  jsonb_build_object('requested_by', pg_temp.uid('U-INV'), 'trip_id', pg_temp.k('t1'), 'pin_id', pg_temp.k('r1')),
  'U-INV quotes R1 on T1: it holds IV1 from U-DRV');
select is(pg_temp.begin('U-PIN', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'not_found',
  'U-PIN owns R2 but holds no invite on T1: not_found');
select is(pg_temp.begin('U-ACC', pg_temp.k('t1'), pg_temp.k('r2')) #>> '{detail,field}', 'passenger_request_id',
  'another member: not_found (passenger_request_id)');
select is(pg_temp.begin('U-INV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'not_found',
  'a member who is not the pin''s owner nor the trip''s driver: not_found');
select is(pg_temp.begin('U-DRV', gen_random_uuid(), pg_temp.k('r2')) #>> '{detail,field}', 'passenger_request_id',
  'an unknown trip answers as another member does: no probe of a trip id');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), gen_random_uuid()) #>> '{detail,field}', 'passenger_request_id',
  'an unknown pin: not_found (passenger_request_id)');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r3')) ->> 'message', 'not_found',
  'R3, across U-DRV''s block of U-BLK: not_found');
-- The pin must be one an invite could go to: open, the passenger active and inviting, outside a block either way.
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-PIN'), pg_temp.uid('U-DRV'));
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'not_found', 'a block by the passenger: not_found');
delete from public.blocks where blocker_id = pg_temp.uid('U-PIN');
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '3 days'
where user_id = pg_temp.uid('U-PIN');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'not_found', 'a suspended passenger: not_found');
update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid('U-PIN');
update public.profile_private set accept_invites = false where user_id = pg_temp.uid('U-PIN');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'not_found',
  '"Drivers may invite me" off: not_found (08 §9.1)');
update public.profile_private set accept_invites = true where user_id = pg_temp.uid('U-PIN');
update public.passenger_requests set status = 'cancelled' where id = pg_temp.k('r2');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'not_found', 'a cancelled pin: not_found');
update public.passenger_requests set status = 'open' where id = pg_temp.k('r2');
-- A pin the trip does not match (T-CAMP-5): another campus, another direction, another day, outside the corridor.
update public.passenger_requests set campus_id = (select c.id from public.campuses as c
  where c.id <> (select campus_id from public.trips where id = pg_temp.k('t1')) order by c.code limit 1)
where id = pg_temp.k('r2');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) #>> '{detail,rule}', 'no_match',
  'a pin for another campus: invalid_input no_match');
update public.passenger_requests set campus_id = (select campus_id from public.trips where id = pg_temp.k('t1'))
where id = pg_temp.k('r2');
update public.passenger_requests set pin = 'SRID=4326;POINT(35.7000 34.2000)' where id = pg_temp.k('r2');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) #>> '{detail,rule}', 'no_match',
  'a pin outside the corridor: no_match');
select ok(position('35.7' in (pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')))::text) = 0,
  'and no error echoes a coordinate (08 §20.7)');
update public.passenger_requests set pin = 'SRID=4326;POINT(35.5951 33.9235)' where id = pg_temp.k('r2');
update public.passenger_requests set local_date = local_date + 1, needed_at = needed_at + interval '1 day',
  expires_at = expires_at + interval '1 day' where id = pg_temp.k('r2');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) #>> '{detail,rule}', 'no_match',
  'a pin for another day: no_match');
update public.passenger_requests set local_date = local_date - 1, needed_at = needed_at - interval '1 day',
  expires_at = expires_at - interval '1 day' where id = pg_temp.k('r2');
-- The owner's side: the invite must be pending and not across a block.
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-INV'), pg_temp.uid('U-DRV'));
select is(pg_temp.begin('U-INV', pg_temp.k('t1'), pg_temp.k('r1')) ->> 'message', 'not_found',
  'the owner across its own block of the driver: not_found');
delete from public.blocks where blocker_id = pg_temp.uid('U-INV');
-- A free seat, a scheduled trip.
update public.trips set seats_total = 1 where id = pg_temp.k('t1');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'trip_full', 'a full trip: trip_full (the driver)');
select is(pg_temp.begin('U-INV', pg_temp.k('t1'), pg_temp.k('r1')) ->> 'message', 'seat_unavailable',
  'a full trip: seat_unavailable (the owner, as accept answers)');
update public.trips set seats_total = 3 where id = pg_temp.k('t1');
select is(pg_temp.begin('U-INV', pg_temp.k('t1'), pg_temp.k('r1')) #>> '{ok,trip_id}', pg_temp.k('t1')::text,
  'and quoting resumes once a seat is free');

-- 1b. begin_invite_quote_for_request: the invite's passenger, from the invite's own id (the app has no pin id).
select is(pg_temp.call('U-INV', format('select public.begin_invite_quote_for_request(%L)', pg_temp.k('iv1'))) -> 'ok',
  jsonb_build_object('requested_by', pg_temp.uid('U-INV'), 'trip_id', pg_temp.k('t1'), 'pin_id', pg_temp.k('r1')),
  'U-INV quotes IV1 by its request id: the same answer as begin_invite_quote');
select is(pg_temp.call('U-DRV', format('select public.begin_invite_quote_for_request(%L)', pg_temp.k('iv1'))) #>> '{detail,field}',
  'request_id', 'the inviting driver may not use it: not_found (request_id)');
select is(pg_temp.call('U-ACC', format('select public.begin_invite_quote_for_request(%L)', pg_temp.k('iv1'))) ->> 'message',
  'not_found', 'another member: not_found');
select is(pg_temp.call('U-INV', format('select public.begin_invite_quote_for_request(%L)', gen_random_uuid())) ->> 'message',
  'not_found', 'an unknown request: not_found');
select is(pg_temp.call('U-REQ', format('select public.begin_invite_quote_for_request(%L)',
  'a3100000-0000-4000-8000-000000000001')) ->> 'message', 'not_found', 'a request, not an invite: not_found');
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-DRV'), pg_temp.uid('U-INV'));
select is(pg_temp.call('U-INV', format('select public.begin_invite_quote_for_request(%L)', pg_temp.k('iv1'))) ->> 'message',
  'not_found', 'across a block: not_found');
delete from public.blocks where blocker_id = pg_temp.uid('U-DRV');

-- 2. svc.invite_quote_context: the trip, its live stops, the pin as the new stop with the area's locality as its
-- label (never the passenger's own: S0-96), the context, and the detour bucket.
insert into public.places (name, kind, location, locality, district, active)
values ('Fixture corner, Dbayeh', 'landmark', 'SRID=4326;POINT(35.5990 33.9240)', 'Dbayeh', 'Metn', true);
select is(pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) #>> '{ok,request,id}', pg_temp.k('r2')::text,
  'the context names the pin as the request');
select is(pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) #>> '{ok,request,label}', 'Dbayeh',
  'its label is the pin''s area locality');
select isnt(pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) #>> '{ok,request,label}',
  (select p.pin_label from public.passenger_requests as p where p.id = pg_temp.k('r2')),
  'and not the label the passenger typed');
select is(pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) #> '{ok,request,point}', '[35.5951, 33.9235]'::jsonb,
  'the point is the pin''s own (lng, lat)');
select ok((pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) #> '{ok}') ?& array['trip_id', 'route_version', 'direction',
    'departure_at', 'latest_arrival_at', 'stops', 'campus', 'settings', 'holidays', 'detour_bucket_s'],
  'the context carries the trip, its stops, the campus, the settings and the detour bucket');
select is((pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) #>> '{ok,detour_bucket_s}')::integer,
  (private.setting('match.detour_bucket_s') #>> '{}')::integer, 'the bucket is match.detour_bucket_s');
select is(pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r1')) #>> '{ok,request,id}', pg_temp.k('r1')::text,
  'a pin with a pending invite on the trip reads as well');
update public.passenger_requests set status = 'cancelled' where id = pg_temp.k('r2');
select is(pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'not_found',
  'a pin no longer open with no pending invite: not_found');
update public.passenger_requests set status = 'open' where id = pg_temp.k('r2');
update public.trips set seats_total = 1 where id = pg_temp.k('t1');
select is(pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'seat_unavailable', 'a full trip: seat_unavailable');
update public.trips set seats_total = 3 where id = pg_temp.k('t1');

-- 3. The driver learns nothing of where else the passenger rides (03 §4.5 step 8, 08 V-3, §9.2): a live seat of U-PIN on
-- another trip whose window meets T1's makes R2 the pin's own not_found, as create_invite and the search answer it.
insert into public.trips (id, occurrence_date, driver_id, campus_id, direction, home_pin, home_label,
  departure_at, latest_arrival_at, planned_arrival_at, window_end_at, seats_total, route_line, route_distance_m,
  route_duration_s, route_version)
select 'a2800000-0000-4000-8000-0000000000f1', occurrence_date, pg_temp.uid('U-REQ'), campus_id, 'from_campus', home_pin,
  home_label, departure_at, null, planned_arrival_at, window_end_at, 3, route_line, route_distance_m, route_duration_s, 1
from public.trips where id = pg_temp.k('t1');
insert into public.bookings (trip_id, passenger_id, driver_id, status, pickup_label, window_start_at, window_end_at,
  confirmed_at, edit_seq_seen)
select t.id, pg_temp.uid('U-PIN'), t.driver_id, 'confirmed', 'x', t.departure_at, t.window_end_at, now(), t.edit_seq
from public.trips as t where t.id = 'a2800000-0000-4000-8000-0000000000f1';
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) #>> '{detail,field}', 'passenger_request_id',
  'a pin whose owner holds a live seat that meets the trip''s window: not_found, as create_invite answers');
-- The seat is checked last, in create_invite's order, so it never hides a mismatch (no oracle across the trips).
update public.passenger_requests set campus_id = (select c.id from public.campuses as c
  where c.id <> (select campus_id from public.trips where id = pg_temp.k('t1')) order by c.code limit 1)
where id = pg_temp.k('r2');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) #>> '{detail,rule}', 'no_match',
  'with the seat, a pin of another campus is still no_match, not not_found');
update public.passenger_requests set campus_id = (select campus_id from public.trips where id = pg_temp.k('t1'))
where id = pg_temp.k('r2');
delete from public.bookings where trip_id = 'a2800000-0000-4000-8000-0000000000f1';
-- The same direction on the same Beirut day, on a window that does not meet T1's, is a seat for the same need too.
insert into public.trips (id, occurrence_date, driver_id, campus_id, direction, home_pin, home_label,
  departure_at, latest_arrival_at, planned_arrival_at, window_end_at, seats_total, route_line, route_distance_m,
  route_duration_s, route_version)
select 'a2800000-0000-4000-8000-0000000000f2', occurrence_date, pg_temp.uid('U-REQ'), campus_id, direction, home_pin,
  home_label, departure_at + interval '5 hours', latest_arrival_at + interval '5 hours', planned_arrival_at + interval '5 hours',
  window_end_at + interval '5 hours', 3, route_line, route_distance_m, route_duration_s, 1
from public.trips where id = pg_temp.k('t1');
insert into public.bookings (trip_id, passenger_id, driver_id, status, pickup_label, window_start_at, window_end_at,
  confirmed_at, edit_seq_seen)
select t.id, pg_temp.uid('U-PIN'), t.driver_id, 'confirmed', 'x', t.departure_at, t.window_end_at, now(), t.edit_seq
from public.trips as t where t.id = 'a2800000-0000-4000-8000-0000000000f2';
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) #>> '{detail,field}', 'passenger_request_id',
  'a seat of the same direction on the same day, on a window that does not meet it: not_found too');
delete from public.bookings where trip_id = 'a2800000-0000-4000-8000-0000000000f2';
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) #>> '{ok,pin_id}', pg_temp.k('r2')::text,
  'and quoting resumes when that seat is gone');
update public.passenger_requests set expires_at = now() - interval '1 second' where id = pg_temp.k('r2');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'not_found',
  'a pin past its expiry (the search hides it too): not_found');
update public.passenger_requests set expires_at = needed_at - interval '15 minutes' where id = pg_temp.k('r2');

-- 4. The quote limit (03 §4.3): limits.quotes_per_min a minute, shared with the other quotes. Kept calls count.
update public.app_settings set value = '2'::jsonb where key = 'limits.quotes_per_min';
select is(pg_temp.run('U-DRV', format('select public.begin_invite_quote(%L, %L)', pg_temp.k('t1'), pg_temp.k('r2'))) #>> '{pin_id}',
  pg_temp.k('r2')::text, 'the first quote of a minute');
select is(pg_temp.run('U-DRV', format('select public.begin_invite_quote(%L, %L)', pg_temp.k('t1'), pg_temp.k('r2'))) #>> '{pin_id}',
  pg_temp.k('r2')::text, 'the second');
select is(pg_temp.run('U-DRV', format('select public.begin_invite_quote(%L, %L)', pg_temp.k('t1'), pg_temp.k('r2'))) ->> 'message',
  'rate_limited', 'the third: rate_limited');
update public.app_settings set value = '30'::jsonb where key = 'limits.quotes_per_min';

-- 5. The owner's invite past its expiry has nothing to quote.
update public.ride_requests set expires_at = now() - interval '1 second' where id = pg_temp.k('iv1');
select is(pg_temp.begin('U-INV', pg_temp.k('t1'), pg_temp.k('r1')) ->> 'message', 'not_found',
  'an invite past its expiry: not_found');
update public.ride_requests set expires_at = now() + interval '1 hour' where id = pg_temp.k('iv1');

-- Kept last: a declined invite never goes back to pending.
update public.ride_requests set status = 'declined', decided_at = now() where id = pg_temp.k('iv1');
select is(pg_temp.begin('U-INV', pg_temp.k('t1'), pg_temp.k('r1')) ->> 'message', 'not_found',
  'an invite no longer pending: the owner has nothing to quote (not_found)');
select is(pg_temp.call('U-INV', format('select public.begin_invite_quote_for_request(%L)', pg_temp.k('iv1'))) ->> 'message',
  'not_found', 'and the request-id form says the same');

-- Kept last: a trip never goes back to scheduled.
update public.trips set status = 'boarding' where id = pg_temp.k('t1');
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'invalid_state',
  'a trip that is no longer scheduled: invalid_state');
insert into public.bookings (trip_id, passenger_id, driver_id, status, pickup_label, window_start_at, window_end_at,
  confirmed_at, edit_seq_seen)
select t.id, pg_temp.uid('U-PIN'), t.driver_id, 'confirmed', 'x', t.departure_at, t.window_end_at, now(), t.edit_seq
from public.trips as t where t.id = 'a2800000-0000-4000-8000-0000000000f1';
select is(pg_temp.begin('U-DRV', pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'invalid_state',
  'and with the seat too: invalid_state, not not_found');
select is(pg_temp.ctx(pg_temp.k('t1'), pg_temp.k('r2')) ->> 'message', 'invalid_state', 'and the context says the same');

select * from finish();
rollback;
