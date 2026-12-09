-- B15 part 4a, the route cache (design 02 §6.2.4; 04 §3.3.5, PV-3; 03 §1.3; 08 §20.7): private.route_cache,
-- svc.store_route (the trip-quote Edge Function's write) and svc.read_route (its read). Who may execute what is
-- the generated matrix (supabase/tests/rpc/, rls/); this file proves the table's shape and checks, the store's
-- shape checks, that a pinned row is never overwritten, and that a read touches last_used_at. Fictitious corners
-- only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(60);
set local search_path = "$user", public, extensions;

-- Runs one statement, as a persona when p_code is given: 'ok', or the SQLSTATE, the message and the detail's
-- field/rule. The raw detail is kept in cousj_test.detail (to prove no coordinate is echoed).
create function pg_temp.run(p_sql text, p_code text default null) returns text
language plpgsql
as $$
declare
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    if p_code is not null then
      perform tests.authenticate_as(p_code);
    end if;
    execute p_sql;
    perform pg_catalog.set_config('role', 'postgres', true);
    perform pg_catalog.set_config('request.jwt.claims', '', true);
    return 'ok';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
  end;
  perform pg_catalog.set_config('cousj_test.detail', coalesce(v_detail, ''), true);
  return v_state || ' ' || v_message || case when v_detail like '{%'
    then coalesce(' ' || (v_detail::jsonb ->> 'field') || '/' || (v_detail::jsonb ->> 'rule'), '') else '' end;
end;
$$;

-- A valid route from the Kaslik corner to CST's reference point, with p_over merged in and p_drop removed.
create function pg_temp.route(p_key text default repeat('a', 64), p_over jsonb default '{}', p_drop text[] default '{}')
returns jsonb
language sql immutable as $$
  select (jsonb_build_object('key', p_key,
    'route_line', jsonb_build_object('type', 'LineString',
      'coordinates', jsonb_build_array(jsonb_build_array(35.6267, 33.9817), jsonb_build_array(35.5635, 33.8654))),
    'distance_m', 20300, 'duration_s', 1320,
    'legs', jsonb_build_array(jsonb_build_object('distance_m', 20300, 'duration_s', 1320))) || p_over) - p_drop
$$;

-- svc.store_route as the service (the trip-quote Edge Function's key).
create function pg_temp.store(p_route jsonb) returns text
language sql as $$
  select pg_temp.run(format('select svc.store_route(%L::jsonb)', p_route::text), 'svc')
$$;

-- svc.store_route's answer, as the service.
create function pg_temp.stored(p_route jsonb) returns jsonb
language plpgsql as $$
declare
  v jsonb;
begin
  perform tests.authenticate_as('svc');
  v := svc.store_route(p_route);
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- svc.read_route's answer, as the service.
create function pg_temp.read(p_key text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
begin
  perform tests.authenticate_as('svc');
  v := svc.read_route(p_key);
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- An owner insert of a valid row with one column set to a raw SQL value: 'ok' or the SQLSTATE.
create function pg_temp.raw(p_column text, p_value text) returns text
language sql as $$
  select split_part(pg_temp.run(format(
    'insert into private.route_cache (key, route_line, distance_m, duration_s, legs, source) values (%s, %s, %s, %s, %s, %s)',
    case p_column when 'key' then p_value else quote_literal(repeat('9', 64)) end,
    $l$st_geogfromtext('LINESTRING(35.6267 33.9817, 35.5635 33.8654)')$l$,
    case p_column when 'distance_m' then p_value else '20300' end,
    case p_column when 'duration_s' then p_value else '1320' end,
    case p_column when 'legs' then p_value else $g$'[{"distance_m": 20300, "duration_s": 1320}]'::jsonb$g$ end,
    case p_column when 'source' then p_value else $o$'osrm'$o$ end)), ' ', 1)
$$;

-- 1. The table: 02 §6.2.4's columns, key, defaults and checks.
select has_table('private', 'route_cache', 'private.route_cache exists (02 §6.2.4)');
select columns_are('private', 'route_cache', array['key', 'route_line', 'distance_m', 'duration_s', 'legs', 'source',
  'pinned', 'computed_at', 'last_used_at'], 'route_cache has the columns of 02 §6.2.4');
select col_is_pk('private', 'route_cache', 'key', 'the key is the primary key');
select col_type_is('private', 'route_cache', 'route_line', 'extensions', 'geography(LineString,4326)',
  'route_line is a geography LineString in WGS 84');
select col_default_is('private', 'route_cache', 'pinned', 'false', 'a route is not pinned by default');
select col_default_is('private', 'route_cache', 'computed_at', 'now()', 'computed_at defaults to now()');
select col_default_is('private', 'route_cache', 'last_used_at', 'now()', 'last_used_at defaults to now()');
select is((select relrowsecurity from pg_class where oid = 'private.route_cache'::regclass), true, 'RLS is on');
select is((select count(*)::int from pg_policies where schemaname = 'private' and tablename = 'route_cache'), 0,
  'no policy: no client reads it (02 §6.2.4)');
select is(pg_temp.raw('key', $$repeat('A', 64)$$), '23514', 'a key that is not 64 lower-case hex digits is refused');
select is(pg_temp.raw('key', $$repeat('a', 63)$$), '23514', 'a 63-digit key is refused');
select is(pg_temp.raw('distance_m', '0'), '23514', 'a distance of 0 is refused (> 0)');
select is(pg_temp.raw('duration_s', '-1'), '23514', 'a negative duration is refused (> 0)');
select is(pg_temp.raw('source', $$'mapbox'$$), '23514',
  'a traffic-provider result is never stored: source is osrm or seed (02 §6.2.4, 04 PV-3)');
select is(pg_temp.raw('legs', $$'{}'::jsonb$$), '23514', 'legs is a JSON array');
select is(pg_temp.raw('source', $$'seed'$$), 'ok', 'a seed row is taken from the owner (the demo seed)');

-- 2. svc.store_route stores a valid route, as osrm and unpinned; the same key replaces it.
select is(pg_temp.stored(pg_temp.route()), jsonb_build_object('key', repeat('a', 64), 'stored', true),
  'a valid route is stored: {key, stored: true}');
select is((select row(source, pinned, distance_m, duration_s, legs, st_npoints(route_line::geometry))::text
  from private.route_cache where key = repeat('a', 64)),
  row('osrm', false, 20300, 1320, '[{"distance_m": 20300, "duration_s": 1320}]'::jsonb, 2)::text,
  'it is stored as osrm, unpinned, with its legs and its line');
update private.route_cache set computed_at = now() - interval '3 days', last_used_at = now() - interval '3 days'
where key = repeat('a', 64);
select is(pg_temp.store(pg_temp.route(p_over => '{"duration_s": 1400, "legs": [{"distance_m": 20300, "duration_s": 1400}]}')),
  'ok', 'the same key again is taken');
select is((select row(duration_s, computed_at = now(), last_used_at = now())::text from private.route_cache
  where key = repeat('a', 64)), row(1400, true, true)::text, 'it replaces the route and stamps both times');
select is((select count(*)::int from private.route_cache where key = repeat('a', 64)), 1, 'one row per key');

-- 3. Its shape checks: invalid_input with {field, rule}, before any write (03 §1.3).
select is(pg_temp.store('[]'::jsonb), 'PT400 invalid_input route/object', 'an array is refused');
select is(pg_temp.store(null), 'PT400 invalid_input route/object', 'null is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"source": "seed"}')), 'PT400 invalid_input source/unknown_key',
  'the service cannot name the source: its rows are osrm');
select is(pg_temp.store(pg_temp.route(p_over => '{"pinned": true}')), 'PT400 invalid_input pinned/unknown_key',
  'the service cannot pin a row (only the seed does)');
select is(pg_temp.store(pg_temp.route(p_over => '{"traffic_duration_s": 1500}')),
  'PT400 invalid_input traffic_duration_s/unknown_key', 'a traffic value is refused, never dropped (04 PV-3)');
select is(pg_temp.store(pg_temp.route(repeat('A', 64))), 'PT400 invalid_input key/sha256_hex',
  'an upper-case key is refused');
select is(pg_temp.store(pg_temp.route(repeat('a', 65))), 'PT400 invalid_input key/sha256_hex', 'a 65-digit key is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"key": 1}')), 'PT400 invalid_input key/sha256_hex',
  'a key that is not a string is refused');
