-- B32 part 1a (design 02 §6.4.1, §4; 03 §3.3, §1.5, DL-11; 08 §6.3, V-3 as amended by S0-96): the table of a
-- passenger's request pin, for one campus, one direction and one needed time. Only its owner reads it here; no client
-- writes it. Not here: the RPCs that post, cancel and read a pin (part 1b), PR-4's expiry in the minute tick (part
-- 1c), the drivers' area search (part 2), the inviting driver's policy branch with ride_requests'
-- passenger_request_id (part 3), and the 7-day deletion (the privacy retention job, B43).

-- 02 §4: the two enums of the pin.
create type public.passenger_request_status as enum ('open', 'matched', 'cancelled', 'expired');
create type public.time_kind as enum ('arrive_by', 'depart_at');

-- 02 §6.4.1: the pin. needed_at is the Beirut wall clock (03 §1.5); expires_at the invite cut-off before it (DL-11).
create table public.passenger_requests (
  id uuid primary key default gen_random_uuid(),
  passenger_id uuid not null references public.profiles (id) on delete cascade,
  campus_id uuid not null references public.campuses (id) on delete restrict,
  direction public.trip_direction not null,
  pin extensions.geography(point, 4326) not null,
  pin_label text not null constraint passenger_requests_pin_label_chk check (private.is_clean_text(pin_label, 120)),
  time_kind public.time_kind not null,
  local_date date not null,
  local_time time not null constraint passenger_requests_local_time_chk check (local_time between '05:00' and '22:59'),
  needed_at timestamptz not null,
  note text constraint passenger_requests_note_chk check (note is null or private.is_clean_text(note, 200)),
  status public.passenger_request_status not null default 'open',
  matched_booking_id uuid references public.bookings (id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint passenger_requests_time_kind_chk check (
    (direction = 'to_campus' and time_kind = 'arrive_by') or (direction = 'from_campus' and time_kind = 'depart_at')),
  constraint passenger_requests_matched_chk check (status <> 'matched' or matched_booking_id is not null),
  constraint passenger_requests_needed_chk check (needed_at = (local_date + local_time) at time zone 'Asia/Beirut'),
  constraint passenger_requests_expiry_chk check (expires_at < needed_at)
);
comment on table public.passenger_requests is
  'B32, 02 §6.4.1: a passenger''s request pin for one campus, direction and needed time; drivers see it only as an area through search_passenger_requests.';

-- 02 §6.4.1's keys: the owner's open pins (the cap), the pin and the match prefilter, the expiry job; and the owner's
-- list, newest first (05 M13 Sent).
create index passenger_requests_open_owner_idx on public.passenger_requests (passenger_id) where status = 'open';
create index passenger_requests_open_pin_idx on public.passenger_requests using gist (pin) where status = 'open';
create index passenger_requests_open_match_idx on public.passenger_requests (campus_id, direction, needed_at)
  where status = 'open';
create index passenger_requests_open_expiry_idx on public.passenger_requests (expires_at) where status = 'open';
create index passenger_requests_owner_created_idx on public.passenger_requests (passenger_id, created_at desc);

create trigger passenger_requests_touch before update on public.passenger_requests
  for each row execute function private.touch_updated_at();

-- 02 §6.4.1 RLS: the owner. The inviting driver's branch joins with part 3, with ride_requests.passenger_request_id,
-- and then without the point (S0-96: the exact point only once the invite is accepted). No DML: part 1b's RPCs.
alter table public.passenger_requests enable row level security;
create policy passenger_requests_select on public.passenger_requests for select to authenticated using (
  passenger_id = (select auth.uid()));
revoke all on public.passenger_requests from public, anon, authenticated, service_role;
grant select on public.passenger_requests to authenticated;
