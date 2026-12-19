-- B38c part 1, the late marks (02 §4 late_status, §6.3.3, §6.4.5, §6.8.1; 03 §3.10, DL-12, T-LATE-1..6; 04 §6.3, D4-12;
-- 08 §12.3). Recorded, no money: the refunds are X6's (B85). The trip's arrival instant A is read from the stored
-- trip-level arrival events and measured against the driver's promise (latest_arrival_at):
--   A = the earliest clean geofence event's effective_ts - evidence.dwell_s (the entry), else the earliest driver tap's
--   (or a flagged geofence's) effective_ts, else nothing: not_measured (the passenger's tap and the auto-close never
--   measure, DL-12). Only events received within late.reevaluate_window of the first one count (T-LATE-5).
-- Bands (late.grace_s 300, late.full_refund_after_s 900): <= 300 on_time, <= 900 half, above full; one pending
-- late_arrival mark for the driver per trip, contest.window (24 h) from the arrival, and late_arrival.marked to the
-- passengers whose seat the arrival completed. A re-evaluation inside the window that comes out on time voids the
-- pending mark.
--
-- Not here (part 2, saved for its own PR): report_arrival taking source 'geofence' (it still refuses it), the flags
-- far/mocked/teleport, arrival_events.late_by_s and the kind 'departed'; open_contest's late_arrival subject
-- (dispute_subject keeps its four values); the on-device detector; T-CAMP-8. Expand only.

alter type public.arrival_source add value 'geofence' before 'passenger_tap';
alter type public.reliability_kind add value 'late_arrival';
create type public.late_status as enum ('on_time', 'half', 'full', 'not_measured');

-- 02 §6.3.3, §6.4.5: to_campus trips only; late_by_s is the arrival minus the promise, floored at 0 (null while not
-- measured). Granted like the trip's other state columns (02 §6.3.3 Grants); bookings is granted whole already.
alter table public.trips add column late_status public.late_status, add column late_by_s integer;
alter table public.trips add constraint trips_late_chk check (
  (late_status is not null and late_status <> 'not_measured') = (late_by_s is not null) and late_by_s >= 0);
grant select (late_status, late_by_s) on public.trips to authenticated;
alter table public.bookings add column late_by_s integer;
alter table public.bookings add constraint bookings_late_chk check (late_by_s >= 0);

-- 02 §6.10.2: the geofence source, written by part 2's report_arrival.
alter table public.arrival_events drop constraint arrival_events_source_chk;
alter table public.arrival_events add constraint arrival_events_source_chk
  check (source in ('driver_tap', 'geofence', 'passenger_tap', 'cron'));

-- 02 §6.8.1: the mark's own check replaces B38's placeholder. The kind is compared as text: a value added in this
-- transaction cannot be used as an enum literal until it commits.
alter table public.reliability_events drop constraint reliability_events_minutes_late_chk;
alter table public.reliability_events add constraint reliability_events_minutes_late_chk check (
  (kind::text = 'late_arrival') = (minutes_late is not null) and (minutes_late is null or minutes_late > 5));

