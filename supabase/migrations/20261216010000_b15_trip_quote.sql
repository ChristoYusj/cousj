-- B15 part 3c (design 03 §4.3, 04 §3.3, §9): the database side of the trip-quote Edge Function's publish mode.
-- The function first calls public.begin_trip_quote with the member's own token, so PostgREST checks the token and
-- the caller is auth.uid(): an active member, a known mode, an active campus, a direction, a pin inside the area,
-- and the 30-a-minute limit. It then reads svc.quote_context with the service key: the campus end, the settings
-- the quote needs, the all-campus holidays around the departure and the label of the driver's end. It stores the
-- result through svc.store_route_quote (B15 slice). No coordinate is ever written to a log or an error.

insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
select r.key, r.value::jsonb, r.value_schema::jsonb, 'staff'::public.setting_visibility, true, split_part(r.key, '.', 1),
  'Core', 'settings.' || r.key || '.help'
from (values
  ('route.max_snap_m', '500', '{"type":"integer","unit":"metres","minimum":1}'),
  ('route.min_distance_m', '1000', '{"type":"integer","unit":"metres","minimum":0}'),
  ('route.simplify_tolerance_m', '10', '{"type":"integer","unit":"metres","minimum":0}'),
  -- The OSRM extract's date, set by the data build (04 §3.1); "unset" until the first build.
  ('route.osrm_dataset_version', '"unset"', '{"type":"string"}'),
  ('limits.quotes_per_min', '30', '{"type":"integer","minimum":1}')
) as r (key, value, value_schema);

