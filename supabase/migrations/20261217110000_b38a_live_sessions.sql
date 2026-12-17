-- B38a part 1, live sessions and sharing, metadata only (design 02 §4, §5.3, §6.3.3, §6.10.1; 03 §3.16, §4.7;
-- 08 L-1, L-2; BUILD-STEPS B38a). A session is the driver's share of the trip's live position with its booked
-- passengers: start, stop, reason. Positions are never stored (02 DM-10): they travel only as client Realtime
-- Broadcast on the private topic live:<id>, which is part 2's (the topic policies, rls_can_send_live, the job that
-- stops expired sessions, the stops from report_arrival, cancel and interrupt, start_trip setting driver_started_at,
-- and turning features.live_location on). publish_trip is not re-created: its consent guard is B28's.
-- Expand only: an enum, a nullable column, a table, one RLS helper and two RPCs.

-- 02 §4 (nine values; switched_off is the kill switch's, part 2). driver_stop and app_closed are never written in v1 (no Stop button, S0-58); the enum keeps them for the
-- fallback where sharing becomes optional again, and stop_live_session refuses them.
create type public.live_end_reason as enum ('driver_stop', 'trip_completed', 'trip_cancelled', 'campus_reached',
  'last_dropoff', 'cap', 'app_closed', 'roster_changed', 'switched_off');

-- 02 §6.3.3: set once, only by the driver's Start trip (TR-3, part 2); null = "Ride hasn't started yet". trips is
-- granted column by column, so the new column is granted here; nobody but SECURITY DEFINER code writes it.
alter table public.trips add column driver_started_at timestamptz;
grant select (driver_started_at) on public.trips to authenticated;

-- 02 §6.10.1. No geo column and nothing named lat, lng, lon or coord (T-GEO-1, T-LIVE-SCHEMA).
create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  driver_id uuid references public.profiles (id) on delete set null,
  consent_version text not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz,
  end_reason public.live_end_reason,
  constraint live_sessions_end_chk check ((ended_at is null) = (end_reason is null)),
  -- Decided by Claude (B38a): a session that expires before it starts is a fault of the writer, named here.
  constraint live_sessions_expiry_chk check (expires_at > started_at)
);
create unique index live_sessions_one_active_key on public.live_sessions (trip_id) where ended_at is null;
create index live_sessions_expiry_idx on public.live_sessions (expires_at) where ended_at is null;

-- 02 §5.3: the session is active and the viewer holds a confirmed or boarded booking on its trip. X6 adds
-- awaiting_funds to the live seats with the other seat helpers.
create function private.rls_can_watch_live(p_session uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.live_sessions as s
                 join public.bookings as b on b.trip_id = s.trip_id
                 where s.id = p_session and s.ended_at is null and pg_catalog.now() < s.expires_at
                   and b.passenger_id = (select auth.uid()) and b.status in ('confirmed', 'boarded'))
$$;
revoke all on function private.rls_can_watch_live(uuid) from public, anon, service_role;
grant execute on function private.rls_can_watch_live(uuid) to authenticated;

-- 02 §6.10.1 RLS, verbatim: the driver, and a passenger while the session is active. No client write (start_live_session,
-- stop_live_session and, from part 2, the trip clock and the jobs). Staff see sessions only as dispute metadata.
alter table public.live_sessions enable row level security;
create policy live_sessions_select on public.live_sessions for select to authenticated using (
  driver_id = (select auth.uid()) or private.rls_can_watch_live(id));
revoke all on table public.live_sessions from public, anon, authenticated, service_role;
grant select on public.live_sessions to authenticated;

-- 03 §3.16, §4.7 start_live_session: the trip's driver, the kill switch on, a current live_location consent (asked
-- again here when it was withdrawn after the publish), the trip in progress by the driver's own Start trip tap.
-- expires_at = least(latest or planned arrival + 30 min, start + 2 h). One active session per trip: a repeat returns
-- it; one left active past its expiry is ended with the cap (part 2's job does the same) and replaced.
create function public.start_live_session(p_trip_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := pg_catalog.now();
  v_trip public.trips;
  v_old public.live_sessions;
  v_expires timestamptz;
  v_id uuid;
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
  return jsonb_build_object('session_id', v_id, 'topic', 'live:' || v_id::text, 'expires_at', v_expires);
end;
$$;

-- 03 §3.16, §4.7 stop_live_session: the session's driver, with last_dropoff only (S0-58: no Stop button, so
-- driver_stop and app_closed, and every other reason, are invalid_input), once no seat on the trip is live
-- (confirmed or boarded). The trip is locked first (03 §1.8). A session already ended is returned as it is.
create function public.stop_live_session(p_session_id uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := pg_catalog.now();
  v_trip uuid;
  v public.live_sessions;
begin
  perform private.assert_active_member(v_uid);
  if p_reason is distinct from 'last_dropoff' then
    perform private.invalid_input('reason', 'enum');
  end if;
  select s.trip_id into v_trip from public.live_sessions as s where s.id = p_session_id and s.driver_id = v_uid;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'session_id')::text, hint = 'errors.not_found';
  end if;
  perform 1 from public.trips as t where t.id = v_trip for update;
  select * into v from public.live_sessions as s where s.id = p_session_id for update;
  if v.ended_at is null then
    if exists (select 1 from public.bookings as b where b.trip_id = v.trip_id and b.status in ('confirmed', 'boarded')) then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('field', 'seats', 'state', 'live', 'allowed', array['none_live'])::text,
        hint = 'errors.invalid_state';
    end if;
    update public.live_sessions as s set ended_at = v_now, end_reason = 'last_dropoff' where s.id = v.id
    returning * into v;
  end if;
  return jsonb_build_object('session_id', v.id, 'ended_at', v.ended_at, 'end_reason', v.end_reason);
end;
$$;

revoke all on function public.start_live_session(uuid) from public, anon, service_role;
revoke all on function public.stop_live_session(uuid, text) from public, anon, service_role;
grant execute on function public.start_live_session(uuid) to authenticated;
grant execute on function public.stop_live_session(uuid, text) to authenticated;

comment on function public.start_live_session(uuid) is
  'B38a, 03 §3.16, §4.7: the trip''s driver opens the live session of a running trip they started; metadata only.';
comment on function public.stop_live_session(uuid, text) is
  'B38a, 03 §3.16, §4.7: the session''s driver ends it with last_dropoff, once no seat is live; no Stop button (S0-58).';