select is(pg_temp.store(pg_temp.route(p_drop => '{key}')), 'PT400 invalid_input key/sha256_hex', 'a missing key is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"distance_m": 0}')),
  'PT400 invalid_input distance_m/positive_integer', 'a distance of 0 is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"distance_m": 1.5}')),
  'PT400 invalid_input distance_m/positive_integer', 'a fractional distance is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"distance_m": "20300"}')),
  'PT400 invalid_input distance_m/positive_integer', 'a distance written as text is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"duration_s": 1000000000}')),
  'PT400 invalid_input duration_s/positive_integer', 'a duration of 10^9 s is refused (below 10^9)');
select is(pg_temp.store(pg_temp.route(p_drop => '{duration_s}')),
  'PT400 invalid_input duration_s/positive_integer', 'a missing duration is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"legs": []}')), 'PT400 invalid_input legs/legs', 'no leg is refused');
select is(pg_temp.store(pg_temp.route(p_over => jsonb_build_object('legs',
  (select jsonb_agg(jsonb_build_object('distance_m', 400, 'duration_s', 26)) from generate_series(1, 51))))),
  'PT400 invalid_input legs/legs', '51 legs are refused (at most 50)');
select is(pg_temp.store(pg_temp.route(p_over => '{"legs": [{"distance_m": 20300, "duration_s": 1320, "speed": 15}]}')),
  'PT400 invalid_input legs/legs', 'a leg with another key is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"legs": [{"distance_m": -1, "duration_s": 1320}]}')),
  'PT400 invalid_input legs/legs', 'a negative leg is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"legs": [20300]}')), 'PT400 invalid_input legs/legs',
  'a leg that is not an object is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"legs": [{"distance_m": 0, "duration_s": 0}, {"distance_m": 20300, "duration_s": 1320}]}')),
  'ok', 'a leg of 0 m and 0 s is taken (two stops at one corner)');
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "Point", "coordinates": [35.6267, 33.9817]}}')),
  'PT400 invalid_input route_line/linestring', 'a point is refused as a route line');
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "LineString", "coordinates": [[35.6267, 33.9817]]}}')),
  'PT400 invalid_input route_line/linestring', 'a line of one point is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "LineString", "coordinates": [[35.6267, 33.9817], [190.5, 33.8654]]}}')),
  'PT400 invalid_input route_line/linestring', 'a longitude out of range is refused');
