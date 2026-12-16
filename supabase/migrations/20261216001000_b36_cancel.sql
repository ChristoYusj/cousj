-- B36 part 1, the cancellations (design 02 §4 cancel_reason, §6.3.3, §6.4.5; 03 §1.3, §1.4, §1.8, §3.1 TR-5, §3.5
-- BK-9, BK-10, §3.7 "Removing a stop", §3.13, §4.2 cancel_trip and remove_passenger, §4.6 cancel_booking and
-- get_cancel_terms; BUILD-STEPS B36): the passenger cancels a seat, the driver removes a passenger or cancels the
-- trip, and the app reads the terms first (05 M31). Expand only: a new enum, new nullable columns, a CHECK no
-- existing row breaks (no trip is cancelled before this step), new functions. Not here: the `weekly` and
-- `series_future` scopes (B37, B29 re-create these functions), the money (X6: fee_minor and refund_minor stay null),
-- the conversation's read-only date (B35's table), the live session's end (B38a), the `holiday` exemption of a late
-- trip cancel (private.is_holiday comes with B23b: until then a holiday cancel under 12 h counts as late, the
-- stricter side), and the route recompute itself (the stop removal leaves route_status 'stale'; trip-quote's
-- recompute mode and its retry job, B15, pick it up).

-- 02 §4: why a booking or a trip was cancelled. A passenger cancel without a stated reason is member_choice; a
-- driver's chips are 03 §4.2's six; the rest are the system's.
create type public.cancel_reason as enum ('member_choice', 'schedule_change', 'car_problem', 'illness', 'emergency',
  'other', 'trip_edited', 'trip_cancelled', 'holiday', 'safety_block', 'moderation', 'security_cancel',
  'account_deleted', 'attestation_revoked', 'interrupted', 'renewal_unfunded', 'seat_unavailable');

