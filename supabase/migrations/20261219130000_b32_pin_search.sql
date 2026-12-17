-- B32 part 2 (design 03 §4.4 search_passenger_requests; 04 §2.6; 08 V-3 as amended by S0-96, V-5, V-6, V-9, §9.1,
-- §14.2; 02 §7.1; T-CAMP-5, T-ONB-1): the driver of a scheduled trip finds the open pins along it. Each pin comes as
-- an area (V-9's `area` cell rule, the one private.stop_view applies to stops) with the passenger's name and
-- verified, the needed time and the note; never its point, its label or the passenger's id. The exact point is
-- released only with an accepted invite (part 3, V-4). trip-quote's pin refine (part 4) reads the real points with
-- the service key.

-- 08 §14.2: the two limits of the driver's pin search, staff rows of the core.
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
select r.key, r.value::jsonb, r.value_schema::jsonb, 'staff'::public.setting_visibility, true, split_part(r.key, '.', 1),
  'Core', 'settings.' || r.key || '.help'
from (values
  ('limits.pin_search_per_10min', '30', '{"type":"integer","minimum":1}'),
  ('limits.pin_search_per_day', '200', '{"type":"integer","minimum":1}')
) as r (key, value, value_schema);

-- 08 V-9's `area` rule for one point, as private.stop_view writes it for a stop (the same cells, boxes, edge shift
-- and radii, so a pin and a stop at one place give the same circle): {centre {lat, lng}, radius_m, locality}. The
-- centre is at least 26 m from every point of its cell; the cell depends on the point only.
create function private.point_area(p_point extensions.geography) returns jsonb
language sql stable set search_path = ''
as $$
  with st as (
    select extensions.st_y(p_point::extensions.geometry)::numeric as lat,
      extensions.st_x(p_point::extensions.geometry)::numeric as lng),
  lv as (
    select st.lat, st.lng, exists (
        select 1 from (values (33.80, 34.02, 35.46, 35.66), (34.38, 34.47, 35.78, 35.87),
          (33.53, 33.59, 35.35, 35.41), (33.82, 33.87, 35.87, 35.94)) as b (lat0, lat1, lng0, lng1)
        where (floor(st.lat / 0.0074) + 0.5) * 0.0074 between b.lat0 and b.lat1
          and (floor(st.lng / 0.0090) + 0.5) * 0.0090 between b.lng0 and b.lng1) as busy
    from st),
  sz as (
    select lv.busy, lv.lat, lv.lng,
      case when lv.busy then 0.0037 else 0.0074 end as dp,
      case when lv.busy then 0.0045 else 0.0090 end as dl
    from lv),
  cells as (
    select sz.busy, sz.dp, sz.dl, floor(sz.lat / sz.dp)::bigint as ci, floor(sz.lng / sz.dl)::bigint as cj from sz),
  edges as (
    select cells.*, get_byte(decode(md5(format('%s:%s:%s', case when cells.busy then 'b' else 'q' end, cells.ci,
      cells.cj)), 'hex'), 0) % 4 as e
    from cells),
  areas as (
    select edges.busy,
      round(case edges.e when 0 then (edges.ci + 1) * edges.dp + 0.000235 when 1 then edges.ci * edges.dp - 0.000235
        else (edges.ci + 0.5) * edges.dp end, 6) as lat,
      round(case edges.e when 2 then (edges.cj + 1) * edges.dl + 0.000285 when 3 then edges.cj * edges.dl - 0.000285
        else (edges.cj + 0.5) * edges.dl end, 6) as lng
    from edges),
  pts as (
    select areas.*, extensions.st_setsrid(extensions.st_makepoint(areas.lng::double precision,
      areas.lat::double precision), 4326)::extensions.geography as centre
    from areas)
  select jsonb_build_object('centre', jsonb_build_object('lat', pts.lat, 'lng', pts.lng),
    'radius_m', case when pts.busy then 500 else 1000 end,
    'locality', (select pl.locality from public.places as pl
      where pl.active and extensions.st_dwithin(pl.location, pts.centre, 5000)
      order by extensions.st_distance(pl.location, pts.centre), pl.id limit 1))
  from pts
$$;
revoke all on function private.point_area(extensions.geography) from public, anon, authenticated, service_role;

