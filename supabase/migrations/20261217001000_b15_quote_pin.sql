-- B15 pin mode (design 03 §4.3 `pin`, 04 §3.3.1, §3.3.6, 05 M17, 08 V-8): the database side of the trip-quote
-- Edge Function's pin check, for the pin picker. public.begin_trip_quote takes the mode `pin` beside `publish`, with
-- the same checks (an active member, an active campus, a direction, the pin's numbers and E11, the 30-a-minute
-- limit). svc.pin_context gives the function, with the service key, the campus end, the label of the pin's area (the
-- rule quote_context uses), route.max_snap_m and up to three nearby curated places for the pin hint. Nothing is
-- stored and the answer never holds another member's pin. No coordinate is ever written to a log or an error.

insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
values ('pin.nearby_places_radius_m', '1500', '{"type":"integer","unit":"metres","minimum":1,"maximum":20000}',
  'staff', true, 'pin', 'Core', 'settings.pin.nearby_places_radius_m.help');

-- 03 §4.3: the member's own call before a quote or a pin check. Unchanged but for step 2, which now takes `pin`.
create or replace function public.begin_trip_quote(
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
  -- 2. The mode: publish and pin (05 M17's check); insert, invite, edit and refine come with their steps (B33, B32,
  -- B36, B30).
  if p_mode is null or p_mode not in ('publish', 'pin') then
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
  -- 6. The limit (03 §4.3), shared by both modes. Nothing after this raises.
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
  'B15, 03 §4.3: the trip-quote function''s call with the member''s token: caller, mode (publish or pin), campus, '
  'direction, pin, limit.';

-- 04 §3.3.6: what a pin check reads, with the service key. The places are active landmarks, highway exits and
-- meeting points (never a campus gate) within pin.nearby_places_radius_m of the pin and themselves inside
-- trip.pin_distance_km (1–100 km) of the chosen campus, nearest first, at most 3, the distance rounded to 50 m. The
-- label is quote_context's: the locality of the nearest active place within 5 km, else the district of the nearest
-- within 20 km, else Lebanon.
create function svc.pin_context(
  p_campus_id uuid,
  p_pin_lat double precision,
  p_pin_lng double precision
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_campus public.campuses;
  v_pin extensions.geography;
  v_label text;
  v_area constant jsonb := private.setting('trip.pin_distance_km');
  v_radius constant double precision := (private.setting('pin.nearby_places_radius_m') #>> '{}')::double precision;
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
  v_pin := extensions.st_setsrid(extensions.st_makepoint(round(p_pin_lng::numeric, 5)::double precision,
    round(p_pin_lat::numeric, 5)::double precision), 4326)::extensions.geography;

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
    'place_label', coalesce(v_label, 'Lebanon'),
    'settings', jsonb_build_object('max_snap_m', private.setting('route.max_snap_m')),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object(
          'place_id', n.id,
          'name', n.name,
          'point', jsonb_build_array(extensions.st_x(n.location::extensions.geometry),
            extensions.st_y(n.location::extensions.geometry)),
          'distance_m', (round(n.d / 50) * 50)::integer)
        order by n.d, n.id)
      from (
        select pl.id, pl.name, pl.location, extensions.st_distance(pl.location, v_pin) as d
        from public.places as pl
        where pl.active and pl.kind in ('landmark', 'highway_exit', 'meeting_point')
          and extensions.st_dwithin(pl.location, v_pin, v_radius)
          and extensions.st_distance(pl.location, v_campus.location)
            between (v_area ->> 'min')::double precision * 1000 and (v_area ->> 'max')::double precision * 1000
        order by d, pl.id
        limit 3
      ) as n
    ), '[]'::jsonb));
end;
$$;
revoke all on function svc.pin_context(uuid, double precision, double precision) from public, anon, authenticated;
grant execute on function svc.pin_context(uuid, double precision, double precision) to service_role;
comment on function svc.pin_context(uuid, double precision, double precision) is
  'B15, 03 §4.3, 04 §3.3.6: what a pin check reads: the campus end, the area''s label, route.max_snap_m and up to '
  'three nearby curated places.';