-- 02 §6.3.3: who cancelled the trip, why, and whether it was late (the driver's < 12 h with a live booking).
alter table public.trips
  add column cancelled_at timestamptz,
  add column cancelled_by public.actor_kind,
  add column cancel_reason_code public.cancel_reason,
  add column cancel_reason_text text constraint trips_cancel_reason_text_chk
    check (private.is_clean_text(cancel_reason_text, 140)),
  add column late_cancel boolean,
  add constraint trips_cancelled_chk check ((status = 'cancelled') = (cancelled_at is not null));
-- 02 §6.3.3 Grants: every column but the money ones; trips is granted column by column (B33 part 2b).
grant select (cancelled_at, cancelled_by, cancel_reason_code, cancel_reason_text, late_cancel) on public.trips
  to authenticated;

-- 02 §6.4.5: the booking's cancellation. bookings is granted whole (02 §6.4.5 Grants), so its passenger and its
-- driver read these through bookings_select.
alter table public.bookings
  add column cancel_reason_code public.cancel_reason,
  add column cancel_reason_text text constraint bookings_cancel_reason_text_chk
    check (private.is_clean_text(cancel_reason_text, 140)),
  add column cancel_lead_s integer,
  add column late_cancel boolean;

-- 03 §3.5 (the seat counter), §3.7 "Removing a stop": a booking still active (confirmed or boarded) when this is
-- called gives back its seat and its stop: the pending stop becomes removed, seats_booked - 1, route_version + 1, and
-- the route 'stale' while the trip still runs, so B15's recompute follows. No other pickup moves (DL-2). Called
-- before the booking leaves its active state, by the cancels (end_booking) and by B38's no-shows (BK-7, BK-8). The
-- caller holds the trip's lock and the booking's (03 §1.8 levels 3 and 6); this takes the stops (level 7). A booking
-- no longer active changes nothing.
create function private.release_booking(p_booking_id uuid) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v public.bookings;
begin
  select * into v from public.bookings as b where b.id = p_booking_id;
  if not found or v.status not in ('confirmed', 'boarded') then
    return;
  end if;
  update public.trip_stops as s set status = 'removed'
  where s.booking_id = v.id and s.status = 'pending';
  update public.trips as t set seats_booked = t.seats_booked - 1, route_version = t.route_version + 1,
    route_status = case when t.status in ('scheduled', 'boarding', 'in_progress') then 'stale'::public.route_status
      else t.route_status end
  where t.id = v.trip_id;
end;
$$;
revoke all on function private.release_booking(uuid) from public, anon, authenticated, service_role;

-- 03 §3.5: end one active booking (into cancelled_by_passenger, cancelled_by_driver or cancelled_by_system) with its
-- reason, its lead and its late flag, after giving back its seat and stop (private.release_booking). No fee, no
-- mark, no notice: the caller decides those. The caller holds the trip's and the booking's locks. Shared by B36's
-- cancels and B39's block (DL-9).
create function private.end_booking(p_booking_id uuid, p_status public.booking_status, p_reason public.cancel_reason,
  p_reason_text text, p_late boolean, p_now timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
begin
  if p_status not in ('cancelled_by_passenger', 'cancelled_by_driver', 'cancelled_by_system') then
    perform private.invalid_input('status', 'cancelled_only');
  end if;
  perform private.release_booking(p_booking_id);
  -- The transition trigger refuses anything but an active booking's way out (02 §9).
  update public.bookings as b set status = p_status, cancelled_at = p_now, cancel_reason_code = p_reason,
    cancel_reason_text = p_reason_text, late_cancel = p_late,
    cancel_lead_s = floor(extract(epoch from t.departure_at - p_now))::integer
  from public.trips as t
  where b.id = p_booking_id and t.id = b.trip_id;
end;
$$;
revoke all on function private.end_booking(uuid, public.booking_status, public.cancel_reason, text, boolean, timestamptz)
  from public, anon, authenticated, service_role;

-- 03 §4.2: the driver's reason, checked once for remove_passenger and cancel_trip. A late cancel needs a code (03
-- §4.2; BK-10's "reason_text required" is read as the code, the text staying optional, as the B36 card writes it:
-- decided by Claude, decisions log); the text is clean and at most cancel.driver_reason_max_chars (140).
create function private.check_driver_reason(p_code public.cancel_reason, p_text text, p_late boolean) returns void
language plpgsql stable set search_path = ''
as $$
begin
  if p_code is not null and p_code not in ('schedule_change', 'car_problem', 'illness', 'emergency', 'holiday', 'other') then
    perform private.invalid_input('reason_code', 'allowed');
  end if;
  if p_text is not null and not private.is_clean_text(p_text,
      least(140, (private.setting('cancel.driver_reason_max_chars') #>> '{}')::integer)) then
    perform private.invalid_input('reason_text', 'clean_text_140');
  end if;
  if p_late and p_code is null then
    perform private.invalid_input('reason_code', 'required');
  end if;
end;
$$;
revoke all on function private.check_driver_reason(public.cancel_reason, text, boolean)
  from public, anon, authenticated, service_role;

-- 03 §4.2, §4.6: only the occurrence scope until B37 (weekly) and B29 (series_future) re-create the RPCs.
create function private.check_cancel_scope(p_scope text) returns void
language plpgsql stable set search_path = ''
as $$
begin
  if p_scope is distinct from 'occurrence' then
    perform private.invalid_input('scope', case when p_scope in ('weekly', 'series_future') then 'not_available'
      else 'allowed' end);
  end if;
end;
$$;
revoke all on function private.check_cancel_scope(text) from public, anon, authenticated, service_role;

-- A rule of the booking's snapshot (03 §1.6: the rules in force at its confirmation), or today's setting when the
-- snapshot lacks it.
create function private.booking_rule(p_booking public.bookings, p_key text) returns integer
language sql stable set search_path = ''
as $$
  select coalesce((p_booking.rules_snapshot ->> p_key)::integer, (private.setting(p_key) #>> '{}')::integer)
$$;
revoke all on function private.booking_rule(public.bookings, text) from public, anon, authenticated, service_role;

-- 03 BK-9: is the passenger's cancel late, and why not when not. Late when now > departure − the window,
-- (free_cancel_until is null or now >= free_cancel_until) and now >= confirmed_at + the grace; written so, since a
-- bare now >= free_cancel_until is null when the column is null and would make every cancel free.
create function private.passenger_cancel_terms(p_booking public.bookings, p_trip public.trips, p_now timestamptz)
returns text
language sql stable set search_path = ''
as $$
  select case
    when not (p_now > p_trip.departure_at - make_interval(hours => private.booking_rule(p_booking, 'cancel.passenger_late_before')))
      then 'window'
    when not (p_booking.free_cancel_until is null or p_now >= p_booking.free_cancel_until) then 'trip_edited'
    when not (p_now >= p_booking.confirmed_at + make_interval(mins => private.booking_rule(p_booking, 'cancel.grace_after_accept_min')))
      then 'window'
    else 'late'
  end
$$;
revoke all on function private.passenger_cancel_terms(public.bookings, public.trips, timestamptz)
  from public, anon, authenticated, service_role;

-- 03 BK-10, TR-5: the driver's window, a booking's snapshot for a removal, today's setting for the trip.
create function private.driver_cancel_is_late(p_departure_at timestamptz, p_hours integer, p_now timestamptz)
returns boolean
language sql immutable set search_path = ''
as $$
  select p_now > p_departure_at - make_interval(hours => p_hours)
$$;
revoke all on function private.driver_cancel_is_late(timestamptz, integer, timestamptz)
  from public, anon, authenticated, service_role;

-- The raising helpers are stable, as private.invalid_input: plpgsql_check folds an immutable call with constant
-- arguments and would report the raise as the caller's error (pnpm db:lint).
create function private.not_found(p_field text) returns void
language plpgsql stable set search_path = ''
as $$
begin
  raise exception using errcode = 'PT404', message = 'not_found', detail = json_build_object('field', p_field)::text,
    hint = 'errors.not_found';
end;
$$;
revoke all on function private.not_found(text) from public, anon, authenticated, service_role;

create function private.late_not_acknowledged() returns void
language plpgsql stable set search_path = ''
as $$
begin
  -- X6 fills fee_minor; until then a late cancel moves no money.
  raise exception using errcode = 'PT409', message = 'late_fee_not_acknowledged',
    detail = json_build_object('fee_minor', null, 'counts_as_late', true)::text, hint = 'errors.late_fee_not_acknowledged';
end;
$$;
revoke all on function private.late_not_acknowledged() from public, anon, authenticated, service_role;

-- 03 §4.6, BK-9: the passenger cancels their seat. Returns {booking_id, status, late, fee_minor, refund_minor}
-- (money with X6). Idempotent by p_client_request_id (03 §1.4).
create function public.cancel_booking(p_booking_id uuid, p_scope text default 'occurrence',
  p_ack_late boolean default false, p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.bookings;
  v_trip public.trips;
  v_late boolean;
begin
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'cancel_booking', p_client_request_id,
    jsonb_build_object('booking_id', p_booking_id, 'scope', p_scope, 'ack_late', coalesce(p_ack_late, false)));
  if v_response is not null then
    return v_response;
  end if;
  perform private.check_cancel_scope(p_scope);

  -- The passenger only; anyone else gets not_found before any lock, and again under the locks.
  select * into v from public.bookings as b where b.id = p_booking_id;
  if not found or v.passenger_id is distinct from v_uid then
    perform private.not_found('booking_id');
  end if;
  -- 03 §1.8: the trip (level 3), the passenger (level 4), the booking (level 6).
  select * into v_trip from public.trips as t where t.id = v.trip_id for update;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select * into v from public.bookings as b where b.id = p_booking_id for update;
  if v.passenger_id is distinct from v_uid then
    perform private.not_found('booking_id');
  end if;
  if v.status <> 'confirmed' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed'])::text, hint = 'errors.invalid_state';
  end if;
  if v_trip.status not in ('scheduled', 'boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['scheduled', 'boarding', 'in_progress'])::text, hint = 'errors.invalid_state';
  end if;

  v_late := private.passenger_cancel_terms(v, v_trip, v_now) = 'late';
  if v_late and not coalesce(p_ack_late, false) then
    perform private.late_not_acknowledged();
  end if;

  perform private.end_booking(v.id, 'cancelled_by_passenger', 'member_choice', null, v_late, v_now);
  if v_late then
    insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, lead_s, status, created_at)
    values (v_uid, 'passenger', 'late_cancel', v_trip.id, v.id,
      floor(extract(epoch from v_trip.departure_at - v_now))::integer, 'confirmed', v_now);
  end if;
  if v.driver_id is not null then
    perform private.emit('booking.cancelled_by_passenger', v.driver_id,
      jsonb_build_object('booking_id', v.id, 'trip_id', v_trip.id, 'campus_id', v_trip.campus_id,
        'direction', v_trip.direction, 'late', v_late),
      'booking.cancelled_by_passenger:' || v.id::text);
  end if;
  perform private.broadcast('trip:' || v_trip.id::text, 'trip.updated',
    jsonb_build_object('trip_id', v_trip.id, 'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version + 1));
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('booking_id', v.id,
    'status', 'cancelled_by_passenger', 'late', v_late, 'fee_minor', null, 'refund_minor', null));
end;
$$;
revoke all on function public.cancel_booking(uuid, text, boolean, uuid) from public, anon, service_role;
grant execute on function public.cancel_booking(uuid, text, boolean, uuid) to authenticated;
comment on function public.cancel_booking(uuid, text, boolean, uuid) is
  'B36, 03 §4.6 BK-9: the passenger cancels their seat; late under 2 h needs the ack; the driver is told.';

-- 03 §4.2, BK-10: the driver removes one passenger. Late under the booking's 12 h needs the ack and a reason code;
-- one driver mark per call. Returns {booking_id, status, late}.
create function public.remove_passenger(p_booking_id uuid, p_scope text default 'occurrence',
  p_reason_code public.cancel_reason default null, p_reason_text text default null, p_ack_late boolean default false,
  p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.bookings;
  v_trip public.trips;
  v_late boolean;
begin
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'remove_passenger', p_client_request_id,
    jsonb_build_object('booking_id', p_booking_id, 'scope', p_scope, 'reason_code', p_reason_code,
      'reason_text', p_reason_text, 'ack_late', coalesce(p_ack_late, false)));
  if v_response is not null then
    return v_response;
  end if;
  perform private.check_cancel_scope(p_scope);

  select * into v from public.bookings as b where b.id = p_booking_id;
  if not found or not exists (select 1 from public.trips as t where t.id = v.trip_id and t.driver_id = v_uid) then
    perform private.not_found('booking_id');
  end if;
  -- 03 §1.8: the trip (3), the passenger (4), the booking (6).
  select * into v_trip from public.trips as t where t.id = v.trip_id for update;
  if v.passenger_id is not null then
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v.passenger_id));
  end if;
  select * into v from public.bookings as b where b.id = p_booking_id for update;
  -- Not the driver, or a block either way: not_found, as the booking reads (bookings_select), before the state.
  if v_trip.driver_id is distinct from v_uid or private.is_blocked_between(v_uid, v.passenger_id) then
    perform private.not_found('booking_id');
  end if;
  if v.status <> 'confirmed' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed'])::text, hint = 'errors.invalid_state';
  end if;
  if v_trip.status not in ('scheduled', 'boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['scheduled', 'boarding', 'in_progress'])::text, hint = 'errors.invalid_state';
  end if;

  v_late := private.driver_cancel_is_late(v_trip.departure_at, private.booking_rule(v, 'cancel.driver_late_before'), v_now);
  perform private.check_driver_reason(p_reason_code, p_reason_text, false);
  if v_late and not coalesce(p_ack_late, false) then
    perform private.late_not_acknowledged();
  end if;
  perform private.check_driver_reason(p_reason_code, p_reason_text, v_late);

  perform private.end_booking(v.id, 'cancelled_by_driver', p_reason_code, p_reason_text, v_late, v_now);
  if v_late then
    insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, lead_s, reason_text, status,
      created_at)
    values (v_uid, 'driver', 'late_cancel', v_trip.id, v.id,
      floor(extract(epoch from v_trip.departure_at - v_now))::integer, p_reason_text, 'confirmed', v_now);
  end if;
  if v.passenger_id is not null then
    perform private.emit('booking.removed_by_driver', v.passenger_id,
      jsonb_strip_nulls(jsonb_build_object('booking_id', v.id, 'trip_id', v_trip.id, 'campus_id', v_trip.campus_id,
        'direction', v_trip.direction, 'late', v_late,
        'reason_code', case when v_late then p_reason_code end, 'reason_text', case when v_late then p_reason_text end)),
      'booking.removed_by_driver:' || v.id::text);
  end if;
  perform private.broadcast('trip:' || v_trip.id::text, 'trip.updated',
    jsonb_build_object('trip_id', v_trip.id, 'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version + 1));
  return private.idem_finish(v_uid, p_client_request_id,
    jsonb_build_object('booking_id', v.id, 'status', 'cancelled_by_driver', 'late', v_late));
end;
$$;
revoke all on function public.remove_passenger(uuid, text, public.cancel_reason, text, boolean, uuid)
  from public, anon, service_role;
grant execute on function public.remove_passenger(uuid, text, public.cancel_reason, text, boolean, uuid) to authenticated;
comment on function public.remove_passenger(uuid, text, public.cancel_reason, text, boolean, uuid) is
  'B36, 03 §4.2 BK-10: the driver removes a passenger; late under 12 h needs the ack and a reason code.';

-- 03 TR-5 on one occurrence, for public.cancel_trip and B29's series cancels (end, pause, skip, series_future):
-- p_driver's trip not yet started is cancelled. Late = under 12 h with at least one live booking (the holiday
-- exemption comes with private.is_holiday, B23b). Every live booking becomes cancelled_by_driver (trip_cancelled),
-- pending requests are cancelled, passengers and requesters are told; a late cancel needs p_ack_late and a reason
-- code and writes one driver mark (booking_id null). The caller has checked p_driver is the caller and holds any
-- series lock (03 §1.8 level 2); this takes the trip and the rest in §1.8's order. Returns {late,
-- refunded_bookings}. DL-17's one push per recipient for a bulk call needs private.emit's operation key (B36's
-- update_trip part); until then each occurrence notifies on its own.
create function private.cancel_trip_core(p_trip_id uuid, p_driver uuid, p_reason_code public.cancel_reason,
  p_reason_text text, p_ack_late boolean, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_uid constant uuid := p_driver;
  v_now constant timestamptz := p_now;
  v_trip public.trips;
  v_late boolean;
  v_live integer;
  v_id uuid;
  v_who uuid;
  v_ctx jsonb;
  v_told uuid[] := '{}';
begin
  -- 03 §1.8: the trip (3), its passengers in ascending id (4), the requests (5), the bookings (6).
  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  if v_trip.driver_id is distinct from v_uid then
    perform private.not_found('trip_id');
  end if;
  if v_trip.status not in ('scheduled', 'boarding') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v_trip.status, 'allowed', array['scheduled', 'boarding'])::text,
      hint = 'errors.invalid_state';
  end if;
  for v_who in
    select distinct b.passenger_id from public.bookings as b
    where b.trip_id = v_trip.id and b.status in ('confirmed', 'boarded') and b.passenger_id is not null
    order by 1
  loop
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_who));
  end loop;
  perform 1 from public.ride_requests as r where r.trip_id = v_trip.id and r.status = 'pending' order by r.id for update;
  perform 1 from public.bookings as b where b.trip_id = v_trip.id and b.status in ('confirmed', 'boarded')
    order by b.id for update;
  select count(*) into v_live from public.bookings as b
  where b.trip_id = v_trip.id and b.status in ('confirmed', 'boarded');

  v_late := v_live > 0 and private.driver_cancel_is_late(v_trip.departure_at,
    (private.setting('cancel.driver_late_before') #>> '{}')::integer, v_now);
  perform private.check_driver_reason(p_reason_code, p_reason_text, false);
  if v_late and not coalesce(p_ack_late, false) then
    perform private.late_not_acknowledged();
  end if;
  perform private.check_driver_reason(p_reason_code, p_reason_text, v_late);

  -- TR-5.
  update public.trips as t set status = 'cancelled', cancelled_at = v_now, cancelled_by = 'member',
    cancel_reason_code = p_reason_code, cancel_reason_text = p_reason_text, late_cancel = v_late
  where t.id = v_trip.id;
  v_ctx := jsonb_strip_nulls(jsonb_build_object('trip_id', v_trip.id, 'campus_id', v_trip.campus_id,
    'direction', v_trip.direction, 'late', v_late, 'reason_code', case when v_late then p_reason_code end,
    'reason_text', case when v_late then p_reason_text end));
  for v_id, v_who in
    select b.id, b.passenger_id from public.bookings as b
    where b.trip_id = v_trip.id and b.status in ('confirmed', 'boarded') order by b.id
  loop
    perform private.end_booking(v_id, 'cancelled_by_driver', 'trip_cancelled', p_reason_text, v_late, v_now);
    if v_who is not null and not (v_who = any (v_told)) then
      perform private.emit('trip.cancelled', v_who, v_ctx, 'trip.cancelled:' || v_trip.id::text || ':' || v_who::text);
      v_told := v_told || v_who;
    end if;
  end loop;
  for v_id, v_who in
    select r.id, r.passenger_id from public.ride_requests as r
    where r.trip_id = v_trip.id and r.status = 'pending' order by r.id
  loop
    perform private.cancel_request(v_id, 'trip_cancelled', v_now);
    if v_who is not null and not (v_who = any (v_told)) then
      perform private.emit('trip.cancelled', v_who, v_ctx, 'trip.cancelled:' || v_trip.id::text || ':' || v_who::text);
      v_told := v_told || v_who;
    end if;
  end loop;
  if v_late then
    insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, lead_s, reason_text, status,
      created_at)
    values (v_uid, 'driver', 'late_cancel', v_trip.id, null,
      floor(extract(epoch from v_trip.departure_at - v_now))::integer, p_reason_text, 'confirmed', v_now);
  end if;
  perform private.broadcast('trip:' || v_trip.id::text, 'trip.updated',
    jsonb_build_object('trip_id', v_trip.id, 'edit_seq', v_trip.edit_seq,
      'route_version', (select t.route_version from public.trips as t where t.id = v_trip.id)));
  return jsonb_build_object('late', v_late, 'refunded_bookings', v_live);
end;
$$;
revoke all on function private.cancel_trip_core(uuid, uuid, public.cancel_reason, text, boolean, timestamptz)
  from public, anon, authenticated, service_role;

-- 03 §4.2: the driver cancels one trip not yet started (TR-5, private.cancel_trip_core). Returns
-- {cancelled_trip_ids, late, refunded_bookings}. Idempotent by p_client_request_id.
create function public.cancel_trip(p_trip_id uuid, p_scope text default 'occurrence',
  p_reason_code public.cancel_reason default null, p_reason_text text default null, p_ack_late boolean default false,
  p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_response jsonb;
  v_core jsonb;
begin
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'cancel_trip', p_client_request_id,
    jsonb_build_object('trip_id', p_trip_id, 'scope', p_scope, 'reason_code', p_reason_code,
      'reason_text', p_reason_text, 'ack_late', coalesce(p_ack_late, false)));
  if v_response is not null then
    return v_response;
  end if;
  perform private.check_cancel_scope(p_scope);
  if not exists (select 1 from public.trips as t where t.id = p_trip_id and t.driver_id = v_uid) then
    perform private.not_found('trip_id');
  end if;
  v_core := private.cancel_trip_core(p_trip_id, v_uid, p_reason_code, p_reason_text, p_ack_late, now());
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('cancelled_trip_ids',
    jsonb_build_array(p_trip_id)) || v_core);
end;
$$;
revoke all on function public.cancel_trip(uuid, text, public.cancel_reason, text, boolean, uuid)
  from public, anon, service_role;
grant execute on function public.cancel_trip(uuid, text, public.cancel_reason, text, boolean, uuid) to authenticated;
comment on function public.cancel_trip(uuid, text, public.cancel_reason, text, boolean, uuid) is
  'B36, 03 §4.2 TR-5: the driver cancels a trip not yet started; late under 12 h with a live booking needs the ack and a code.';

-- 03 §4.6 (read; 05 M31): the terms the cancel will apply, from the same rules. p_booking_id for its passenger
-- (cancel_booking) or its trip's driver (remove_passenger); p_trip_id for the trip's driver (cancel_trip). Returns
-- {free, reason (window, trip_edited or late), counts_as_late, fee_pct, fee_minor (X6), reason_required,
-- passengers_affected}. Nothing is written; the cancel call recomputes.
create function public.get_cancel_terms(p_booking_id uuid default null, p_trip_id uuid default null,
  p_scope text default 'occurrence') returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v public.bookings;
  v_trip public.trips;
  v_reason text;
  v_driver boolean;
  v_live integer;
begin
  perform private.assert_not_deleted(v_uid);
  if (p_booking_id is null) = (p_trip_id is null) then
    perform private.invalid_input('booking_id', 'booking_or_trip');
  end if;
  perform private.check_cancel_scope(p_scope);

  if p_booking_id is not null then
    select * into v from public.bookings as b where b.id = p_booking_id;
    if found then
      select * into v_trip from public.trips as t where t.id = v.trip_id;
    end if;
    -- coalesce: a deleted passenger (null) or a missing trip must never fall through to the terms.
    v_driver := coalesce(v_trip.driver_id = v_uid and not private.is_blocked_between(v_uid, v.passenger_id), false);
    if v.id is null or not (coalesce(v.passenger_id = v_uid, false) or v_driver) then
      perform private.not_found('booking_id');
    end if;
    -- Terms only for what the cancel would accept (review round 1): a live seat on a running trip.
    if v.status <> 'confirmed' or v_trip.status not in ('scheduled', 'boarding', 'in_progress') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v.status, 'trip_state', v_trip.status)::text, hint = 'errors.invalid_state';
    end if;
    if v_driver then
      v_reason := case when private.driver_cancel_is_late(v_trip.departure_at,
        private.booking_rule(v, 'cancel.driver_late_before'), v_now) then 'late' else 'window' end;
      v_live := 1;
    else
      v_reason := private.passenger_cancel_terms(v, v_trip, v_now);
    end if;
  else
    select * into v_trip from public.trips as t where t.id = p_trip_id;
    if not found or v_trip.driver_id is distinct from v_uid then
      perform private.not_found('trip_id');
    end if;
    if v_trip.status not in ('scheduled', 'boarding') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v_trip.status, 'allowed', array['scheduled', 'boarding'])::text,
        hint = 'errors.invalid_state';
    end if;
    v_driver := true;
    select count(*) into v_live from public.bookings as b
    where b.trip_id = v_trip.id and b.status in ('confirmed', 'boarded');
    v_reason := case when v_live > 0 and private.driver_cancel_is_late(v_trip.departure_at,
      (private.setting('cancel.driver_late_before') #>> '{}')::integer, v_now) then 'late' else 'window' end;
  end if;

  return jsonb_build_object('free', v_reason <> 'late', 'reason', v_reason, 'counts_as_late', v_reason = 'late',
    'fee_pct', null, 'fee_minor', null, 'reason_required', v_driver and v_reason = 'late',
    'passengers_affected', case when v_driver then v_live end);
end;
$$;
revoke all on function public.get_cancel_terms(uuid, uuid, text) from public, anon, service_role;
grant execute on function public.get_cancel_terms(uuid, uuid, text) to authenticated;
comment on function public.get_cancel_terms(uuid, uuid, text) is
  'B36, 03 §4.6: the cancel terms (free, why, late, the reason needed) for the passenger or the driver; read only.';
