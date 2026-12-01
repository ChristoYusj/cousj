-- B33 part 2b (design 03 §1.3, §1.4, §1.5, §1.6, §1.7, §1.8, §3.4 RQ-2, RQ-4, RQ-5, RQ-6, §3.5 BK-1, §3.7, §4.5,
-- DL-2, DL-3, DL-18; 02 §6.3.3, §6.3.4, §6.4.3, §6.4.5; 04 §3.3.3; BUILD-STEPS B33): the driver accepts a pending
-- seat request with its insert quote (public.accept_ride_request). The checks run in the plan's order and the first
-- failure wins; an expired request or an unavailable passenger is committed and returned as an outcome, not raised
-- (03 §1.3). The writes: the siblings withdrawn, the booking with its rules snapshot, the quote applied to the stops
-- and the trip (seats and route version up, DL-2 and DL-3 on the existing pickups), the request accepted; then the
-- passenger is told, the audit row and the trip: refresh. Not here: invites (B32), a price and the wallet (X3, X6),
-- the conversation (B35), a weekly scope (B37); decline comes with part 2c.

-- 08 §13.4, 03 §1.7: the trail accepts booking.create {trip_id} (suggested; waits for the student, doc item 21 (i)).
-- The whole catalogue, forward-only, as B28 did.
create or replace function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$
  select '{
    "role.grant": {"fields": ["role"], "reason": true},
    "role.revoke": {"fields": ["role"], "reason": true},
    "role.bootstrap": {"fields": ["role"], "reason": true},
    "consent.grant": {"fields": ["purpose"], "reason": false},
    "consent.withdraw": {"fields": ["purpose"], "reason": false},
    "trip.publish": {"fields": ["campus_id", "direction"], "reason": false},
    "booking.create": {"fields": ["trip_id"], "reason": false}
  }'::jsonb
$$;

-- 03 §1.6: the cancellation, no-show, contest, late-arrival and release settings in force, frozen on a booking at
-- its confirmation (bookings.rules_snapshot); every later rule on that booking reads them from there.
create function private.rules_snapshot() returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_object_agg(s.key, s.value order by s.key), '{}')
  from public.app_settings as s
  where s.key ~ '^(cancel|noshow|contest|late|release)\.'
$$;
revoke all on function private.rules_snapshot() from public, anon, authenticated, service_role;

-- 03 §4.5, DL-18 (person-level, any campus): a live trip the member drives, or a live booking whose trip's current
-- window (02 §6.4.5: the live times, not the booking's snapshot) meets [p_from, p_to). p_except_trip leaves one
-- trip out (an edit of that trip).
create function private.user_has_overlap(
  p_uid uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_except_trip uuid default null
) returns boolean
language sql stable set search_path = ''
as $$
  select exists (
      select 1 from public.trips as t
      where t.driver_id = p_uid and t.status in ('scheduled', 'boarding', 'in_progress')
        and t.id is distinct from p_except_trip
        and tstzrange(t.departure_at, t.window_end_at) && tstzrange(p_from, p_to))
    or exists (
      select 1 from public.bookings as b join public.trips as t on t.id = b.trip_id
      where b.passenger_id = p_uid and b.status in ('confirmed', 'boarded')
        and b.trip_id is distinct from p_except_trip
        and tstzrange(t.departure_at, t.window_end_at) && tstzrange(p_from, p_to))
$$;
revoke all on function private.user_has_overlap(uuid, timestamptz, timestamptz, uuid)
  from public, anon, authenticated, service_role;

-- 03 §4.5 step 8, DL-18: the member already holds a live seat for the same need, the same direction on the same
-- Beirut date, whatever the campus and the hour (one outing each way a day).
create function private.user_has_booking_same_need(
  p_uid uuid,
  p_direction public.trip_direction,
  p_local_date date
) returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.bookings as b join public.trips as t on t.id = b.trip_id
    where b.passenger_id = p_uid and b.status in ('confirmed', 'boarded') and t.direction = p_direction
      and (t.departure_at at time zone 'Asia/Beirut')::date = p_local_date)
$$;
revoke all on function private.user_has_booking_same_need(uuid, public.trip_direction, date)
  from public, anon, authenticated, service_role;

