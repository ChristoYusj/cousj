-- B38 part 2b, the no-shows and the contests (03 §1.8, §3.5 BK-7, BK-8, BK-12, BK-13, §3.11, §3.12, §3.13, §4.7,
-- §6 trip-tick; 05 M39, M41; 06 §12). Recorded, no money: X6 adds the holds. No coordinate is read or stored.
--
-- « Absent » (the driver, from the pickup + 5 min, DL-1) and "driver didn't come" (the passenger, from the pickup +
-- 15 min) each end a confirmed seat: its stop and seat go back (private.release_booking, B36), a no_show mark waits
-- 24 h on the other side, who is told. The opposite claim on the same seat while that mark waits opens a system
-- dispute at once (BK-13). The marked side may contest inside its window (BK-12), once per mark; the opener may
-- withdraw; a window that closes with no contest confirms the mark (job_close_contest_windows, in the minute tick).
--
-- Not here: the conversation's legal_hold (03 §3.12) comes with B35's conversations table; the holds (WH-3) with X6;
-- the late_arrival and payment subjects with B38c and X6 (they are refused as invalid_input until then); the staff
-- push digest (06 §12, one push per 10 min) is notify-dispatch's, so each staff member gets one notification per
-- dispute here.

-- Opens one dispute on a booking the caller holds locked (with its trip): the booking keeps its state in
-- status_before_dispute, the linked mark freezes, the parties other than the opener are told contest.opened and the
-- staff who are not involved staff.contest_new (06 §12; no money is held before X6, so moderators and admins).
create function private.open_dispute(p_booking_id uuid, p_subject public.dispute_subject, p_opened_by uuid,
  p_role public.dispute_opener, p_against uuid, p_reason text, p_note text, p_mark bigint, p_window timestamptz)
returns uuid
language plpgsql volatile set search_path = ''
as $$
declare
  v_id uuid;
  v_trip uuid;
  v_parties uuid[];
  v_user uuid;
begin
  update public.bookings as b set status_before_dispute = b.status, status = 'disputed'
  where b.id = p_booking_id
  returning b.trip_id, array[b.passenger_id, (select t.driver_id from public.trips as t where t.id = b.trip_id)]
  into v_trip, v_parties;
  update public.reliability_events as r set status = 'disputed' where r.id = p_mark;
  insert into public.disputes (subject, trip_id, booking_id, reliability_event_id, opened_by, opened_role,
    against_user_id, reason_code, note, window_ends_at)
  values (p_subject, v_trip, p_booking_id, p_mark, p_opened_by, p_role, p_against, p_reason, p_note, p_window)
  returning id into v_id;

  foreach v_user in array v_parties loop
    if v_user is not null and v_user is distinct from p_opened_by then
      perform private.emit('contest.opened', v_user,
        jsonb_build_object('trip_id', v_trip, 'booking_id', p_booking_id, 'dispute_id', v_id),
        'contest.opened:' || v_id::text || ':' || v_user::text);
    end if;
  end loop;
  for v_user in
    select distinct r.user_id from public.user_roles as r
    where r.role in ('moderator', 'admin') and r.user_id <> all (array_remove(v_parties, null))
  loop
    perform private.emit('staff.contest_new', v_user, jsonb_build_object('dispute_id', v_id),
      'staff.contest_new:' || v_id::text || ':' || v_user::text);
  end loop;
  return v_id;
end;
$$;

