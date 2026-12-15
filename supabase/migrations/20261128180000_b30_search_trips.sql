-- B30 part 1a (design 02 §7.1, §12.1; 03 §1.2, §1.3, §1.5, §4.4; 04 §2.2, §2.4, §9, E1–E8, E11; 08 V-1, V-2,
-- V-5, V-6, V-9, §14.2; BUILD-STEPS B30): the search and the "Where to?" recent campuses. search_trips runs its
-- checks in order (the first failure wins), the SQL prefilter E1–E8 and E11 (E9 joins with B31, E10 with B33,
-- BUILD-STEPS §0) and the cheap ranking, at most 20 rows (V-1), under two rate limits. A row carries no driver
-- id and only the trip's two ends: the pickups and drop-offs join as areas in part 1b (private.stop_view, 08
-- V-9, S0-95). get_my_recent_campuses reads the caller's own trips as driver; B29, B31, B32 and B37 re-create
-- it with their rows. The pin rule of 04 E11 is one owner-only helper; publish_trip keeps its own copy, since
-- re-creating publish_trip here would copy its whole body (decisions log).

-- 04 §9, 08 §14.2, V-9 (S0-95, S0-100): the settings this step reads, staff rows of the core. The V-1 cap holds
-- in the schema: match.max_results is never above 20. The start pin stays exact until part 1b can give it
-- another mode (only `exact` is accepted until then).
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
select r.key, r.value::jsonb, r.value_schema::jsonb, 'staff'::public.setting_visibility, true, split_part(r.key, '.', 1),
  'Core', 'settings.' || r.key || '.help'
from (values
  ('match.detour_bucket_s', '120', '{"type":"integer","unit":"seconds","minimum":1}'),
  ('match.max_results', '20', '{"type":"integer","minimum":1,"maximum":20}'),
  ('limits.search_per_10min', '60', '{"type":"integer","minimum":1}'),
  ('limits.search_per_day', '400', '{"type":"integer","minimum":1}'),
  ('visibility.stops_before_acceptance', '"area"', '{"type":"string","enum":["exact","snapped","area"]}'),
  ('visibility.departure_pin_before_acceptance', '"exact"', '{"type":"string","enum":["exact"]}')
) as r (key, value, value_schema);

-- 04 E11, §1.4: the pin is inside Lebanon's bounding box (35.10,33.05 → 36.63,34.70) and trip.pin_distance_km
-- (1–100 km) from the campus's point, else pin_out_of_area with the rule only, never a coordinate (03 §1.3).
-- publish_trip's step 4 rule, as one helper.
create function private.check_pin_area(p_pin extensions.geography, p_campus extensions.geography) returns void
language plpgsql stable set search_path = ''
as $$
declare
  v_lng constant double precision := extensions.st_x(p_pin::extensions.geometry);
  v_lat constant double precision := extensions.st_y(p_pin::extensions.geometry);
  v_area constant jsonb := private.setting('trip.pin_distance_km');
  v_km constant double precision := extensions.st_distance(p_pin, p_campus) / 1000;
begin
  if v_lng is null or v_lat is null or not (v_lng between 35.10 and 36.63 and v_lat between 33.05 and 34.70) then
    raise exception using errcode = 'PT400', message = 'pin_out_of_area',
      detail = json_build_object('field', 'pin', 'rule', 'outside_lebanon')::text, hint = 'errors.pin_out_of_area';
  end if;
  if v_km is null or v_km < (v_area ->> 'min')::double precision or v_km > (v_area ->> 'max')::double precision then
    raise exception using errcode = 'PT400', message = 'pin_out_of_area',
      detail = json_build_object('field', 'pin',
        'rule', case when v_km > (v_area ->> 'max')::double precision then 'too_far' else 'too_close' end)::text,
      hint = 'errors.pin_out_of_area';
  end if;
end;
$$;
revoke all on function private.check_pin_area(extensions.geography, extensions.geography)
  from public, anon, authenticated, service_role;

-- 03 §4.4, 04 §2.2, 02 §7.1: the trips a passenger can ask to join, to or from one campus, ranked by the cheap
-- detour estimate, then |Δt|, the departure and the id. The time is the Beirut wall clock (03 §1.5): arrive-by
-- to the campus, leave-at from it. No error detail echoes a coordinate (08 §20.7).
create function public.search_trips(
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
  return coalesce((
    select jsonb_agg(m.v order by m.est_detour_s, abs(m.dt_s), m.departure_at, m.id)
    from (
      select t.id, t.departure_at, e.est_detour_s, e.dt_s, jsonb_build_object(
          'trip_id', t.id,
          'route_version', t.route_version,
          'direction', t.direction,
          'campus_id', t.campus_id,
          'departure_at', t.departure_at,
          'latest_arrival_at', t.latest_arrival_at,
          'seats_left', t.seats_total - t.seats_booked,
          'home_label', t.home_label,
          'route', extensions.st_asencodedpolyline(t.route_line::extensions.geometry, 5),
          'driver', jsonb_build_object('first_name', d.first_name, 'last_name', d.last_name,
            'verified', private.is_verified(t.driver_id)),
          'est_detour_s', e.est_detour_s,
          'time_delta_s', e.dt_s::integer,
          'route_fraction', round(e.fraction::numeric, 4),
          'est_pickup_eta_at', case when v_to and t.route_duration_s is not null
            then t.departure_at + make_interval(secs => round(e.fraction * t.route_duration_s)) end,
          -- The two ends only (the start exact, S0-100; the campus is public); never an owner or a stop's times.
          'stops', coalesce((
            select jsonb_agg(jsonb_build_object('seq', s.seq, 'kind', s.kind, 'label', s.label,
              'point', case when s.point is not null then jsonb_build_object(
                'lat', extensions.st_y(s.point::extensions.geometry),
                'lng', extensions.st_x(s.point::extensions.geometry)) end) order by s.seq)
            from public.trip_stops as s
            where s.trip_id = t.id and s.kind in ('origin', 'destination') and s.status <> 'removed'), '[]')
        ) as v
      from public.trips as t
      join public.profiles as d on d.id = t.driver_id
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
      limit v_limit) as m), '[]');
end;
$$;
revoke all on function public.search_trips(text, uuid, double precision, double precision, date, time, integer)
  from public, anon, service_role;
grant execute on function public.search_trips(text, uuid, double precision, double precision, date, time, integer)
  to authenticated;
comment on function public.search_trips(text, uuid, double precision, double precision, date, time, integer) is
  'B30, 03 §4.4: the trips to or from one campus a passenger can ask to join, ranked, at most 20, no driver id.';

-- 02 §7.1 (S0-31): up to 3 active campuses the caller chose, newest first, from the caller's own rows (its trips
-- as driver, in any status, until B29, B31, B32 and B37 add theirs). A tie (one insert) falls to the campus
-- order, then the id.
create function public.get_my_recent_campuses() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('campus_id', r.id, 'last_chosen_at', r.last_chosen_at)
      order by r.last_chosen_at desc, r.sort, r.id)
    from (
      select c.id, c.sort, max(t.created_at) as last_chosen_at
      from public.trips as t
      join public.campuses as c on c.id = t.campus_id and c.active
      where t.driver_id = v_uid
      group by c.id, c.sort
      order by max(t.created_at) desc, c.sort, c.id
      limit 3) as r), '[]');
end;
$$;
revoke all on function public.get_my_recent_campuses() from public, anon, service_role;
grant execute on function public.get_my_recent_campuses() to authenticated;
comment on function public.get_my_recent_campuses() is
  'B30, 02 §7.1: up to 3 active campuses the caller chose (its own trips for now), newest first.';