-- 03 RQ-5: a pending request past its expiry becomes expired and its passenger is told (request.expired, a push),
-- with the dedupe key the expiry job uses, so the two never tell twice. The caller holds the request's lock.
create function private.expire_request(p_request_id uuid, p_now timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v public.ride_requests;
  v_trip public.trips;
begin
  update public.ride_requests as r set status = 'expired', closed_reason = 'expiry', decided_at = p_now
  where r.id = p_request_id and r.status = 'pending'
  returning * into v;
  if found and v.passenger_id is not null then
    select * into v_trip from public.trips as t where t.id = v.trip_id;
    perform private.emit('request.expired', v.passenger_id,
      jsonb_build_object('request_id', v.id, 'trip_id', v.trip_id, 'campus_id', v_trip.campus_id,
        'direction', v_trip.direction),
      'request.expired:' || v.id::text, p_now);
  end if;
end;
$$;
revoke all on function private.expire_request(uuid, timestamptz) from public, anon, authenticated, service_role;

-- 03 RQ-6: a pending request becomes cancelled with its reason (02 §6.4.3's closed_reason: party_inactive, blocked).
-- Nobody is told here: the caller tells whom its case needs (an accept or decline tells nobody, since the passenger
-- is inactive; a block's cancel is block_user's, 03 RQ-6, B39). The caller holds the request's lock.
create function private.cancel_request(p_request_id uuid, p_reason text, p_now timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
begin
  update public.ride_requests as r set status = 'cancelled', closed_reason = p_reason, decided_at = p_now
  where r.id = p_request_id and r.status = 'pending';
end;
$$;
revoke all on function private.cancel_request(uuid, text, timestamptz) from public, anon, authenticated, service_role;

-- 03 RQ-4, DL-18: the accepted request's passenger's other pending requests (and, from B32, invites) with the same
-- direction on the same Beirut date, at any campus, become withdrawn (sibling_accepted); each one's driver is told
-- in-app (request.auto_withdrawn, 03 §3.20). They are locked in ascending id (03 §1.8 level 5), before the booking
-- (level 6) and the stops (level 7), not after them as 03's skeleton does. The caller holds the passenger's lock (level 4), so no other
-- accept, decline or withdrawal of this passenger's requests runs meanwhile. Returns how many were withdrawn.
create function private.withdraw_siblings(p_request_id uuid, p_now timestamptz) returns integer
language plpgsql volatile set search_path = ''
as $$
declare
  v_request public.ride_requests;
  v_trip public.trips;
  v public.ride_requests;
  v_sibling_trip public.trips;
  v_id uuid;
  v_n integer := 0;
begin
  select * into v_request from public.ride_requests as r where r.id = p_request_id;
  select * into v_trip from public.trips as t where t.id = v_request.trip_id;
  for v_id in
    select r.id from public.ride_requests as r join public.trips as t on t.id = r.trip_id
    where r.passenger_id = v_request.passenger_id and r.id <> v_request.id and r.status = 'pending'
      and t.direction = v_trip.direction
      and (t.departure_at at time zone 'Asia/Beirut')::date = (v_trip.departure_at at time zone 'Asia/Beirut')::date
    order by r.id
    for update of r
  loop
    update public.ride_requests as r set status = 'withdrawn', closed_reason = 'sibling_accepted', decided_at = p_now
    where r.id = v_id and r.status = 'pending'
    returning * into v;
    if found then
      v_n := v_n + 1;
      if v.driver_id is not null then
        select * into v_sibling_trip from public.trips as t where t.id = v.trip_id;
        perform private.emit('request.auto_withdrawn', v.driver_id,
          jsonb_build_object('request_id', v.id, 'trip_id', v.trip_id, 'campus_id', v_sibling_trip.campus_id,
            'direction', v_sibling_trip.direction),
          'request.auto_withdrawn:' || v.id::text, p_now);
      end if;
    end if;
  end loop;
  return v_n;
end;
$$;
revoke all on function private.withdraw_siblings(uuid, timestamptz) from public, anon, authenticated, service_role;

-- 03 §3.7 "Applying an insertion", 04 §3.3.3: applies a checked insert quote (private.check_insert_quote) to its trip
-- for a booking just inserted, under the caller's trip lock. In 03 §1.8's order: the trip (level 3, already locked)
-- takes the quote's route, distance, duration and arrival, its window (02 §6.3.3's formula), its route status
-- (estimated for a fallback quote), one more seat and the next route version (edit_seq stays: only a driver's edit
-- moves it, and no trip_changes row is written); the bookings of the existing pickups the quote moves later by more than
-- route.shift_notify_threshold_s get a free cancel until departure and are told (trip.route_changed, a push; DL-3)
-- (level 6); then the stops (level 7): the existing ones renumbered one at a time from the highest (the seq key holds
-- 0-5, so 02's two passes do not fit) with their ETAs and legs, a moved pickup's promise kept or made later, never earlier (DL-2);
-- the new stop at the request's point and label, promised at its ETA when it is a pickup. Returns the new route
-- version.
create function private.apply_insertion_quote(
  p_trip_id uuid,
  p_quote_id uuid,
  p_booking_id uuid,
  p_now timestamptz
) returns integer
language plpgsql volatile set search_path = ''
as $$
declare
  v_trip public.trips;
  v_quote private.route_quotes;
  v_booking public.bookings;
  v_request public.ride_requests;
  v_threshold integer;
  v_moved uuid[];
  v_arrival timestamptz;
  v_stop jsonb;
  v_new jsonb;
  v_eta timestamptz;
  v_stop_id uuid;
  v record;
begin
  select * into v_quote from private.route_quotes as q where q.id = p_quote_id;
  select * into v_booking from public.bookings as b where b.id = p_booking_id;
  select * into v_request from public.ride_requests as r where r.id = v_booking.ride_request_id;
  v_threshold := (private.setting('route.shift_notify_threshold_s') #>> '{}')::integer;
  v_arrival := (v_quote.stops -> (jsonb_array_length(v_quote.stops) - 1) ->> 'eta_at')::timestamptz;

  update public.trips as t set route_line = v_quote.route_line, route_distance_m = v_quote.distance_m,
    route_duration_s = v_quote.duration_s, planned_arrival_at = v_arrival,
    window_end_at = coalesce(t.latest_arrival_at, v_arrival, t.departure_at + interval '2 hours') + interval '30 minutes',
    route_status = (case when v_quote.estimated or v_quote.provider = 'fallback' then 'estimated' else 'ready' end)::public.route_status,
    osrm_dataset_version = v_quote.osrm_dataset_version,
    seats_booked = t.seats_booked + 1, route_version = t.route_version + 1
  where t.id = p_trip_id
  returning * into v_trip;

  -- DL-3: the existing pickups the quote moves later by more than the threshold (its shifts, 04 §3.3.3 step 5).
  v_moved := array(select (h ->> 'stop_id')::uuid from jsonb_array_elements(v_quote.shifts) as h
    where (h ->> 'shift_s')::integer > v_threshold);
  for v in
    select b.id, b.passenger_id from public.bookings as b join public.trip_stops as s on s.booking_id = b.id
    where s.trip_id = p_trip_id and s.kind = 'pickup' and s.id = any (v_moved) and b.status in ('confirmed', 'boarded')
    order by b.id
    for update of b
  loop
    update public.bookings as b set free_cancel_until = v_trip.departure_at where b.id = v.id;
    if v.passenger_id is not null then
      perform private.emit('trip.route_changed', v.passenger_id,
        jsonb_build_object('trip_id', v_trip.id, 'booking_id', v.id, 'campus_id', v_trip.campus_id,
          'direction', v_trip.direction),
        'trip.route_changed:' || v.id::text || ':' || v_trip.route_version::text, p_now);
    end if;
  end loop;

  for v_stop in
    select s.x from jsonb_array_elements(v_quote.stops) with ordinality as s (x, o)
    where s.x ->> 'stop_id' is not null
    order by s.o desc
  loop
    v_eta := (v_stop ->> 'eta_at')::timestamptz;
    update public.trip_stops as ts set seq = (v_stop ->> 'seq')::smallint, planned_eta_at = v_eta,
      leg_distance_m = (v_stop ->> 'leg_distance_m')::integer, leg_duration_s = (v_stop ->> 'leg_duration_s')::integer,
      promised_at = case when ts.kind = 'pickup' and ts.id = any (v_moved) then greatest(ts.promised_at, v_eta)
        else ts.promised_at end
    where ts.id = (v_stop ->> 'stop_id')::uuid and ts.trip_id = p_trip_id;
  end loop;

  select s.x into v_new from jsonb_array_elements(v_quote.stops) as s (x) where s.x ->> 'stop_id' is null;
  v_eta := (v_new ->> 'eta_at')::timestamptz;
  insert into public.trip_stops (trip_id, seq, kind, owner_id, booking_id, point, label, planned_eta_at, promised_at,
    leg_distance_m, leg_duration_s)
  values (p_trip_id, (v_new ->> 'seq')::smallint, (v_new ->> 'kind')::public.stop_kind, v_booking.passenger_id,
    v_booking.id, v_request.pickup_point, v_request.pickup_label, v_eta,
    case when v_new ->> 'kind' = 'pickup' then v_eta end,
    (v_new ->> 'leg_distance_m')::integer, (v_new ->> 'leg_duration_s')::integer)
  returning id into v_stop_id;
  update public.bookings as b set pickup_stop_id = v_stop_id where b.id = p_booking_id;
  return v_trip.route_version;
end;
$$;
revoke all on function private.apply_insertion_quote(uuid, uuid, uuid, timestamptz)
  from public, anon, authenticated, service_role;

-- 03 §4.5: the driver accepts a pending request with its insert quote. Returns {outcome, booking_id,
-- price_locked_minor} ('accepted'), or {outcome} ('expired', 'unavailable'), committed; idempotent by
-- p_client_request_id (03 §1.4: a returned outcome is final for its key). No error detail names the passenger's
-- other plans or a coordinate.
create function public.accept_ride_request(
  p_request_id uuid,
  p_route_quote_id uuid,
  p_ack_late_risk boolean default false,
  p_client_request_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.ride_requests;
  v_trip public.trips;
  v_quote private.route_quotes;
  v_new jsonb;
  v_eta timestamptz;
  v_arrival timestamptz;
  v_window_end timestamptz;
  v_booking uuid;
  v_version integer;
  v_constraint text;
  v_member uuid;
begin
  -- 1-2. An active member; a replay returns its stored response (03 §1.4).
  perform private.assert_active_member(v_uid);
  v_response := private.idem_begin(v_uid, 'accept_ride_request', p_client_request_id, jsonb_build_object(
    'request_id', p_request_id, 'route_quote_id', p_route_quote_id, 'ack_late_risk', coalesce(p_ack_late_risk, false)));
  if v_response is not null then
    return v_response;
  end if;

  -- 3. The request, unlocked (its kind, trip and passenger never change), and only the counterpart goes on: the
  -- driver of a request's trip (an invite's passenger with B32). Anyone else gets not_found before any lock, so a
  -- stranger never holds another trip's lock; re-checked under the locks.
  select * into v from public.ride_requests as r where r.id = p_request_id;
  if not found or v.kind <> 'request'
    or not exists (select 1 from public.trips as t where t.id = v.trip_id and t.driver_id = v_uid) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.not_found';
  end if;

  -- 4-7. 03 §1.8: the trip (level 3); the passenger and the driver (level 4, in ascending id: a from-campus window
  -- that grows is checked against both members' other plans, review round 1); the caller still active (RC-18); the
  -- request (level 5).
  select * into v_trip from public.trips as t where t.id = v.trip_id for update;
  for v_member in
    select distinct m from unnest(array[v.passenger_id, v_trip.driver_id]) as m where m is not null order by m
  loop
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_member));
  end loop;
  perform private.assert_active_member(v_uid);
  select * into v from public.ride_requests as r where r.id = p_request_id for update;

  -- 8-9. Not the driver, or a block either way: not_found, as every read of the request answers (03 §1.3: never
  -- reveal a block; the part 2c review). Nothing is cancelled here: a raise commits nothing, and the cancel of a
  -- request a new block separates is the block's own (03 RQ-6).
  if v_trip.driver_id is distinct from v_uid or private.is_blocked_between(v_trip.driver_id, v.passenger_id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.not_found';
  end if;
  if v.status <> 'pending' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['pending'])::text, hint = 'errors.invalid_state';
  end if;

  -- 10. Past its expiry: expired and the passenger told, committed and returned (T-RQ-5).
  if v_now >= v.expires_at then
    perform private.expire_request(v.id, v_now);
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('outcome', 'expired'));
  end if;

  -- 11. The passenger no longer active: cancelled, committed and returned; nobody told.
  if not private.is_active_member(v.passenger_id) then
    perform private.cancel_request(v.id, 'party_inactive', v_now);
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('outcome', 'unavailable'));
  end if;

  -- 12-13. The trip still open, a free seat (a full trip keeps the request pending, 03 §3.4).
  if v_trip.status <> 'scheduled' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status, 'allowed', array['scheduled'])::text,
      hint = 'errors.invalid_state';
  end if;
  if v_trip.seats_booked >= v_trip.seats_total then
    raise exception using errcode = 'PT409', message = 'seat_unavailable',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.seat_unavailable';
  end if;

  -- 14. DL-18: the passenger holds no seat for the same need, and no trip it drives or seat it holds meets this
  -- trip's window. The detail never names the passenger's other plans (they are not the driver's to know).
  if private.user_has_booking_same_need(v.passenger_id, v_trip.direction,
      (v_trip.departure_at at time zone 'Asia/Beirut')::date)
    or private.user_has_overlap(v.passenger_id, v_trip.departure_at, v_trip.window_end_at) then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.booking_conflict';
  end if;

  -- 15. The request's own insert quote: quote_unknown, route_changed, quote_mismatch, quote_expired (03 §3.7).
  v_quote := private.check_insert_quote(p_route_quote_id, v_trip.id, v.id, v_now);
  select s.x into v_new from jsonb_array_elements(v_quote.stops) as s (x) where s.x ->> 'stop_id' is null;
  v_eta := (v_new ->> 'eta_at')::timestamptz;
  v_arrival := (v_quote.stops -> (jsonb_array_length(v_quote.stops) - 1) ->> 'eta_at')::timestamptz;
  -- 02 §6.3.3: the trip's window after the insertion; a from-campus arrival may lengthen it, so the passenger's
  -- overlaps are checked again on the longer window, and the driver's own (DL-18: a seat the driver holds, or
  -- another trip it drives; review round 1). The riders already on the trip keep their bookings' window copies, as a
  -- driver's edit leaves them (03 §3.8; decisions log).
  v_window_end := coalesce(v_trip.latest_arrival_at, v_arrival, v_trip.departure_at + interval '2 hours')
    + interval '30 minutes';
  if v_window_end > v_trip.window_end_at
    and private.user_has_overlap(v.passenger_id, v_trip.departure_at, v_window_end) then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.booking_conflict';
  end if;
  if v_window_end > v_trip.window_end_at
    and private.user_has_overlap(v_trip.driver_id, v_trip.departure_at, v_window_end, v_trip.id) then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('field', 'route_quote_id')::text, hint = 'errors.booking_conflict';
  end if;

  -- 16. 03 §3.7: to the campus, a quote that breaks the promise needs the driver's acknowledgement (T-ST-2, T-ST-3).
  if v_trip.direction = 'to_campus' and v_quote.breaks_promise and not coalesce(p_ack_late_risk, false) then
    raise exception using errcode = 'PT409', message = 'late_risk_not_acknowledged',
      detail = json_build_object('campus_eta_at', v_quote.campus_eta_at, 'latest_arrival_at', v_trip.latest_arrival_at,
        'late_by_s', coalesce(v_quote.late_by_s,
          greatest(0, extract(epoch from v_quote.campus_eta_at - v_trip.latest_arrival_at))::integer))::text,
      hint = 'errors.late_risk_not_acknowledged';
  end if;

  -- The writes, in 03 §1.8's order: the siblings (level 5), the booking (6), the quote on the trip, the moved
  -- bookings and the stops (3, 6, 7). An overlap the checks above could not see (a concurrent seat of the
  -- passenger, or the driver's next trip meeting a longer from-campus window) is booking_conflict (03 §1.3: 23P01
  -- never reaches the client).
  perform private.withdraw_siblings(v.id, v_now);
  begin
    insert into public.bookings (trip_id, passenger_id, driver_id, ride_request_id, status, pickup_label,
      pickup_offset_s, window_start_at, window_end_at, confirmed_at, edit_seq_seen, leg_duration_s, rules_snapshot)
    values (v_trip.id, v.passenger_id, v_trip.driver_id, v.id, 'confirmed', v.pickup_label,
      extract(epoch from v_eta - v_trip.departure_at)::integer, v_trip.departure_at, v_window_end, v_now,
      v_trip.edit_seq,
      -- 02 §6.4.5: the time on board, from the quote: the pickup to the campus, or the campus to the drop-off.
      case when v_trip.direction = 'to_campus' then extract(epoch from v_arrival - v_eta)::integer
        else extract(epoch from v_eta - v_trip.departure_at)::integer end,
      private.rules_snapshot())
    returning id into v_booking;
    v_version := private.apply_insertion_quote(v_trip.id, v_quote.id, v_booking, v_now);
  exception
    when exclusion_violation or unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint in ('bookings_no_overlap', 'trips_no_overlap', 'bookings_live_key', 'bookings_ride_request_key') then
        raise exception using errcode = 'PT409', message = 'booking_conflict',
          detail = json_build_object('field', 'request_id')::text, hint = 'errors.booking_conflict';
      end if;
      raise;
    when check_violation then
      -- A CHECK the quote check did not foresee: its message would hold the row, so only the field goes out.
      perform private.invalid_input('p_route_quote_id', 'check');
  end;
  update public.ride_requests as r set status = 'accepted', booking_id = v_booking, decided_at = v_now
  where r.id = v.id;

  -- 03 §3.20: the passenger is told (a push); the trail (03 §1.7); the open trip screens refresh (02 §7.2).
  perform private.emit('request.accepted', v.passenger_id,
    jsonb_build_object('request_id', v.id, 'trip_id', v_trip.id, 'booking_id', v_booking, 'campus_id', v_trip.campus_id,
      'direction', v_trip.direction),
    'request.accepted:' || v.id::text);
  perform private.audit(v_uid, 'booking.create', 'booking', v_booking::text, jsonb_build_object('trip_id', v_trip.id));
  perform private.broadcast('trip:' || v_trip.id::text, 'trip.updated',
    jsonb_build_object('trip_id', v_trip.id, 'edit_seq', v_trip.edit_seq, 'route_version', v_version));
  return private.idem_finish(v_uid, p_client_request_id,
    jsonb_build_object('outcome', 'accepted', 'booking_id', v_booking, 'price_locked_minor', null));
