-- B31 part 1c (design 02 §7.1 person fields; 03 §3.4, §3.17, §4.5; 05 M13, M26, M29; 08 §6.3,
-- §6.4, V-4, V-9, DM-7; BUILD-STEPS B31): the request reads. get_trip gains the requester's view, the trip with its
-- two ends only (no stop's legs, order or ETAs: the B31 round 2 decision) and the caller's own request, and the
-- driver's count of pending requests; get_ride_request gives a request to its two members; list_ride_requests the
-- caller's boxes. The other stops reach a requester as search_trips shows them, B30's private.stop_view in the mode
-- visibility.stops_before_acceptance names (1c review round 1, cloud lane). A person is the full name and the boolean verified, never more.

-- 02 §7.1: the trip page of a linked member. An active member (doc item 15, waiting); the driver, or a pending
-- requester (private.rls_trip_requester: the driver not blocked either way, the caller active); anything else is
-- not_found, whatever the reason (a block is never revealed).
create or replace function public.get_trip(p_trip_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.trips;
  v_campus public.campuses;
  v_driver public.profiles;
  v_request public.ride_requests;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.trips as t where t.id = p_trip_id;
  -- A requester's request must still be ahead of its expiry, as in the boxes and the count (round 1).
  if not found or not private.rls_trip_linked(p_trip_id)
    or (v.driver_id is distinct from v_uid
      and (not private.rls_trip_requester(p_trip_id) or private.is_blocked_between(v_uid, v.driver_id)
        or not exists (select 1 from public.ride_requests as r where r.trip_id = p_trip_id and r.passenger_id = v_uid
                       and r.status = 'pending' and r.expires_at > now()))) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  select * into v_campus from public.campuses as c where c.id = v.campus_id;
  select * into v_driver from public.profiles as p where p.id = v.driver_id;

  if v.driver_id = v_uid then
    return jsonb_build_object(
      'relation', 'driver',
      'id', v.id,
      'status', v.status,
      'is_full', v.is_full,
      'direction', v.direction,
      'campus', jsonb_build_object('id', v_campus.id, 'code', v_campus.code, 'short_name', v_campus.short_name),
      'departure_at', v.departure_at,
      'latest_arrival_at', v.latest_arrival_at,
      'planned_arrival_at', v.planned_arrival_at,
      'seats_total', v.seats_total,
      'seats_left', v.seats_total - v.seats_booked,
      'edit_seq', v.edit_seq,
      'route_version', v.route_version,
      'route_status', v.route_status,
      'notes', v.notes,
      'route', extensions.st_asencodedpolyline(v.route_line::extensions.geometry, 5),
      'driver', jsonb_build_object('id', v_driver.id, 'first_name', v_driver.first_name,
        'last_name', v_driver.last_name, 'verified', private.is_verified(v_driver.id)),
      'stops', coalesce((
        select jsonb_agg(jsonb_build_object(
          'seq', s.seq, 'kind', s.kind, 'label', s.label,
          'point', case when s.point is not null then jsonb_build_object(
            'lat', extensions.st_y(s.point::extensions.geometry), 'lng', extensions.st_x(s.point::extensions.geometry)) end,
          'eta_at', s.planned_eta_at, 'promised_at', s.promised_at, 'status', s.status) order by s.seq)
        from public.trip_stops as s where s.trip_id = v.id and s.status <> 'removed'), '[]'),
      'co_riders', '[]'::jsonb,
      -- 05 M26: the driver's count of pending requests (the To answer list holds them).
      'pending_requests_count', (select count(*) from public.ride_requests as r
        where r.trip_id = v.id and r.status = 'pending' and r.expires_at > now()));
  end if;

  -- The requester: its own pending request; the trip's two ends, origin then destination, kind, label and point
  -- only; the estimated pickup, the departure plus the route's share up to the pickup (as search_trips computes it).
  select * into v_request from public.ride_requests as r
  where r.trip_id = v.id and r.passenger_id = v_uid and r.status = 'pending' and r.expires_at > now()
  order by r.created_at desc limit 1;
  return jsonb_build_object(
    'relation', 'requester',
    'id', v.id,
    'status', v.status,
    'is_full', v.is_full,
    'direction', v.direction,
    'campus', jsonb_build_object('id', v_campus.id, 'code', v_campus.code, 'short_name', v_campus.short_name),
    'departure_at', v.departure_at,
    'latest_arrival_at', v.latest_arrival_at,
    'seats_left', v.seats_total - v.seats_booked,
    'edit_seq', v.edit_seq,
    'route_version', v.route_version,
    'notes', v.notes,
    -- The route through the other riders' pickups: doc item 19 (f), waiting (the trips row already holds it).
    'route', extensions.st_asencodedpolyline(v.route_line::extensions.geometry, 5),
    -- The driver as every member read shows another member: null when suspended, banned or deleting (round 1).
    'driver', private.person(v_uid, v.driver_id),
    'ends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', s.kind, 'label', s.label,
        'point', case when s.point is not null then jsonb_build_object(
          'lat', extensions.st_y(s.point::extensions.geometry), 'lng', extensions.st_x(s.point::extensions.geometry)) end)
        order by case s.kind when 'origin' then 0 else 1 end)
      from public.trip_stops as s
      where s.trip_id = v.id and s.kind in ('origin', 'destination') and s.status <> 'removed'), '[]'),
    -- The other riders' pickups and drop-offs as search_trips shows them (BUILD-STEPS B30 S0-95, B31; 08 V-9).
    'stops', private.stop_view(v.id, private.setting('visibility.stops_before_acceptance') #>> '{}'),
    'my_request', jsonb_build_object(
      'id', v_request.id, 'status', v_request.status, 'pickup_label', v_request.pickup_label,
      'pickup', case when v_request.pickup_point is not null then jsonb_build_object(
        'lat', extensions.st_y(v_request.pickup_point::extensions.geometry),
        'lng', extensions.st_x(v_request.pickup_point::extensions.geometry)) end,
      'note', v_request.note, 'expires_at', v_request.expires_at),
    'est_pickup_eta_at', case
      when v.direction = 'to_campus' and v.route_line is not null and v.route_duration_s is not null
        and v_request.pickup_point is not null
      then v.departure_at + make_interval(secs => round(extensions.st_linelocatepoint(v.route_line::extensions.geometry,
        v_request.pickup_point::extensions.geometry) * v.route_duration_s)) end);
