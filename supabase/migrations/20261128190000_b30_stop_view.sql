-- B30 part 1b (design 08 V-9, AC-01; 02 §7.1, DM-6; 03 §4.4; BUILD-STEPS B30, the S0-92 and S0-95 amendments): the
-- pickups and drop-offs a member outside the car sees. private.stop_view gives them in the mode
-- visibility.stops_before_acceptance names (`area` by default, `snapped`, `exact`), and search_trips, re-created
-- here with its checks unchanged, returns them between the trip's two ends. The route line stays whole (S0-100);
-- whether it is cut inside each area is the student's (doc item 19). The departure pin stays exact (08 V-9 as
-- built). No table or column is added.

-- 08 V-9 (S0-92, S0-95): a trip's live pickups and drop-offs (a removed stop is left out), in seq order, as
-- `exact` {kind, point}; `snapped` {kind, point, locality}: the nearest active place within 1 km, else the grid
-- point of 0.0045° latitude by 0.0054° longitude (about 500 m each way), so repeated searches cannot be averaged
-- towards the real point; or `area` {kind, centre, radius_m, count, locality}: stops closer than 200 m are one
-- area (they would overlap even at the 100 m floor), its base the centroid of its points and its spread the
-- farthest of them; the radius is 250 m, or half the gap to the nearest other area's base, never below 100 m, and
-- at least the spread plus 50 m; the centre is the base moved (0.2 + 0.4 u1) × (radius − spread) at the azimuth
-- 2π u2, u1 and u2 read from md5 of the area's smallest stop id, so every point stays inside its circle, never at
-- its centre, and the circle is the same on every call. The locality is that of the nearest active place within
-- 5 km of the centre, else null. Never an owner, a booking, a label, a time, a seq or an id (02 DM-6, 08 V-4).
create function private.stop_view(p_trip_id uuid, p_mode text) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  v_ids uuid[];
  v_pts extensions.geography[];
  v_kinds text[];
  v_n integer;
  v_cl integer[];
  v_old integer;
  v_new integer;
  v_seen integer[] := '{}';
  v_bases extensions.geography[] := '{}';
  v_spread double precision[] := '{}';
  v_count integer[] := '{}';
  v_kind text[] := '{}';
  v_seed text[] := '{}';
  v_base extensions.geography;
  v_s double precision;
  v_cnt integer;
  v_min_id text;
  v_gap double precision;
  v_r double precision;
  v_u1 double precision;
  v_u2 double precision;
  v_centre extensions.geography;
  v_locality text;
  v_place public.places;
  v_out jsonb := '[]';