-- 03 §4.4, 04 §2.6, 08 V-3: the open pins along the caller's own trip, at most match.max_results (≤ 20). The
-- checks: an active member; the trip exists and the caller drives it (else not_found, as an unknown trip: a pin
-- search never reveals someone else's trip); scheduled (else invalid_state); the two limits of 08 §14.2. A trip past
-- its invite cut-off (departure − request.expiry_before_departure, DL-11) has no pin to offer.
create function public.search_passenger_requests(p_trip_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_trip public.trips;
  v_to boolean;
  v_window_s integer;
  v_radius_m integer;
  v_bucket_s integer;
  v_limit integer;
  v_blocked uuid[];
begin
  perform private.assert_active_member(v_uid);
  select * into v_trip from public.trips as t where t.id = p_trip_id;
  if not found or v_trip.driver_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  if v_trip.status <> 'scheduled' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('status', v_trip.status)::text, hint = 'errors.invalid_state';
  end if;
  perform private.rl_hit('search_passenger_requests', v_uid::text,
    (private.setting('limits.pin_search_per_10min') #>> '{}')::integer, interval '10 minutes');
  perform private.rl_hit('search_passenger_requests', v_uid::text,
    (private.setting('limits.pin_search_per_day') #>> '{}')::integer, interval '1 day');
  if v_trip.route_line is null or v_trip.departure_at
      - make_interval(mins => (private.setting('request.expiry_before_departure') #>> '{}')::integer) <= v_now then
    return '[]'::jsonb;
  end if;

  v_to := v_trip.direction = 'to_campus';
  v_window_s := 60 * (private.setting('match.time_window_min') #>> '{}')::integer;
  v_radius_m := (private.setting('match.corridor_radius_m') #>> '{}')::integer;
  v_bucket_s := (private.setting('match.detour_bucket_s') #>> '{}')::integer;
  v_limit := least(20, (private.setting('match.max_results') #>> '{}')::integer);
  v_blocked := private.block_set(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'passenger_request_id', m.id,
        'passenger', jsonb_build_object('first_name', pr.first_name, 'last_name', pr.last_name,
          'verified', private.is_verified(m.passenger_id)),
        'area', private.point_area(m.pin),
        'time_kind', m.time_kind,
        'needed_at', m.needed_at,
        'note', m.note,
        -- The cheap estimate (04 §2.2's formula), in whole buckets of match.detour_bucket_s, the unit 04 §2.6 ranks
        -- by: to the second it would measure the pin's distance from the line to a few metres.
        'est_detour_s', m.bucket * v_bucket_s,
        'time_delta_s', m.dt_s::integer)
      order by m.bucket, abs(m.dt_s), m.created_at, m.id)
    from (
      select p.id, p.passenger_id, p.pin, p.time_kind, p.needed_at, p.note, p.created_at, e.dt_s,
        ceil(e.est_s / v_bucket_s)::integer as bucket
      from public.passenger_requests as p
      cross join lateral (select
          2 * extensions.st_distance(v_trip.route_line, p.pin) * 1.4 / 8.33 as est_s,
          extract(epoch from p.needed_at - (case when v_to then v_trip.latest_arrival_at else v_trip.departure_at end))
            as dt_s) as e
      -- The trip's campus, direction and day (DL-18, T-CAMP-5); open and before its own cut-off; the time fit; the
      -- corridor (GiST); not the caller's own pin; the passenger active, accepting invites (08 §9.1), not blocked
      -- either way (V-5); no pending or accepted request or invite, and no live seat, on this trip.
      where p.status = 'open' and p.expires_at > v_now
        and p.campus_id = v_trip.campus_id and p.direction = v_trip.direction
        and p.local_date = v_trip.occurrence_date
        and abs(e.dt_s) <= v_window_s
        and extensions.st_dwithin(v_trip.route_line, p.pin, v_radius_m)
        and p.passenger_id <> v_uid
        and not (p.passenger_id = any (v_blocked))
        and private.is_active_member(p.passenger_id)
        and exists (select 1 from public.profile_private as pp
                    where pp.user_id = p.passenger_id and pp.accept_invites)
        and not exists (select 1 from public.ride_requests as r
                        where r.trip_id = v_trip.id and r.passenger_id = p.passenger_id
                          and r.status in ('pending', 'accepted'))
        and not exists (select 1 from public.bookings as b
                        where b.trip_id = v_trip.id and b.passenger_id = p.passenger_id
                          and b.status in ('confirmed', 'boarded'))
      order by ceil(e.est_s / v_bucket_s), abs(e.dt_s), p.created_at, p.id
      limit v_limit) as m
    join public.profiles as pr on pr.id = m.passenger_id), '[]'::jsonb);
end;
$$;
revoke all on function public.search_passenger_requests(uuid) from public, anon, service_role;
grant execute on function public.search_passenger_requests(uuid) to authenticated;
comment on function public.search_passenger_requests(uuid) is
  'B32, 03 §4.4, 08 V-3: the open pins along the caller''s scheduled trip, each as an area with the name and verified.';
