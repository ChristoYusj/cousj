-- B38a part 3 (EB3), the two pieces cut from part 2 for the 600-line rule (design 03 §3.16, §3.20, §6; 08 L-5, T-INV-1).
-- 1. start_live_session tells each passenger holding a live seat (a confirmed or boarded booking) with the in-app
--    event live.started, once per NEW session: a repeat start returns the open session and tells nobody, and a start
--    after a stale session (ended with cap) is a new session. The push is trip.started (sent by start_trip). The
--    payload names the trip, its campus and its direction: never the session id, the topic or a position. The
--    dedupe key carries the session id, so a retry of the same session cannot tell twice.
--    A passenger blocked by the driver, or who blocked the driver, is not told (a block made during the trip ends the
--    session but not the seat, so a restart must not reach them: 03 §3.17, 02 §5.3).
-- 2. private.job_core_invariants gets the fourth check its B47 header owes to live_sessions: a session still open more
--    than five minutes past its expires_at, which the minute tick (job_stop_expired_live_sessions) ends within a
--    minute. Still read-only, one alert per kind to each active admin, the check and the row count only.
-- Both are re-created from main's newest bodies (20261217110000_b38a_live_sessions.sql, 20261217090000_b47_core_invariants.sql);
-- grants, comments and the cron entry are unchanged by create or replace. No signature changes, so no matrix row.

-- 03 §3.16, §4.7, §3.20 start_live_session, re-created from 20261217110000_b38a_live_sessions.sql with one addition: a
-- NEW session tells each passenger holding a live seat (live.started, in-app; the push is trip.started). A repeat
-- returns the active session and tells nobody. The payload names the trip, never the session or a position.
create or replace function public.start_live_session(p_trip_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := pg_catalog.now();
  v_trip public.trips;
  v_old public.live_sessions;
  v_expires timestamptz;
  v_id uuid;
  v_passenger uuid;
begin
  perform private.assert_active_member(v_uid);
  select * into v_trip from public.trips as t where t.id = p_trip_id and t.driver_id = v_uid for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  if not private.feature('live_location') then
    perform private.invalid_input('live_location', 'not_available');
  end if;
  -- Before the trip's state: a published trip not yet started asks again at Start trip (03 §3.16, T-START-2).
  if not private.has_consent(v_uid, 'live_location', private.consent_version('live_location')) then
    raise exception using errcode = 'PT409', message = 'live_consent_required',
      detail = json_build_object('purpose', 'live_location')::text, hint = 'errors.live_consent_required';
  end if;
  if v_trip.status <> 'in_progress' or v_trip.driver_started_at is null then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status, 'allowed', array['in_progress'],
        'rule', 'driver_not_started')::text, hint = 'errors.invalid_state';
  end if;

  select * into v_old from public.live_sessions as s where s.trip_id = v_trip.id and s.ended_at is null;
  if found and v_old.expires_at > v_now then
    return jsonb_build_object('session_id', v_old.id, 'topic', 'live:' || v_old.id::text,
      'expires_at', v_old.expires_at);
  end if;
  v_expires := least(coalesce(v_trip.latest_arrival_at, v_trip.planned_arrival_at) + interval '30 minutes',
    v_now + interval '2 hours');
  if v_expires <= v_now then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status, 'allowed', array['in_progress'],
        'rule', 'sharing_window_over')::text, hint = 'errors.invalid_state';
  end if;
  if found then
    update public.live_sessions as s set ended_at = v_now, end_reason = 'cap' where s.id = v_old.id;
  end if;
  insert into public.live_sessions (trip_id, driver_id, consent_version, started_at, expires_at)
  values (v_trip.id, v_uid, private.consent_version('live_location'), v_now, v_expires)
  returning id into v_id;
  for v_passenger in
    select b.passenger_id from public.bookings as b
    where b.trip_id = v_trip.id and b.status in ('confirmed', 'boarded') and b.passenger_id is not null
      and not private.is_blocked_between(v_uid, b.passenger_id)
    order by b.passenger_id
  loop
    perform private.emit('live.started', v_passenger,
      jsonb_build_object('trip_id', v_trip.id, 'campus_id', v_trip.campus_id, 'direction', v_trip.direction),
      'live.started:' || v_id::text || ':' || v_passenger::text);
  end loop;
  return jsonb_build_object('session_id', v_id, 'topic', 'live:' || v_id::text, 'expires_at', v_expires);
