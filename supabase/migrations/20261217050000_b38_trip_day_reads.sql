-- B38, the trip day's two reads (03 §4.7 get_navigation_stops; 05 M37, M40; 04 §4.4.2; 02 §6.3.4, §6.4.5, §6.8.1;
-- decided by the main thread, Thu 17 Dec 2026). Expand only: two new functions, no table, column or grant changed.
-- get_navigation_stops: the trip's driver, the stops the car still has to reach, in route order, with coordinates
-- and the label of our own sheet; only the coordinates ever leave the phone (04 §4.4.2). get_trip_wrap_up: what
-- Arrival & wrap-up (M40) shows for each seat once the trip runs, arrives or ends.
-- Not here: `late` (B38c adds bookings.late_by_s, the late-arrival mark and its contest window, then fills the key,
-- which is null until then), and the X6 `money` / `outcome` and X4 `rating` keys, which come with those extras.
-- Both reads check assert_active_member (as get_trip does): 03 §1.2's list of calls open to a suspended member
-- names report_arrival and confirm_arrival only, so a read is not added to it here (noted for the student).

-- 03 §4.7: the pending stops of a scheduled, boarding or running trip, in route order: each pending pickup or
-- drop-off of a live seat (a seat that was cancelled, marked absent or driver_no_show has no pending stop, B36's
-- release_booking; a to-campus seat already on board has passed its pickup, so only a still-confirmed seat's pickup
-- counts), then the end: the trip's campus (campuses.location, 05 M37) for a to-campus trip, the driver's own
-- destination stop for a from-campus one. The origin is where the car starts and is never listed. A stop with no
-- point cannot be navigated and is left out. Only the trip's driver: anyone else, a blocked member or an unknown
-- trip alike, gets not_found. Nothing is logged.
create function public.get_navigation_stops(p_trip_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.trips;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.trips as t where t.id = p_trip_id;
  if not found or v.driver_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  if v.status not in ('scheduled', 'boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['scheduled', 'boarding', 'in_progress'])::text,
      hint = 'errors.invalid_state';
  end if;
  return jsonb_build_object(
    'trip_id', v.id,
    'direction', v.direction,
    'stops', coalesce((
      select jsonb_agg(x.stop order by x.ord)
      from (
        select s.seq::integer as ord, jsonb_build_object('seq', s.seq, 'kind', s.kind, 'label', s.label,
          'lat', extensions.st_y(s.point::extensions.geometry), 'lng', extensions.st_x(s.point::extensions.geometry)) as stop
        from public.trip_stops as s
        join public.bookings as b on b.id = s.booking_id
        where s.trip_id = v.id and s.kind in ('pickup', 'dropoff') and s.status = 'pending' and s.point is not null
          and (b.status = 'confirmed' or (b.status = 'boarded' and s.kind = 'dropoff'))
        union all
        select 1000, jsonb_build_object('seq', null, 'kind', 'campus', 'label', c.short_name,
          'lat', extensions.st_y(c.location::extensions.geometry), 'lng', extensions.st_x(c.location::extensions.geometry))
        from public.campuses as c where c.id = v.campus_id and v.direction = 'to_campus'
        union all
        select 1000, jsonb_build_object('seq', d.seq, 'kind', d.kind, 'label', d.label,
          'lat', extensions.st_y(d.point::extensions.geometry), 'lng', extensions.st_x(d.point::extensions.geometry))
        from public.trip_stops as d
        where d.trip_id = v.id and d.kind = 'destination' and d.status = 'pending' and d.point is not null
          and v.direction = 'from_campus'
      ) as x), '[]'));
end;
$$;

-- 05 M40: the wrap-up of a trip that runs, has arrived or has ended (any other state is invalid_state). The trip's
-- driver reads every seat that was ever live (cancelled seats are not on the trip's day) with its rider where
-- private.person shows one (DM-7: a rider across a block, or suspended, banned or deleting, is left out, as
-- get_trip's co_riders leave them out); a passenger reads only their own seat, and nothing at all across a block
-- with the driver. Per seat: its status; `arrival {at, source}` once it completed (bookings.completed_at and
-- arrival_source); `late` (null until B38c); `no_show {by, at, contest_until, status}` from the seat's no_show
-- mark (by = the role that earned it: a passenger marked absent, or a driver who did not come). Anyone else, a
-- blocked passenger or an unknown trip alike, gets not_found. Nothing is logged.
create function public.get_trip_wrap_up(p_trip_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.trips;
  v_found boolean;
  v_driver boolean;
  v_own public.bookings;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.trips as t where t.id = p_trip_id;
  v_found := found;
  v_driver := v_found and v.driver_id = v_uid;
  if v_found and not v_driver then
    -- bookings_live_key allows one confirmed or boarded seat per trip; the newest seat wins, as get_trip's does.
    select * into v_own from public.bookings as b
    where b.trip_id = p_trip_id and b.passenger_id = v_uid
      and b.status in ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed')
    order by b.confirmed_at desc, b.id limit 1;
  end if;
  if not v_found or (not v_driver and (v_own.id is null or private.is_blocked_between(v_uid, v.driver_id))) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  if v.status not in ('in_progress', 'arrived', 'completed') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['in_progress', 'arrived', 'completed'])::text,
      hint = 'errors.invalid_state';
  end if;
  return jsonb_build_object(
    'trip_id', v.id,
    'trip_status', v.status,
    'arrived_at', v.arrived_at,
    'bookings', coalesce((
      select jsonb_agg(y.j order by y.seq nulls last, y.confirmed_at, y.id)
      from (
        select b.id, b.confirmed_at, s.seq,
          jsonb_build_object('booking_id', b.id, 'status', b.status,
            'arrival', case when b.completed_at is not null then jsonb_build_object('at', b.completed_at,
              'source', b.arrival_source) end,
            'late', null,
            'no_show', (select jsonb_build_object('by', m.role, 'at', m.created_at, 'contest_until', m.contest_until,
                'status', m.status)
              from public.reliability_events as m
              where m.booking_id = b.id and m.kind = 'no_show' order by m.id desc limit 1))
          || case when v_driver then jsonb_build_object('rider', private.person(v_uid, b.passenger_id))
                  else '{}'::jsonb end as j
        from public.bookings as b
        left join public.trip_stops as s on s.id = b.pickup_stop_id
        where b.trip_id = v.id
          and b.status in ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed')
          and ((v_driver and private.person(v_uid, b.passenger_id) is not null) or b.id = v_own.id)
      ) as y), '[]'));
end;
$$;

revoke all on function public.get_navigation_stops(uuid) from public, anon, service_role;
revoke all on function public.get_trip_wrap_up(uuid) from public, anon, service_role;
grant execute on function public.get_navigation_stops(uuid) to authenticated;
grant execute on function public.get_trip_wrap_up(uuid) to authenticated;

comment on function public.get_navigation_stops(uuid) is
  'B38, 03 §4.7: the trip''s driver reads the stops still to reach, in route order, with coordinates, for the Navigate hand-off; nothing is logged.';
comment on function public.get_trip_wrap_up(uuid) is
  'B38, 05 M40: the driver reads every seat of a running or ended trip, a passenger their own seat: arrival, late (null until B38c) and no-show.';
