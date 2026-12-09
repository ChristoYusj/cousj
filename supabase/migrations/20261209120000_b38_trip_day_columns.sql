-- B38 part 1a, the trip-day columns and the Verified helper (02 §4, §5.5, §6.3.3, §6.4.5, §13.3 Core-DB-5;
-- 03 DL-19). Expand only: new nullable columns with no default, a new enum, a new internal function. The
-- transitions that write them (BK-5..BK-8, TR-3..TR-8) come with B38's later parts; B38a adds
-- trips.driver_started_at and B38c the late columns and the `geofence` source.

-- 02 §4: where an arrival came from. B38c adds 'geofence' before 'passenger_tap' (02 §4's order).
create type public.arrival_source as enum ('driver_tap', 'passenger_tap', 'cron');

-- 02 §6.3.3: the trip's state timestamps (started_at is also set when the trip clock starts it at departure_at).
alter table public.trips
  add column boarding_at timestamptz,
  add column started_at timestamptz,
  add column arrived_at timestamptz,
  add column completed_at timestamptz,
  add column arrival_source public.arrival_source;

-- 02 §6.3.3 Grants: every column but the money ones; route_line stays ungranted until doc item 19 (f) (B33 part
-- 2b). trips is granted column by column since then, so the new columns are granted here.
grant select (boarding_at, started_at, arrived_at, completed_at, arrival_source) on public.trips to authenticated;

-- 02 §6.4.5: the driver's "I'm here" (03 DL-1), boarded, completed, the arrival's source, Absent and "driver
-- didn't come". bookings is granted whole to authenticated (02 §6.4.5 Grants), so these are readable through
-- bookings_select's rows (the passenger and the driver) with no further grant.
alter table public.bookings
  add column at_pickup_at timestamptz,
  add column boarded_at timestamptz,
  add column completed_at timestamptz,
  add column arrival_source public.arrival_source,
  add column absent_marked_at timestamptz,
  add column driver_no_show_reported_at timestamptz;

-- 02 §5.5, 03 DL-19: record the milestone once, at the instant of the completion that earns it. Called only
-- inside 03's transitions: BK-6 and BK-14 into 'completed' (the booking's passenger) and TR-8 with at least one
-- completed booking (the trip's driver). A second call changes nothing; nothing ever clears the column.
create function private.mark_verified(p_uid uuid, p_at timestamptz) returns void
language sql volatile security definer set search_path = ''
as $$
  update public.profiles set verified_at = p_at
  where id = p_uid and verified_at is null;
$$;
-- 02 §5.5: an internal helper, no API role, no private.rls_* wrapper (T-FN-2, T-VER-10).
revoke all on function private.mark_verified(uuid, timestamptz) from public, anon, authenticated, service_role;
comment on function private.mark_verified(uuid, timestamptz) is
  'B38, 02 §5.5, 03 DL-19: sets profiles.verified_at once, at the completing transition''s instant; owner only.';