begin
  if p_mode is null or p_mode not in ('exact', 'snapped', 'area') then
    perform private.invalid_input('mode', 'one_of');
  end if;
  select coalesce(array_agg(s.id order by s.seq, s.id), '{}'), coalesce(array_agg(s.point order by s.seq, s.id), '{}'),
    coalesce(array_agg(s.kind::text order by s.seq, s.id), '{}')
  into v_ids, v_pts, v_kinds
  from public.trip_stops as s
  where s.trip_id = p_trip_id and s.kind in ('pickup', 'dropoff') and s.status <> 'removed' and s.point is not null;
  v_n := cardinality(v_ids);

  if p_mode = 'exact' then
    for i in 1 .. v_n loop
      v_out := v_out || jsonb_build_array(jsonb_build_object('kind', v_kinds[i], 'point', jsonb_build_object(
        'lat', extensions.st_y(v_pts[i]::extensions.geometry), 'lng', extensions.st_x(v_pts[i]::extensions.geometry))));
    end loop;
    return v_out;
  end if;

  if p_mode = 'snapped' then
    for i in 1 .. v_n loop
      select * into v_place from public.places as p
      where p.active and extensions.st_dwithin(p.location, v_pts[i], 1000)
      order by extensions.st_distance(p.location, v_pts[i]), p.id
      limit 1;
      if found then
        v_out := v_out || jsonb_build_array(jsonb_build_object('kind', v_kinds[i], 'point', jsonb_build_object(
          'lat', round(extensions.st_y(v_place.location::extensions.geometry)::numeric, 5),
          'lng', round(extensions.st_x(v_place.location::extensions.geometry)::numeric, 5)), 'locality', v_place.locality));
      else
        v_out := v_out || jsonb_build_array(jsonb_build_object('kind', v_kinds[i], 'point', jsonb_build_object(
          'lat', round(round(extensions.st_y(v_pts[i]::extensions.geometry)::numeric / 0.0045) * 0.0045, 5),
          'lng', round(round(extensions.st_x(v_pts[i]::extensions.geometry)::numeric / 0.0054) * 0.0054, 5)),
          'locality', null::text));
      end if;
    end loop;
    return v_out;
  end if;

  -- `area`: the stops closer than 200 m to one another, chained, are one area.
  v_cl := array(select g from generate_series(1, v_n) as g);
  for i in 1 .. v_n loop
    for j in i + 1 .. v_n loop
      if v_cl[i] <> v_cl[j] and extensions.st_distance(v_pts[i], v_pts[j]) < 200 then
        v_old := v_cl[j];
        v_new := v_cl[i];
        for k in 1 .. v_n loop
          if v_cl[k] = v_old then
            v_cl[k] := v_new;
          end if;
        end loop;
      end if;
    end loop;
  end loop;
  for i in 1 .. v_n loop
    if not (v_cl[i] = any (v_seen)) then
      v_seen := v_seen || v_cl[i];
      select extensions.st_centroid(extensions.st_collect(v_pts[m.n]::extensions.geometry))::extensions.geography,
        min(v_ids[m.n]::text), count(*)::integer
      into v_base, v_min_id, v_cnt
      from generate_series(1, v_n) as m (n) where v_cl[m.n] = v_cl[i];
      select max(extensions.st_distance(v_base, v_pts[m.n])) into v_s
      from generate_series(1, v_n) as m (n) where v_cl[m.n] = v_cl[i];
      v_bases := v_bases || v_base;
      v_spread := v_spread || coalesce(v_s, 0);
      v_count := v_count || v_cnt;
      v_kind := v_kind || v_kinds[i];
      v_seed := v_seed || v_min_id;
    end if;
  end loop;
  for c in 1 .. coalesce(cardinality(v_bases), 0) loop
    v_gap := null;
    for d in 1 .. cardinality(v_bases) loop
      if d <> c then
        v_gap := least(coalesce(v_gap, 'infinity'::double precision), extensions.st_distance(v_bases[c], v_bases[d]));
      end if;
    end loop;
    v_r := case when v_gap is null then 250 else least(250, greatest(100, v_gap / 2)) end;
    v_r := greatest(v_r, v_spread[c] + 50);
    v_u1 := ('x' || lpad(substr(md5(v_seed[c]), 1, 8), 16, '0'))::bit(64)::bigint / 4294967296.0;
    v_u2 := ('x' || lpad(substr(md5(v_seed[c]), 9, 8), 16, '0'))::bit(64)::bigint / 4294967296.0;
    v_centre := extensions.st_project(v_bases[c], (0.2 + 0.4 * v_u1) * (v_r - v_spread[c]), 2 * pi() * v_u2);
    v_locality := null;
    select p.locality into v_locality from public.places as p
    where p.active and extensions.st_dwithin(p.location, v_centre, 5000)
    order by extensions.st_distance(p.location, v_centre), p.id
    limit 1;
    v_out := v_out || jsonb_build_array(jsonb_build_object('kind', v_kind[c],
      'centre', jsonb_build_object('lat', round(extensions.st_y(v_centre::extensions.geometry)::numeric, 5),
        'lng', round(extensions.st_x(v_centre::extensions.geometry)::numeric, 5)),
      'radius_m', round(v_r)::integer, 'count', v_count[c], 'locality', v_locality));
  end loop;
  return v_out;
end;
$$;
revoke all on function private.stop_view(uuid, text) from public, anon, authenticated, service_role;