end;
$$;

-- B47 (03 §6, T-INV-1): job_core_invariants re-created from 20261217090000_b47_core_invariants.sql with the fourth
-- check its header owes to this table: a session still active more than five minutes past its expires_at, which the
-- minute tick (job_stop_expired_live_sessions) should have ended. Still read-only: one alert per kind, never per row.
create or replace function private.job_core_invariants(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_kind text;
  v_count integer;
  v_found integer := 0;
  v_errors text[] := '{}'::text[];
  v_admin uuid;
begin
  insert into private.job_runs (job, started_at) values ('core-invariants', pg_catalog.clock_timestamp())
  returning id into v_run;

  for v_kind in select k.kind from (values ('seat_counter'), ('booking_without_stop'), ('booking_on_ended_trip'),
      ('live_session_past_expiry')) as k (kind) order by k.kind loop
    begin
      v_count := case v_kind
        -- RC-23: trips.seats_booked is the number of live bookings (03 §3.5).
        when 'seat_counter' then (
          select count(*)::integer from public.trips as t
          where t.seats_booked is distinct from (
            select count(*) from public.bookings as b where b.trip_id = t.id and b.status in ('confirmed', 'boarded')))
        -- A live seat keeps its one pending stop (02 §6.3.4) until it completes (done) or is released (removed).
        when 'booking_without_stop' then (
          select count(*)::integer from public.bookings as b
          where b.status in ('confirmed', 'boarded')
            and not exists (select 1 from public.trip_stops as s where s.booking_id = b.id and s.status = 'pending'))
        -- A cancelled or lapsed trip ends its bookings (03 §3.1, TR-4; BK-4).
        when 'booking_on_ended_trip' then (
          select count(*)::integer from public.bookings as b join public.trips as t on t.id = b.trip_id
          where b.status in ('confirmed', 'boarded') and t.status in ('cancelled', 'lapsed'))
        -- 03 §6: no live session past expires_at (the tick ends one within a minute; five minutes is the slack).
        when 'live_session_past_expiry' then (
          select count(*)::integer from public.live_sessions as s
          where s.ended_at is null and s.expires_at < p_now - interval '5 minutes')
      end;
      if v_count > 0 then
        v_found := v_found + 1;
        for v_admin in
          select distinct r.user_id from public.user_roles as r
          where r.role = 'admin' and private.is_active_member(r.user_id)
          order by r.user_id
        loop
          perform private.emit('staff.core_invariants_red', v_admin,
            jsonb_build_object('check', v_kind, 'rows', v_count),
            'staff.core_invariants_red:' || v_kind || ':' || (p_now at time zone 'Asia/Beirut')::date::text || ':'
              || v_admin::text);
        end loop;
      end if;
    exception when others then
      v_errors := v_errors || (v_kind || ': ' || sqlstate);
    end;
  end loop;

  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_found,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_found;
end;
$$;

-- The privileges and comments restated beside each re-created body (the conventions check reads each file alone).
revoke all on function public.start_live_session(uuid) from public, anon, service_role;
grant execute on function public.start_live_session(uuid) to authenticated;
revoke all on function private.job_core_invariants(timestamptz) from public, anon, authenticated, service_role;

comment on function public.start_live_session(uuid) is
  'B38a, 03 §3.16, §4.7: the trip''s driver opens the live session of a running trip they started; tells the live seats (live.started, in-app); metadata only.';
comment on function private.job_core_invariants(timestamptz) is
  'B47, 03 §6, T-INV-1: nightly read-only drift report (seat counter, booking without stop, booking on an ended trip, live session past expiry).';