end;
$$;
revoke all on function public.accept_ride_request(uuid, uuid, boolean, uuid) from public, anon, service_role;
grant execute on function public.accept_ride_request(uuid, uuid, boolean, uuid) to authenticated;
comment on function public.accept_ride_request(uuid, uuid, boolean, uuid) is
  'B33, 03 §4.5: the driver accepts a pending seat request with its insert quote; the booking, the stop and the route, the siblings withdrawn.';

-- B33 part 2b review round 1 (08 V-4, V-9; 02 §6.3.3 Grants): once a rider is accepted, the trip's route line runs
-- through that rider's exact pickup. Until the student answers doc item 19 (f), no member reads it from the table
-- (it was granted with every column) and a requester gets none through get_trip; the driver still gets it there.
-- Interim, fail closed. A later column of trips is granted by the migration that adds it.
revoke select on public.trips from authenticated;
grant select (id, occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at, latest_arrival_at,
  planned_arrival_at, window_end_at, seats_total, seats_booked, is_full, status, route_distance_m, route_duration_s,
  base_distance_m, base_duration_s, route_version, route_status, osrm_dataset_version, edit_seq, notes, payment_mode,
  created_at, updated_at) on public.trips to authenticated;

-- 02 §7.1: get_trip as B31 part 1c made it, with no route line in the requester's view (above).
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
    -- The route runs through the other riders' exact pickups (08 V-4, V-9): none for a requester. Interim, fail
    -- closed; waits for the student (doc item 19 (f); B33 part 2b review round 1).
    'route', null,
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
  'B28, B31, B33, 02 §7.1: the trip page of a member linked to the trip, the driver or a pending requester; not_found otherwise.';
