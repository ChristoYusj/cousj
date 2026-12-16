-- B33 part 1a (design 02 §4, §6.3.4, §6.4.2, §6.4.3, §6.4.5, §9; 03 §3.5, §3.7; 08 §6.3; BUILD-STEPS B33, §0): the
-- bookings table and the columns that point to it. public.bookings holds one seat on one trip, read through RLS by
-- its passenger and its driver only and written by RPCs only (accept_ride_request, B33 part 2). The columns are this
-- part's Core ones; those of later steps come with them: series_booking_id with B37, the cancellation reasons,
-- cancel_lead_s and late_cancel with B36, at_pickup_at, boarded_at, completed_at, arrival_source, absent_marked_at
-- and driver_no_show_reported_at with B38, late_by_s with B38c, and the price, frozen-id and distance columns with
-- X3. booking_status has no awaiting_funds until X6-DB (02 §11, the X6 row). A pickup or drop-off now names its
-- booking (trip_stops.booking_id, never granted to members); an accepted request names its booking and keeps its
-- latest quote's numbers (ride_requests); a quote names the request it prices (route_quotes.subject_request_id).
-- The trip links of a booking (rls_trip_passenger, the 24 h branch of rls_trip_linked, in_ride_context branch (3))
-- come with part 1b.

-- 02 §4: the Core values; awaiting_funds comes with X6-DB.
create type public.booking_status as enum ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed',
  'cancelled_by_passenger', 'cancelled_by_driver', 'cancelled_by_system');

-- 02 §6.4.5: one seat on one occurrence. The window is the trip's at confirmation, a snapshot (a later edit does not
-- refresh it, so a driver's edit never fails on a passenger's other booking).
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete restrict,
  passenger_id uuid references public.profiles (id) on delete set null,
  driver_id uuid references public.profiles (id) on delete set null,
  ride_request_id uuid constraint bookings_ride_request_key unique references public.ride_requests (id) on delete set null,
  status public.booking_status not null default 'confirmed',
  status_before_dispute public.booking_status,
  pickup_stop_id uuid references public.trip_stops (id) on delete set null,
  -- Decided by Claude (B33): the label follows the stop's own rule (02 §6.3.4).
  pickup_label text not null constraint bookings_pickup_label_chk check (private.is_clean_text(pickup_label, 120)),
  pickup_offset_s integer,
  window_start_at timestamptz not null,
  window_end_at timestamptz not null,
  confirmed_at timestamptz not null default now(),
  edit_seq_seen integer not null,
  free_cancel_until timestamptz,
  cancelled_at timestamptz,
  leg_duration_s integer,
  payment_mode public.payment_mode not null default 'none',
  currency char(3) not null default 'USD',
  rules_snapshot jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_passenger_chk check (passenger_id is not null or status in ('completed', 'no_show', 'driver_no_show',
    'cancelled_by_passenger', 'cancelled_by_driver', 'cancelled_by_system')),
  constraint bookings_dispute_chk check ((status = 'disputed') = (status_before_dispute is not null)),
  -- 02 §6.4.5: an explicit list (an enum-to-text cast is not immutable).
  constraint bookings_cancelled_chk check ((status in ('cancelled_by_passenger', 'cancelled_by_driver', 'cancelled_by_system'))
    = (cancelled_at is not null)),
  -- Decided by Claude (B33), as trips_window_chk: the exclusion's range needs a window that ends after it starts.
  constraint bookings_window_chk check (window_end_at > window_start_at),
  -- 02 §6.4.5: no double booking; 03 §1.3 maps 23P01 to booking_conflict.
  constraint bookings_no_overlap exclude using gist (passenger_id with =, tstzrange(window_start_at, window_end_at) with &&)
    where (status in ('confirmed', 'boarded'))
);
create unique index bookings_live_key on public.bookings (trip_id, passenger_id) where status in ('confirmed', 'boarded');
create index bookings_passenger_idx on public.bookings (passenger_id, status, window_start_at);
create index bookings_driver_idx on public.bookings (driver_id, status, window_start_at);
create index bookings_trip_status_idx on public.bookings (trip_id, status);
create index bookings_trip_passenger_idx on public.bookings (trip_id, passenger_id);
create index bookings_passenger_trip_idx on public.bookings (passenger_id, trip_id);
create index bookings_clock_idx on public.bookings (status, window_start_at) where status in ('confirmed', 'boarded');
alter table public.bookings enable row level security;
-- 02 §6.4.5: the passenger and the driver; co-passengers see each other's names through get_trip only. Round 2
-- (DM-7: every social branch excludes rls_block_set()): unless a block separates the two, either way, as B31 made
-- ride_requests_select. Suggested; waits for the student (doc item 21 (j)).
create policy bookings_select on public.bookings for select to authenticated using (
  (passenger_id = (select auth.uid())
    and (driver_id is null or not (driver_id = any ((select private.rls_block_set())::uuid[]))))
  or (driver_id = (select auth.uid())
    and (passenger_id is null or not (passenger_id = any ((select private.rls_block_set())::uuid[])))));
