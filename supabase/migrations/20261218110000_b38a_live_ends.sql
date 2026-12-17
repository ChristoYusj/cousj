-- B38a part 2, EB2: the ends of live sharing, the Start trip tap and the kill switch on (design 02 §4, §6.10.1; 03 §3.16,
-- §3.17, §4.7 TR-3; 08 L-5, PT-LIVE-04, AC-09, AC-10; T-START-1; BUILD-STEPS B38a). Part 1 made the table and the
-- two RPCs, EB1 the live: topic, its two helpers and the cap job. This part ends a session by every stop rule and sets
-- driver_started_at. No position is read or stored. features.live_location stays off until the app part (PT-LIVE-05, 06). Not here, for the 600-line
-- rule (EB3): live.started from start_live_session, and B47's fourth check (a session past its expiry).
--
-- Decided by Claude (B38a EB2): the stops are four triggers, not a re-creation of report_arrival, interrupt_trip, the
-- cancel and completion paths and the job_auto_close/job_complete_trips jobs. One place then covers every path that
-- writes a trip's or a seat's status, the later admin and sanction paths included (03 §3.17), and none of those large
-- bodies is copied. The two on trips and bookings are DEFERRED to the commit, so the reason is read from the final
-- state: « Arrived » completes every seat (each leaves the live set) and then arrives the trip, which must record
-- campus_reached and not the roster_changed of its first seat; a seat dropped off while another is on board is a roster
-- change, as is a cancel, a block or a no-show. Not here (decisions log): a sanction's live-session stop (03 §3.17;
-- no admin sanction RPC exists yet, B40 part 2 calls private.end_live_sessions) and get_trip's driver_started_at.

-- 02 §6.10.1: ends the trip's active session, if any, with p_reason at p_now. Idempotent: an ended session keeps its
-- first reason. Returns how many it ended (0 or 1: one active session per trip).
create function private.end_live_sessions(p_trip_id uuid, p_reason public.live_end_reason, p_now timestamptz)
returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_ended integer;
begin
  update public.live_sessions as s set ended_at = p_now, end_reason = p_reason
  where s.trip_id = p_trip_id and s.ended_at is null;
  get diagnostics v_ended = row_count;
  return v_ended;
end;
$$;

-- The stop rule the trip's state at this moment calls for, or null while the trip runs (03 §3.16): the arrival at the
-- campus on a to_campus trip (the driver's « Arrived » tap or the geofence, B38c: campus_reached; 08 L-5: a from_campus
-- trip ends at its last drop-off) or the last drop-off (a list, the
-- passenger's « I've arrived safely » or the auto-close: last_dropoff); a cancel or an interrupt (TR-5, TR-7) or a
-- lapse: trip_cancelled; the completion: trip_completed.
create function private.live_stop_reason(p_trip_id uuid) returns public.live_end_reason
language sql stable security definer set search_path = ''
as $$
  select case t.status
    when 'cancelled' then 'trip_cancelled'::public.live_end_reason
    when 'lapsed' then 'trip_cancelled'::public.live_end_reason
    when 'completed' then 'trip_completed'::public.live_end_reason
    when 'arrived' then case
      when t.direction = 'from_campus' then 'last_dropoff'::public.live_end_reason
      when t.arrival_source::text = 'geofence' then 'campus_reached'::public.live_end_reason
      when t.arrival_source = 'driver_tap' and exists (select 1 from public.arrival_events as e
        where e.trip_id = t.id and e.booking_id is null and e.kind = 'arrived')
        then 'campus_reached'::public.live_end_reason
      else 'last_dropoff'::public.live_end_reason end
    end
  from public.trips as t where t.id = p_trip_id
$$;

-- Deferred to the commit: a trip that arrived, completed, cancelled or lapsed ends its session.
create function private.live_ends_trip() returns trigger
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_reason public.live_end_reason;
begin
  v_reason := private.live_stop_reason(new.id);
  if v_reason is not null then
    perform private.end_live_sessions(new.id, v_reason, pg_catalog.now());
  end if;
  return null;
end;
$$;

-- Deferred to the commit: a seat that leaves the live set (confirmed or boarded) changes the roster. The trip's own
-- stop rule wins when the trip ended in the same transaction; otherwise the session ends with roster_changed and the
-- driver's app starts a new one on a new topic (03 §3.16, instant revocation, research 09 §3.2).
create function private.live_ends_booking() returns trigger
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform private.end_live_sessions(new.trip_id,
    coalesce(private.live_stop_reason(new.trip_id), 'roster_changed'::public.live_end_reason), pg_catalog.now());
  return null;
end;
$$;

