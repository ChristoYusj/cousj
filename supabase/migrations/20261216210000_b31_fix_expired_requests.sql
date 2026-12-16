-- B31, issue #202 (design 03 §1.4, §1.8 RC-7, §3.4 RQ-4, RQ-5, §4.5; 04 E9): a pending request past its expires_at
-- that the minute tick (private.job_expire_requests) has not closed yet is gone for the reads (expires_at > now()),
-- and now for the writes too. B33's private.expire_request (20261128234000_b33_accept.sql) expires such a row with
-- its request.expired notice, as the job does (the same dedupe key, so the notice is sent once whoever expires it;
-- private.emit skips it when the passenger is the caller). create_ride_request calls it before its duplicate check
-- and its pending cap ignores the row; withdraw_ride_request calls it and returns status expired instead of writing
-- withdrawn; search_trips' E9 ignores the row. Each function is re-created word for word from its latest version on
-- main, but for the lines marked #202: create_ride_request from 20261215233000_b33_own_seats.sql,
-- withdraw_ride_request from 20261128210000_b31_request_rpcs.sql, search_trips from 20261216022000_b33_search_cut.sql.

create or replace function public.create_ride_request(
  p_trip_id uuid,
  p_pickup_lat double precision,
  p_pickup_lng double precision,
  p_pickup_label text,
  p_note text default null,
  p_scope text default 'occurrence',
  p_passenger_request_id uuid default null,
  p_expected_price_minor bigint default null,
  p_client_request_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v_lat double precision;
  v_lng double precision;
  v_pin extensions.geography;
  v_label text;
  v_note text;
  v_trip public.trips;
  v_campus public.campuses;
  v_area jsonb;
  v_km double precision;
  v_expires timestamptz;
  v_conflict public.trips;
  v_max integer;
  v_id uuid;
  v_found boolean;
  v_stale uuid;
begin
  -- Auth (03 §4.5): an active member.
  perform private.assert_active_member(v_uid);
  v_response := private.idem_begin(v_uid, 'create_ride_request', p_client_request_id, jsonb_build_object(
    'trip_id', p_trip_id, 'pickup_lat', p_pickup_lat, 'pickup_lng', p_pickup_lng, 'pickup_label', p_pickup_label,
    'note', p_note, 'scope', p_scope, 'passenger_request_id', p_passenger_request_id,
    'expected_price_minor', p_expected_price_minor));
  if v_response is not null then
    return v_response;
  end if;

  -- The inputs, before any lock: the pin's numbers, the label (≤ 80, required) and the note (≤ 200), normalised
  -- (08 §15.2); the scope; what later steps bring (weekly with B29, a pin with B32, a price with X3: each refused as not_available until then).
  if p_pickup_lat is null or p_pickup_lng is null or not (p_pickup_lat between -90 and 90)
    or not (p_pickup_lng between -180 and 180) then
    perform private.invalid_input('pin', 'lat_lng');
  end if;
  v_lat := round(p_pickup_lat::numeric, 5)::double precision;
  v_lng := round(p_pickup_lng::numeric, 5)::double precision;
  v_pin := extensions.st_setsrid(extensions.st_makepoint(v_lng, v_lat), 4326)::extensions.geography;
  v_label := private.clean_text(p_pickup_label);
  if v_label is null then
    perform private.invalid_input('pickup_label', 'required');
  end if;
  if char_length(v_label) > 80 then
    perform private.invalid_input('pickup_label', 'max_length');
  end if;
  v_note := private.clean_text(p_note, true);
  -- The setting has no maximum; the column's CHECK holds 200 whatever it says (round 1).
  if char_length(v_note) > least((private.setting('request.note_max_chars') #>> '{}')::integer, 200) then
    perform private.invalid_input('note', 'max_length');
  end if;
  if p_scope is null or p_scope not in ('occurrence', 'weekly') then
    perform private.invalid_input('scope', 'one_of');
  end if;
  if p_scope = 'weekly' then
    perform private.invalid_input('scope', 'not_available');
  end if;
  if p_passenger_request_id is not null then
    perform private.invalid_input('passenger_request_id', 'not_available');
  end if;
  if p_expected_price_minor is not null then
    perform private.invalid_input('expected_price_minor', 'not_available');
  end if;

  -- 1. Lock the trip, then the caller (03 §1.8: trips before the per-user lock).
  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  v_found := found;
  if v_found and v_trip.driver_id = v_uid then
    -- 05 §4.4: "You can't request a seat on your own trip" (invalid_input, own_trip; round 1).
    perform private.invalid_input('trip_id', 'own_trip');
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));

  -- 2. Visible to the caller: scheduled, an active driver, no block either way; else not_found (03 §1.3).
  if not v_found or v_trip.status <> 'scheduled' or v_trip.driver_id is null
    or not private.is_active_member(v_trip.driver_id) or private.is_blocked_between(v_uid, v_trip.driver_id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;

  -- 3. The expiry must be ahead (DL-11): least(departure − request.expiry_before_departure, now + request.ttl).
  v_expires := least(
    v_trip.departure_at - make_interval(mins => (private.setting('request.expiry_before_departure') #>> '{}')::integer),
    v_now + make_interval(hours => (private.setting('request.ttl') #>> '{}')::integer));
  if v_expires <= v_now then
    raise exception using errcode = 'PT409', message = 'too_late',
      detail = json_build_object('closed_at', v_expires)::text, hint = 'errors.too_late';
  end if;

  -- 4. A free seat.
  if v_trip.is_full then
    raise exception using errcode = 'PT409', message = 'trip_full',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.trip_full';
  end if;

  -- 6. The pin: inside Lebanon's box and trip.pin_distance_km from the trip's campus (04 E11), as publish_trip
  -- checks it; the two copies merge into B30's private.check_pin_area when B30 lands (decisions log).
  select * into v_campus from public.campuses as c where c.id = v_trip.campus_id;
  if not (v_lng between 35.10 and 36.63 and v_lat between 33.05 and 34.70) then
    raise exception using errcode = 'PT400', message = 'pin_out_of_area',
      detail = json_build_object('field', 'pin', 'rule', 'outside_lebanon')::text, hint = 'errors.pin_out_of_area';
  end if;
  v_area := private.setting('trip.pin_distance_km');
  v_km := extensions.st_distance(v_pin, v_campus.location) / 1000;
  if v_km is null or v_km < (v_area ->> 'min')::double precision or v_km > (v_area ->> 'max')::double precision then
    raise exception using errcode = 'PT400', message = 'pin_out_of_area',
      detail = json_build_object('field', 'pin',
        'rule', case when v_km > (v_area ->> 'max')::double precision then 'too_far' else 'too_close' end)::text,
      hint = 'errors.pin_out_of_area';
  end if;

  -- 7. No pending or accepted request or invite for this pair. A pending row of this pair past its expiry that the
  -- tick has not closed yet is expired here first (RQ-5; issue #202), under its own lock (03 §1.8 level 5): the
  -- reads already treat it as gone, so it must not answer duplicate_request (nor would the pending key let the
  -- insert through). The caller is its passenger, whom private.emit never tells about its own call, so no
  -- request.expired goes out.
  for v_stale in
    select r.id from public.ride_requests as r
    where r.trip_id = v_trip.id and r.passenger_id = v_uid and r.status = 'pending' and r.expires_at <= v_now
    order by r.id for update
  loop
    perform private.expire_request(v_stale, v_now);
  end loop;
  if exists (select 1 from public.ride_requests as r
             where r.trip_id = v_trip.id and r.passenger_id = v_uid and r.status in ('pending', 'accepted')) then
    raise exception using errcode = 'PT409', message = 'duplicate_request',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.duplicate_request';
  end if;

  -- 8. No live trip the caller drives that meets this one (DL-18, any campus); its bookings join with B33 (the overlap helper is B29's, not built yet).
  select * into v_conflict from public.trips as t
  where t.driver_id = v_uid and t.status in ('scheduled', 'boarding', 'in_progress')
    and tstzrange(t.departure_at, t.window_end_at) && tstzrange(v_trip.departure_at, v_trip.window_end_at)
  order by t.departure_at, t.id
  limit 1;
  if found then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
      hint = 'errors.booking_conflict';
  end if;
  -- B33 part 3a (03 §4.5 step 8, DL-18): nor a live seat of the caller for the same need (the same direction on the
  -- same Beirut date, any campus) or on a trip whose window meets this one's; the detail names that trip, the
  -- caller's own. The caller's lock (level 4) is held since step 1.
  select t.* into v_conflict from public.bookings as b join public.trips as t on t.id = b.trip_id
  where b.passenger_id = v_uid and b.status in ('confirmed', 'boarded')
    and ((t.direction = v_trip.direction
        and (t.departure_at at time zone 'Asia/Beirut')::date = (v_trip.departure_at at time zone 'Asia/Beirut')::date)
      or tstzrange(t.departure_at, t.window_end_at) && tstzrange(v_trip.departure_at, v_trip.window_end_at))
  order by t.departure_at, t.id
  limit 1;
  if found then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
      hint = 'errors.booking_conflict';
  end if;

  -- 9. The caps: request.max_pending_per_passenger pending (its own detail, naming the setting, as 05 §4.4 expects), then
  -- request.max_created_per_day a Beirut day (08 §14). A pending request past its expiry no longer counts (#202).
  v_max := (private.setting('request.max_pending_per_passenger') #>> '{}')::integer;
  if (select count(*) from public.ride_requests as r where r.passenger_id = v_uid and r.status = 'pending'
        and r.expires_at > v_now) >= v_max then
    raise exception using errcode = 'PT429', message = 'rate_limited',
      detail = json_build_object('limit', 'request.max_pending_per_passenger', 'max', v_max)::text,
      hint = 'errors.rate_limited';
  end if;
  perform private.rl_hit('create_ride_request', v_uid::text,
    (private.setting('request.max_created_per_day') #>> '{}')::integer, interval '1 day');

  -- RQ-1: the pending request; the driver is told (03 §3.20: request.created, a push).
  begin
    insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, scope, pickup_point, pickup_label, note,
      status, expires_at)
    values ('request', v_trip.id, v_uid, v_trip.driver_id, 'occurrence', v_pin, v_label, v_note, 'pending', v_expires)
    returning id into v_id;
  exception
    when unique_violation then
      -- 02 §6.4.3: the pending key, if a concurrent call got there first.
      raise exception using errcode = 'PT409', message = 'duplicate_request',
        detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.duplicate_request';
    when check_violation then
      -- A table CHECK the steps above did not foresee: its message would hold the row (the pickup, the note), so
      -- only the field and the rule go out, as in publish_trip (round 1).
      perform private.invalid_input('request', 'check');
  end;
  perform private.emit('request.created', v_trip.driver_id,
    -- 03 §3.20: campus_id in ctx, the app renders the short name (T-CAMP-9; round 1).
    jsonb_build_object('request_id', v_id, 'trip_id', v_trip.id, 'campus_id', v_trip.campus_id,
      'direction', v_trip.direction),
    'request.created:' || v_id::text);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('request_id', v_id,
    'expires_at', v_expires, 'price_seen_minor', null));
end;
$$;
revoke all on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid)
  from public, anon, service_role;
grant execute on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid)
  to authenticated;
comment on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid) is
  'B31, 03 §4.5: asks for a seat on a published trip from a pickup pin, with an optional note; the driver is told.';

-- 03 RQ-4, as 20261128210000_b31_request_rpcs.sql wrote it, with the #202 lines.
create or replace function public.withdraw_ride_request(p_request_id uuid, p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_response jsonb;
  v public.ride_requests;
  v_trip public.trips;
begin
  perform private.assert_active_member(v_uid);
  v_response := private.idem_begin(v_uid, 'withdraw_ride_request', p_client_request_id,
    jsonb_build_object('request_id', p_request_id));
  if v_response is not null then
    return v_response;
  end if;
  -- The creator of a request is its passenger (an invite's, the driver, comes with B32); anyone else not_found.
  select * into v from public.ride_requests as r where r.id = p_request_id;
  if not found or v.kind <> 'request' or v.passenger_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.not_found';
  end if;
  -- 03 §1.8: the trip, then the caller, then the request.
  select * into v_trip from public.trips as t where t.id = v.trip_id for update;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select * into v from public.ride_requests as r where r.id = p_request_id for update;
  -- RQ-5 (issue #202): a pending request past its expiry that the tick has not closed yet is expired, not
  -- withdrawn: the driver gets no request.withdrawn, and the outcome is returned and stored for the key (03 §1.4),
  -- as an accept after the expiry returns it (03 §4.5, RC-7). The passenger is the caller, so it learns the outcome
  -- from the answer: private.emit never tells a caller about its own call (03 §3.20).
  if v.status = 'pending' and v.expires_at <= now() then
    perform private.expire_request(v.id, now());
    return private.idem_finish(v_uid, p_client_request_id,
      jsonb_build_object('request_id', v.id, 'status', 'expired'));
  end if;
  if v.status <> 'pending' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['pending'])::text, hint = 'errors.invalid_state';
  end if;
  update public.ride_requests as r set status = 'withdrawn', decided_at = now() where r.id = v.id;
  if v.driver_id is not null then
    perform private.emit('request.withdrawn', v.driver_id,
      jsonb_build_object('request_id', v.id, 'trip_id', v.trip_id, 'campus_id', v_trip.campus_id,
        'direction', v_trip.direction), 'request.withdrawn:' || v.id::text);
  end if;
  return private.idem_finish(v_uid, p_client_request_id,
    jsonb_build_object('request_id', v.id, 'status', 'withdrawn'));
end;
$$;
revoke all on function public.withdraw_ride_request(uuid, uuid) from public, anon, service_role;
grant execute on function public.withdraw_ride_request(uuid, uuid) to authenticated;
comment on function public.withdraw_ride_request(uuid, uuid) is
  'B31, 03 RQ-4: the passenger takes back its pending seat request; the driver is told in-app.';


-- 03 §4.4, 04 E9: as 20261216022000_b33_search_cut.sql wrote it, with the #202 lines.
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
        -- The line outside every stop circle (doc item 19 (f)): its parts, in order, each an encoded polyline.
        'route_parts', (select jsonb_agg(extensions.st_asencodedpolyline(g.geom, 5)
            order by extensions.st_linelocatepoint(m.route_line::extensions.geometry, extensions.st_startpoint(g.geom)), g.path)
          from extensions.st_dump(m.cut_line::extensions.geometry) as g),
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
        t.seats_booked, t.home_label, t.route_line, k.cut_line, t.driver_id, t.route_duration_s, e.est_detour_s, e.dt_s, e.fraction
      from public.trips as t
      -- The discs: each circle stop_view shows in its area mode, 25 m wider (the margin covers the buffer's polygon
      -- and the polyline's rounding); null when the trip has none.
      cross join lateral (select extensions.st_union(extensions.st_buffer(
            extensions.st_setsrid(extensions.st_makepoint((a.x #>> '{centre,lng}')::double precision,
              (a.x #>> '{centre,lat}')::double precision), 4326)::extensions.geography,
            (a.x ->> 'radius_m')::double precision + 25)::extensions.geometry) as discs
          from jsonb_array_elements(private.stop_view(t.id, 'area')) as a (x)) as d
      -- The cut line: the route minus the discs, merged where it touches itself and kept in the route's direction.
      cross join lateral (select case when d.discs is null then t.route_line
          else extensions.st_linemerge(extensions.st_difference(t.route_line::extensions.geometry, d.discs), true)
            ::extensions.geography end as cut_line) as k
      -- Where along the whole line the cut line's point nearest the pin lies.
      cross join lateral (select extensions.st_linelocatepoint(t.route_line::extensions.geometry,
          extensions.st_closestpoint(k.cut_line::extensions.geometry, v_pin::extensions.geometry)) as f0) as f
      -- Every number of the row is measured on the cut line: the detour, and the fraction as the visible length
      -- before that point over the whole visible length, so no length hidden inside a circle shows (round 1).
      cross join lateral (select
          round(2 * extensions.st_distance(k.cut_line, v_pin) * 1.4 / 8.33)::integer as est_detour_s,
          extract(epoch from (case when v_to then t.latest_arrival_at else t.departure_at end) - v_needed) as dt_s,
          case when d.discs is null then f.f0
            else least(1, coalesce(extensions.st_length(extensions.st_difference(
                extensions.st_linesubstring(t.route_line::extensions.geometry, 0, f.f0), d.discs)::extensions.geography), 0)
              / nullif(extensions.st_length(k.cut_line), 0)) end as fraction
        ) as e
      -- E1 published and requestable; E2 the campus and the direction; E3 the time fit (the departure bound is
      -- redundant, so trips_search_idx serves it: a promise is 60 s to 3 h after its departure, the table's CHECK);
      -- E5 a free seat; E6 a route; E7 the corridor, on the whole line first (GiST) and then on the cut line; E8 not
      -- mine, not blocked either way, the driver active; and, fail closed, no removed or pointless pickup or drop-off
      -- (it has no circle, so the line through it could not be cut; nothing removes a stop yet).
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
        and not extensions.st_isempty(k.cut_line::extensions.geometry)
        and extensions.st_dwithin(k.cut_line, v_pin, v_radius_m)
        and t.driver_id <> v_uid
        and not (t.driver_id = any (v_blocked))
        and private.is_active_member(t.driver_id)
        -- 04 E9 (B31 part 1b): no pending or accepted ride_requests row links the caller and this trip; a pending
        -- one past its expiry, not yet closed by the tick, no longer does (issue #202).
        and not exists (select 1 from public.ride_requests as rr
          where rr.trip_id = t.id and rr.passenger_id = v_uid
            and (rr.status = 'accepted' or (rr.status = 'pending' and rr.expires_at > v_now)))
        and not exists (select 1 from public.trip_stops as rs
          where rs.trip_id = t.id and rs.kind in ('pickup', 'dropoff') and (rs.status = 'removed' or rs.point is null))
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
  'B30, B33, 03 §4.4: the trips to or from one campus a passenger can ask to join, ranked, at most 20, no driver id; the pickups and drop-offs as visibility.stops_before_acceptance says; the line only outside every stop circle (doc item 19 (f)).';