-- 03 §4.3: the member's own call before a quote. Returns {requested_by}, the caller's id, which the function
-- writes into the quote; nothing else, so a direct call teaches the member nothing. VOLATILE: it counts the limit.
create function public.begin_trip_quote(
  p_mode text,
  p_campus_id uuid,
  p_direction text,
  p_pin_lat double precision,
  p_pin_lng double precision
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_campus public.campuses;
  v_pin extensions.geography;
begin
  -- 1. An active member (03 §1.2).
  perform private.assert_active_member(v_uid);
  -- 2. The mode: publish for now; insert, invite, edit, refine and pin come with their steps (B33, B32, B36, B30,
  -- B27).
  if p_mode is null or p_mode <> 'publish' then
    perform private.invalid_input('mode', 'one_of');
  end if;
  -- 3. An active campus: a closed or missing one is not_found (DL-18).
  select * into v_campus from public.campuses as c where c.id = p_campus_id and c.active;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'campus_id')::text, hint = 'errors.not_found';
  end if;
  -- 4. A direction.
  if p_direction is null or p_direction not in ('to_campus', 'from_campus') then
    perform private.invalid_input('direction', 'one_of');
  end if;
  -- 5. The pin's numbers (NaN is above every number in PostgreSQL, so the range refuses it), rounded to 5
  -- decimals as publish_trip rounds them, then E11.
  if p_pin_lat is null or p_pin_lng is null or not (p_pin_lat between -90 and 90)
    or not (p_pin_lng between -180 and 180) then
    perform private.invalid_input('pin', 'lat_lng');
  end if;
  v_pin := extensions.st_setsrid(extensions.st_makepoint(round(p_pin_lng::numeric, 5)::double precision,
    round(p_pin_lat::numeric, 5)::double precision), 4326)::extensions.geography;
  perform private.check_pin_area(v_pin, v_campus.location);
  -- 6. The limit (03 §4.3). Nothing after this raises.
  perform private.rl_hit('trip_quote', v_uid::text,
    (private.setting('limits.quotes_per_min') #>> '{}')::integer, interval '1 minute');
  return jsonb_build_object('requested_by', v_uid);
end;
$$;
revoke all on function public.begin_trip_quote(text, uuid, text, double precision, double precision)
  from public, anon;
grant execute on function public.begin_trip_quote(text, uuid, text, double precision, double precision)
  to authenticated;
comment on function public.begin_trip_quote(text, uuid, text, double precision, double precision) is
  'B15, 03 §4.3: the trip-quote function''s call with the member''s token: caller, mode, campus, direction, pin, limit.';

-- 03 §4.3: what a publish quote reads, with the service key. The campus end is the campus's own point and short
-- name; the settings are read on every call; the holidays are the all-campus public and USJ days (the ETA model's
-- Sundays, 04 §3.4) from the Beirut day before the departure to two days after; the label of the driver's end is
-- the locality of the nearest active place within 5 km, else the district of the nearest within 20 km, else
-- Lebanon (a member's own label, sent to publish_trip, wins over it).
create function svc.quote_context(
  p_campus_id uuid,
  p_pin_lat double precision,
  p_pin_lng double precision,
  p_departure_at timestamptz
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_campus public.campuses;
  v_pin extensions.geography;
  v_day date;
  v_label text;
begin
  select * into v_campus from public.campuses as c where c.id = p_campus_id and c.active;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'campus_id')::text, hint = 'errors.not_found';
  end if;
  if p_pin_lat is null or p_pin_lng is null or not (p_pin_lat between -90 and 90)
    or not (p_pin_lng between -180 and 180) then
    perform private.invalid_input('pin', 'lat_lng');
  end if;
  if p_departure_at is null or not isfinite(p_departure_at) then
    perform private.invalid_input('departure_at', 'required');
  end if;
  v_pin := extensions.st_setsrid(extensions.st_makepoint(round(p_pin_lng::numeric, 5)::double precision,
    round(p_pin_lat::numeric, 5)::double precision), 4326)::extensions.geography;
  v_day := (p_departure_at at time zone 'Asia/Beirut')::date;

  select pl.locality into v_label from public.places as pl
  where pl.active and pl.campus_id is null and extensions.st_dwithin(pl.location, v_pin, 5000)
  order by extensions.st_distance(pl.location, v_pin), pl.id limit 1;
  if v_label is null then
    select pl.district into v_label from public.places as pl
    where pl.active and pl.campus_id is null and extensions.st_dwithin(pl.location, v_pin, 20000)
    order by extensions.st_distance(pl.location, v_pin), pl.id limit 1;
  end if;

  return jsonb_build_object(
    'campus', jsonb_build_object(
      'point', jsonb_build_array(extensions.st_x(v_campus.location::extensions.geometry),
        extensions.st_y(v_campus.location::extensions.geometry)),
      'label', v_campus.short_name),
    'home_label', coalesce(v_label, 'Lebanon'),
    'settings', jsonb_build_object(
      'tod_factors', private.setting('eta.tod_factors'),
      'slice_s', private.setting('eta.long_leg_slice_s'),
      'dwell_s', private.setting('trip.pickup_dwell_s'),
      'max_snap_m', private.setting('route.max_snap_m'),
      'min_distance_m', private.setting('route.min_distance_m'),
      'simplify_tolerance_m', private.setting('route.simplify_tolerance_m'),
      'dataset_version', private.setting('route.osrm_dataset_version')),
    'holidays', coalesce((
      select jsonb_agg(to_char(d.local_date, 'YYYY-MM-DD') order by d.local_date)
      from (select distinct h.local_date from public.holidays as h
        where h.campus_id is null and h.kind in ('public', 'usj') and h.local_date between v_day - 1 and v_day + 2) as d
    ), '[]'::jsonb));
end;
$$;
revoke all on function svc.quote_context(uuid, double precision, double precision, timestamptz)
  from public, anon, authenticated;
grant execute on function svc.quote_context(uuid, double precision, double precision, timestamptz) to service_role;
comment on function svc.quote_context(uuid, double precision, double precision, timestamptz) is
  'B15, 03 §4.3: what a publish quote reads: the campus end, the settings, the holidays, the driver end''s label.';