-- 03 §3.10 on a trip the caller holds locked: reads the trip-level arrival events, writes the trip's and the measured
-- seats' late figures, and keeps the driver's mark in step. Returns the status (null: not a to_campus trip with a
-- promise). A measured seat is one this trip's trip-level « Arrived » completed: its per-booking event shares the
-- trip-level event's client_event_id. Idempotent: it recomputes everything from the stored rows.
create function private.evaluate_late(p_trip_id uuid, p_now timestamptz) returns public.late_status
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v public.trips;
  v_window constant interval := pg_catalog.make_interval(
    mins => (private.setting('late.reevaluate_window') #>> '{}')::integer);
  v_first timestamptz;
  v_a timestamptz;
  v_late integer;
  v_status public.late_status := 'not_measured'::public.late_status;
  v_seats integer;
  v_minutes smallint;
  v_mark bigint;
  v_passenger record;
begin
  select * into v from public.trips as t where t.id = p_trip_id;
  if not found or v.direction <> 'to_campus' or v.latest_arrival_at is null then
    return null;
  end if;
  select min(e.received_at) into v_first from public.arrival_events as e
  where e.trip_id = v.id and e.booking_id is null and e.kind = 'arrived' and e.source in ('driver_tap', 'geofence');
  if v_first is not null then
    -- A clean geofence wins (04 §6.3 priority 1): no too_early, far, mocked or teleport flag, and evidence that does not
    -- say far, mocked or teleport either; offline_late is information only (03 §3.9). A flagged one is a tap's equal.
    -- Among the candidates the earliest A wins. effective_ts is 02 §6.10.2's (the device's time, never after the
    -- receipt); how far back a device clock may be believed is an open design question (decisions log).
    select x.a into v_a from (
      select c.clean, e.id, case when c.clean then e.effective_ts - pg_catalog.make_interval(
          secs => coalesce((e.evidence ->> 'dwell_s')::integer, 0)) else e.effective_ts end as a
      from public.arrival_events as e
      cross join lateral (select e.source = 'geofence'
        and not (e.flags && array['too_early', 'far', 'mocked', 'teleport']::public.arrival_flag[])
        and coalesce(e.evidence ->> 'dist_bucket', '') not in ('le2000', 'gt2000')
        and not coalesce((e.evidence ->> 'mocked_seen')::boolean, false)
        and not coalesce((e.evidence ->> 'teleport_seen')::boolean, false) as clean) as c
      where e.trip_id = v.id and e.booking_id is null and e.kind = 'arrived'
        and e.source in ('driver_tap', 'geofence') and e.received_at <= v_first + v_window
      order by c.clean desc, a, e.id limit 1) as x;
    v_late := pg_catalog.floor(extract(epoch from v_a - v.latest_arrival_at))::integer;
    -- 02 §6.8.1: a mark needs more than 5 minutes, so the grace is never below 300 s, whatever the setting says.
    v_status := case when v_late <= greatest((private.setting('late.grace_s') #>> '{}')::integer, 300)
        then 'on_time'::public.late_status
      when v_late <= (private.setting('late.full_refund_after_s') #>> '{}')::integer then 'half'::public.late_status
      else 'full'::public.late_status end;
    v_late := greatest(v_late, 0);
  end if;

  update public.trips as t set late_status = v_status, late_by_s = v_late where t.id = v.id;
  update public.bookings as b set late_by_s = v_late
  where b.trip_id = v.id and b.status = 'completed' and exists (select 1 from public.arrival_events as e
    join public.arrival_events as l on l.trip_id = e.trip_id and l.booking_id is null and l.kind = 'arrived'
      and l.client_event_id = e.client_event_id
    where e.booking_id = b.id and e.kind = 'arrived' and e.source in ('driver_tap', 'geofence'));
  get diagnostics v_seats = row_count;

  if v_status in ('half', 'full') and v_seats > 0 and v.driver_id is not null then
    v_minutes := pg_catalog.ceil(v_late / 60.0)::smallint;
    insert into public.reliability_events (user_id, role, kind, trip_id, minutes_late, status, contest_until, created_at)
    values (v.driver_id, 'driver', 'late_arrival', v.id, v_minutes, 'pending',
      p_now + pg_catalog.make_interval(mins => (private.setting('contest.window') #>> '{}')::integer), p_now)
    on conflict do nothing returning id into v_mark;
    if v_mark is null then
      update public.reliability_events as r set minutes_late = v_minutes
      where r.kind = 'late_arrival' and r.trip_id = v.id and r.status = 'pending';
    else
      -- 03 §3.10: the driver and each passenger on board are told. private.emit stays silent when the caller is the
      -- recipient, so a tap by the driver tells the passengers only.
      perform private.emit('late_arrival.marked', v.driver_id, jsonb_build_object('trip_id', v.id, 'side', 'driver',
        'minutes', v_minutes, 'late_status', v_status::text, 'campus_id', v.campus_id),
        'late_arrival.marked:' || v.id::text || ':' || v.driver_id::text);
      for v_passenger in select b.id, b.passenger_id from public.bookings as b
        where b.trip_id = v.id and b.late_by_s is not null and b.status = 'completed' and b.passenger_id is not null
        order by b.id
      loop
        perform private.emit('late_arrival.marked', v_passenger.passenger_id, jsonb_build_object('trip_id', v.id,
          'booking_id', v_passenger.id, 'side', 'passenger', 'minutes', v_minutes, 'late_status', v_status::text,
          'campus_id', v.campus_id), 'late_arrival.marked:' || v.id::text || ':' || v_passenger.passenger_id::text);
      end loop;
    end if;
  else
    update public.reliability_events as r set status = 'voided', resolved_at = p_now
    where r.kind = 'late_arrival' and r.trip_id = v.id and r.status = 'pending';
  end if;
  return v_status;
end;
$$;
revoke all on function private.evaluate_late(uuid, timestamptz) from public, anon, authenticated, service_role;
comment on function private.evaluate_late(uuid, timestamptz) is
  'B38c, 03 §3.10, 04 §6.3: measures a to_campus trip''s arrival against its promise from the stored trip-level events; owner only.';

-- TR-6 as B38's part 2c wrote it, plus the evaluation once the trip has arrived (by any source: a trip nobody
-- measured becomes not_measured here).
create or replace function private.arrive_trip(p_trip_id uuid, p_source public.arrival_source, p_now timestamptz)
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
  perform private.evaluate_late(p_trip_id, p_now);
  return 'arrived'::public.trip_status;
end;
$$;

-- 03 §4.7 get_trip_wrap_up as B38's part 2d wrote it, with `late` filled (05 M40): per measured seat the minutes late
-- (rounded up, 0 when early), whether the trip carries a late-arrival mark that still stands, and its contest_until.
create or replace function public.get_trip_wrap_up(p_trip_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.trips;
  v_found boolean;
  v_driver boolean;
  v_own public.bookings;
  v_mark public.reliability_events;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.trips as t where t.id = p_trip_id;
  v_found := found;
  v_driver := v_found and v.driver_id = v_uid;
  if v_found and not v_driver then
    -- bookings_live_key allows one confirmed or boarded seat per trip; the newest seat wins, as get_trip's does.
    select * into v_own from public.bookings as b
    where b.trip_id = p_trip_id and b.passenger_id = v_uid
      and b.status in ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed')
    order by b.confirmed_at desc, b.id limit 1;
  end if;
  if not v_found or (not v_driver and (v_own.id is null or private.is_blocked_between(v_uid, v.driver_id))) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  if v.status not in ('in_progress', 'arrived', 'completed') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['in_progress', 'arrived', 'completed'])::text,
      hint = 'errors.invalid_state';
  end if;
  select * into v_mark from public.reliability_events as r
  where r.trip_id = v.id and r.kind = 'late_arrival' and r.status <> 'voided';
  return jsonb_build_object(
    'trip_id', v.id,
    'trip_status', v.status,
    'arrived_at', v.arrived_at,
    'bookings', coalesce((
      select jsonb_agg(y.j order by y.seq nulls last, y.confirmed_at, y.id)
      from (
        select b.id, b.confirmed_at, s.seq,
          jsonb_build_object('booking_id', b.id, 'status', b.status,
            'arrival', case when b.completed_at is not null then jsonb_build_object('at', b.completed_at,
              'source', b.arrival_source) end,
            'late', case when b.late_by_s is not null then jsonb_build_object(
              'minutes', pg_catalog.ceil(b.late_by_s / 60.0)::integer, 'mark', v_mark.id is not null,
              'contest_until', v_mark.contest_until) end,
            'no_show', (select jsonb_build_object('by', m.role, 'at', m.created_at, 'contest_until', m.contest_until,
                'status', m.status)
              from public.reliability_events as m
              where m.booking_id = b.id and m.kind = 'no_show' order by m.id desc limit 1))
          || case when v_driver then jsonb_build_object('rider', private.person(v_uid, b.passenger_id))
                  else '{}'::jsonb end as j
        from public.bookings as b
        left join public.trip_stops as s on s.id = b.pickup_stop_id
        where b.trip_id = v.id
          and b.status in ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed')
          and ((v_driver and private.person(v_uid, b.passenger_id) is not null) or b.id = v_own.id)
      ) as y), '[]'));
end;
$$;
revoke all on function public.get_trip_wrap_up(uuid) from public, anon, service_role;
grant execute on function public.get_trip_wrap_up(uuid) to authenticated;
comment on function public.get_trip_wrap_up(uuid) is
  'B38, B38c, 05 M40: the driver reads every seat of a running or ended trip, a passenger their own seat: arrival, late (minutes, mark, contest_until; null when the seat was not measured) and no-show.';