end;
$$;
revoke all on function public.get_trip(uuid) from public, anon, service_role;
grant execute on function public.get_trip(uuid) to authenticated;
comment on function public.get_trip(uuid) is
  'B28, B31, 02 §7.1: the trip page of a member linked to the trip, the driver or a pending requester; not_found otherwise.';

-- A member as the reads show it (02 §7.1 person fields): the full name and the boolean mark. Null across a block
-- (DM-7) and for a suspended, banned or deleting subject, who is out of every ride context while the sanction runs
-- (03 §3.17, DL-19 (j); round 1, fail closed). private.in_ride_context's subject guard is 02's, banned or deleting;
-- a suspension closes the pending requests with RQ-6 (B40), so the two meet there.
create function private.person(p_viewer uuid, p_subject uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select case when p_subject is null or private.is_blocked_between(p_viewer, p_subject)
    or exists (select 1 from public.profile_private as t where t.user_id = p_subject
               and (t.account_status in ('banned', 'deleting')
                 or (t.account_status = 'suspended' and t.suspended_until > now()))) then null else (
    select jsonb_build_object('id', p.id, 'first_name', p.first_name, 'last_name', p.last_name,
      'verified', private.is_verified(p.id))
    from public.profiles as p where p.id = p_subject) end
$$;
revoke all on function private.person(uuid, uuid) from public, anon, authenticated, service_role;

-- A trip as a request shows it.
create function private.request_trip(p_trip_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', t.id, 'status', t.status, 'direction', t.direction,
    'campus', jsonb_build_object('id', c.id, 'code', c.code, 'short_name', c.short_name),
    'departure_at', t.departure_at, 'latest_arrival_at', t.latest_arrival_at,
    'seats_left', t.seats_total - t.seats_booked, 'route_version', t.route_version, 'edit_seq', t.edit_seq)
  from public.trips as t join public.campuses as c on c.id = t.campus_id where t.id = p_trip_id
$$;
revoke all on function private.request_trip(uuid) from public, anon, authenticated, service_role;

-- 05 M29: a request, to its passenger or its driver; anyone else, and either member across a block, not_found, as
-- get_trip (02 §7.1: never reveal a block; DM-7; round 2). A closed request older than the history's 168 h shows no
-- name (round 1). The quote preview comes with B33.
create function public.get_ride_request(p_request_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.ride_requests;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.ride_requests as r where r.id = p_request_id;
  if not found or (v.passenger_id is distinct from v_uid and v.driver_id is distinct from v_uid)
    or private.is_blocked_between(v_uid, case when v.passenger_id = v_uid then v.driver_id else v.passenger_id end) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.not_found';
  end if;
  return jsonb_build_object(
    'id', v.id, 'kind', v.kind, 'status', v.status, 'scope', v.scope,
    'created_at', v.created_at, 'expires_at', v.expires_at, 'decided_at', v.decided_at,
    'closed_reason', v.closed_reason, 'note', v.note,
    'pickup', jsonb_build_object('label', v.pickup_label,
      'point', case when v.pickup_point is not null then jsonb_build_object(
        'lat', extensions.st_y(v.pickup_point::extensions.geometry),
        'lng', extensions.st_x(v.pickup_point::extensions.geometry)) end),
    'other_member', case when v.status = 'pending' or v.decided_at > now() - interval '168 hours'
      then private.person(v_uid, case when v.passenger_id = v_uid then v.driver_id else v.passenger_id end) end,
    'trip', private.request_trip(v.trip_id));
end;
$$;
revoke all on function public.get_ride_request(uuid) from public, anon, service_role;
grant execute on function public.get_ride_request(uuid) to authenticated;
comment on function public.get_ride_request(uuid) is
  'B31, 05 M29: a seat request, to its passenger or its driver; the other member as a name and the verified mark.';

-- 05 the requests boxes: to_answer (pending requests on the caller's trips), sent (the caller's pending requests),
-- history (closed rows of the last 7 × 24 h, a fixed duration whatever the session's zone, with the other member's
-- name: doc item 20 (c), waiting). A pending request past its expiry is in no box; no row across a block (DM-7);
-- the 50 newest a box. The invites join with B32.
create function public.list_ride_requests(p_box text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
begin
  perform private.assert_active_member(v_uid);
  if p_box is null or p_box not in ('to_answer', 'sent', 'history') then
    perform private.invalid_input('box', 'one_of');
  end if;
  return coalesce((
    select jsonb_agg(x.v order by x.at desc, x.id)
    from (
      select r.id, coalesce(case when p_box = 'history' then r.decided_at end, r.created_at) as at,
        jsonb_build_object(
          'id', r.id, 'kind', r.kind, 'status', r.status,
          'role', case when r.driver_id = v_uid then 'driver' else 'passenger' end,
          'created_at', r.created_at, 'expires_at', r.expires_at, 'decided_at', r.decided_at,
          'closed_reason', r.closed_reason, 'note', r.note, 'pickup_label', r.pickup_label,
          'other_member', private.person(v_uid, case when r.driver_id = v_uid then r.passenger_id else r.driver_id end),
          'trip', private.request_trip(r.trip_id)) as v
      from public.ride_requests as r
      where case p_box
          when 'to_answer' then r.driver_id = v_uid and r.kind = 'request' and r.status = 'pending' and r.expires_at > v_now
          when 'sent' then r.passenger_id = v_uid and r.kind = 'request' and r.status = 'pending' and r.expires_at > v_now
          else (r.driver_id = v_uid or r.passenger_id = v_uid) and r.status <> 'pending'
            and r.decided_at > v_now - interval '168 hours'
        end
        and not private.is_blocked_between(v_uid,
          case when r.driver_id = v_uid then r.passenger_id else r.driver_id end)
      order by coalesce(case when p_box = 'history' then r.decided_at end, r.created_at) desc, r.id
      limit 50
    ) as x), '[]');
end;
$$;
revoke all on function public.list_ride_requests(text) from public, anon, service_role;
grant execute on function public.list_ride_requests(text) to authenticated;
comment on function public.list_ride_requests(text) is
  'B31, 05 requests boxes: the caller''s requests to answer, sent, or closed in the last 7 days (50 at most).';

-- 02 §7.1 (S0-31; BUILD-STEPS §0): B30's function re-created with B31's branch. Up to 3 active campuses the caller
-- chose, newest first, from the caller's own rows: its trips as driver and its requests (kind 'request', any
-- status; a request's campus is its trip's; an invite is the driver's choice, not the invitee's), until B29, B32
-- and B37 add theirs. A tie falls to the campus order, then the id.
create or replace function public.get_my_recent_campuses() returns jsonb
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
      select c.id, c.sort, max(o.chosen_at) as last_chosen_at
      from (
        select t.campus_id, t.created_at as chosen_at
        from public.trips as t
        where t.driver_id = v_uid
        union all
        select t.campus_id, rr.created_at
        from public.ride_requests as rr
        join public.trips as t on t.id = rr.trip_id
        where rr.passenger_id = v_uid and rr.kind = 'request') as o
      join public.campuses as c on c.id = o.campus_id and c.active
      group by c.id, c.sort
      order by max(o.chosen_at) desc, c.sort, c.id
      limit 3) as r), '[]');
end;
$$;
revoke all on function public.get_my_recent_campuses() from public, anon, service_role;
grant execute on function public.get_my_recent_campuses() to authenticated;
comment on function public.get_my_recent_campuses() is
  'B30, B31, 02 §7.1: up to 3 active campuses the caller chose (its trips and its requests for now), newest first.';
