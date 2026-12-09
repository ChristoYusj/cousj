-- B15 part 4a (design 02 §6.2.4; 04 §3.3.5, PV-3; 03 §1.3; 08 §20.7): the route cache. OSRM results keyed by a
-- hash of the profile, the rounded stops, the time bucket and the dataset version (the key reveals no
-- coordinate), so the demo path does not hang on OSRM and a weekly renewal reuses last week's route. The
-- trip-quote Edge Function reads a key through svc.read_route and writes a route through svc.store_route; it
-- calls in as service_role and reaches svc only, so the reader 02 calls "private" is a svc function. The demo
-- seed writes the pinned place <-> campus rows as the owner. No client reads or writes the table (RLS on, no
-- policy, no grant). The 30-day purge of unpinned unused rows comes with private.job_privacy_retention (B43).

create table private.route_cache (
  key text primary key constraint route_cache_key_chk check (key ~ '^[0-9a-f]{64}$'),
  route_line extensions.geography(linestring, 4326) not null,
  distance_m integer not null constraint route_cache_distance_chk check (distance_m > 0),
  duration_s integer not null constraint route_cache_duration_chk check (duration_s > 0),
  legs jsonb not null constraint route_cache_legs_chk check (jsonb_typeof(legs) = 'array'),
  -- 02 §6.2.4: a traffic-provider result is never stored (04 PV-3).
  source text not null constraint route_cache_source_chk check (source in ('osrm', 'seed')),
  pinned boolean not null default false,
  computed_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
alter table private.route_cache enable row level security;
revoke all on private.route_cache from public, anon, authenticated, service_role;

-- 04 §3.3.2: stores one OSRM route under its key; the server sets the source (osrm) and both times. Every key
-- must be one of the four below, so a traffic value, a source or a pin is refused rather than dropped. A
-- pinned row (the seed's) is never overwritten. Returns {key, stored}.
create function svc.store_route(p_route jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  c_keys constant text[] := array['key', 'route_line', 'distance_m', 'duration_s', 'legs'];
  v_key text;
  v_leg jsonb;
  v_line extensions.geometry;
  v_stored boolean;
begin
  if p_route is null or jsonb_typeof(p_route) <> 'object' then
    perform private.invalid_input('route', 'object');
  end if;
  select k into v_key from jsonb_object_keys(p_route) as k where k <> all (c_keys) order by k limit 1;
  if v_key is not null then
    perform private.invalid_input(v_key, 'unknown_key');
  end if;
  if jsonb_typeof(p_route -> 'key') is distinct from 'string' or (p_route ->> 'key') !~ '^[0-9a-f]{64}$' then
    perform private.invalid_input('key', 'sha256_hex');
  end if;
  -- Whole, positive and below 10^9.
  foreach v_key in array array['distance_m', 'duration_s'] loop
    -- CASE, not OR: PostgreSQL does not promise to stop at the first true operand, and the cast must not run
    -- on a value the pattern refused.
    if (case when jsonb_typeof(p_route -> v_key) is distinct from 'number' then true
      when (p_route ->> v_key) !~ '^[0-9]{1,9}$' then true
      else (p_route ->> v_key)::integer = 0 end) then
      perform private.invalid_input(v_key, 'positive_integer');
    end if;
  end loop;
  -- One to 50 legs (a trip has at most 50 stops), each exactly {distance_m, duration_s}, whole and not negative
  -- (two stops at one corner make a leg of 0).
  if jsonb_typeof(p_route -> 'legs') is distinct from 'array'
    or jsonb_array_length(p_route -> 'legs') not between 1 and 50 then
    perform private.invalid_input('legs', 'legs');
  end if;
  for v_leg in select l from jsonb_array_elements(p_route -> 'legs') as l loop
    if (case when jsonb_typeof(v_leg) <> 'object' then true
      when (select array_agg(k order by k) from jsonb_object_keys(v_leg) as k)
        is distinct from array['distance_m', 'duration_s'] then true
      else jsonb_typeof(v_leg -> 'distance_m') <> 'number' or (v_leg ->> 'distance_m') !~ '^[0-9]{1,9}$'
        or jsonb_typeof(v_leg -> 'duration_s') <> 'number' or (v_leg ->> 'duration_s') !~ '^[0-9]{1,9}$' end) then
      perform private.invalid_input('legs', 'legs');
    end if;
  end loop;
  -- The route line: a GeoJSON LineString (OSRM's geometries=geojson, 04 §3.3.2 step 4) of 2 to 10,000 points,
  -- with only `type` and `coordinates`, each position two JSON numbers. PostGIS would read null, true or a text
  -- as a number and honour a crs member, so these are refused before it reads the line (review round 1, RC-1).
  begin
    if (case when jsonb_typeof(p_route -> 'route_line') is distinct from 'object' then false
      when (select array_agg(k order by k) from jsonb_object_keys(p_route -> 'route_line') as k)
        is distinct from array['coordinates', 'type'] then false
      when p_route #>> '{route_line,type}' is distinct from 'LineString' then false
      when jsonb_typeof(p_route #> '{route_line,coordinates}') is distinct from 'array' then false
      when jsonb_path_exists(p_route #> '{route_line,coordinates}',
        'strict $[*] ? (@.type() != "array" || @.size() != 2)') then false
      else not jsonb_path_exists(p_route #> '{route_line,coordinates}', 'strict $[*][*] ? (@.type() != "number")')
      end) then
      v_line := extensions.st_setsrid(extensions.st_geomfromgeojson((p_route -> 'route_line')::text), 4326);
    end if;
  exception when others then
    v_line := null;
  end;
  if v_line is null or extensions.st_npoints(v_line) not between 2 and 10000 or extensions.st_ndims(v_line) <> 2
    or abs(extensions.st_xmin(v_line)) > 180 or abs(extensions.st_xmax(v_line)) > 180
    or abs(extensions.st_ymin(v_line)) > 90 or abs(extensions.st_ymax(v_line)) > 90 then
    perform private.invalid_input('route_line', 'linestring');
  end if;

  insert into private.route_cache as c (key, route_line, distance_m, duration_s, legs, source)
  values (p_route ->> 'key', v_line::extensions.geography, (p_route ->> 'distance_m')::integer,
    (p_route ->> 'duration_s')::integer, p_route -> 'legs', 'osrm')
  on conflict (key) do update set route_line = excluded.route_line, distance_m = excluded.distance_m,
    duration_s = excluded.duration_s, legs = excluded.legs, source = 'osrm', computed_at = now(),
    last_used_at = now()
    where not c.pinned
  returning true into v_stored;
  return jsonb_build_object('key', p_route ->> 'key', 'stored', coalesce(v_stored, false));
end;
$$;
revoke all on function svc.store_route(jsonb) from public, anon, authenticated;
grant execute on function svc.store_route(jsonb) to service_role;
comment on function svc.store_route(jsonb) is
  'B15, 02 §6.2.4: validates and caches one OSRM route under its key; never overwrites a pinned row; returns {key, stored}.';

-- 04 §3.3.5: the cached route of a key, or null (a miss, or not a key): trip-quote then asks OSRM. A hit
-- touches last_used_at, which keeps an unpinned row from the 30-day purge.
create function svc.read_route(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_row private.route_cache;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  update private.route_cache set last_used_at = now() where key = p_key returning * into v_row;
  if not found then
    return null;
  end if;
  return jsonb_build_object('distance_m', v_row.distance_m, 'duration_s', v_row.duration_s, 'legs', v_row.legs,
    'source', v_row.source, 'route_line', extensions.st_asgeojson(v_row.route_line)::jsonb);
end;
$$;
revoke all on function svc.read_route(text) from public, anon, authenticated;
grant execute on function svc.read_route(text) to service_role;
comment on function svc.read_route(text) is
  'B15, 04 §3.3.5: the cached route of a key, or null; a hit touches last_used_at.';
