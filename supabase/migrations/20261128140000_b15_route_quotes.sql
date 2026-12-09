-- B15 slice (design 02 §6.4.2; 03 §1.3, §3.7, §4.2 step 3, §4.3; 04 §3.3; 08 §20.7; BUILD-STEPS B15): the
-- immutable, server-computed route quotes between "look" and "commit". The trip-quote Edge Function (the rest
-- of B15) writes them through svc.store_route_quote; publish_trip (B28 part 2) reads the caller's one through
-- private.check_publish_quote. No client reads or writes the table (RLS on, no policy, no grant). The store
-- takes publish quotes only for now: insert, invite, edit and recompute come with their RPCs (B31, B33, B36),
-- with subject_request_id and subject_passenger_request_id (they name ride_requests and passenger_requests);
-- price_seen_minor comes with X3. The FK to trips comes with the table, B28 having been built first (BUILD-STEPS §0).

create table private.route_quotes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips (id) on delete cascade,
  route_version integer,
  mode text not null constraint route_quotes_mode_chk check (mode in ('publish', 'insert', 'edit', 'invite', 'recompute')),
  requested_by uuid not null,
  inputs_hash text not null constraint route_quotes_inputs_hash_chk check (inputs_hash ~ '^[0-9a-f]{64}$'),
  stops jsonb not null constraint route_quotes_stops_chk check (jsonb_typeof(stops) = 'array'),
  route_line extensions.geography(linestring, 4326) not null,
  distance_m integer not null,
  duration_s integer not null,
  detour_m integer not null,
  detour_s integer not null,
  campus_eta_at timestamptz,
  breaks_promise boolean not null default false,
  late_by_s integer,
  shifts jsonb not null default '[]' constraint route_quotes_shifts_chk check (jsonb_typeof(shifts) = 'array'),
  -- 02 §6.4.2: a traffic-provider result is never stored (Mapbox Product Terms §2.10.1; 04 PV-3, N6).
  provider text not null constraint route_quotes_provider_chk check (provider in ('osrm', 'fallback')),
  base_distance_m integer,
  base_duration_s integer,
  direct_distance_m integer,
  osrm_dataset_version text,
  estimated boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint route_quotes_detour_chk check (detour_m >= 0 and detour_s >= 0),
  -- Decided by Claude (B15): 02's "null for a publish quote" both ways; every other mode is computed on a trip.
  constraint route_quotes_trip_chk check ((mode = 'publish') = (trip_id is null) and (trip_id is null) = (route_version is null)),
  constraint route_quotes_expiry_chk check (expires_at > created_at)
);
create index route_quotes_trip_idx on private.route_quotes (trip_id, created_at desc);
create index route_quotes_reuse_idx on private.route_quotes (requested_by, inputs_hash);
alter table private.route_quotes enable row level security;
revoke all on private.route_quotes from public, anon, authenticated, service_role;
-- 02 §6.4.2: immutable. A delete stays possible (the 1-day purge, a trip's cascade); an update never is.
create trigger route_quotes_immutable before update on private.route_quotes
  for each row execute function private.forbid_update_delete();

-- 03 §1.3: invalid_input with {field, rule}. It never echoes the value (no coordinate in an error, 08 §20.7).
create function private.invalid_input(p_field text, p_rule text) returns void
language plpgsql stable set search_path = ''
as $$
begin
  raise exception using errcode = 'PT400', message = 'invalid_input',
    detail = json_build_object('field', p_field, 'rule', p_rule)::text, hint = 'errors.invalid_input';
end;
$$;
revoke all on function private.invalid_input(text, text) from public, anon, authenticated, service_role;

-- 03 §4.3, 04 §3.3.2 step 9: validates the shape of a quote trip-quote computed and inserts it; the server sets
-- created_at and expires_at (route.quote_ttl). Every key must be one of 02's columns, so a traffic value or a
-- price is refused rather than dropped. Returns {quote_id, expires_at}.
create function svc.store_route_quote(p_quote jsonb) returns jsonb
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

  -- The route line: a GeoJSON LineString (OSRM's geometries=geojson, 04 §3.3.2 step 4) of 2 to 10,000 points.
  begin
    if jsonb_typeof(p_quote -> 'route_line') = 'object' and p_quote #>> '{route_line,type}' = 'LineString' then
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

-- 03 §4.2 step 3, §3.7 step 3: the quote publish_trip applies: the caller's own publish quote (else invalid_input,
-- quote_unknown, the same for a missing quote and another member's), for the same pin (≤ 1 m), campus and
-- direction (else quote_mismatch: 02 keeps no campus or direction column, so both are read from the stops, the
-- campus end at that campus's point), and not expired at p_now (else quote_expired). Returns the row, whose
-- stops, route line, duration_s and base route publish_trip copies (03 §4.2 steps 6 and Effects).
create function private.check_publish_quote(
  p_caller uuid,
  p_quote_id uuid,
  p_campus_id uuid,
  p_direction public.trip_direction,
  p_pin extensions.geography,
  p_now timestamptz default now()
) returns private.route_quotes
language plpgsql stable set search_path = ''
as $$
declare
  v private.route_quotes;
  v_campus extensions.geography;
  v_home jsonb;
  v_end jsonb;
begin
  select q.* into v from private.route_quotes as q
  where q.id = p_quote_id and q.mode = 'publish' and q.requested_by = p_caller;
  if not found or p_caller is null then
    perform private.invalid_input('p_route_quote_id', 'quote_unknown');
  end if;
  select c.location into v_campus from public.campuses as c where c.id = p_campus_id;
  v_home := v.stops -> (case when p_direction = 'to_campus' then 0 else -1 end) -> 'point';
  v_end := v.stops -> (case when p_direction = 'to_campus' then -1 else 0 end) -> 'point';
  -- Fails closed (B15 round 2): st_distance of an empty geography is null, so a null distance is no match.
  if v_campus is null or p_pin is null or p_direction is null
    or extensions.st_isempty(p_pin::extensions.geometry) or extensions.st_isempty(v_campus::extensions.geometry)
    or coalesce(extensions.st_distance(p_pin, extensions.st_setsrid(extensions.st_makepoint((v_home ->> 0)::float8,
      (v_home ->> 1)::float8), 4326)::extensions.geography), 'Infinity') > 1
    or coalesce(extensions.st_distance(v_campus, extensions.st_setsrid(extensions.st_makepoint((v_end ->> 0)::float8,
      (v_end ->> 1)::float8), 4326)::extensions.geography), 'Infinity') > 1 then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;
  if p_now is null or p_now >= v.expires_at then
    raise exception using errcode = 'PT409', message = 'quote_expired',
      detail = json_build_object('field', 'p_route_quote_id')::text, hint = 'errors.quote_expired';
  end if;
  return v;
end;
$$;
revoke all on function private.check_publish_quote(uuid, uuid, uuid, public.trip_direction, extensions.geography, timestamptz)
  from public, anon, authenticated, service_role;