-- 03 §4.4, 04 §2.2, 02 §7.1: as B30 part 1a wrote it, the checks and the filters unchanged; the stops are now
-- the start (exact, S0-100), the pickups or drop-offs through private.stop_view, and the campus. The rows are
-- chosen and ordered first and their JSON built after, so stop_view runs for the returned rows only.
create or replace function public.search_trips(
  p_direction text,
  p_campus_id uuid,
  p_pin_lat double precision,
  p_pin_lng double precision,
  p_local_date date,
  p_local_time time,
  p_limit integer default 20
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_campus public.campuses;
  v_direction public.trip_direction;
  v_to boolean;
  v_lat double precision;
  v_lng double precision;
  v_pin extensions.geography;
  v_start time;
  v_end time;
  v_needed timestamptz;
  v_latest timestamptz;
  v_limit integer;
  v_window_s integer;
  v_expiry_min integer;
  v_radius_m integer;
  v_blocked uuid[];
  v_stops_mode text;
begin
  -- 1. An active member (03 §1.2).
  perform private.assert_active_member(v_uid);
  -- 2. An active campus: a closed or missing one is not_found (03 DL-18, §4.4).
  select * into v_campus from public.campuses as c where c.id = p_campus_id and c.active;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'campus_id')::text, hint = 'errors.not_found';
  end if;
  -- 3. A direction.
  if p_direction is null or p_direction not in ('to_campus', 'from_campus') then
    perform private.invalid_input('direction', 'one_of');
  end if;
  v_direction := p_direction::public.trip_direction;
  v_to := v_direction = 'to_campus';
  -- 4. The pin's numbers, rounded to 5 decimals (about 1 m) before the point is built (02 §1.2, 04 §1.1).
  if p_pin_lat is null or p_pin_lng is null or not (p_pin_lat between -90 and 90)
    or not (p_pin_lng between -180 and 180) then
    perform private.invalid_input('pin', 'lat_lng');
  end if;
  v_lat := round(p_pin_lat::numeric, 5)::double precision;
  v_lng := round(p_pin_lng::numeric, 5)::double precision;
  v_pin := extensions.st_setsrid(extensions.st_makepoint(v_lng, v_lat), 4326)::extensions.geography;
  -- 5. E11: inside Lebanon and 1–100 km from the chosen campus's own point.
  perform private.check_pin_area(v_pin, v_campus.location);
  -- 6. The day and the time, the time inside the local window (DL-6).
  if p_local_date is null then
    perform private.invalid_input('local_date', 'required');
  end if;
  if p_local_time is null then
    perform private.invalid_input('local_time', 'required');
  end if;
  v_start := (private.setting('trip.local_time_window') ->> 'start')::time;
  v_end := (private.setting('trip.local_time_window') ->> 'end')::time;
  if p_local_time < v_start or date_trunc('minute', p_local_time::interval)::time > v_end then
    perform private.invalid_input('local_time', 'local_time_window');
  end if;
  -- 7. E4 on the day first (round 2), so a date outside the timestamp range is never built into an instant: a
  -- day before yesterday is past, a day after the horizon's own Beirut day plus one past the horizon.
  v_latest := private.publish_horizon_end(v_now);
  if p_local_date < (v_now at time zone 'Asia/Beirut')::date - 1 then
    raise exception using errcode = 'PT400', message = 'horizon_exceeded',
      detail = json_build_object('field', 'local_date', 'rule', 'past')::text, hint = 'errors.horizon_exceeded';
  end if;
  if p_local_date > (v_latest at time zone 'Asia/Beirut')::date + 1 then
    raise exception using errcode = 'PT400', message = 'horizon_exceeded',
      detail = json_build_object('field', 'local_date', 'rule', 'horizon',
        'days', (private.setting('trip.publish_horizon') #>> '{}')::integer, 'latest', v_latest)::text,
      hint = 'errors.horizon_exceeded';
  end if;
  -- The needed instant: the Beirut wall clock, never the session's zone (03 §1.5).
  v_needed := (p_local_date + p_local_time) at time zone 'Asia/Beirut';
  -- 8. E4 on the instant: inside [now, the publish horizon].
  if v_needed < v_now then
    raise exception using errcode = 'PT400', message = 'horizon_exceeded',
      detail = json_build_object('field', 'local_date', 'rule', 'past')::text, hint = 'errors.horizon_exceeded';
  end if;
  if v_needed > v_latest then
    raise exception using errcode = 'PT400', message = 'horizon_exceeded',
      detail = json_build_object('field', 'local_date', 'rule', 'horizon',
        'days', (private.setting('trip.publish_horizon') #>> '{}')::integer, 'latest', v_latest)::text,
      hint = 'errors.horizon_exceeded';
  end if;
  -- 9. The V-1 cap: 1 to 20 rows, 20 by default, and never above match.max_results.
  v_limit := coalesce(p_limit, 20);
  if v_limit not between 1 and 20 then
    perform private.invalid_input('limit', '1_to_20');
  end if;
  v_limit := least(v_limit, (private.setting('match.max_results') #>> '{}')::integer);
  -- 10. The two limits of 08 §14.2. Nothing after this raises.
  perform private.rl_hit('search_trips', v_uid::text,
    (private.setting('limits.search_per_10min') #>> '{}')::integer, interval '10 minutes');
  perform private.rl_hit('search_trips', v_uid::text,
    (private.setting('limits.search_per_day') #>> '{}')::integer, interval '1 day');

  v_window_s := 60 * (private.setting('match.time_window_min') #>> '{}')::integer;
  v_expiry_min := (private.setting('request.expiry_before_departure') #>> '{}')::integer;
  v_radius_m := (private.setting('match.corridor_radius_m') #>> '{}')::integer;
  v_blocked := private.block_set(v_uid);
  v_stops_mode := private.setting('visibility.stops_before_acceptance') #>> '{}';
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'trip_id', m.id,
        'route_version', m.route_version,
        'direction', m.direction,
        'campus_id', m.campus_id,
        'departure_at', m.departure_at,
        'latest_arrival_at', m.latest_arrival_at,
        'seats_left', m.seats_total - m.seats_booked,
        'home_label', m.home_label,
        'route', extensions.st_asencodedpolyline(m.route_line::extensions.geometry, 5),
        'driver', jsonb_build_object('first_name', d.first_name, 'last_name', d.last_name,
          'verified', private.is_verified(m.driver_id)),
        'est_detour_s', m.est_detour_s,
        'time_delta_s', m.dt_s::integer,
        'route_fraction', round(m.fraction::numeric, 4),
        'est_pickup_eta_at', case when v_to and m.route_duration_s is not null
          then m.departure_at + make_interval(secs => round(m.fraction * m.route_duration_s)) end,
        -- The start exact (S0-100) and the campus's public point; between them the pickups or drop-offs in the
        -- visibility mode (08 V-9); never an owner or a stop's times.
        'stops', coalesce((
            select jsonb_agg(jsonb_build_object('seq', s.seq, 'kind', s.kind, 'label', s.label,
              'point', case when s.point is not null then jsonb_build_object(
                'lat', extensions.st_y(s.point::extensions.geometry),
                'lng', extensions.st_x(s.point::extensions.geometry)) end))
            from public.trip_stops as s
            where s.trip_id = m.id and s.kind = 'origin' and s.status <> 'removed'), '[]')
          || private.stop_view(m.id, v_stops_mode)
          || coalesce((
            select jsonb_agg(jsonb_build_object('seq', s.seq, 'kind', s.kind, 'label', s.label,
              'point', case when s.point is not null then jsonb_build_object(
                'lat', extensions.st_y(s.point::extensions.geometry),
                'lng', extensions.st_x(s.point::extensions.geometry)) end))
            from public.trip_stops as s
            where s.trip_id = m.id and s.kind = 'destination' and s.status <> 'removed'), '[]')
      ) order by m.est_detour_s, abs(m.dt_s), m.departure_at, m.id)
    from (
      select t.id, t.route_version, t.direction, t.campus_id, t.departure_at, t.latest_arrival_at, t.seats_total,
        t.seats_booked, t.home_label, t.route_line, t.driver_id, t.route_duration_s, e.est_detour_s, e.dt_s, e.fraction
      from public.trips as t
      cross join lateral (select
          round(2 * extensions.st_distance(t.route_line, v_pin) * 1.4 / 8.33)::integer as est_detour_s,
          extract(epoch from (case when v_to then t.latest_arrival_at else t.departure_at end) - v_needed) as dt_s,
          extensions.st_linelocatepoint(t.route_line::extensions.geometry, v_pin::extensions.geometry) as fraction
        ) as e
      -- E1 published and requestable; E2 the campus and the direction; E3 the time fit (the departure bound is
      -- redundant, so trips_search_idx serves it: a promise is 60 s to 3 h after its departure, the table's CHECK);
      -- E5 a free seat; E6 a route; E7 the corridor (GiST); E8 not mine, not blocked either way, the driver active.
      where t.status = 'scheduled'
        and t.departure_at > v_now + make_interval(mins => v_expiry_min)
        and t.campus_id = v_campus.id and t.direction = v_direction
        and t.departure_at between v_needed - make_interval(secs => v_window_s + case when v_to then 10800 else 0 end)
          and v_needed + make_interval(secs => v_window_s)
        and abs(extract(epoch from (case when v_to then t.latest_arrival_at else t.departure_at end) - v_needed))
          <= v_window_s
        and t.seats_booked < t.seats_total
        and t.route_line is not null
        and extensions.st_dwithin(t.route_line, v_pin, v_radius_m)
        and t.driver_id <> v_uid
        and not (t.driver_id = any (v_blocked))
        and private.is_active_member(t.driver_id)
      order by e.est_detour_s, abs(e.dt_s), t.departure_at, t.id
      limit v_limit) as m
    join public.profiles as d on d.id = m.driver_id), '[]');
end;
$$;
revoke all on function public.search_trips(text, uuid, double precision, double precision, date, time, integer)
  from public, anon, service_role;
grant execute on function public.search_trips(text, uuid, double precision, double precision, date, time, integer)
  to authenticated;
comment on function public.search_trips(text, uuid, double precision, double precision, date, time, integer) is
  'B30, 03 §4.4: the trips to or from one campus a passenger can ask to join, ranked, at most 20, no driver id; the pickups and drop-offs as visibility.stops_before_acceptance says.';
