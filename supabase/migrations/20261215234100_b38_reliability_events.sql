-- B38 part 1b, the reliability marks (02 §4 trip_role, reliability_kind, reliability_status; §6.8.1; §13.3
-- Core-DB-5). Expand only: three enums and a table with no writer yet. The cancel, absent, no-show and arrival
-- functions, the contest-window job and admin_resolve_dispute (B42) write it; get_reliability_counts reads the
-- counts for others. B38c adds 'late_arrival' and replaces minutes_late's check with 02's.

-- 02 §4.
create type public.trip_role as enum ('driver', 'passenger');
create type public.reliability_kind as enum ('late_cancel', 'no_show');
create type public.reliability_status as enum ('pending', 'confirmed', 'disputed', 'voided');

-- 02 §6.8.1. status has no default: each writer chooses pending (no-show) or confirmed (late cancel).
create table public.reliability_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.trip_role not null,
  kind public.reliability_kind not null,
  trip_id uuid not null references public.trips (id) on delete restrict,
  booking_id uuid references public.bookings (id) on delete restrict,
  lead_s integer,
  minutes_late smallint,
  reason_text text,
  status public.reliability_status not null,
  contest_until timestamptz,
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint reliability_events_reason_chk check (private.is_clean_text(reason_text, 140)),
  -- Until B38c: 02's check names kind 'late_arrival', which does not exist yet, so no value is allowed. B38c drops
  -- this check and adds 02's, (kind = 'late_arrival') = (minutes_late is not null) and minutes_late > 5.
  constraint reliability_events_minutes_late_chk check (minutes_late is null)
);
create unique index reliability_events_subject_key on public.reliability_events (kind, user_id, trip_id, booking_id)
  nulls not distinct;
create index reliability_events_counts_idx on public.reliability_events (user_id, kind, created_at desc)
  where status = 'confirmed';
create index reliability_events_trip_idx on public.reliability_events (trip_id);
create index reliability_events_booking_idx on public.reliability_events (booking_id);
create index reliability_events_resolved_by_idx on public.reliability_events (resolved_by);

-- 02 §6.8.1 RLS: the subject reads their own rows; others see counts only; no DML from a client.
alter table public.reliability_events enable row level security;
create policy reliability_events_select on public.reliability_events for select to authenticated using (
  user_id = (select auth.uid()));
revoke all on table public.reliability_events from public, anon, authenticated, service_role;
-- 02 §6.8.1 Grants: every column except resolved_by.
grant select (id, user_id, role, kind, trip_id, booking_id, lead_s, minutes_late, reason_text, status, contest_until,
  resolved_at, created_at) on public.reliability_events to authenticated;
