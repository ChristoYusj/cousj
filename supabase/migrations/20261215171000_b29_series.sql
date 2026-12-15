-- B29 part 1a (design 02 §4, §5.3, §6.3.1, §6.3.2, §6.3.3, §9; 03 §3.2, DL-6; 08 §6.3; BUILD-STEPS B29): the
-- weekly series. trip_series is a weekly rule (weekdays, one Beirut time, one direction: the return is a second
-- rule); trip_series_exceptions the dates it skipped or overrode. Both are read through RLS only (no client
-- write, 02 DM-1): the driver, and the standing passengers once B37 re-creates private.rls_series_member with
-- series_bookings (BUILD-STEPS §0). The Core columns only: vehicle_id (X1), price_mode and price_cap_minor (X3)
-- and instant_booking (X7) come with their extras. trips gains series_id and detached (02 §6.3.3). Part 1b brings
-- the materialisation job, part 1c publish_trip's repeat and part 2 the series RPCs.

-- 02 §4: the Core enums.
create type public.series_status as enum ('active', 'paused', 'ended');
create type public.series_exception_kind as enum ('skip', 'holiday_skip', 'holiday_override', 'conflict_skip');

-- 02 §6.3.1. The local times keep out of the 23:00–00:59 band (03 DL-6), so a DST change never moves an
-- occurrence across midnight; tz is Asia/Beirut in v1.
create table public.trip_series (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles (id) on delete cascade,
  campus_id uuid not null references public.campuses (id) on delete restrict,
  direction public.trip_direction not null,
  home_pin extensions.geography(point, 4326),
  home_label text not null constraint trip_series_home_label_chk check (private.is_clean_text(home_label, 120)),
  weekdays smallint[] not null constraint trip_series_weekdays_chk check (private.weekdays_ok(weekdays)),
  local_departure_time time not null
    constraint trip_series_departure_chk check (local_departure_time between '05:00' and '22:59'),
  local_latest_arrival_time time,
  tz text not null default 'Asia/Beirut' constraint trip_series_tz_chk check (tz = 'Asia/Beirut'),
  seats_total smallint not null constraint trip_series_seats_total_chk check (seats_total between 1 and 4),
  notes text constraint trip_series_notes_chk check (private.is_clean_text(notes, 300)),
  starts_on date not null,
  ends_on date,
  skip_holidays boolean not null default true,
  status public.series_status not null default 'active',
  paused_until date,
  materialised_through date,
  route_line extensions.geography(linestring, 4326),
  route_distance_m integer,
  route_duration_s integer,
  edit_seq integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint trip_series_home_pin_chk check (status = 'ended' or home_pin is not null),
  constraint trip_series_promise_chk check ((direction = 'to_campus') = (local_latest_arrival_time is not null)),
  -- Review (second model): at least a minute, as trips_promise_span_chk's 60 s (02 §6.3.3), so every
  -- occurrence of a valid series is a valid trip.
  constraint trip_series_promise_span_chk check (local_latest_arrival_time - local_departure_time >= interval '1 minute'
    and local_latest_arrival_time <= '22:59'
    and local_latest_arrival_time - local_departure_time <= interval '3 hours'),
  constraint trip_series_ends_on_chk check (ends_on >= starts_on),
  constraint trip_series_paused_until_chk check (status = 'paused' or paused_until is null),
  constraint trip_series_ended_at_chk check ((status = 'ended') = (ended_at is not null))
);
create index trip_series_driver_idx on public.trip_series (driver_id, status);
create index trip_series_generator_idx on public.trip_series (status, materialised_through)
  where status in ('active', 'paused');
alter table public.trip_series enable row level security;

-- 02 §6.3.2: skip (the driver), holiday_skip (a holiday), holiday_override (drive anyway), conflict_skip (the
-- driver already had an overlapping trip). created_by null is the system.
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

-- 02 §9: the allowed status edges, re-created whole with trip_series (active ⇄ paused, active or paused →
-- ended); the trips, trip_stops, ride_requests and bookings edges are B28's, B31's and B33's, unchanged.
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
    },
    "trip_series": {
      "active": ["paused", "ended"],
      "paused": ["active", "ended"]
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

create trigger trip_series_status before update of status on public.trip_series
  for each row execute function private.status_transition();
create trigger trip_series_touch before update on public.trip_series
  for each row execute function private.touch_updated_at();

-- 02 §5.3: the series link, answered about the caller only. The driver alone for now: B37 adds the passengers
-- with an active or paused standing booking (BUILD-STEPS §0).
create function private.rls_series_member(p_series uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.trip_series as s where s.id = p_series and s.driver_id = (select auth.uid()))
$$;
revoke all on function private.rls_series_member(uuid) from public, anon, service_role;
grant execute on function private.rls_series_member(uuid) to authenticated;

-- 02 §6.3.1, §6.3.2: one select policy each, no write policy, no anon; every column granted (02's grants line).
-- A weekly rule reveals a routine, so it is never in search (08 §6.3).
create policy trip_series_select on public.trip_series for select to authenticated using (
  driver_id = (select auth.uid()) or private.rls_series_member(id));
grant select on public.trip_series to authenticated;
create policy trip_series_exceptions_select on public.trip_series_exceptions for select to authenticated using (
  private.rls_series_member(series_id));
grant select on public.trip_series_exceptions to authenticated;