select ok(current_setting('cousj_test.detail') !~ '[0-9]{2}\.[0-9]',
  'the refusal names the field and the rule, never a coordinate (08 §20.7)');
select is(pg_temp.store(pg_temp.route(p_drop => '{route_line}')), 'PT400 invalid_input route_line/linestring',
  'a missing route line is refused');
-- Review round 1 (RC-1): PostGIS's GeoJSON reader turns a coordinate that is not a number into one (null and
-- "abc" become 0, true 1, "35.6" 35.6), and it honours a crs member; each is refused before the line is read.
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "LineString", "coordinates": [[null, 33.9817], [35.5635, 33.8654]]}}')),
  'PT400 invalid_input route_line/linestring', 'a null coordinate is refused (JSON.stringify writes NaN as null)');
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "LineString", "coordinates": [[true, 33.9817], [35.5635, 33.8654]]}}')),
  'PT400 invalid_input route_line/linestring', 'a boolean coordinate is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "LineString", "coordinates": [["abc", 33.9817], [35.5635, 33.8654]]}}')),
  'PT400 invalid_input route_line/linestring', 'a coordinate that is a text is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "LineString", "coordinates": [["35.6267", "33.9817"], ["35.5635", "33.8654"]]}}')),
  'PT400 invalid_input route_line/linestring', 'a number written as a text is refused');
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "LineString", "crs": {"type": "name", "properties": {"name": "EPSG:3857"}}, "coordinates": [[35.6267, 33.9817], [35.5635, 33.8654]]}}')),
  'PT400 invalid_input route_line/linestring', 'a crs member is refused (the line is WGS 84 only)');
select is(pg_temp.store(pg_temp.route(p_over => '{"route_line": {"type": "LineString", "bbox": [35.5635, 33.8654, 35.6267, 33.9817], "coordinates": [[35.6267, 33.9817], [35.5635, 33.8654]]}}')),
  'PT400 invalid_input route_line/linestring', 'a member other than type and coordinates is refused');

-- 4. A pinned row (the demo seed's place ↔ campus routes, 04 §3.3.5) is never overwritten.
insert into private.route_cache (key, route_line, distance_m, duration_s, legs, source, pinned)
values (repeat('b', 64), st_geogfromtext('LINESTRING(35.6267 33.9817, 35.5635 33.8654)'), 21000, 1500,
  '[{"distance_m": 21000, "duration_s": 1500}]', 'seed', true);
select is(pg_temp.stored(pg_temp.route(repeat('b', 64))), jsonb_build_object('key', repeat('b', 64), 'stored', false),
  'a pinned key answers {stored: false}');
select is((select row(source, pinned, distance_m, duration_s)::text from private.route_cache where key = repeat('b', 64)),
  row('seed', true, 21000, 1500)::text, 'and the pinned row stays as seeded');

-- 5. svc.read_route: the route of a key, as trip-quote reads it; a hit touches last_used_at.
update private.route_cache set last_used_at = now() - interval '10 days' where key = repeat('b', 64);
select is(pg_temp.read(repeat('b', 64)), jsonb_build_object('distance_m', 21000, 'duration_s', 1500,
  'legs', '[{"distance_m": 21000, "duration_s": 1500}]'::jsonb, 'source', 'seed',
  'route_line', jsonb_build_object('type', 'LineString',
    'coordinates', '[[35.6267, 33.9817], [35.5635, 33.8654]]'::jsonb)),
  'a hit returns the distance, the duration, the legs, the source and the line as GeoJSON');
select is((select last_used_at from private.route_cache where key = repeat('b', 64)), now(),
  'a hit touches last_used_at (30 days unused before an unpinned row is purged, 02 §6.2.4)');
select is(pg_temp.read(repeat('c', 64)), null, 'a missing key reads null: trip-quote asks OSRM');
select is(pg_temp.read('not a key'), null, 'a malformed key reads null');
select is(pg_temp.read(null), null, 'a null key reads null');
select is(pg_temp.read(repeat('A', 64)), null, 'an upper-case key reads null (keys are lower-case hex)');

select * from finish();
rollback;
