-- B27 (05 M17; 02 §6.2.2, §7.1; 04 E11): the pin picker's two reads, Common spots and Recent. Both are
-- SECURITY DEFINER reads with a fixed set of fields, as list_faculties and get_my_recent_campuses: places are
-- reference rows every member already reads (places_select), and the recent pins are the caller's own rows.

-- 05 M17 Common spots: the active places that can be a point for one active campus, by name. Never a campus gate
-- (a point is never a campus, S0-30; the gate of another campus is not offered, 05 M17 [I]), and only a place inside
-- Lebanon's box and trip.pin_distance_km from that campus's point, as private.check_pin_area (04 E11), so a listed
-- spot never fails the pin check. A null, unknown or closed campus is not_found, as publish_trip (03 §4.2).
-- Account state as list_faculties: every member but a deleting one (03 §1.2).
create function public.list_places(p_campus_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_campus extensions.geography;
  v_area constant jsonb := private.setting('trip.pin_distance_km');
  v_min_m constant double precision := (v_area ->> 'min')::double precision * 1000;
  v_max_m constant double precision := (v_area ->> 'max')::double precision * 1000;
begin
  perform private.assert_not_deleted((select auth.uid()));
  select c.location into v_campus from public.campuses as c where c.id = p_campus_id and c.active;
  if v_campus is null then
    raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'kind', s.kind, 'locality', s.locality,
        'district', s.district, 'point', jsonb_build_object('lat', s.lat, 'lng', s.lng))
      order by s.name, s.id)
    from (
      select p.id, p.name, p.kind, p.locality, p.district,
        extensions.st_y(p.location::extensions.geometry) as lat, extensions.st_x(p.location::extensions.geometry) as lng
      from public.places as p
      where p.active
        and p.kind <> 'campus_gate'
        and extensions.st_dwithin(p.location, v_campus, v_max_m)
        and extensions.st_distance(p.location, v_campus) >= v_min_m) as s
    where s.lng between 35.10 and 36.63 and s.lat between 33.05 and 34.70), '[]'::jsonb);
end;
$$;
revoke all on function public.list_places(uuid) from public, anon, service_role;
grant execute on function public.list_places(uuid) to authenticated;
comment on function public.list_places(uuid) is
  'B27, 05 M17: the active places that can be a point for one active campus (no campus gate), by name.';

-- 05 M17 Recent: at most 3 of the caller's own points, newest first, each with its label and the date last used;
-- derived from the caller's own rows, no stored list, the same pattern as get_my_recent_campuses (02 §7.1): its
-- trips as driver (home_pin) and its requests (pickup_point; an invite's pickup is the driver's choice, not the
-- invitee's), in any status. A point counts once (to the 6th decimal, about 0.1 m), with its latest label. Points
-- nulled by retention (30 days after the trip, 08 §20.7) are gone. B29 (series), B32 (pins) and B37 (series
-- bookings) re-create it with their rows. An active member, as get_my_recent_campuses.
create function public.get_my_recent_pins() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('label', r.label, 'point', jsonb_build_object('lat', r.lat, 'lng', r.lng),
        'last_used_at', r.used_at)
      order by r.used_at desc, r.lat, r.lng)
    from (
      select d.lat, d.lng, d.label, d.used_at
      from (
        select distinct on (round(o.lat::numeric, 6), round(o.lng::numeric, 6)) o.lat, o.lng, o.label, o.used_at
        from (
          select extensions.st_y(t.home_pin::extensions.geometry) as lat,
            extensions.st_x(t.home_pin::extensions.geometry) as lng, t.home_label as label, t.created_at as used_at
          from public.trips as t
          where t.driver_id = v_uid and t.home_pin is not null
          union all
          select extensions.st_y(rr.pickup_point::extensions.geometry), extensions.st_x(rr.pickup_point::extensions.geometry),
            rr.pickup_label, rr.created_at
          from public.ride_requests as rr
          where rr.passenger_id = v_uid and rr.kind = 'request' and rr.pickup_point is not null) as o
        order by round(o.lat::numeric, 6), round(o.lng::numeric, 6), o.used_at desc, o.label) as d
      order by d.used_at desc, d.lat, d.lng
      limit 3) as r), '[]'::jsonb);
end;
$$;
revoke all on function public.get_my_recent_pins() from public, anon, service_role;
grant execute on function public.get_my_recent_pins() to authenticated;
comment on function public.get_my_recent_pins() is
  'B27, 05 M17: up to 3 of the caller''s own points (its trips and its requests for now), newest first.';