-- 03 §3.17 DL-9: a block between the driver and a passenger holding a live seat ends the session now (the open
-- channel's residual window); the new topic's join check refuses the blocked pair (EB1's rls_live_topic).
create function private.live_ends_block() returns trigger
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_trip uuid;
begin
  for v_trip in
    select distinct s.trip_id from public.live_sessions as s
    where s.ended_at is null and s.driver_id in (new.blocker_id, new.blocked_id)
      and exists (select 1 from public.bookings as b
                  where b.trip_id = s.trip_id and b.status in ('confirmed', 'boarded')
                    and b.passenger_id in (new.blocker_id, new.blocked_id) and b.passenger_id is distinct from s.driver_id)
    order by 1
  loop
    perform private.end_live_sessions(v_trip, 'roster_changed', pg_catalog.now());
  end loop;
  return null;
end;
$$;

-- 06 §9.10, 03 §3.16: turning the privacy kill switch off ends every active session at once.
create function private.live_ends_switch() returns trigger
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.live_sessions as s set ended_at = pg_catalog.now(), end_reason = 'switched_off'
  where s.ended_at is null;
  return null;
end;
$$;

revoke all on function private.end_live_sessions(uuid, public.live_end_reason, timestamptz)
  from public, anon, authenticated, service_role;
revoke all on function private.live_stop_reason(uuid) from public, anon, authenticated, service_role;
revoke all on function private.live_ends_trip() from public, anon, authenticated, service_role;
revoke all on function private.live_ends_booking() from public, anon, authenticated, service_role;
revoke all on function private.live_ends_block() from public, anon, authenticated, service_role;
revoke all on function private.live_ends_switch() from public, anon, authenticated, service_role;

create constraint trigger live_ends_trip after update of status on public.trips
  deferrable initially deferred for each row
  when (old.status is distinct from new.status and new.status in ('arrived', 'completed', 'cancelled', 'lapsed'))
  execute function private.live_ends_trip();
create constraint trigger live_ends_booking after update of status on public.bookings
  deferrable initially deferred for each row
  when (old.status in ('confirmed', 'boarded') and new.status not in ('confirmed', 'boarded'))
  execute function private.live_ends_booking();
create trigger live_ends_block after insert on public.blocks
  for each row execute function private.live_ends_block();
create trigger live_ends_switch after update of value on public.app_settings
  for each row when (new.key = 'features.live_location' and new.value = 'false'::jsonb and old.value is distinct from new.value)
  execute function private.live_ends_switch();

-- TR-3, T-START-1 (S0-58): only the driver's start_trip sets driver_started_at, once, and sends trip.started. From
-- scheduled or boarding it also starts the trip (started_at); on a trip the clock already started (departure_at passed,
-- nothing sent then) the tap sets driver_started_at and tells the passengers with no change of state and no mark; a
-- repeat changes nothing. Re-created from 20261216006000_b38_trip_day_start.sql with the in_progress branch changed.
create or replace function public.start_trip(p_trip_id uuid) returns jsonb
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
    if v.driver_started_at is not null then
      return jsonb_build_object('trip_id', v.id, 'status', v.status, 'started_at', v.started_at);
    end if;
    update public.trips as t set driver_started_at = v_now where t.id = v.id returning * into v;
  else
    if v.status not in ('scheduled', 'boarding') or not exists (select 1 from public.bookings as b
        where b.trip_id = v.id and b.status in ('confirmed', 'boarded')) then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('field', 'trip', 'state', v.status, 'allowed', array['scheduled', 'boarding'])::text,
        hint = 'errors.invalid_state';
    end if;
    update public.trips as t set status = 'in_progress', started_at = v_now, driver_started_at = v_now where t.id = v.id
    returning * into v;
  end if;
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

-- Re-created above: the same grants as before, restated, and the comment the convention check asks of a public RPC.
revoke all on function public.start_trip(uuid) from public, anon, service_role;
grant execute on function public.start_trip(uuid) to authenticated;
comment on function public.start_trip(uuid) is
  'B38 part 2a, B38a EB2, 03 §4.7 TR-3, T-START-1: the driver''s Start trip; sets driver_started_at once and sends trip.started once.';

-- Defence in depth (security audit F1): a new join or send also needs the kill switch on and the session's trip in
-- progress, so a session row the triggers above somehow missed still fails closed. It sits in the two Realtime
-- wrappers, not in rls_can_watch_live, which also feeds the live_sessions_select policy (the matrix's cell, 02 §5.3).
create function private.rls_live_open(p_session uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.feature('live_location')
    and exists (select 1 from public.live_sessions as s join public.trips as t on t.id = s.trip_id
                where s.id = p_session and t.status = 'in_progress')
$$;
revoke all on function private.rls_live_open(uuid) from public, anon, service_role;
grant execute on function private.rls_live_open(uuid) to authenticated;

create or replace function private.rls_live_topic(p_topic text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    private.is_active_member((select auth.uid())) and private.rls_live_open(t.id)
    and (private.rls_can_send_live(t.id)
         or (private.rls_can_watch_live(t.id)
             and not exists (select 1 from public.live_sessions as s
                             where s.id = t.id and private.is_blocked_between(s.driver_id, (select auth.uid()))))),
    false)
  from (select private.topic_uuid(p_topic) as id) as t
$$;

create or replace function private.rls_live_send_topic(p_topic text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.is_active_member((select auth.uid()))
    and private.rls_live_open(private.topic_uuid(p_topic)) and private.rls_can_send_live(private.topic_uuid(p_topic)),
    false)
$$;
revoke all on function private.rls_live_topic(text) from public, anon, service_role;
grant execute on function private.rls_live_topic(text) to authenticated;
revoke all on function private.rls_live_send_topic(text) from public, anon, service_role;
grant execute on function private.rls_live_send_topic(text) to authenticated;
