-- B38 part 2c, the arrival and the end of the trip (03 §1.8, §3.1 TR-6, TR-7, TR-8, §3.5 BK-6, BK-13, §3.9, §4.7
-- report_arrival, confirm_arrival, interrupt_trip, §6 auto-close and trip-tick; DL-19). Recorded, no money: X6 adds
-- the tiers, release_at and the holds. No coordinate is read or stored: the evidence is buckets only.
--
-- « Arrived » (the driver, trip level) and « Dropped off » (the driver, a list), « I've arrived safely » (the
-- passenger) and the auto-close (planned arrival + 2 h) complete the seats on board (BK-6, the passenger's Verified
-- milestone) and arrive the trip once none is left (TR-6). 24 h after the arrival, with every seat final, every
-- mark's window closed and no open dispute, the minute tick completes the trip (TR-8, the driver's Verified milestone
-- when a seat was completed). An interrupt cancels a running trip (TR-7): 'other' cancels the seats on board as the
-- driver's late cancel, the three others put them before staff as system disputes.
--
-- Not here: the geofence source, the late evaluation and late_status (B38c; geofence is refused as invalid_input
-- until then); the live session's end (B38a); the chat's read-only date (B35's conversations); the tiers, release_at
-- and final_paid_seats (X6, X3); the driver's reminder at the planned arrival + 30 min, which 03 §3.20's catalogue
-- has no event for yet (decisions log).

-- BK-6 on one seat the caller holds locked with its trip: a live seat (confirmed or boarded) is completed at p_now by
-- p_source, leaves the seat counter (03 §3.5: seats_booked counts the live seats) and its pending stops are done.
-- Returns whether the seat was live. The caller records the passenger's Verified milestone (DL-19) last in its
-- transaction, in ascending id (03 §1.8 level 10), through private.mark_verified_all.
create function private.complete_booking(p_booking_id uuid, p_source public.arrival_source, p_now timestamptz)
returns boolean
language plpgsql volatile set search_path = ''
as $$
declare
  v_trip uuid;
begin
  update public.bookings as b set status = 'completed', completed_at = p_now, arrival_source = p_source
  where b.id = p_booking_id and b.status in ('confirmed', 'boarded')
  returning b.trip_id into v_trip;
  if not found then
    return false;
  end if;
  update public.trip_stops as s set status = 'done' where s.booking_id = p_booking_id and s.status = 'pending';
  update public.trips as t set seats_booked = t.seats_booked - 1 where t.id = v_trip;
  return true;
end;
$$;

-- DL-19, 03 §1.8 level 10: records the Verified milestone of each member, at p_at, in ascending id; called last in
-- the transaction by the completing transitions, which collect the members they mark.
create function private.mark_verified_all(p_uids uuid[], p_at timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_uid uuid;
begin
  for v_uid in select distinct x.id from unnest(p_uids) as x (id) where x.id is not null order by x.id loop
    perform private.mark_verified(v_uid, p_at);
  end loop;
end;
$$;

-- TR-6 on a trip the caller holds locked: a running trip with no live seat left arrives at p_now by p_source, and its
-- remaining stops are done. Returns the trip's status.
create function private.arrive_trip(p_trip_id uuid, p_source public.arrival_source, p_now timestamptz)
returns public.trip_status
language plpgsql volatile set search_path = ''
as $$
declare
  v_status public.trip_status;
begin
  select t.status into v_status from public.trips as t where t.id = p_trip_id;
  if v_status is distinct from 'in_progress' or exists (select 1 from public.bookings as b
      where b.trip_id = p_trip_id and b.status in ('confirmed', 'boarded')) then
    return v_status;
  end if;
  update public.trips as t set status = 'arrived', arrived_at = p_now, arrival_source = p_source
  where t.id = p_trip_id;
  update public.trip_stops as s set status = 'done' where s.trip_id = p_trip_id and s.status = 'pending';
  return 'arrived'::public.trip_status;
end;
$$;

-- 03 §4.7 report_arrival: the trip's driver, from the departure. p_booking_ids null is the trip-level « Arrived »
-- (every seat on board, and a trip-level event), a list is « Dropped off ». A tap earlier than plausible (03 §3.9:
-- the departure + max(arrival.too_early_floor_s, arrival.too_early_leg_factor × the seat's leg)) needs
-- p_confirm_early and is stored with the too_early flag. A driver_no_show seat it covers is disputed by the system
-- while the driver's mark waits (BK-13, T-NS-6); a no-show or a seat already final is skipped (T-ARR-5).
-- assert_not_deleted: a trip in progress can always be finished. Idempotent by p_client_event_id.
create function public.report_arrival(p_trip_id uuid, p_booking_ids uuid[], p_source text, p_client_event_id uuid,
  p_client_ts timestamptz, p_evidence jsonb default '{}', p_confirm_early boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_evidence constant jsonb := coalesce(p_evidence, '{}'::jsonb);
  -- 02 §6.10.2's effective_ts: the device's time, never later than the receipt (T-ARR-8).
  v_effective constant timestamptz := least(coalesce(p_client_ts, now()), now());
  v_floor_s integer;
  v_factor numeric;
  v public.trips;
  v_id uuid;
  v_status public.booking_status;
  v_passenger uuid;
  v_early boolean;
  v_mark public.reliability_events;
  v_completed uuid[] := '{}'::uuid[];
  v_disputed uuid[] := '{}'::uuid[];
  v_verify uuid[] := '{}'::uuid[];
begin
  perform private.assert_not_deleted(v_uid);
  if p_client_event_id is null then
    perform private.invalid_input('client_event_id', 'required');
  end if;
  if p_source is null or p_source not in ('driver_tap', 'geofence') then
    perform private.invalid_input('source', 'allowed');
  end if;
  if p_source = 'geofence' then
    perform private.invalid_input('source', 'not_available'); -- B38c
  end if;
  if jsonb_typeof(v_evidence) <> 'object' or not private.arrival_evidence_ok(v_evidence) then
    perform private.invalid_input('evidence', 'allowed');
  end if;
  if p_booking_ids is not null and (cardinality(p_booking_ids) = 0 or cardinality(p_booking_ids) > 8
      or array_position(p_booking_ids, null) is not null) then
    perform private.invalid_input('booking_ids', 'allowed');
  end if;
  select * into v from public.trips as t where t.id = p_trip_id and t.driver_id = v_uid;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;

  -- 03 §1.8: the trip, then its bookings in id order.
  perform 1 from public.trips as t where t.id = v.id for update;
  if v_now < v.departure_at then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v.departure_at)::text, hint = 'errors.too_early';
  end if;
  if exists (select 1 from public.arrival_events as e where e.trip_id = v.id
      and e.client_event_id = p_client_event_id) then
    -- A replay: the current state of the seats the call stored an event for.
    select coalesce(array_agg(b.id order by b.id) filter (where b.status = 'completed'), '{}'),
      coalesce(array_agg(b.id order by b.id) filter (where b.status = 'disputed'), '{}')
    into v_completed, v_disputed
    from public.bookings as b
    where b.id in (select e.booking_id from public.arrival_events as e where e.trip_id = v.id
      and e.client_event_id = p_client_event_id and e.kind = 'arrived');
    return jsonb_build_object('completed_booking_ids', to_jsonb(v_completed), 'disputed_booking_ids',
      to_jsonb(v_disputed), 'trip_status', (select t.status from public.trips as t where t.id = v.id),
      'late_status', null);
  end if;
  perform private.advance_trip(v.id, v_now);
  select * into v from public.trips as t where t.id = v.id;
  if v.status <> 'in_progress' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v.status, 'allowed', array['in_progress'])::text,
      hint = 'errors.invalid_state';
  end if;
  if p_booking_ids is not null and exists (select 1 from unnest(p_booking_ids) as x (id)
      where not exists (select 1 from public.bookings as b where b.id = x.id and b.trip_id = v.id)) then
    perform private.invalid_input('booking_ids', 'not_on_trip');
  end if;
  perform 1 from public.bookings as b
  where b.trip_id = v.id and (p_booking_ids is null or b.id = any (p_booking_ids))
  order by b.id for update;

  -- 03 §3.9 too_early, checked over every seat the tap stores an event for (the live seats and the driver_no_show
  -- seats whose mark still waits, as the loop below) and, for the trip-level tap, the floor, before anything is
  -- stored.
  v_floor_s := (private.setting('arrival.too_early_floor_s') #>> '{}')::integer;
  v_factor := (private.setting('arrival.too_early_leg_factor') #>> '{}')::numeric;
  v_early := (p_booking_ids is null and v_effective < v.departure_at + pg_catalog.make_interval(secs => v_floor_s))
    or exists (select 1 from public.bookings as b
      where b.trip_id = v.id and (p_booking_ids is null or b.id = any (p_booking_ids))
        and (b.status in ('confirmed', 'boarded') or b.status = 'driver_no_show' and exists (
          select 1 from public.reliability_events as r where r.booking_id = b.id and r.kind = 'no_show'
            and r.role = 'driver' and r.status = 'pending' and r.contest_until > v_now))
        and v_effective < v.departure_at
          + pg_catalog.make_interval(secs => greatest(v_floor_s, v_factor * coalesce(b.leg_duration_s, 0))));
  if v_early and not coalesce(p_confirm_early, false) then
    raise exception using errcode = 'PT409', message = 'confirm_early_required',
      detail = json_build_object('field', 'arrival')::text, hint = 'errors.confirm_early_required';
  end if;

  for v_id, v_status, v_passenger, v_early in
    select b.id, b.status, b.passenger_id, v_effective < v.departure_at
        + pg_catalog.make_interval(secs => greatest(v_floor_s, v_factor * coalesce(b.leg_duration_s, 0)))
    from public.bookings as b
    where b.trip_id = v.id and (p_booking_ids is null or b.id = any (p_booking_ids))
      and b.status in ('confirmed', 'boarded', 'driver_no_show')
    order by b.id
  loop
    if v_status = 'driver_no_show' then
      -- BK-13: only while the driver's mark still waits; a mark already decided leaves the seat as it is.
      select * into v_mark from public.reliability_events as r
      where r.booking_id = v_id and r.kind = 'no_show' and r.role = 'driver'
      for update;
      if not found or v_mark.status <> 'pending' or v_mark.contest_until <= v_now then
        continue;
      end if;
    end if;
    insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, client_ts,
      received_at, flags, evidence)
    values (v.id, v_id, 'arrived', 'driver_tap', v_uid, p_client_event_id, p_client_ts, v_now,
      case when v_early then array['too_early']::public.arrival_flag[] else '{}' end, v_evidence);
    if v_status = 'driver_no_show' then
      perform private.open_dispute(v_id, 'conflicting_no_show', null, 'system', null, null, null, v_mark.id, v_now);
      v_disputed := v_disputed || v_id;
    else
      perform private.complete_booking(v_id, 'driver_tap', v_now);
      v_completed := v_completed || v_id;
      v_verify := v_verify || v_passenger;
      if v_passenger is not null then
        perform private.emit('arrival.recorded', v_passenger, jsonb_build_object('trip_id', v.id, 'booking_id', v_id,
          'campus_id', v.campus_id, 'direction', v.direction), 'arrival.recorded:' || v_id::text);
      end if;
    end if;
  end loop;
  if p_booking_ids is null then
    insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, client_ts,
      received_at, flags, evidence)
    values (v.id, null, 'arrived', 'driver_tap', v_uid, p_client_event_id, p_client_ts, v_now,
      case when v_effective < v.departure_at + pg_catalog.make_interval(secs => v_floor_s)
        then array['too_early']::public.arrival_flag[] else '{}' end, v_evidence);
  end if;

  v.status := private.arrive_trip(v.id, 'driver_tap', v_now);
  perform private.broadcast('trip:' || v.id::text, 'trip.updated', jsonb_build_object('trip_id', v.id,
    'edit_seq', v.edit_seq, 'route_version', (select t.route_version from public.trips as t where t.id = v.id)));
  perform private.mark_verified_all(v_verify, v_now);
  return jsonb_build_object('completed_booking_ids', to_jsonb(v_completed), 'disputed_booking_ids',
    to_jsonb(v_disputed), 'trip_status', v.status, 'late_status', null);
end;
$$;

-- 03 §4.7 confirm_arrival (« I've arrived safely »): the booking's passenger, from the departure, for a seat
-- confirmed, boarded or already completed, while the trip runs or has arrived. One passenger_confirmed event per seat;
-- a live seat is completed (BK-6) and the trip arrives when it was the last one on board (TR-6). The tier (T0) and
-- release_at come with X6, so release_at is null. assert_not_deleted. Idempotent by p_client_event_id.
create function public.confirm_arrival(p_booking_id uuid, p_client_event_id uuid, p_client_ts timestamptz default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v public.bookings;
  v_trip public.trips;
begin
  perform private.assert_not_deleted(v_uid);
  if p_client_event_id is null then
    perform private.invalid_input('client_event_id', 'required');
  end if;
  select * into v from public.bookings as b where b.id = p_booking_id;
  if not found or v_uid is null or v.passenger_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'booking_id')::text, hint = 'errors.not_found';
  end if;
  -- 03 §1.8: the trip, then the booking; the clock first.
  perform 1 from public.trips as t where t.id = v.trip_id for update;
  select * into v from public.bookings as b where b.id = p_booking_id for update;
  perform private.advance_trip(v.trip_id, v_now);
  select * into v_trip from public.trips as t where t.id = v.trip_id;
  if private.trip_day_replay(v.trip_id, v.id, p_client_event_id) or exists (select 1 from public.arrival_events as e
      where e.booking_id = v.id and e.kind = 'passenger_confirmed') then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'trip_status', v_trip.status,
      'release_at', null);
  end if;
  if v.status not in ('confirmed', 'boarded', 'completed') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed', 'boarded', 'completed'])::text,
      hint = 'errors.invalid_state';
  end if;
  if v_now < v_trip.departure_at then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v_trip.departure_at)::text, hint = 'errors.too_early';
  end if;
  if v_trip.status not in ('in_progress', 'arrived') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['in_progress', 'arrived'])::text, hint = 'errors.invalid_state';
  end if;

  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, client_ts,
    received_at)
  values (v.trip_id, v.id, 'passenger_confirmed', 'passenger_tap', v_uid, p_client_event_id, p_client_ts, v_now);
  if private.complete_booking(v.id, 'passenger_tap', v_now) then
    v_trip.status := private.arrive_trip(v.trip_id, 'passenger_tap', v_now);
    perform private.broadcast('trip:' || v.trip_id::text, 'trip.updated', jsonb_build_object('trip_id', v.trip_id,
      'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version));
    perform private.mark_verified_all(array[v.passenger_id], v_now);
  end if;
  return jsonb_build_object('booking_id', v.id, 'status', 'completed', 'trip_status', v_trip.status,
    'release_at', null);
end;
$$;

-- 03 §4.7 interrupt_trip (TR-7): the trip's driver, while it runs. The trip is cancelled ('interrupted'); with
-- 'other' each seat on board is the driver's late cancel (BK-10: cancelled_by_driver, one late_cancel mark on the
-- driver per call); with breakdown, accident or emergency each seat on board goes to staff as a system
-- interrupted_trip dispute, with no automatic mark, and the driver's note kept on it. Pending requests are cancelled;
-- the passengers are told trip.cancelled. assert_not_deleted: a trip in progress can always be ended. Idempotent by
-- p_client_event_id. The Urgence screen is the app's (05 M50).
create function public.interrupt_trip(p_trip_id uuid, p_reason text, p_note text, p_client_event_id uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v public.trips;
  v_id uuid;
  v_who uuid;
  v_ctx jsonb;
  v_told uuid[] := '{}'::uuid[];
  v_cancelled uuid[] := '{}'::uuid[];
  v_disputed uuid[] := '{}'::uuid[];
begin
  perform private.assert_not_deleted(v_uid);
  if p_client_event_id is null then
    perform private.invalid_input('client_event_id', 'required');
  end if;
  if p_reason is null or p_reason not in ('breakdown', 'accident', 'emergency', 'other') then
    perform private.invalid_input('reason', 'allowed');
  end if;
  if p_note is not null and not private.is_clean_text(p_note, 500) then
    perform private.invalid_input('note', 'clean_text_500');
  end if;
  select * into v from public.trips as t where t.id = p_trip_id and t.driver_id = v_uid;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;

  -- 03 §1.8: the trip (3), its passengers in ascending id (4), the requests (5), the bookings (6).
  perform 1 from public.trips as t where t.id = v.id for update;
  if exists (select 1 from public.arrival_events as e where e.trip_id = v.id and e.booking_id is null
      and e.kind = 'interrupted' and e.client_event_id = p_client_event_id) then
    select coalesce(array_agg(b.id order by b.id) filter (where b.status = 'cancelled_by_driver'), '{}'),
      coalesce(array_agg(b.id order by b.id) filter (where b.status = 'disputed'), '{}')
    into v_cancelled, v_disputed
    from public.bookings as b
    where b.id in (select e.booking_id from public.arrival_events as e where e.trip_id = v.id
      and e.kind = 'interrupted' and e.client_event_id = p_client_event_id);
    return jsonb_build_object('trip_id', v.id, 'status', (select t.status from public.trips as t where t.id = v.id),
      'cancelled_booking_ids', to_jsonb(v_cancelled), 'disputed_booking_ids', to_jsonb(v_disputed));
  end if;
  perform private.advance_trip(v.id, v_now);
  select * into v from public.trips as t where t.id = v.id;
  if v.status <> 'in_progress' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v.status, 'allowed', array['in_progress'])::text,
      hint = 'errors.invalid_state';
  end if;
  for v_who in
    select distinct b.passenger_id from public.bookings as b
    where b.trip_id = v.id and b.status in ('confirmed', 'boarded') and b.passenger_id is not null
    order by 1
  loop
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_who));
  end loop;
  perform 1 from public.ride_requests as r where r.trip_id = v.id and r.status = 'pending' order by r.id for update;
  perform 1 from public.bookings as b where b.trip_id = v.id and b.status in ('confirmed', 'boarded')
  order by b.id for update;

  -- Late (BK-10) only for 'other' with a seat on board, as the mark below.
  update public.trips as t set status = 'cancelled', cancelled_at = v_now, cancelled_by = 'member',
    cancel_reason_code = 'interrupted', late_cancel = p_reason = 'other' and exists (select 1
      from public.bookings as b where b.trip_id = v.id and b.status in ('confirmed', 'boarded'))
  where t.id = v.id;
  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
  values (v.id, null, 'interrupted', 'driver_tap', v_uid, p_client_event_id, v_now);
  v_ctx := jsonb_build_object('trip_id', v.id, 'campus_id', v.campus_id, 'direction', v.direction,
    'reason_code', 'interrupted');
  for v_id, v_who in
    select b.id, b.passenger_id from public.bookings as b
    where b.trip_id = v.id and b.status in ('confirmed', 'boarded') order by b.id
  loop
    insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
    values (v.id, v_id, 'interrupted', 'driver_tap', v_uid, p_client_event_id, v_now);
    if p_reason = 'other' then
      perform private.end_booking(v_id, 'cancelled_by_driver', 'interrupted', null, true, v_now);
      v_cancelled := v_cancelled || v_id;
    else
      perform private.release_booking(v_id);
      perform private.open_dispute(v_id, 'interrupted_trip', null, 'system', null,
        case when p_reason in ('accident', 'emergency') then 'accident_or_emergency' end, p_note, null,
        v_now + pg_catalog.make_interval(mins => (private.setting('contest.window') #>> '{}')::integer));
      v_disputed := v_disputed || v_id;
    end if;
    if v_who is not null and not (v_who = any (v_told)) then
      perform private.emit('trip.cancelled', v_who, v_ctx, 'trip.cancelled:' || v.id::text || ':' || v_who::text);
      v_told := v_told || v_who;
    end if;
  end loop;
  for v_id in
    select r.id from public.ride_requests as r where r.trip_id = v.id and r.status = 'pending' order by r.id
  loop
    perform private.cancel_request(v_id, 'trip_cancelled', v_now);
  end loop;
  if p_reason = 'other' and cardinality(v_cancelled) > 0 then
    insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, lead_s, status, created_at)
    values (v_uid, 'driver', 'late_cancel', v.id, null,
      floor(extract(epoch from v.departure_at - v_now))::integer, 'confirmed', v_now);
  end if;
  perform private.broadcast('trip:' || v.id::text, 'trip.updated', jsonb_build_object('trip_id', v.id,
    'edit_seq', v.edit_seq, 'route_version', (select t.route_version from public.trips as t where t.id = v.id)));
  return jsonb_build_object('trip_id', v.id, 'status', 'cancelled', 'cancelled_booking_ids', to_jsonb(v_cancelled),
    'disputed_booking_ids', to_jsonb(v_disputed));
end;
$$;

-- 03 §6 auto-close (every 5 minutes): a running trip whose planned arrival + trip.auto_close_after (2 h) has passed
-- is closed: each seat still on board is completed by the cron with an auto_closed event (BK-6, the passenger's
-- Verified milestone), a trip-level auto_closed event is written and the trip arrives (TR-6). As a queue (SKIP
-- LOCKED); one failing trip is skipped and named, the others still close. Returns how many trips closed.
create function private.job_auto_close(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_after constant interval := pg_catalog.make_interval(mins => (private.setting('trip.auto_close_after') #>> '{}')::integer);
  v_run bigint;
  v_trip uuid;
  v_id uuid;
  v_passenger uuid;
  v_closed uuid[];
  v_verify uuid[] := '{}'::uuid[];
  v_rows integer := 0;
  v_errors text[] := '{}'::text[];
begin
  insert into private.job_runs (job, started_at) values ('auto-close', pg_catalog.clock_timestamp())
  returning id into v_run;
  for v_trip in
    select t.id from public.trips as t
    where t.status = 'in_progress' and t.planned_arrival_at + v_after <= p_now
    order by t.planned_arrival_at, t.id
    for update skip locked
  loop
    begin
      v_closed := '{}'::uuid[];
      for v_id, v_passenger in
        select b.id, b.passenger_id from public.bookings as b
        where b.trip_id = v_trip and b.status in ('confirmed', 'boarded')
        order by b.id for update
      loop
        insert into public.arrival_events (trip_id, booking_id, kind, source, received_at)
        values (v_trip, v_id, 'auto_closed', 'cron', p_now);
        perform private.complete_booking(v_id, 'cron', p_now);
        v_closed := v_closed || v_passenger;
      end loop;
      insert into public.arrival_events (trip_id, booking_id, kind, source, received_at)
      values (v_trip, null, 'auto_closed', 'cron', p_now);
      if private.arrive_trip(v_trip, 'cron', p_now) = 'arrived' then
        v_rows := v_rows + 1;
      end if;
      perform private.broadcast('trip:' || v_trip::text, 'trip.updated', (select jsonb_build_object('trip_id', t.id,
        'edit_seq', t.edit_seq, 'route_version', t.route_version) from public.trips as t where t.id = v_trip));
      v_verify := v_verify || v_closed; -- only once this trip's block has succeeded
    exception when others then
      v_errors := v_errors || (v_trip::text || ': ' || sqlstate);
      raise warning 'job_auto_close: trip % skipped (%)', v_trip, sqlstate;
    end;
  end loop;
  perform private.mark_verified_all(v_verify, p_now);
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;

-- 03 §3.1 TR-8, §6 trip-tick: an arrived trip completes once contest.window (24 h) has passed since its arrival,
-- every seat is final (none live or disputed), no mark of the trip waits or is disputed and no dispute of the trip
-- is open; with at least one completed seat its driver's Verified milestone is recorded at completed_at (DL-19).
-- As a queue (SKIP LOCKED), re-checked under the lock; one failing trip is skipped. Returns how many completed.
create function private.job_complete_trips(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_window constant interval := pg_catalog.make_interval(mins => (private.setting('contest.window') #>> '{}')::integer);
  v_trip uuid;
  v_driver uuid;
  v_verify uuid[] := '{}'::uuid[];
  v_rows integer := 0;
begin
  for v_trip in
    select t.id from public.trips as t
    where t.status = 'arrived' and t.arrived_at + v_window <= p_now
    order by t.arrived_at, t.id
    for update skip locked
  loop
    begin
      continue when exists (select 1 from public.bookings as b
          where b.trip_id = v_trip and b.status in ('confirmed', 'boarded', 'disputed'))
        or exists (select 1 from public.disputes as d where d.trip_id = v_trip and d.status = 'open')
        or exists (select 1 from public.reliability_events as r
          where r.trip_id = v_trip and r.status in ('pending', 'disputed'));
      update public.trips as t set status = 'completed', completed_at = p_now
      where t.id = v_trip
      returning t.driver_id into v_driver;
      if v_driver is not null and exists (select 1 from public.bookings as b
          where b.trip_id = v_trip and b.status = 'completed') then
        v_verify := v_verify || v_driver;
      end if;
      v_rows := v_rows + 1;
    exception when others then
      raise warning 'job_complete_trips: trip % skipped (%)', v_trip, sqlstate;
    end;
  end loop;
  perform private.mark_verified_all(v_verify, p_now);
  return v_rows;
end;
$$;

-- 03 §6 trip-tick, now completing the trips (B38 part 2b's version plus one sub-step, after the contest windows).
create or replace function private.job_trip_tick(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_rows integer := 0;
  v_errors text[] := '{}'::text[];
begin
  insert into private.job_runs (job, started_at) values ('trip-tick', pg_catalog.clock_timestamp())
  returning id into v_run;
  begin
    v_rows := v_rows + private.job_advance_trips(p_now);
  exception when others then
    v_errors := v_errors || ('advance_trips: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_expire_requests(p_now);
  exception when others then
    v_errors := v_errors || ('expire_requests: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_close_contest_windows(p_now);
  exception when others then
    v_errors := v_errors || ('close_contest_windows: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_complete_trips(p_now);
  exception when others then
    v_errors := v_errors || ('complete_trips: ' || sqlstate);
  end;
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;

revoke all on function private.complete_booking(uuid, public.arrival_source, timestamptz)
  from public, anon, authenticated, service_role;
revoke all on function private.mark_verified_all(uuid[], timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.arrive_trip(uuid, public.arrival_source, timestamptz)
  from public, anon, authenticated, service_role;
revoke all on function private.job_auto_close(timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.job_complete_trips(timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.job_trip_tick(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.report_arrival(uuid, uuid[], text, uuid, timestamptz, jsonb, boolean)
  from public, anon, service_role;
revoke all on function public.confirm_arrival(uuid, uuid, timestamptz) from public, anon, service_role;
revoke all on function public.interrupt_trip(uuid, text, text, uuid) from public, anon, service_role;
grant execute on function public.report_arrival(uuid, uuid[], text, uuid, timestamptz, jsonb, boolean) to authenticated;
grant execute on function public.confirm_arrival(uuid, uuid, timestamptz) to authenticated;
grant execute on function public.interrupt_trip(uuid, text, text, uuid) to authenticated;

-- 03 §6: auto-close every 5 minutes at offset 2 (UTC; the job computes nothing from the session time zone).
select cron.schedule('auto-close', '2-59/5 * * * *', 'select private.job_auto_close(now())');

comment on function public.report_arrival(uuid, uuid[], text, uuid, timestamptz, jsonb, boolean) is
  'B38, 03 §4.7 TR-6 BK-6: the driver''s « Arrived » (null list) or « Dropped off » (a list), from the departure; an early tap needs p_confirm_early.';
comment on function public.confirm_arrival(uuid, uuid, timestamptz) is
  'B38, 03 §4.7 BK-6: the passenger''s « I''ve arrived safely », from the departure; one confirmation per seat.';
comment on function public.interrupt_trip(uuid, text, text, uuid) is
  'B38, 03 §4.7 TR-7: the driver ends a running trip; other is a late cancel, the three others go to staff as disputes.';
