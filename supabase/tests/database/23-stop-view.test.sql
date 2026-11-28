-- B30 part 1b, private.stop_view (design 08 V-9, AC-01; 02 §7.1, DM-6; 03 §4.4; BUILD-STEPS B30, the S0-92 and
-- S0-95 amendments): what a member who is not in the car sees of a trip's pickups and drop-offs, under
-- visibility.stops_before_acceptance. `area` (the default): a circle of 250 m around a centre shifted from the real
-- point (seeded by md5 of the stop's id, so the same every time), shrinking to half the gap to a close stop but
-- never below 100 m; stops closer than 200 m merged into one area with a count; a locality from the nearest active
-- place, never the label a passenger typed. `snapped`: the nearest active place within 1 km, else a fixed grid
-- point about 500 m apart. `exact`: the point. Never an owner, a booking, a label or a stop's times. Fictitious
-- people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(33);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- A point p_m metres from p_from at an azimuth in degrees, rounded to 5 decimals as a stored pin is.
create function pg_temp.pt(p_from geography, p_m float8, p_az float8) returns geography
language sql immutable as $$
  select st_setsrid(st_makepoint(round(st_x(g)::numeric, 5)::float8, round(st_y(g)::numeric, 5)::float8), 4326)::geography
  from (select st_project(p_from, p_m, radians(p_az))::geometry as g) as x
$$;

-- The pickups. Trip X: A on T1's line halfway to CST, B 1 km north of it, C 3 km south of A and D 300 m east of C.
-- Trip Y: E 6 km south of A and F 150 m east of E (closer than 200 m: one area), G 400 m south of the Kaslik
-- fixture place and H 220 m east of G (each shrinks to 110 m).
create temp table p (code text primary key, g geography);
insert into p values ('A', 'SRID=4326;POINT(35.59512 33.92353)'::geography), ('K', 'SRID=4326;POINT(35.6267 33.9817)'::geography);
insert into p select 'B', pg_temp.pt(g, 1000, 0) from p where code = 'A';
insert into p select 'C', pg_temp.pt(g, 3000, 180) from p where code = 'A';
insert into p select 'D', pg_temp.pt(g, 300, 90) from p where code = 'C';
insert into p select 'E', pg_temp.pt(g, 6000, 180) from p where code = 'A';
insert into p select 'F', pg_temp.pt(g, 150, 90) from p where code = 'E';
insert into p select 'G', pg_temp.pt(g, 400, 180) from p where code = 'K';
insert into p select 'H', pg_temp.pt(g, 220, 90) from p where code = 'G';
create function pg_temp.g(p_code text) returns geography
language sql stable as $$
  select p.g from p where p.code = p_code
$$;

-- Two trips to CST tomorrow by 08:00 on T1's line, X by U-PIN and Y by U-CXL, each with its two ends and four
-- pickups (seq 1-4) owned by other members, each with a label its passenger typed.
insert into public.trips (id, occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at,
  latest_arrival_at, window_end_at, seats_total, route_line, route_duration_s, route_version)
select v.id::uuid, (now() at time zone 'Asia/Beirut')::date + 1, pg_temp.uid(v.driver), c.id, 'to_campus',
  'SRID=4326;POINT(35.6267 33.9817)', 'Kaslik', ((now() at time zone 'Asia/Beirut')::date + 1 + v.dep) at time zone 'Asia/Beirut',
  ((now() at time zone 'Asia/Beirut')::date + 1 + time '07:55') at time zone 'Asia/Beirut',
  ((now() at time zone 'Asia/Beirut')::date + 1 + time '08:25') at time zone 'Asia/Beirut', 4,
  st_makeline(st_setsrid(st_makepoint(35.6267, 33.9817), 4326), c.location::geometry)::geography, 1320, 1
from (values ('c3100000-0000-4000-8000-000000000001', 'U-PIN', time '07:30'),
             ('c3100000-0000-4000-8000-000000000002', 'U-CXL', time '07:31')) as v (id, driver, dep)
join public.campuses as c on c.code = 'CST';
insert into public.trip_stops (trip_id, seq, kind, owner_id, point, label)
select t.id, 0, 'origin'::public.stop_kind, t.driver_id, t.home_pin, t.home_label from public.trips as t where t.id::text like 'c3100000-%'
union all
select t.id, 5, 'destination', null, c.location, c.short_name
from public.trips as t join public.campuses as c on c.id = t.campus_id where t.id::text like 'c3100000-%'
union all
select s.trip::uuid, s.seq, 'pickup', pg_temp.uid(s.owner), pg_temp.g(s.code), 'Fixture typed label ' || s.code
from (values ('c3100000-0000-4000-8000-000000000001', 1, 'U-REQ', 'A'), ('c3100000-0000-4000-8000-000000000001', 2, 'U-INV', 'B'),
             ('c3100000-0000-4000-8000-000000000001', 3, 'U-UNR', 'C'), ('c3100000-0000-4000-8000-000000000001', 4, 'U-PAST', 'D'),
             ('c3100000-0000-4000-8000-000000000002', 1, 'U-REQ', 'E'), ('c3100000-0000-4000-8000-000000000002', 2, 'U-INV', 'F'),
             ('c3100000-0000-4000-8000-000000000002', 3, 'U-UNR', 'G'), ('c3100000-0000-4000-8000-000000000002', 4, 'U-PAST', 'H'))
  as s (trip, seq, owner, code);

create temp table x as select private.stop_view('c3100000-0000-4000-8000-000000000001', 'area') as v;
create temp table y as select private.stop_view('c3100000-0000-4000-8000-000000000002', 'area') as v;
-- The n-th area of a result (1-based) and its centre as a point.
create function pg_temp.a(p jsonb, p_n int) returns jsonb
language sql immutable as $$
  select p -> (p_n - 1)
$$;
create function pg_temp.c(p jsonb) returns geography
language sql immutable as $$
  select st_setsrid(st_makepoint((p #>> '{centre,lng}')::float8, (p #>> '{centre,lat}')::float8), 4326)::geography
$$;
-- The distance from an area's centre to a pickup's real point, in metres.
create function pg_temp.d(p jsonb, p_code text) returns float8
language sql stable as $$
  select st_distance(pg_temp.c(p), pg_temp.g(p_code))
$$;

-- 1. The function (02 §5.1: owner only, the generated matrix checks the grants).
select is((select p.proconfig from pg_catalog.pg_proc as p where p.oid = 'private.stop_view'::regproc),
  array['search_path=""'], 'stop_view has an empty search_path');
select is(private.stop_view('c3000000-0000-4000-8000-0000000000ff', 'area'), '[]'::jsonb, 'a trip with no pickup: no area');
select throws_ok($$select private.stop_view('c3100000-0000-4000-8000-000000000001', 'hidden')$$, 'PT400', 'invalid_input',
  'an unknown mode is refused');

-- 2. `area` (S0-95): the shape, the radii, each real point inside its circle and off its centre.
select is((select array_agg(k order by k) from jsonb_object_keys((select pg_temp.a(v, 1) from x)) as k),
  array['centre', 'count', 'kind', 'locality', 'radius_m'], 'an area is its kind, centre, radius, count and locality only');
select is((select jsonb_agg(e -> 'radius_m') from jsonb_array_elements((select v from x)) as e), '[250, 250, 150, 150]'::jsonb,
  'A and B 1 km apart keep 250 m; C and D 300 m apart shrink to half the gap, 150 m');
select is((select jsonb_agg(e -> 'count') from jsonb_array_elements((select v from x)) as e), '[1, 1, 1, 1]'::jsonb,
  'four separate areas');
select is((select string_agg(distinct e ->> 'kind', ',') from jsonb_array_elements((select v from x)) as e), 'pickup',
  'each a pickup');
select is((select bool_and(pg_temp.d(pg_temp.a(v, n), code) < (pg_temp.a(v, n) ->> 'radius_m')::float8)
    from x, (values (1, 'A'), (2, 'B'), (3, 'C'), (4, 'D')) as m (n, code)), true, 'each real point is inside its circle');
select is((select bool_and(pg_temp.d(pg_temp.a(v, n), code) > 5)
    from x, (values (1, 'A'), (2, 'B'), (3, 'C'), (4, 'D')) as m (n, code)), true,
  'and never at its centre: every centre is shifted more than 5 m');
select is((select count(*)::int from jsonb_array_elements((select v from x) || (select v from y)) as e, p
    where p.code <> 'K' and st_x(pg_temp.c(e)::geometry) = st_x(p.g::geometry) and st_y(pg_temp.c(e)::geometry) = st_y(p.g::geometry)), 0,
  'no returned centre is a real point');
select is(private.stop_view('c3100000-0000-4000-8000-000000000001', 'area'), (select v from x),
  'the same trip twice gives the same circles (they cannot be averaged out)');
select isnt((select pg_temp.d(pg_temp.a(v, 1), 'A') from x), (select pg_temp.d(pg_temp.a(v, 2), 'B') from x),
  'each stop is shifted its own way (the seed is the stop''s id)');

-- 3. The merge and the floor: E and F, 150 m apart, are one area of 2 holding both; G and H, 220 m apart, 110 m.
select is((select jsonb_agg(e -> 'count') from jsonb_array_elements((select v from y)) as e), '[2, 1, 1]'::jsonb,
  'E and F merge into one area with a count of 2; G and H stay apart');
select is((select row(pg_temp.d(pg_temp.a(v, 1), 'E') < (pg_temp.a(v, 1) ->> 'radius_m')::float8,
    pg_temp.d(pg_temp.a(v, 1), 'F') < (pg_temp.a(v, 1) ->> 'radius_m')::float8)::text from y), '(t,t)',
  'the merged circle holds both real points');
select is((select jsonb_agg(e -> 'radius_m') from jsonb_array_elements((select v from y)) as e), '[250, 110, 110]'::jsonb,
  'the merged area keeps 250 m; G and H shrink to 110 m, never below 100 m');
select is((select bool_and(pg_temp.d(pg_temp.a(v, n), code) < (pg_temp.a(v, n) ->> 'radius_m')::float8
    and pg_temp.d(pg_temp.a(v, n), code) > 5) from y, (values (2, 'G'), (3, 'H')) as m (n, code)), true,
  'G and H are inside their shrunk circles, off centre');
update public.trip_stops set point = pg_temp.pt(pg_temp.g('G'), 150, 90)
where trip_id = 'c3100000-0000-4000-8000-000000000002' and seq = 4;
select is((select jsonb_agg(e -> 'count') from jsonb_array_elements(private.stop_view('c3100000-0000-4000-8000-000000000002', 'area')) as e),
  '[2, 2]'::jsonb, 'H moved to 150 m from G: they merge too');
update public.trip_stops set point = pg_temp.g('H') where trip_id = 'c3100000-0000-4000-8000-000000000002' and seq = 4;

-- 4. The locality: the nearest active place within 5 km of the centre, never the label a passenger typed.
select is((select jsonb_agg(e -> 'locality') from jsonb_array_elements((select v from y)) as e), '[null, "Kaslik", "Kaslik"]'::jsonb,
  'G and H near the Kaslik corner say Kaslik; E and F, 13 km from any active place, no locality');
select is((select pg_temp.a(v, 3) -> 'locality' from x), 'null'::jsonb,
  'C, 4 km from the retired Mkalles meeting point, gets no locality from it (an inactive place is never used)');

-- 5. Nothing else (02 DM-6, 08 V-4): no owner, booking, label or times, in any mode.
select is((select count(*)::int from (values ('area'), ('snapped'), ('exact')) as m (mode),
    lateral (select private.stop_view(t.id, m.mode) as v from public.trips as t where t.id::text like 'c3100000-%') as r
    where r.v::text ~ '(owner|booking|label|eta|promised|leg_|seq|"id")'
      or position('Fixture typed label' in r.v::text) > 0
      or exists (select 1 from tests.personas as pe where pe.user_id is not null and position(pe.user_id::text in r.v::text) > 0)), 0,
  'no mode returns an owner, a booking, a label, a time, a seq or an id');

-- 6. `snapped` (S0-92): the nearest active place within 1 km, else the grid point (0.0045° of latitude, 0.0054°
-- of longitude, about 500 m each way).
create temp table sx as select private.stop_view('c3100000-0000-4000-8000-000000000001', 'snapped') as v;
create temp table sy as select private.stop_view('c3100000-0000-4000-8000-000000000002', 'snapped') as v;
select is((select array_agg(k order by k) from jsonb_object_keys((select pg_temp.a(v, 1) from sx)) as k),
  array['kind', 'locality', 'point'], 'a snapped stop is its kind, point and locality only');
select is((select pg_temp.a(v, 3) from sy), '{"kind": "pickup", "point": {"lat": 33.9817, "lng": 35.6267}, "locality": "Kaslik"}'::jsonb,
  'G, 400 m from the Kaslik corner, snaps to it');
select is((select pg_temp.a(v, 4) -> 'point' from sy), '{"lat": 33.9817, "lng": 35.6267}'::jsonb, 'and so does H');
select is((select pg_temp.a(v, 1) from sx), jsonb_build_object('kind', 'pickup', 'point', jsonb_build_object(
    'lat', round(round(33.92353 / 0.0045) * 0.0045, 5), 'lng', round(round(35.59512 / 0.0054) * 0.0054, 5)), 'locality', null),
  'A, with no active place within 1 km, goes to its grid point, with no locality');
select is((select count(*)::int from jsonb_array_elements((select v from sx) || (select v from sy)) as e, p
    where p.code <> 'K' and (e #>> '{point,lng}')::float8 = st_x(p.g::geometry) and (e #>> '{point,lat}')::float8 = st_y(p.g::geometry)), 0,
  'no snapped point is a real one');
select is(private.stop_view('c3100000-0000-4000-8000-000000000001', 'snapped'), (select v from sx), 'the same twice');

-- 7. `exact`: the real point, its kind, and nothing else.
select is(private.stop_view('c3100000-0000-4000-8000-000000000001', 'exact') -> 0,
  jsonb_build_object('kind', 'pickup', 'point', jsonb_build_object('lat', 33.92353, 'lng', 35.59512)), 'exact: A''s own point');

-- 8. A removed stop is left out; a drop-off is an area like a pickup.
update public.trip_stops set status = 'removed' where trip_id = 'c3100000-0000-4000-8000-000000000001' and seq = 1;
select is(jsonb_array_length(private.stop_view('c3100000-0000-4000-8000-000000000001', 'area')), 3, 'a removed stop is left out');
select is((select jsonb_agg(e -> 'radius_m') from jsonb_array_elements(private.stop_view('c3100000-0000-4000-8000-000000000001', 'area')) as e),
  '[250, 150, 150]'::jsonb, 'and leaves no gap behind: B is alone again');
update public.trip_stops set status = 'pending' where trip_id = 'c3100000-0000-4000-8000-000000000001' and seq = 1;

-- 9. Through search_trips (03 §4.4): U-ACC's search returns X's pickups between its two ends, in the mode the
-- setting names.
create function pg_temp.stops(p_mode text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
begin
  update public.app_settings set value = to_jsonb(p_mode) where key = 'visibility.stops_before_acceptance';
  perform tests.authenticate_as('U-ACC');
  select r.x -> 'stops' into v
  from jsonb_array_elements(public.search_trips('to_campus', (select c.id from public.campuses as c where c.code = 'CST'),
    33.92353, 35.59512, (now() at time zone 'Asia/Beirut')::date + 1, time '08:00')) as r (x)
  where r.x ->> 'trip_id' = 'c3100000-0000-4000-8000-000000000001';
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;
select is((select string_agg(e ->> 'kind', ',' order by o) from jsonb_array_elements(pg_temp.stops('area')) with ordinality as s (e, o)),
  'origin,pickup,pickup,pickup,pickup,destination', 'the start, the four pickups, the campus');
select is((select jsonb_path_query_array(pg_temp.stops('area'), '$[1 to 4]')), (select v from x),
  'the pickups are stop_view''s areas (the default mode)');
select is((select jsonb_path_query_array(pg_temp.stops('snapped'), '$[1 to 4]')), (select v from sx),
  'snapped when the setting says so');
select is((select jsonb_path_query_array(pg_temp.stops('exact'), '$[1 to 4]')),
  private.stop_view('c3100000-0000-4000-8000-000000000001', 'exact'), 'exact when it says so');

select * from finish();
rollback;