-- BK-13: the opposite claim on a seat whose other side's no_show mark still waits (« Absent » on a driver_no_show
-- seat, "driver didn't come" on a no_show seat). The claim is kept (its timeline event, its timestamp and a mark on
-- the other side, frozen as disputed, for staff to confirm or void), and a system dispute opens on the waiting mark.
-- The caller holds the trip's and the booking's locks and has checked the claim's own guards.
create function private.conflicting_claim(p_booking_id uuid, p_kind text, p_actor uuid, p_client_event_id uuid,
  p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v public.bookings;
  v_driver uuid;
  v_mark public.reliability_events;
  v_claim_role public.trip_role;
  v_dispute uuid;
begin
  select * into v from public.bookings as b where b.id = p_booking_id;
  select t.driver_id into v_driver from public.trips as t where t.id = v.trip_id;
  -- « Absent » marks the passenger; "didn't come" marks the driver. The waiting mark is the other one.
  v_claim_role := case p_kind when 'absent_marked' then 'passenger'::public.trip_role else 'driver'::public.trip_role end;
  select * into v_mark from public.reliability_events as r
  where r.booking_id = v.id and r.kind = 'no_show'
    and r.role = case v_claim_role when 'passenger' then 'driver'::public.trip_role else 'passenger'::public.trip_role end
  for update;
  if not found or v_mark.status <> 'pending' or v_mark.contest_until <= p_now then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'mark', coalesce(v_mark.status::text, 'none'))::text,
      hint = 'errors.invalid_state';
  end if;

  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
  values (v.trip_id, v.id, p_kind, case p_kind when 'absent_marked' then 'driver_tap' else 'passenger_tap' end,
    p_actor, p_client_event_id, p_now);
  update public.bookings as b set
    absent_marked_at = case p_kind when 'absent_marked' then coalesce(b.absent_marked_at, p_now) else b.absent_marked_at end,
    driver_no_show_reported_at = case p_kind when 'driver_no_show_reported'
      then coalesce(b.driver_no_show_reported_at, p_now) else b.driver_no_show_reported_at end
  where b.id = v.id;
  insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, status, contest_until, created_at)
  values (case v_claim_role when 'passenger' then v.passenger_id else v_driver end, v_claim_role, 'no_show',
    v.trip_id, v.id, 'disputed',
    p_now + pg_catalog.make_interval(mins => (private.setting('contest.window') #>> '{}')::integer), p_now)
  on conflict do nothing;
  v_dispute := private.open_dispute(v.id, 'conflicting_no_show', null, 'system', null, null, null, v_mark.id, p_now);
  return jsonb_build_object('booking_id', v.id, 'status', 'disputed', 'outcome', 'disputed', 'dispute_id', v_dispute);
end;
$$;

-- 03 §4.7 mark_absent (BK-7, DL-1; BK-13 on a driver_no_show seat). The trip's driver; client_event_id replays.
create function public.mark_absent(p_booking_id uuid, p_client_event_id uuid) returns jsonb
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
  if private.trip_day_replay(v.trip_id, v.id, p_client_event_id) then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'outcome', v.status);
  end if;
  if v.status not in ('confirmed', 'driver_no_show') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed'])::text, hint = 'errors.invalid_state';
  end if;
  v_opens := private.pickup_at(v.id)
    + pg_catalog.make_interval(mins => (private.setting('noshow.absent_after_pickup') #>> '{}')::integer);
  if v_now < v_opens then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v_opens)::text, hint = 'errors.too_early';
  end if;
  if v.status = 'driver_no_show' then
    return private.conflicting_claim(v.id, 'absent_marked', v_uid, p_client_event_id, v_now);
  end if;
  select * into v_trip from public.trips as t where t.id = v.trip_id;
  if v_trip.status not in ('boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['boarding', 'in_progress'])::text, hint = 'errors.invalid_state';
  end if;

  perform private.release_booking(v.id);
  update public.bookings as b set status = 'no_show', absent_marked_at = v_now where b.id = v.id;
  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
  values (v.trip_id, v.id, 'absent_marked', 'driver_tap', v_uid, p_client_event_id, v_now);
  insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, status, contest_until, created_at)
  values (v.passenger_id, 'passenger', 'no_show', v.trip_id, v.id, 'pending',
    v_now + pg_catalog.make_interval(mins => (private.setting('contest.window') #>> '{}')::integer), v_now);
  if v.passenger_id is not null then
    perform private.emit('noshow.marked', v.passenger_id, jsonb_build_object('trip_id', v.trip_id, 'booking_id', v.id),
      'noshow.marked:' || v.id::text);
  end if;
  perform private.broadcast('trip:' || v.trip_id::text, 'trip.updated', jsonb_build_object('trip_id', v.trip_id,
    'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version + 1));
  return jsonb_build_object('booking_id', v.id, 'status', 'no_show', 'outcome', 'no_show');
end;
$$;

-- 03 §4.7 report_driver_no_show (BK-8; BK-13 on a no_show seat). The booking's passenger; client_event_id replays.
create function public.report_driver_no_show(p_booking_id uuid, p_client_event_id uuid) returns jsonb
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
  if v.passenger_id is distinct from v_uid then
    perform private.not_found('booking_id'); -- the driver passes trip_day_booking's check, not this one
  end if;
  if private.trip_day_replay(v.trip_id, v.id, p_client_event_id) then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'outcome', v.status);
  end if;
  if v.status not in ('confirmed', 'no_show') or exists (select 1 from public.arrival_events as e
      where e.booking_id = v.id and e.kind = 'arrived') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed'])::text, hint = 'errors.invalid_state';
  end if;
  v_opens := private.pickup_at(v.id)
    + pg_catalog.make_interval(mins => (private.setting('noshow.driver_report_after_pickup') #>> '{}')::integer);
  if v_now < v_opens then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v_opens)::text, hint = 'errors.too_early';
  end if;
  if v.status = 'no_show' then
    return private.conflicting_claim(v.id, 'driver_no_show_reported', v_uid, p_client_event_id, v_now);
  end if;
  select * into v_trip from public.trips as t where t.id = v.trip_id;
  if v_trip.status not in ('boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['boarding', 'in_progress'])::text, hint = 'errors.invalid_state';
  end if;

  perform private.release_booking(v.id);
  update public.bookings as b set status = 'driver_no_show', driver_no_show_reported_at = v_now where b.id = v.id;
  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
  values (v.trip_id, v.id, 'driver_no_show_reported', 'passenger_tap', v_uid, p_client_event_id, v_now);
  insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, status, contest_until, created_at)
  values (v_trip.driver_id, 'driver', 'no_show', v.trip_id, v.id, 'pending',
    v_now + pg_catalog.make_interval(mins => (private.setting('contest.window') #>> '{}')::integer), v_now);
  perform private.emit('driver_no_show.reported', v_trip.driver_id,
    jsonb_build_object('trip_id', v.trip_id, 'booking_id', v.id), 'driver_no_show.reported:' || v.id::text);
  perform private.broadcast('trip:' || v.trip_id::text, 'trip.updated', jsonb_build_object('trip_id', v.trip_id,
    'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version + 1));
  return jsonb_build_object('booking_id', v.id, 'status', 'driver_no_show', 'outcome', 'driver_no_show');
end;
$$;

-- 03 §4.7 open_contest (BK-12, §3.12): the marked side contests its no_show mark inside the window, once per mark.
-- assert_not_deleted: a suspended member may still contest (03 §1.2).
create function public.open_contest(p_booking_id uuid, p_subject text, p_reason_code text, p_note text,
  p_client_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_prior jsonb;
  v public.bookings;
  v_driver uuid;
  v_side public.trip_role;
  v_mark public.reliability_events;
  v_dispute uuid;
begin
  perform private.assert_not_deleted(v_uid);
  if p_subject is null or p_subject not in ('passenger_no_show', 'driver_no_show', 'late_arrival', 'payment') then
    perform private.invalid_input('subject', 'allowed');
  end if;
  v_prior := private.idem_begin(v_uid, 'open_contest', p_client_request_id, jsonb_build_object('booking_id',
    p_booking_id, 'subject', p_subject, 'reason_code', p_reason_code, 'note', p_note));
  if v_prior is not null then
    return v_prior;
  end if;

  select * into v from public.bookings as b where b.id = p_booking_id;
  select t.driver_id into v_driver from public.trips as t where t.id = v.trip_id;
  if v.id is null or v_uid is null or v_uid is distinct from v.passenger_id and v_uid is distinct from v_driver then
    perform private.not_found('booking_id');
  end if;
  v_side := case when v_uid = v_driver then 'driver'::public.trip_role else 'passenger'::public.trip_role end;
  if (p_subject in ('passenger_no_show', 'payment')) <> (v_side = 'passenger') then
    raise exception using errcode = 'PT403', message = 'forbidden',
      detail = json_build_object('field', 'subject')::text, hint = 'errors.forbidden';
  end if;
  if p_subject in ('late_arrival', 'payment') then
    perform private.invalid_input('subject', 'not_available'); -- B38c (late_arrival) and X6 (payment)
  end if;
  if p_reason_code is null or p_reason_code not in ('i_was_there', 'other_side_absent', 'app_or_gps_error', 'other') then
    perform private.invalid_input('reason_code', 'allowed'); -- 05 M41's list for the no-show subjects
  end if;
  if p_note is not null and not private.is_clean_text(p_note, 500) then
    perform private.invalid_input('note', 'clean_text_500');
  end if;

  perform 1 from public.trips as t where t.id = v.trip_id for update;
  select * into v from public.bookings as b where b.id = p_booking_id for update;
  if v.status <> (case p_subject when 'passenger_no_show' then 'no_show'::public.booking_status
      else 'driver_no_show'::public.booking_status end) then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status)::text, hint = 'errors.invalid_state';
  end if;
  select * into v_mark from public.reliability_events as r
  where r.booking_id = v.id and r.kind = 'no_show' and r.role = v_side and r.user_id = v_uid
  for update;
  if not found or v_mark.status = 'disputed' or exists (select 1 from public.disputes as d
      where d.booking_id = v.id and d.reliability_event_id = v_mark.id) then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'mark', coalesce(v_mark.status::text, 'none'))::text,
      hint = 'errors.invalid_state';
  end if;
  if v_mark.status <> 'pending' or v_now >= v_mark.contest_until then
    raise exception using errcode = 'PT409', message = 'too_late',
      detail = json_build_object('closed_at', coalesce(v_mark.resolved_at, v_mark.contest_until))::text,
      hint = 'errors.too_late';
  end if;

  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, received_at)
  values (v.trip_id, v.id, 'contest_opened', case v_side when 'driver' then 'driver_tap' else 'passenger_tap' end,
    v_uid, v_now);
  v_dispute := private.open_dispute(v.id, p_subject::public.dispute_subject, v_uid, v_side::text::public.dispute_opener,
    case v_side when 'driver' then v.passenger_id else v_driver end, p_reason_code, p_note, v_mark.id,
    v_mark.contest_until);
  return private.idem_finish(v_uid, p_client_request_id,
    jsonb_build_object('dispute_id', v_dispute, 'booking_id', v.id, 'status', 'disputed'));
end;
$$;

-- 03 §3.12: the opener withdraws an open contest. The booking goes back to its state before the dispute and the
-- mark waits again (or is confirmed when its window has passed meanwhile).
create function public.withdraw_contest(p_dispute_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  d public.disputes;
  v_driver uuid;
  v_passenger uuid;
  v_status public.booking_status;
begin
  perform private.assert_not_deleted(v_uid);
  select * into d from public.disputes as x where x.id = p_dispute_id;
  select t.driver_id into v_driver from public.trips as t where t.id = d.trip_id;
  select b.passenger_id into v_passenger from public.bookings as b where b.id = d.booking_id;
  if d.id is null or v_uid is null or v_uid is distinct from d.opened_by and v_uid is distinct from d.against_user_id
      and v_uid is distinct from v_driver and v_uid is distinct from v_passenger then
    perform private.not_found('dispute_id');
  end if;
  if d.opened_by is distinct from v_uid then
    raise exception using errcode = 'PT403', message = 'forbidden',
      detail = json_build_object('field', 'dispute_id')::text, hint = 'errors.forbidden';
  end if;

  perform 1 from public.trips as t where t.id = d.trip_id for update;
  perform 1 from public.bookings as b where b.id = d.booking_id for update;
  select * into d from public.disputes as x where x.id = p_dispute_id for update;
  if d.status <> 'open' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', d.status)::text, hint = 'errors.invalid_state';
  end if;
  update public.disputes as x set status = 'withdrawn' where x.id = d.id;
  update public.bookings as b set status = b.status_before_dispute, status_before_dispute = null
  where b.id = d.booking_id and b.status = 'disputed'
  returning b.status into v_status;
  update public.reliability_events as r
  set status = case when r.contest_until > v_now then 'pending'::public.reliability_status
      else 'confirmed'::public.reliability_status end,
    resolved_at = case when r.contest_until > v_now then null else v_now end
  where r.id = d.reliability_event_id and r.status = 'disputed';
  return jsonb_build_object('dispute_id', d.id, 'status', 'withdrawn', 'booking_status', v_status);
end;
$$;

-- 03 §3.12, §6 trip-tick: a pending mark whose window has closed with no contest is confirmed. A contest locks the
-- mark first, so a mark it freezes is no longer pending when this re-reads it.
create function private.job_close_contest_windows(p_now timestamptz) returns integer
language sql volatile security definer set search_path = ''
as $$
  with closed as (
    update public.reliability_events as r set status = 'confirmed', resolved_at = p_now
    where r.status = 'pending' and r.contest_until <= p_now
    returning 1)
  select count(*)::integer from closed
$$;

-- 03 §6 trip-tick, now with the contest windows (B38 part 2a's version plus one sub-step).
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
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;

revoke all on function private.open_dispute(uuid, public.dispute_subject, uuid, public.dispute_opener, uuid, text,
  text, bigint, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.conflicting_claim(uuid, text, uuid, uuid, timestamptz)
  from public, anon, authenticated, service_role;
revoke all on function private.job_close_contest_windows(timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.job_trip_tick(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.mark_absent(uuid, uuid) from public, anon, service_role;
revoke all on function public.report_driver_no_show(uuid, uuid) from public, anon, service_role;
revoke all on function public.open_contest(uuid, text, text, text, uuid) from public, anon, service_role;
revoke all on function public.withdraw_contest(uuid) from public, anon, service_role;
grant execute on function public.mark_absent(uuid, uuid) to authenticated;
grant execute on function public.report_driver_no_show(uuid, uuid) to authenticated;
grant execute on function public.open_contest(uuid, text, text, text, uuid) to authenticated;
grant execute on function public.withdraw_contest(uuid) to authenticated;

comment on function public.mark_absent(uuid, uuid) is
  'B38, 03 §4.7 (BK-7): the trip''s driver marks a passenger absent; a replayed client_event_id changes nothing.';
comment on function public.report_driver_no_show(uuid, uuid) is
  'B38, 03 §4.7 (BK-8): the booking''s passenger reports that the driver did not come; a replayed client_event_id changes nothing.';
comment on function public.open_contest(uuid, text, text, text, uuid) is
  'B38, 03 §4.7 (BK-12, §3.12): the marked side contests its no-show mark inside the window, once per mark.';
comment on function public.withdraw_contest(uuid) is
  'B38, 03 §3.12: the opener withdraws an open contest; the mark waits again, or is confirmed once its window has passed.';
