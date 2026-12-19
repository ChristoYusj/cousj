-- B38a audit low L3 (live re-review, 17 Dec; design 03 §3.16, 08 L-3, L-5): a start cannot race the kill switch.
-- start_live_session read private.feature('live_location') with no lock. A switch-off that committed between that
-- read and the insert could not see the new row (live_ends_switch only ends the sessions it can see), so a session
-- stayed active while the switch was off. It failed closed (joins and sends re-check the flag), but the row lived
-- until the cap and B47's job_core_invariants did not report it. Now the start takes a FOR SHARE lock on the
-- features.live_location setting before it reads the flag: a switch-off UPDATE waits for the start to commit and
-- then ends the session it sees, and a start that begins while a switch-off is in flight waits and reads the new value.
-- One function re-created from 20261218140000_b38a_live_started.sql (the newest body) with that one statement added;
-- no signature change, so no matrix row. Expand only.

-- 03 §3.16, §4.7 start_live_session: re-created with the share lock on the kill switch's row.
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
  -- L3: lock the kill switch's row first (a switch-off UPDATE waits for this transaction, and live_ends_switch then ends
  -- the session inserted below); the flag is read after the lock, so a switch-off that committed meanwhile is seen.
  perform 1 from public.app_settings as s where s.key = 'features.live_location' for share;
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

-- The privileges and comment restated beside the re-created body (the conventions check reads each file alone).
revoke all on function public.start_live_session(uuid) from public, anon, service_role;
grant execute on function public.start_live_session(uuid) to authenticated;
comment on function public.start_live_session(uuid) is
  'B38a, 03 §3.16, §4.7: the trip''s driver opens the live session of a running trip they started; locks the kill switch''s row first; tells the live seats (live.started, in-app); metadata only.';
