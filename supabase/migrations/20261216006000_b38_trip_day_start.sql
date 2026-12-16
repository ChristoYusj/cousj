-- B38 part 2a, the start of the trip day (03 §3.1 TR-2, TR-3, TR-4; §3.5 BK-5; §3.11 step 1; §4.7 start_trip,
-- signal_at_pickup, mark_boarded; §6 trip-tick). The trip clock moves one locked trip (private.advance_trip), the
-- minute tick runs it over every due trip (private.job_advance_trips), and the trip-day RPCs run it first, so a
-- scheduled trip past its T−15 is boarding before a tap is checked (03 §4.7). Every tap is an arrival_events row,
-- with the replay key (trip_id, booking_id, client_event_id): a replay stores nothing and returns the current state.
-- B38a re-creates start_trip with driver_started_at (S0-58); X6 adds awaiting_funds to the live seats.

-- 03 §3.1: moves one trip the caller has locked, by p_now, and returns its status. A trip with a live seat
-- (confirmed or boarded) boards at departure − trip.boarding_lead (TR-2) and is in progress at its departure (TR-3,
-- the clock: started_at = p_now; no trip.started, which only the driver's tap sends); one with none lapses at its
-- departure, and its pending requests expire with it (TR-4, RQ-5). Anything else is left as it is.
create function private.advance_trip(p_trip_id uuid, p_now timestamptz) returns public.trip_status
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v public.trips;
  v_lead constant interval := pg_catalog.make_interval(mins => (private.setting('trip.boarding_lead') #>> '{}')::integer);
  v_live boolean;
  v_to public.trip_status;
  v_request uuid;
begin
  select * into v from public.trips as t where t.id = p_trip_id;
  if not found or v.status not in ('scheduled', 'boarding') or p_now < v.departure_at - v_lead then
    return v.status;
  end if;
  v_live := exists (select 1 from public.bookings as b
    where b.trip_id = v.id and b.status in ('confirmed', 'boarded'));
  if p_now >= v.departure_at then
    v_to := case when v_live then 'in_progress' else 'lapsed' end;
  elsif v_live and v.status = 'scheduled' then
    v_to := 'boarding';
  else
    return v.status;
  end if;

  update public.trips as t set status = v_to,
    boarding_at = case when v_to = 'boarding' then p_now else t.boarding_at end,
    started_at = case when v_to = 'in_progress' then p_now else t.started_at end
  where t.id = v.id;
  if v_to = 'lapsed' then
    for v_request in
      select r.id from public.ride_requests as r where r.trip_id = v.id and r.status = 'pending' order by r.id
      for update
    loop
      perform private.expire_request(v_request, p_now);
    end loop;
  end if;
  perform private.broadcast('trip:' || v.id::text, 'trip.updated',
    jsonb_build_object('trip_id', v.id, 'edit_seq', v.edit_seq, 'route_version', v.route_version));
  return v_to;
end;
$$;

-- 03 §6 trip-tick: every trip due a move at p_now, as a queue (03 §1.8: FOR UPDATE SKIP LOCKED, re-checked by
-- advance_trip under the lock); returns how many moved.
create function private.job_advance_trips(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_lead constant interval := pg_catalog.make_interval(mins => (private.setting('trip.boarding_lead') #>> '{}')::integer);
  v_id uuid;
  v_before public.trip_status;
  v_rows integer := 0;
begin
  for v_id, v_before in
    select t.id, t.status from public.trips as t
    where t.status in ('scheduled', 'boarding') and t.departure_at - v_lead <= p_now
    order by t.departure_at, t.id
    for update skip locked
  loop
    -- One trip that fails is skipped and its error named, and the others still move (round 1, low 4).
    begin
      if private.advance_trip(v_id, p_now) is distinct from v_before then
        v_rows := v_rows + 1;
      end if;
    exception when others then
      raise warning 'job_advance_trips: trip % skipped (%)', v_id, sqlstate;
    end;
  end loop;
  return v_rows;
end;
$$;

-- 03 §6: the minute tick runs the clock first, then the request expiry (B31); each sub-step in its own block.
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
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;

-- 03 §4.7 start_trip (TR-3): the trip's driver, from departure − trip.boarding_lead, with at least one live seat.
-- A trip already in progress (the clock started it, or a repeat tap) is returned as it is and tells nobody.
create function public.start_trip(p_trip_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_lead constant interval := pg_catalog.make_interval(mins => (private.setting('trip.boarding_lead') #>> '{}')::integer);
  v public.trips;
  v_passenger uuid;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.trips as t where t.id = p_trip_id and t.driver_id = v_uid for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  if v.status in ('scheduled', 'boarding') and v_now < v.departure_at - v_lead then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v.departure_at - v_lead)::text, hint = 'errors.too_early';
  end if;
  if v.status in ('scheduled', 'boarding') then
    v.status := private.advance_trip(v.id, v_now);
  end if;
  if v.status = 'in_progress' then
    select * into v from public.trips as t where t.id = p_trip_id;
    return jsonb_build_object('trip_id', v.id, 'status', v.status, 'started_at', v.started_at);
  end if;
  if v.status not in ('scheduled', 'boarding') or not exists (select 1 from public.bookings as b
      where b.trip_id = v.id and b.status in ('confirmed', 'boarded')) then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v.status, 'allowed', array['scheduled', 'boarding'])::text,
      hint = 'errors.invalid_state';
  end if;

  update public.trips as t set status = 'in_progress', started_at = v_now where t.id = v.id
  returning * into v;
  for v_passenger in
    select b.passenger_id from public.bookings as b
    where b.trip_id = v.id and b.status in ('confirmed', 'boarded') and b.passenger_id is not null
    order by b.passenger_id
  loop
    perform private.emit('trip.started', v_passenger,
      jsonb_build_object('trip_id', v.id, 'campus_id', v.campus_id, 'direction', v.direction),
      'trip.started:' || v.id::text || ':' || v_passenger::text);
  end loop;
  perform private.broadcast('trip:' || v.id::text, 'trip.updated',
    jsonb_build_object('trip_id', v.id, 'edit_seq', v.edit_seq, 'route_version', v.route_version));
  return jsonb_build_object('trip_id', v.id, 'status', v.status, 'started_at', v.started_at);
end;
$$;

-- The booking's pickup instant (03 §3.5): its pickup stop's promise to a campus, the departure from one.
create function private.pickup_at(p_booking_id uuid) returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select case when t.direction = 'to_campus' then coalesce(s.promised_at, s.planned_eta_at, t.departure_at)
    else t.departure_at end
  from public.bookings as b
  join public.trips as t on t.id = b.trip_id
  left join public.trip_stops as s on s.id = b.pickup_stop_id
  where b.id = p_booking_id
$$;

-- The checks two trip-day taps share (03 §4.7): a client_event_id, then the booking and its trip locked in 03 §1.8's
-- order (the trip, then the booking), the caller its trip's driver (or, with p_passenger_too, its passenger;
-- anyone else not_found), and the trip advanced by the clock first. Returns the locked booking.
create function private.trip_day_booking(p_booking_id uuid, p_client_event_id uuid, p_passenger_too boolean,
  p_now timestamptz) returns public.bookings
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_trip uuid;
  v public.bookings;
begin
  if p_client_event_id is null then
    perform private.invalid_input('client_event_id', 'required');
  end if;
  select b.trip_id into v_trip from public.bookings as b where b.id = p_booking_id;
  if not found or not exists (select 1 from public.trips as t where t.id = v_trip
      and (t.driver_id = v_uid or (p_passenger_too and exists (select 1 from public.bookings as b
        where b.id = p_booking_id and b.passenger_id = v_uid)))) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'booking_id')::text, hint = 'errors.not_found';
  end if;
  perform 1 from public.trips as t where t.id = v_trip for update;
  select * into v from public.bookings as b where b.id = p_booking_id for update;
  perform private.advance_trip(v_trip, p_now);
  return v;
end;
$$;

-- 03 §1.4 for the trip-day taps: the client_event_id already stored on this booking's timeline, by any tap (the
-- replay key arrival_events_replay_key ignores the kind), so the call is a replay and returns the current state.
create function private.trip_day_replay(p_trip_id uuid, p_booking_id uuid, p_client_event_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.arrival_events as e where e.trip_id = p_trip_id
    and e.booking_id is not distinct from p_booking_id and e.client_event_id = p_client_event_id)
$$;

-- 03 §4.7 signal_at_pickup (« I'm here », 03 §3.11 step 1): the trip's driver, for a confirmed seat, from the
-- pickup − 15 min, while the trip boards or runs. One at_pickup event and at_pickup_at per booking; driver.at_pickup
-- to the passenger once. A replay of the same client_event_id, or a second signal, stores nothing.
create function public.signal_at_pickup(p_booking_id uuid, p_client_event_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v public.bookings;
  v_trip public.trips;
  v_opens timestamptz;
begin
  perform private.assert_active_member(v_uid);
  v := private.trip_day_booking(p_booking_id, p_client_event_id, false, v_now);
  select * into v_trip from public.trips as t where t.id = v.trip_id;
  -- A replay (the id already stored on this booking, by any tap) or, below, a second signal stores nothing: one
  -- at_pickup event per booking, so a member cannot grow the timeline (security review, low 1).
  if private.trip_day_replay(v.trip_id, v.id, p_client_event_id) then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'at_pickup_at', v.at_pickup_at);
  end if;
  if v.status <> 'confirmed' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed'])::text, hint = 'errors.invalid_state';
  end if;
  if v.at_pickup_at is not null then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'at_pickup_at', v.at_pickup_at);
  end if;
  v_opens := private.pickup_at(v.id) - interval '15 minutes';
  if v_now < v_opens then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v_opens)::text, hint = 'errors.too_early';
  end if;
  if v_trip.status not in ('boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['boarding', 'in_progress'])::text, hint = 'errors.invalid_state';
  end if;

  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
  values (v.trip_id, v.id, 'at_pickup', 'driver_tap', v_uid, p_client_event_id, v_now);
  update public.bookings as b set at_pickup_at = coalesce(b.at_pickup_at, v_now) where b.id = v.id
  returning * into v;
  if v.passenger_id is not null then
    perform private.emit('driver.at_pickup', v.passenger_id,
      jsonb_build_object('trip_id', v.trip_id, 'booking_id', v.id),
      'driver.at_pickup:' || v.id::text);
  end if;
  return jsonb_build_object('booking_id', v.id, 'status', v.status, 'at_pickup_at', v.at_pickup_at);
end;
$$;

-- 03 §4.7 mark_boarded (BK-5): the trip's driver or the booking's passenger, while the trip boards or runs, from the
-- pickup − 15 min. A boarded event; boarded_at. A seat already boarded is returned as it is (no second event).
create function public.mark_boarded(p_booking_id uuid, p_client_event_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v public.bookings;
  v_trip public.trips;
  v_opens timestamptz;
begin
  perform private.assert_active_member(v_uid);
  v := private.trip_day_booking(p_booking_id, p_client_event_id, true, v_now);
  select * into v_trip from public.trips as t where t.id = v.trip_id;
  if private.trip_day_replay(v.trip_id, v.id, p_client_event_id) or v.status = 'boarded' then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'boarded_at', v.boarded_at);
  end if;
  if v.status <> 'confirmed' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed'])::text, hint = 'errors.invalid_state';
  end if;
  if v_trip.status not in ('boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['boarding', 'in_progress'])::text, hint = 'errors.invalid_state';
  end if;
  v_opens := private.pickup_at(v.id) - interval '15 minutes';
  if v_now < v_opens then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v_opens)::text, hint = 'errors.too_early';
  end if;

  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
  values (v.trip_id, v.id, 'boarded', case when v_uid = v_trip.driver_id then 'driver_tap' else 'passenger_tap' end,
    v_uid, p_client_event_id, v_now);
  update public.bookings as b set status = 'boarded', boarded_at = v_now where b.id = v.id
  returning * into v;
  perform private.broadcast('trip:' || v.trip_id::text, 'trip.updated',
    jsonb_build_object('trip_id', v.trip_id, 'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version));
  return jsonb_build_object('booking_id', v.id, 'status', v.status, 'boarded_at', v.boarded_at);
end;
$$;

revoke all on function private.advance_trip(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.job_advance_trips(timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.job_trip_tick(timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.pickup_at(uuid) from public, anon, authenticated, service_role;
revoke all on function private.trip_day_replay(uuid, uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function private.trip_day_booking(uuid, uuid, boolean, timestamptz)
  from public, anon, authenticated, service_role;
revoke all on function public.start_trip(uuid) from public, anon, service_role;
revoke all on function public.signal_at_pickup(uuid, uuid) from public, anon, service_role;
revoke all on function public.mark_boarded(uuid, uuid) from public, anon, service_role;
grant execute on function public.start_trip(uuid) to authenticated;
grant execute on function public.signal_at_pickup(uuid, uuid) to authenticated;
grant execute on function public.mark_boarded(uuid, uuid) to authenticated;

comment on function public.start_trip(uuid) is
  'B38, 03 §4.7 (TR-3): the trip''s driver starts the trip, from departure minus trip.boarding_lead, with a live seat.';
comment on function public.signal_at_pickup(uuid, uuid) is
  'B38, 03 §4.7, §3.11 step 1: the driver''s « I''m here » for a confirmed seat, from the pickup minus 15 min, once per booking.';
comment on function public.mark_boarded(uuid, uuid) is
  'B38, 03 §4.7 (BK-5): the trip''s driver or the booking''s passenger records boarding, from the pickup minus 15 min.';
