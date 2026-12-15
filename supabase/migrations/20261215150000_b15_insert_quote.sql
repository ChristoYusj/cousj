-- B15 part 5a (design 03 §3.7, §4.3; 04 §3.3.2): the database side of the trip-quote Edge Function's insert mode,
-- the driver's quote for accepting one pending request on its trip (B33's accept_ride_request applies it).
--  1. public.begin_insert_quote(p_request_id): the member's own call, made by the function with the member's
--     token, so PostgREST checks the token and the caller is auth.uid(). The trip's driver only (#216: an insert
--     quote's requester is the driver), never across a block (not_found, as every read of the request answers);
--     the request pending, the trip scheduled with a free seat (seat_unavailable, as accept answers); then the
--     30-a-minute limit that publish quotes
--     count too. It answers only {requested_by, trip_id}.
--  2. svc.insert_quote_context(p_request_id): the function's read with the service key, after (1): the trip, its
--     live stops in order with their stored legs and promises, the request's own pin and label (the store
--     compares the new stop with them to 1 m), and svc.quote_context's campus end, settings and holidays around
--     the departure. The same request, trip and seat rules as (1), since the read comes in a later transaction; the
--     caller and the block are (1)'s, and the function uses the trip and request ids (1) checked.
-- The draft version sorts after the trip-quote migration (20261215140000); the main thread renumbers at landing.

create function public.begin_insert_quote(p_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.ride_requests;
  v_trip public.trips;
begin
  -- 1. An active member (03 §1.2).
  perform private.assert_active_member(v_uid);
  -- 2. The request on a trip the caller drives, never across a block: anyone else gets not_found (03 §1.3), as
  -- accept_ride_request answers. An invite's quote comes with B32.
  select r.* into v from public.ride_requests as r where r.id = p_request_id;
  if found and v.kind = 'request' then
    select t.* into v_trip from public.trips as t where t.id = v.trip_id;
  end if;
  if v_trip.id is null or v_trip.driver_id is distinct from v_uid
    or private.is_blocked_between(v_trip.driver_id, v.passenger_id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.not_found';
  end if;
  -- 3. The request pending; the trip scheduled, with a free seat (seat_unavailable, as accept answers; accept keeps
  -- a request pending on a full trip, and the store takes at most six stops).
  if v.status <> 'pending' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['pending'])::text, hint = 'errors.invalid_state';
  end if;
  if v_trip.status <> 'scheduled' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status, 'allowed', array['scheduled'])::text,
      hint = 'errors.invalid_state';
  end if;
  if v_trip.seats_booked >= v_trip.seats_total then
    raise exception using errcode = 'PT409', message = 'seat_unavailable',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.seat_unavailable';
  end if;
  -- 4. The limit (03 §4.3), the counter publish quotes use. Nothing after this raises.
  perform private.rl_hit('trip_quote', v_uid::text,
    (private.setting('limits.quotes_per_min') #>> '{}')::integer, interval '1 minute');
  return jsonb_build_object('requested_by', v_uid, 'trip_id', v_trip.id);
end;
$$;
revoke all on function public.begin_insert_quote(uuid) from public, anon;
grant execute on function public.begin_insert_quote(uuid) to authenticated;
comment on function public.begin_insert_quote(uuid) is
  'B15, 03 §4.3: the trip''s driver starts an insert quote for a pending request; returns the caller''s id and the trip.';

create function svc.insert_quote_context(p_request_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v public.ride_requests;
  v_trip public.trips;
  v_ctx jsonb;
begin
  select r.* into v from public.ride_requests as r where r.id = p_request_id and r.kind = 'request';
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.not_found';
  end if;
  if v.status <> 'pending' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['pending'])::text, hint = 'errors.invalid_state';
  end if;
  select t.* into v_trip from public.trips as t where t.id = v.trip_id;
  if v_trip.status <> 'scheduled' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status, 'allowed', array['scheduled'])::text,
      hint = 'errors.invalid_state';
  end if;
  if v_trip.seats_booked >= v_trip.seats_total then
    raise exception using errcode = 'PT409', message = 'seat_unavailable',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.seat_unavailable';
  end if;
  -- The campus end, the settings and the holidays, as for a publish quote; the request's pin is the new stop.
  v_ctx := svc.quote_context(v_trip.campus_id, extensions.st_y(v.pickup_point::extensions.geometry),
    extensions.st_x(v.pickup_point::extensions.geometry), v_trip.departure_at) - 'home_label';
  return v_ctx || jsonb_build_object(
    'trip_id', v_trip.id,
    'route_version', v_trip.route_version,
    'direction', v_trip.direction,
    'departure_at', v_trip.departure_at,
    'latest_arrival_at', v_trip.latest_arrival_at,
    'route_distance_m', v_trip.route_distance_m,
    'route_duration_s', v_trip.route_duration_s,
    'stops', (
      select coalesce(jsonb_agg(jsonb_build_object(
          'id', s.id, 'seq', s.seq, 'kind', s.kind,
          'point', jsonb_build_array(extensions.st_x(s.point::extensions.geometry),
            extensions.st_y(s.point::extensions.geometry)),
          'label', s.label, 'planned_eta_at', s.planned_eta_at, 'promised_at', s.promised_at,
          'leg_distance_m', s.leg_distance_m, 'leg_duration_s', s.leg_duration_s) order by s.seq), '[]'::jsonb)
      from public.trip_stops as s where s.trip_id = v_trip.id and s.status <> 'removed'),
    'request', jsonb_build_object('id', v.id,
      'point', jsonb_build_array(extensions.st_x(v.pickup_point::extensions.geometry),
        extensions.st_y(v.pickup_point::extensions.geometry)),
      'label', v.pickup_label));
end;
$$;
revoke all on function svc.insert_quote_context(uuid) from public, anon, authenticated;
grant execute on function svc.insert_quote_context(uuid) to service_role;
comment on function svc.insert_quote_context(uuid) is
  'B15, 03 §4.3: trip-quote''s insert read: the trip, its live stops and legs, the request''s pin and label, the context.';
