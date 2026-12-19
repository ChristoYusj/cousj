-- B29 part 1b (design 02 §4, §5.3, §6.3.2, §6.3.3; 03 §3.2; 08 §6.3; BUILD-STEPS B29): the dates a weekly series
-- skipped or overrode, and the trips' link to their series. Part 1a made trip_series and
-- private.rls_series_member; this part adds trip_series_exceptions, read through the same helper (the driver,
-- and the standing passengers once B37 re-creates it), and trips.series_id and trips.detached. No client write
-- (02 DM-1): the series RPCs and the materialisation job write. trips.occurrence_date is B28's already.

-- 02 §4: the Core enum. skip (the driver), holiday_skip (a holiday), holiday_override (drive anyway),
-- conflict_skip (the driver already had an overlapping trip).
create type public.series_exception_kind as enum ('skip', 'holiday_skip', 'holiday_override', 'conflict_skip');

-- 02 §6.3.2. created_by null is the system.
create table public.trip_series_exceptions (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.trip_series (id) on delete cascade,
  local_date date not null,
  kind public.series_exception_kind not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint trip_series_exceptions_key unique (series_id, local_date, kind)
);
alter table public.trip_series_exceptions enable row level security;

-- 02 §6.3.2: one select policy, no write policy, no anon; every column granted (02's grants line).
create policy trip_series_exceptions_select on public.trip_series_exceptions for select to authenticated using (
  private.rls_series_member(series_id));
grant select on public.trip_series_exceptions to authenticated;

-- 02 §6.3.3: the occurrence's link. One occurrence a series a date, whatever its status, so the materialiser is
-- idempotent and a cancelled occurrence is not recreated; detached: edited on its own, series edits skip it.
alter table public.trips
  add column series_id uuid references public.trip_series (id) on delete set null,
  add column detached boolean not null default false;
create unique index trips_series_date_key on public.trips (series_id, occurrence_date) where series_id is not null;
create index trips_series_idx on public.trips (series_id);
-- 02 §6.3.3 Grants (every column but the X3 two and, since B33, route_line): B33 made the trips grant per column,
-- so the migration that adds a column grants it.
grant select (series_id, detached) on public.trips to authenticated;
