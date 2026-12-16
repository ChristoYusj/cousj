-- B38 part 1d, the contests (02 §4 dispute_subject, dispute_opener, dispute_status, dispute_decision; §6.8.2;
-- §13.3 Core-DB-5; 03 §3.12). Expand only: four enums and a table with no writer yet. open_contest,
-- withdraw_contest and the system paths of 03 BK-13 and TR-7 come with B38's RPC parts, admin_resolve_dispute
-- with B42. B38c adds the subject 'late_arrival' (the trip-level contest), X6 the subject 'payment' and the money
-- decisions 'release', 'refund' and 'split'.

-- 02 §4, narrowed to the core's writers before B38c and X6 (the most restrictive choice; each widens with add value).
create type public.dispute_subject as enum ('passenger_no_show', 'driver_no_show', 'conflicting_no_show',
  'interrupted_trip');
create type public.dispute_opener as enum ('passenger', 'driver', 'system');
create type public.dispute_status as enum ('open', 'decided', 'withdrawn');
create type public.dispute_decision as enum ('uphold', 'void', 'passenger_absent', 'driver_absent', 'both_void');

-- 02 §6.8.2.
create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  subject public.dispute_subject not null,
  trip_id uuid not null references public.trips (id) on delete restrict,
  booking_id uuid references public.bookings (id) on delete restrict,
  reliability_event_id bigint references public.reliability_events (id) on delete restrict,
  opened_by uuid references public.profiles (id) on delete set null,
  opened_role public.dispute_opener not null,
  against_user_id uuid references public.profiles (id) on delete set null,
  reason_code text,
  note text,
  window_ends_at timestamptz not null,
  status public.dispute_status not null default 'open',
  decision public.dispute_decision,
  decision_detail jsonb not null default '{}',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  resolution_reason text,
  opened_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint disputes_reason_code_chk check (reason_code in ('accident_or_emergency', 'road_closure', 'police_check',
    'i_was_there', 'other_side_absent', 'trip_did_not_happen', 'dropped_elsewhere', 'wrong_amount',
    'late_not_measured', 'app_or_gps_error', 'other')),
  constraint disputes_note_chk check (private.is_clean_text(note, 500)),
  constraint disputes_decision_chk check ((status = 'decided') = (decision is not null)),
  constraint disputes_resolved_at_chk check ((status = 'decided') = (resolved_at is not null))
);
create unique index disputes_open_booking_key on public.disputes (booking_id) where status = 'open';
create unique index disputes_open_trip_key on public.disputes (trip_id, subject)
  where status = 'open' and booking_id is null;
create index disputes_queue_idx on public.disputes (status, opened_at) where status = 'open';
create index disputes_opened_by_idx on public.disputes (opened_by);
create index disputes_against_user_idx on public.disputes (against_user_id);
create index disputes_trip_idx on public.disputes (trip_id);
create index disputes_booking_idx on public.disputes (booking_id);
create index disputes_reliability_event_idx on public.disputes (reliability_event_id);
create index disputes_resolved_by_idx on public.disputes (resolved_by);
create trigger disputes_touch_updated_at before update on public.disputes
  for each row execute function private.touch_updated_at();

-- 02 §6.8.2 RLS, verbatim: everyone whose mark or money waits sees "under review". No DML from a client.
alter table public.disputes enable row level security;
create policy disputes_select on public.disputes for select to authenticated using (
  opened_by = (select auth.uid()) or against_user_id = (select auth.uid())
  or exists (select 1 from public.bookings b
             where b.id = disputes.booking_id
               and ((select auth.uid()) in (b.passenger_id, b.driver_id)))
  or (booking_id is null and private.rls_trip_participant(trip_id)));
revoke all on table public.disputes from public, anon, authenticated, service_role;
-- 02 §6.8.2 Grants: every column except resolved_by and resolution_reason.
grant select (id, subject, trip_id, booking_id, reliability_event_id, opened_by, opened_role, against_user_id,
  reason_code, note, window_ends_at, status, decision, decision_detail, resolved_at, opened_at, updated_at)
  on public.disputes to authenticated;
