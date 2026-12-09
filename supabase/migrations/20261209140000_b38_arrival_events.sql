-- B38 part 1c, the trip-day timeline (02 §4 arrival_flag, §5.3 rls_trip_passenger, §6.10.2; 03 §3.9; 08 L-2,
-- T-EVID-1, T-GEO-1). Expand only: an RLS helper, an enum and an append-only table with no writer yet. No coordinate
-- is ever stored: the device sends coarse buckets only (private.arrival_evidence_ok, B03b).
--
-- Narrowed until their writers ship (the most restrictive choice; decisions log, Wed 9 Dec 2026):
--   kind: 'departed' comes with B38c (04's calibration event) and 'admin_resolved' with B42;
--   source: 'geofence' comes with B38c and 'admin' with B42;
--   late_by_s comes with B38c.
-- Each later step widens its check with a drop-and-add constraint migration.

-- 02 §5.3, without 'awaiting_funds', which is not a booking_status value before X6 (X6 re-creates it). A live seat
-- on the trip, any non-cancelled status. B33 part 1b wires it into rls_trip_participant; here only
-- arrival_events_select uses it.
create function private.rls_trip_passenger(p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.bookings as b
                 where b.trip_id = p_trip and b.passenger_id = (select auth.uid())
                   and b.status in ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed'))
$$;
revoke all on function private.rls_trip_passenger(uuid) from public, anon, service_role;
grant execute on function private.rls_trip_passenger(uuid) to authenticated;

-- 02 §4, the full list: report_arrival stores too_early in B38 (03 §3.9); the others are set by B38c's checks.
create type public.arrival_flag as enum ('too_early', 'far', 'mocked', 'teleport', 'offline_late');

-- 02 §6.10.2.
create table public.arrival_events (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id) on delete restrict,
  booking_id uuid references public.bookings (id) on delete restrict,
  kind text not null,
  source text not null,
  actor_id uuid,
  client_event_id uuid,
  client_ts timestamptz,
  received_at timestamptz not null default now(),
  effective_ts timestamptz not null generated always as (least(coalesce(client_ts, received_at), received_at)) stored,
  flags public.arrival_flag[] not null default '{}',
  evidence jsonb not null default '{}',
  constraint arrival_events_kind_chk check (kind in ('at_pickup', 'boarded', 'absent_marked',
    'driver_no_show_reported', 'arrived', 'passenger_confirmed', 'auto_closed', 'interrupted', 'contest_opened')),
  constraint arrival_events_source_chk check (source in ('driver_tap', 'passenger_tap', 'cron')),
  constraint arrival_events_auto_closed_chk check ((kind = 'auto_closed') = (source = 'cron')),
  constraint arrival_events_evidence_chk check (private.arrival_evidence_ok(evidence))
);
comment on column public.arrival_events.actor_id is
  'who tapped; no FK (append-only, 02 §6 deletion), null for cron';
create unique index arrival_events_replay_key on public.arrival_events (trip_id, booking_id, client_event_id)
  nulls not distinct where client_event_id is not null;
create index arrival_events_trip_idx on public.arrival_events (trip_id, received_at);
create index arrival_events_booking_idx on public.arrival_events (booking_id, received_at);

-- Append-only (02 §6.10.2), as consents and audit_log.
create trigger arrival_events_append_only before update or delete on public.arrival_events
  for each row execute function private.forbid_update_delete();
create trigger arrival_events_no_truncate before truncate on public.arrival_events
  for each statement execute function private.forbid_update_delete();

-- 02 §6.10.2 RLS, verbatim: the driver (the whole trip), every passenger of the trip for trip-level events, the
-- booking's passenger for theirs. Only that last branch runs through bookings_select and so inherits its block filter;
-- the driver branch and the trip-level branch have none, as 02 writes them (noted for the student, decisions log).
-- No DML from a client.
alter table public.arrival_events enable row level security;
create policy arrival_events_select on public.arrival_events for select to authenticated using (
  private.rls_trip_driver(trip_id)
  or (booking_id is null and private.rls_trip_passenger(trip_id))
  or exists (select 1 from public.bookings as b
             where b.id = arrival_events.booking_id and b.passenger_id = (select auth.uid())));
revoke all on table public.arrival_events from public, anon, authenticated, service_role;
grant select on public.arrival_events to authenticated;
