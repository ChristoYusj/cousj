-- B32 part 1d (design 05 M17 Recent; 02 §6.4.1, §7.1; 08 §20.7): the pin picker's Recent list counts the caller's
-- own request pins too. B27's get_my_recent_pins (20261215220000_b27_places_pins.sql) read its trips' home_pin and its
-- requests' pickup_point, and left the pin table to B32. A request pin is a point the member chose, in any status
-- (open, matched, cancelled or expired), so it joins the same union with its pin_label and its creation date, under the
-- same rules: a point counts once (6th decimal) with its latest label, newest first, at most 3. Retention needs no
-- new rule: the 7-day deletion of passenger_requests (02 §6.4.1) removes the row, and with it the point. Nothing else
-- changes: same name, signature, grants and caller check (an active member), and still only the caller's own rows
-- (passenger_id = the caller). The body is main's, plus the third arm of the union. Part 3's invite pins are not
-- here (an invite's point is the driver's choice, not the invitee's).
create or replace function public.get_my_recent_pins() returns jsonb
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
          where rr.passenger_id = v_uid and rr.kind = 'request' and rr.pickup_point is not null
          union all
          select extensions.st_y(pr.pin::extensions.geometry), extensions.st_x(pr.pin::extensions.geometry),
            pr.pin_label, pr.created_at
          from public.passenger_requests as pr
          where pr.passenger_id = v_uid) as o
        order by round(o.lat::numeric, 6), round(o.lng::numeric, 6), o.used_at desc, o.label) as d
      order by d.used_at desc, d.lat, d.lng
      limit 3) as r), '[]'::jsonb);
end;
$$;
revoke all on function public.get_my_recent_pins() from public, anon, service_role;
grant execute on function public.get_my_recent_pins() to authenticated;
comment on function public.get_my_recent_pins() is
  'B27, B32, 05 M17: up to 3 of the caller''s own points (its trips, its requests and its request pins), newest first.';
