-- B40 part 3, second half (FC1b), what a suspension does and how it ends (design 03 §3.17, §6 moderation-expiry; 06 §9.3;
-- 02 §6.7.3). private.suspend_effects, the guard FC1a left, becomes real: the member's trips as a driver not yet started
-- and their confirmed seats as a passenger that depart before the end are cancelled by the system for 'moderation' (no fee,
-- no mark), their pending requests and open pins withdrawn, their active series paused, the live sharing of a trip that goes
-- on ended, and the account suspended (private.recompute_account_status). public.admin_lift_sanction ends a suspension
-- early and private.job_moderation_expiry returns an account to active when its end passes (every five minutes).
-- Decided by Claude (B40 FC1b), logged in docs/notes/b40-sanctions-suspend.md: a trip that goes on loses its session with
-- `switched_off` (the driver's) or `roster_changed` (a passenger's live seat) (02 has no value for a sanction); a lift resumes only the series its own suspension paused (found by the date it set).

-- 02 §6.7.3 "Status rule": the account's status from its unlifted suspensions: suspended until the latest end that
-- lies ahead, else active. A banned or deleting account is left alone. Tells the member's devices when it changed.
create function private.recompute_account_status(p_uid uuid, p_now timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_until timestamptz;
  v_status public.account_status;
begin
  select max(m.ends_at) into v_until from public.moderation_actions as m
  where m.target_user_id = p_uid and m.action = 'suspend' and m.ends_at > p_now
    and not exists (select 1 from public.moderation_actions as l where l.lifts_action_id = m.id);
  update public.profile_private as pp
  set account_status = case when v_until is null then 'active'::public.account_status else 'suspended' end,
    suspended_until = v_until, status_changed_at = p_now
  where pp.user_id = p_uid and pp.account_status in ('active', 'suspended')
    and (pp.account_status, pp.suspended_until) is distinct from
      (case when v_until is null then 'active'::public.account_status else 'suspended' end, v_until)
  returning pp.account_status into v_status;
  if v_status is not null then
    perform private.broadcast('user:' || p_uid::text, 'account.changed', jsonb_build_object('status', v_status));
  end if;
end;
$$;

-- 03 TR-5 for moderation (BK-11): one trip not yet started is cancelled by the system for 'moderation', its live bookings
-- are ended by the system with no reason code (no fee, no mark, the seat and stop given back; a booking's reason is readable
-- by the other party, so it never says 'moderation', as B39's block keeps it null, 08 AZ-9) and its pending requests cancelled; the
-- passengers and requesters are told in neutral words. Locks in 03 §1.8's order: the trip, its passengers, requests, bookings.
create function private.moderation_cancel_trip(p_trip_id uuid, p_now timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_trip public.trips;
  v_id uuid;
  v_who uuid;
  v_ctx jsonb;
begin
  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  if not found or v_trip.status not in ('scheduled', 'boarding') then
    return;
  end if;
  for v_who in
    select distinct b.passenger_id from public.bookings as b
    where b.trip_id = p_trip_id and b.status in ('confirmed', 'boarded') and b.passenger_id is not null order by 1
  loop
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_who));
  end loop;
  perform 1 from public.ride_requests as r where r.trip_id = p_trip_id and r.status = 'pending' order by r.id for update;
  perform 1 from public.bookings as b where b.trip_id = p_trip_id and b.status in ('confirmed', 'boarded') order by b.id for update;
  update public.trips as t set status = 'cancelled', cancelled_at = p_now, cancelled_by = 'system',
    cancel_reason_code = 'moderation', late_cancel = false where t.id = p_trip_id;
  v_ctx := jsonb_build_object('trip_id', p_trip_id, 'campus_id', v_trip.campus_id, 'direction', v_trip.direction,
    'departure_at', v_trip.departure_at);
  for v_id, v_who in
    select b.id, b.passenger_id from public.bookings as b
    where b.trip_id = p_trip_id and b.status in ('confirmed', 'boarded') order by b.id
  loop
    perform private.end_booking(v_id, 'cancelled_by_system', null::public.cancel_reason, null, false, p_now);
    if v_who is not null then
      perform private.sanction_notify('booking.cancelled_by_system', v_who, v_ctx || jsonb_build_object('booking_id', v_id),
        'booking.cancelled_by_system:' || v_id::text);
    end if;
  end loop;
  for v_id, v_who in
    select r.id, r.passenger_id from public.ride_requests as r where r.trip_id = p_trip_id and r.status = 'pending' order by r.id
  loop
    perform private.cancel_request(v_id, 'trip_cancelled', p_now);
    if v_who is not null then
      perform private.sanction_notify('request.cancelled', v_who, v_ctx || jsonb_build_object('request_id', v_id),
        'request.cancelled:' || v_id::text);
    end if;
  end loop;
  perform private.broadcast('trip:' || p_trip_id::text, 'trip.updated', jsonb_build_object('trip_id', p_trip_id,
    'edit_seq', v_trip.edit_seq, 'route_version', (select t.route_version from public.trips as t where t.id = p_trip_id)));
end;
$$;

-- 03 §3.17: what a suspension ending at p_until does to the member's rides, requests, series, live sharing and account.
create or replace function private.suspend_effects(p_uid uuid, p_until timestamptz, p_now timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- 03 §1.8: the member's series (2) first, as materialise_series takes it, then the trips (3) in ascending id before the
  -- member's own lock (4) and what hangs below it.
  perform 1 from public.trip_series as s where s.driver_id = p_uid and s.status in ('active', 'paused') order by s.id for update;
  perform 1 from public.trips as t where t.id in (select private.sanction_trips(p_uid, p_until)
    union select s.trip_id from private.sanction_seats(p_uid, p_until) as s) order by t.id for update;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', p_uid));
  for v_id in select private.sanction_trips(p_uid, p_until) order by 1 loop
    perform private.moderation_cancel_trip(v_id, p_now);
  end loop;
  for v_id in
    select s.booking_id from private.sanction_seats(p_uid, p_until) as s order by s.booking_id
  loop
    perform 1 from public.bookings as b where b.id = v_id for update;
    perform private.end_booking(v_id, 'cancelled_by_system', null::public.cancel_reason, null, false, p_now);
    perform private.sanction_notify('booking.cancelled_by_system', t.driver_id,
      jsonb_build_object('booking_id', v_id, 'trip_id', t.id, 'campus_id', t.campus_id, 'direction', t.direction,
        'departure_at', t.departure_at), 'booking.cancelled_by_system:' || v_id::text)
    from public.bookings as b join public.trips as t on t.id = b.trip_id where b.id = v_id;
  end loop;
  for v_id in
    select r.id from public.ride_requests as r where r.passenger_id = p_uid and r.status = 'pending' order by r.id for update of r
  loop
    perform private.cancel_request(v_id, 'party_inactive', p_now);
  end loop;
  update public.passenger_requests as p set status = 'cancelled' where p.passenger_id = p_uid and p.status = 'open';
  -- Series: active ones pause until the day after the end (Beirut); one already paused keeps its date (the driver's own pause
  -- is never ended early by a lift, and materialise_series makes nothing for a member who is not active).
  update public.trip_series as s set status = 'paused',
    paused_until = ((p_until at time zone 'Asia/Beirut')::date + 1)
  where s.driver_id = p_uid and s.status = 'active';
  -- A trip that goes on (in progress, or arrived) loses its live sharing; a cancelled one ended with its cancel.
  for v_id in
    select s.trip_id from public.live_sessions as s join public.trips as t on t.id = s.trip_id
    where t.driver_id = p_uid and s.ended_at is null and t.status <> 'cancelled' order by s.trip_id
  loop
    perform private.end_live_sessions(v_id, 'switched_off', p_now);
  end loop;
  -- A passenger's live seat on a trip that goes on (confirmed or boarded) would keep watching: that trip's session ends
  -- with roster_changed (the same reason as a seat that leaves the roster; live_end_reason has no sanction value).
  for v_id in
    select distinct s.trip_id from public.live_sessions as s join public.bookings as b on b.trip_id = s.trip_id
    where b.passenger_id = p_uid and b.status in ('confirmed', 'boarded') and s.ended_at is null order by s.trip_id
  loop
    perform private.end_live_sessions(v_id, 'roster_changed', p_now);
  end loop;
  perform private.recompute_account_status(p_uid, p_now);
end;
$$;

-- 06 §9.3 Lift: a new `lift` row ends a suspension early (a ban is an admin's, and the next part's); the account is
-- recomputed from what is left; cancelled trips are not restored; the member is told.
create function public.admin_lift_sanction(p_moderation_action_id uuid, p_reason text, p_client_request_id uuid default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_reason constant text := private.require_reason(p_reason);
  v_now constant timestamptz := now();
  v_response jsonb;
  v_target public.moderation_actions;
  v_lift uuid;
  v_status public.account_status;
  v_until timestamptz;
begin
  v_response := private.idem_begin(v_actor, 'admin_lift_sanction', p_client_request_id,
    jsonb_build_object('action_id', p_moderation_action_id, 'reason', v_reason));
  if v_response is not null then
    return v_response;
  end if;
  select m.* into v_target from public.moderation_actions as m where m.id = p_moderation_action_id;
  if not found then
    perform private.not_found('moderation_action_id');
  end if;
  if v_target.action = 'ban' and not private.has_role(v_actor, 'admin') then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
  if v_target.action <> 'suspend' or v_target.target_user_id is null then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v_target.action, 'allowed', array['suspend'])::text, hint = 'errors.invalid_state';
  end if;
  perform private.sanction_target(v_actor, v_target.target_user_id, true);
  if v_target.ends_at <= v_now or exists (select 1 from public.moderation_actions as l where l.lifts_action_id = v_target.id) then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', 'not_in_force')::text, hint = 'errors.invalid_state';
  end if;
  insert into public.moderation_actions (target_user_id, moderator_id, action, starts_at, lifts_action_id, reason, client_request_id)
  values (v_target.target_user_id, v_actor, 'lift', v_now, v_target.id, v_reason, p_client_request_id)
  returning id into v_lift;
  perform private.recompute_account_status(v_target.target_user_id, v_now);
  select pp.account_status, pp.suspended_until into v_status, v_until from public.profile_private as pp
  where pp.user_id = v_target.target_user_id;
  -- 03 §3.17: the series this suspension paused (paused until the day after its end, Beirut) resume, or, while another
  -- suspension still stands, wait for that one's end. A series paused for another reason has another date and stays.
  if v_status = 'active' then
    update public.trip_series as s set status = 'active', paused_until = null
    where s.driver_id = v_target.target_user_id and s.status = 'paused'
      and s.paused_until = ((v_target.ends_at at time zone 'Asia/Beirut')::date + 1);
  elsif v_until is not null then
    update public.trip_series as s set paused_until = ((v_until at time zone 'Asia/Beirut')::date + 1)
    where s.driver_id = v_target.target_user_id and s.status = 'paused'
      and s.paused_until = ((v_target.ends_at at time zone 'Asia/Beirut')::date + 1);
  end if;
  perform private.audit(v_actor, 'moderation.lift', 'user', v_target.target_user_id::text,
    jsonb_build_object('lifts_action_id', v_target.id), v_reason);
  -- Told only once the account is active again: a lift that leaves another suspension standing says nothing new.
  if v_status = 'active' then
    perform private.sanction_notify('moderation.lifted', v_target.target_user_id, jsonb_build_object('action_id', v_lift),
      'moderation.lifted:' || v_lift::text);
  end if;
  return private.idem_finish(v_actor, p_client_request_id, jsonb_build_object('action_id', v_lift,
    'lifts_action_id', v_target.id, 'status', v_status, 'suspended_until', v_until));
end;
$$;
revoke all on function public.admin_lift_sanction(uuid, text, uuid) from public, anon, service_role;
grant execute on function public.admin_lift_sanction(uuid, text, uuid) to authenticated;
comment on function public.admin_lift_sanction(uuid, text, uuid) is
  'Lifts a suspension early (06 §9.3): moderator with MFA, a reason of 10 to 500 characters; a new lift row, the account recomputed, the member told; a ban is an admin''s and the next part''s.';

-- 03 §6 moderation-expiry (every five minutes): a suspension whose end has passed returns the account to active (or to the
-- later one that remains), and the member is told. Each account in its own block, so one failing never stops the others.
create function private.job_moderation_expiry(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_rows integer := 0;
  v_errors text[] := '{}'::text[];
  v_uid uuid;
  v_until timestamptz;
begin
  insert into private.job_runs (job, started_at) values ('moderation-expiry', pg_catalog.clock_timestamp())
  returning id into v_run;
  for v_uid, v_until in
    select pp.user_id, pp.suspended_until from public.profile_private as pp
    where pp.account_status = 'suspended' and pp.suspended_until <= p_now order by pp.user_id
  loop
    begin
      -- 03 §1.8's order, as the apply takes it: the member's profile row, then their user lock.
      perform 1 from public.profile_private as pp where pp.user_id = v_uid for update;
      perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
      perform private.recompute_account_status(v_uid, p_now);
      -- Re-checked under the lock (03 §1.5): a suspension applied meanwhile keeps the account suspended and says nothing.
      if exists (select 1 from public.profile_private as pp where pp.user_id = v_uid and pp.account_status = 'active') then
        perform private.emit('moderation.lifted', v_uid, jsonb_build_object('expired', true),
          'moderation.expired:' || v_uid::text || ':' || floor(extract(epoch from v_until))::bigint::text);
        v_rows := v_rows + 1;
      end if;
    exception when others then
      v_errors := v_errors || ('expire: ' || sqlstate);
    end;
  end loop;
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;

revoke all on function private.recompute_account_status(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.moderation_cancel_trip(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.job_moderation_expiry(timestamptz) from public, anon, authenticated, service_role;

-- 03 §6: in UTC, as the other jobs.
select cron.schedule('moderation-expiry', '4-59/5 * * * *', 'select private.job_moderation_expiry(now())');