grant select on public.bookings to authenticated;

-- 02 §9: the edges of B28 and B31 and the bookings' (03 §3.5), without X6's awaiting_funds.
create or replace function private.check_transition(p_table text, p_from text, p_to text) returns void
language plpgsql set search_path = ''
as $$
declare
  v_edges constant jsonb := '{
    "trips": {
      "scheduled": ["boarding", "in_progress", "lapsed", "cancelled"],
      "boarding": ["in_progress", "lapsed", "cancelled"],
      "in_progress": ["arrived", "cancelled"],
      "arrived": ["completed"]
    },
    "trip_stops": {
      "pending": ["done", "removed"]
    },
    "ride_requests": {
      "pending": ["accepted", "declined", "withdrawn", "expired", "cancelled"]
    },
    "bookings": {
      "confirmed": ["boarded", "completed", "no_show", "driver_no_show", "disputed", "cancelled_by_passenger",
        "cancelled_by_driver", "cancelled_by_system"],
      "boarded": ["completed", "disputed", "cancelled_by_driver", "cancelled_by_system"],
      "no_show": ["disputed"],
      "driver_no_show": ["disputed"],
      "completed": ["disputed"],
      "disputed": ["completed", "no_show", "driver_no_show", "cancelled_by_system"]
    }
  }'::jsonb;
  v_allowed text[];
begin
  if p_from is not distinct from p_to then
    return;
  end if;
  v_allowed := array(select jsonb_array_elements_text(coalesce(v_edges -> p_table -> p_from, '[]')));
  if p_to is null or not (p_to = any (v_allowed)) then
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object('table', p_table, 'state', p_from, 'to', p_to, 'allowed', v_allowed)::text,
      hint = 'errors.invalid_state';
  end if;
end;
$$;
create trigger bookings_status before update of status on public.bookings
  for each row execute function private.status_transition();
create trigger bookings_touch before update on public.bookings
  for each row execute function private.touch_updated_at();

-- 02 §6.3.4: a passenger's stop names its booking (one stop per booking, gone with it); an end never does. Not in
-- trip_stops' column grant: a member never learns which booking a stop is (02 §6.3.4, Grants).
alter table public.trip_stops add column booking_id uuid
  constraint trip_stops_booking_key unique references public.bookings (id) on delete cascade;
alter table public.trip_stops add constraint trip_stops_booking_chk
  check ((kind in ('pickup', 'dropoff')) = (booking_id is not null));

-- 02 §6.4.3: the booking an accepted request made, and the numbers of its latest quote (shown to the driver).
alter table public.ride_requests
  add column booking_id uuid constraint ride_requests_booking_key unique references public.bookings (id) on delete set null,
  add column latest_quote_id uuid,
  add column detour_m integer,
  add column detour_s integer,
  add column pickup_eta_at timestamptz,
  add column campus_eta_at timestamptz,
  add column breaks_promise boolean not null default false,
  add constraint ride_requests_booking_chk check (status <> 'accepted' or booking_id is not null);

-- 02 §6.4.2: the ride request a quote prices; no FK, quotes are purged daily.
alter table private.route_quotes add column subject_request_id uuid;
