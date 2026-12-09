-- B15 (a fix, after the route quotes of #200): svc.store_route_quote reads the route line only when it has the
-- members type and coordinates alone and every position is two JSON numbers. PostGIS's GeoJSON reader took null
-- and "abc" as 0, true as 1, "35.6" as 35.6, and honoured a crs member; publish_trip copies the quote's line into
-- the trip, so a NaN that trip-quote's JSON.stringify writes as null would have put a point at longitude 0 on a
-- published route. The same check as svc.store_route's (B15 part 4a, review round 1, RC-1). The body is
-- 20261128140000_b15_route_quotes.sql's but for the route line block; the grants and the comment are restated.

-- 03 §4.3, 04 §3.3.2 step 9: validates the shape of a quote trip-quote computed and inserts it; the server sets
-- created_at and expires_at (route.quote_ttl). Every key must be one of 02's columns, so a traffic value or a
-- price is refused rather than dropped. Returns {quote_id, expires_at}.
create or replace function svc.store_route_quote(p_quote jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  c_keys constant text[] := array['mode', 'trip_id', 'route_version', 'requested_by', 'inputs_hash', 'stops',
    'route_line', 'distance_m', 'duration_s', 'detour_m', 'detour_s', 'campus_eta_at', 'breaks_promise', 'late_by_s',
    'shifts', 'provider', 'base_distance_m', 'base_duration_s', 'direct_distance_m', 'osrm_dataset_version',
    'estimated'];
  c_stop_keys constant text[] := array['seq', 'kind', 'point', 'label', 'eta_at', 'promised_at'];
  -- A full ISO-8601 instant with its offset: a date alone, or a time without one, would be read in the session
  -- time zone (03 §1.5; review round 1).
  c_offset constant text :=
    '^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]+)?)?(Z|[+-][0-9]{2}(:?[0-9]{2})?)$';
  v_key text;
  v_stop jsonb;
  v_seq integer := 0;
  v_line extensions.geometry;
  v_campus_eta timestamptz;
  v_row private.route_quotes;
begin
  if p_quote is null or jsonb_typeof(p_quote) <> 'object' then
    perform private.invalid_input('quote', 'object');
  end if;
  select k into v_key from jsonb_object_keys(p_quote) as k where k <> all (c_keys) order by k limit 1;
  if v_key is not null then
    perform private.invalid_input(v_key, 'unknown_key');
  end if;
  if p_quote ->> 'mode' is distinct from 'publish' then
    perform private.invalid_input('mode', 'publish_only');
  end if;
  if coalesce(p_quote ->> 'inputs_hash', '') !~ '^[0-9a-f]{64}$' or jsonb_typeof(p_quote -> 'inputs_hash') <> 'string' then
    perform private.invalid_input('inputs_hash', 'sha256_hex');
  end if;
  if coalesce(p_quote ->> 'requested_by', '') !~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then
    perform private.invalid_input('requested_by', 'uuid');
  end if;
  -- The distances and durations: whole, non-negative and below 10^9; base_* are required for publish (04
  -- §3.3.2 step 6), late_by_s and direct_distance_m only when sent.
  foreach v_key in array array['distance_m', 'duration_s', 'detour_m', 'detour_s', 'base_distance_m', 'base_duration_s',
    'late_by_s', 'direct_distance_m'] loop
    if (v_key in ('late_by_s', 'direct_distance_m') and coalesce(jsonb_typeof(p_quote -> v_key), 'null') = 'null')
      or (jsonb_typeof(p_quote -> v_key) = 'number' and (p_quote ->> v_key) ~ '^[0-9]{1,9}$') then
      continue;
    end if;
    perform private.invalid_input(v_key, 'non_negative_integer');
  end loop;
  if coalesce(p_quote ->> 'provider', '') not in ('osrm', 'fallback') then
    perform private.invalid_input('provider', 'osrm_or_fallback');
  end if;
  foreach v_key in array array['breaks_promise', 'estimated'] loop
    if coalesce(jsonb_typeof(p_quote -> v_key), 'null') not in ('null', 'boolean') then
      perform private.invalid_input(v_key, 'boolean');
    end if;
  end loop;
  if coalesce(jsonb_typeof(p_quote -> 'osrm_dataset_version'), 'null') <> 'null'
    and (jsonb_typeof(p_quote -> 'osrm_dataset_version') <> 'string'
      or (p_quote ->> 'osrm_dataset_version') !~ '^[A-Za-z0-9._:-]{1,64}$') then
    perform private.invalid_input('osrm_dataset_version', 'text_64');
  end if;
  foreach v_key in array array['trip_id', 'route_version'] loop
    if coalesce(jsonb_typeof(p_quote -> v_key), 'null') <> 'null' then
      perform private.invalid_input(v_key, 'publish_has_no_trip');
    end if;
  end loop;
  if coalesce(p_quote -> 'shifts', '[]') <> '[]' then
    perform private.invalid_input('shifts', 'publish_has_no_shifts');
  end if;
  begin
    if coalesce(jsonb_typeof(p_quote -> 'campus_eta_at'), 'null') <> 'null'
      and (jsonb_typeof(p_quote -> 'campus_eta_at') <> 'string' or (p_quote ->> 'campus_eta_at') !~ c_offset) then
      perform private.invalid_input('campus_eta_at', 'timestamp');
    end if;
    v_campus_eta := (p_quote ->> 'campus_eta_at')::timestamptz;
  exception when others then
    perform private.invalid_input('campus_eta_at', 'timestamp');
  end;

  -- 04 §3.3.1: a publish quote is [driver pin, campus] or [campus, driver pin]: origin, then destination.
  if (case when jsonb_typeof(p_quote -> 'stops') = 'array' then jsonb_array_length(p_quote -> 'stops') <> 2 else true end)
    or p_quote #>> '{stops,0,kind}' is distinct from 'origin' or p_quote #>> '{stops,1,kind}' is distinct from 'destination' then
    perform private.invalid_input('stops', 'origin_then_destination');
  end if;
  for v_stop in select s from jsonb_array_elements(p_quote -> 'stops') as s loop
    if jsonb_typeof(v_stop) <> 'object' or exists (select 1 from jsonb_object_keys(v_stop) as k where k <> all (c_stop_keys))
      or v_stop -> 'seq' is distinct from to_jsonb(v_seq) or coalesce(jsonb_typeof(v_stop -> 'promised_at'), 'null') <> 'null' then
      perform private.invalid_input('stops', 'origin_then_destination');
    end if;
    if (case when jsonb_typeof(v_stop -> 'point') is distinct from 'array' then true
      when jsonb_array_length(v_stop -> 'point') <> 2 then true
      when jsonb_typeof(v_stop -> 'point' -> 0) <> 'number' or jsonb_typeof(v_stop -> 'point' -> 1) <> 'number' then true
      else abs((v_stop -> 'point' ->> 0)::numeric) > 180 or abs((v_stop -> 'point' ->> 1)::numeric) > 90 end) then
      perform private.invalid_input('stops', 'lng_lat');
    end if;
    if jsonb_typeof(v_stop -> 'label') is distinct from 'string' or v_stop ->> 'label' = ''
      or not private.is_clean_text(v_stop ->> 'label', 120) then
      perform private.invalid_input('stops', 'label');
    end if;
    begin
      -- An instant with its offset, so nothing depends on the session time zone (03 §1.5).
      if jsonb_typeof(v_stop -> 'eta_at') is distinct from 'string' or (v_stop ->> 'eta_at') !~ c_offset then
        perform private.invalid_input('stops', 'eta_at');
      end if;
      perform (v_stop ->> 'eta_at')::timestamptz;
    exception when others then
      perform private.invalid_input('stops', 'eta_at');
    end;
    v_seq := v_seq + 1;
  end loop;

  -- The route line: a GeoJSON LineString (OSRM's geometries=geojson, 04 §3.3.2 step 4) of 2 to 10,000 points,
  -- with only `type` and `coordinates`, each position two JSON numbers. PostGIS would read null, true or a text
  -- as a number and honour a crs member, so these are refused before it reads the line.
  begin
    if (case when jsonb_typeof(p_quote -> 'route_line') is distinct from 'object' then false
      when (select array_agg(k order by k) from jsonb_object_keys(p_quote -> 'route_line') as k)
        is distinct from array['coordinates', 'type'] then false
      when p_quote #>> '{route_line,type}' is distinct from 'LineString' then false
      when jsonb_typeof(p_quote #> '{route_line,coordinates}') is distinct from 'array' then false
      when jsonb_path_exists(p_quote #> '{route_line,coordinates}',
        'strict $[*] ? (@.type() != "array" || @.size() != 2)') then false
      else not jsonb_path_exists(p_quote #> '{route_line,coordinates}', 'strict $[*][*] ? (@.type() != "number")')
      end) then
      v_line := extensions.st_setsrid(extensions.st_geomfromgeojson((p_quote -> 'route_line')::text), 4326);
    end if;
  exception when others then
    v_line := null;
  end;
  if v_line is null or extensions.st_npoints(v_line) not between 2 and 10000 or extensions.st_ndims(v_line) <> 2
    or abs(extensions.st_xmin(v_line)) > 180 or abs(extensions.st_xmax(v_line)) > 180
    or abs(extensions.st_ymin(v_line)) > 90 or abs(extensions.st_ymax(v_line)) > 90 then
    perform private.invalid_input('route_line', 'linestring');
  end if;

  insert into private.route_quotes (mode, requested_by, inputs_hash, stops, route_line, distance_m, duration_s,
    detour_m, detour_s, campus_eta_at, breaks_promise, late_by_s, provider, base_distance_m, base_duration_s,
    direct_distance_m, osrm_dataset_version, estimated, expires_at)
  values ('publish', (p_quote ->> 'requested_by')::uuid, p_quote ->> 'inputs_hash', p_quote -> 'stops',
    v_line::extensions.geography, (p_quote ->> 'distance_m')::integer, (p_quote ->> 'duration_s')::integer,
    (p_quote ->> 'detour_m')::integer, (p_quote ->> 'detour_s')::integer, v_campus_eta,
    coalesce((p_quote ->> 'breaks_promise')::boolean, false), (p_quote ->> 'late_by_s')::integer, p_quote ->> 'provider',
    (p_quote ->> 'base_distance_m')::integer, (p_quote ->> 'base_duration_s')::integer,
    (p_quote ->> 'direct_distance_m')::integer, p_quote ->> 'osrm_dataset_version',
    coalesce((p_quote ->> 'estimated')::boolean, false),
    now() + make_interval(mins => (private.setting('route.quote_ttl') #>> '{}')::integer))
  returning * into v_row;
  return jsonb_build_object('quote_id', v_row.id, 'expires_at', v_row.expires_at);
end;
$$;
revoke all on function svc.store_route_quote(jsonb) from public, anon, authenticated;
grant execute on function svc.store_route_quote(jsonb) to service_role;
comment on function svc.store_route_quote(jsonb) is
  'B15, 03 §4.3: validates and stores an immutable publish route quote computed by trip-quote; returns its id and expiry.';
