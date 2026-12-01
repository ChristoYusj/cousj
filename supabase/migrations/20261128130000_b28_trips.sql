-- B28 part 1 (design 02 §4, §5.3, §6.3.3, §6.3.4, §9; 03 §3.1, §3.7; 08 §6.3; BUILD-STEPS B28): the trip
-- tables. trips is one occurrence between the driver's pin and one campus, in one direction; trip_stops its
-- ordered waypoints. Both are read through RLS only (no client write, 02 DM-1): the driver, and the members
-- linked to the trip once B31 (pending requests and invites) and B33 (bookings) re-create the link helpers,
-- which hold the driver alone until then (BUILD-STEPS §0, forward references). The columns are the Core ones
-- of this step, payment_mode ('none' until X6) among them; those of later steps come with them: series_id and
-- detached with trip_series (B29), the cancellation columns with cancel_trip (B36), the trip-day and late
-- columns with B38 and B38c, trip_stops.booking_id with bookings (B33), and the X1, X3, X6 and X7 columns with
-- their extras. Part 2 brings publish_trip, get_trip, the trip:
-- topic and svc.get_trip_for_quote.

-- 02 §4: the Core enums these columns use.
create type public.trip_direction as enum ('to_campus', 'from_campus');
create type public.trip_status as enum ('scheduled', 'boarding', 'in_progress', 'arrived', 'completed', 'cancelled', 'lapsed');
create type public.route_status as enum ('ready', 'estimated', 'stale');
create type public.stop_kind as enum ('origin', 'pickup', 'dropoff', 'destination');
create type public.stop_status as enum ('pending', 'done', 'removed');
-- 02 §4: Core, `none` until X6 adds `wallet` (its own migration, 02 §4).
create type public.payment_mode as enum ('none');

-- 02 §6.3.3: one occurrence, the unit that is searched, requested, booked and tracked. The departure window,
-- the 05:00–22:59 local times and the 30-min lead are the writing RPC's rules (03 §4.2); the table keeps the
-- promise's shape. window_end_at is set by the writer (the overlap exclusion's end).
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  occurrence_date date not null,
  driver_id uuid references public.profiles (id) on delete set null,
  campus_id uuid not null references public.campuses (id) on delete restrict,
  direction public.trip_direction not null,
  home_pin extensions.geography(point, 4326),
  home_label text not null constraint trips_home_label_chk check (private.is_clean_text(home_label, 120)),
  departure_at timestamptz not null,
  latest_arrival_at timestamptz,
  planned_arrival_at timestamptz,
  window_end_at timestamptz not null,
  seats_total smallint not null constraint trips_seats_total_chk check (seats_total between 1 and 4),
  seats_booked smallint not null default 0,
  is_full boolean not null generated always as (seats_booked >= seats_total) stored,
  status public.trip_status not null default 'scheduled',
  route_line extensions.geography(linestring, 4326),
  route_distance_m integer,
  route_duration_s integer,
  base_distance_m integer,
  base_duration_s integer,
  route_version integer not null default 0,
  route_status public.route_status not null default 'ready',
  osrm_dataset_version text,
  edit_seq integer not null default 1,
  notes text constraint trips_notes_chk check (private.is_clean_text(notes, 300)),
  payment_mode public.payment_mode not null default 'none',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_driver_chk check (driver_id is not null or status in ('completed', 'cancelled', 'lapsed')),
  constraint trips_home_pin_chk check (home_pin is not null or status in ('completed', 'cancelled', 'lapsed')),
  constraint trips_promise_chk check ((direction = 'to_campus') = (latest_arrival_at is not null)),
  constraint trips_promise_span_chk check (extract(epoch from latest_arrival_at - departure_at) between 60 and 10800),
  constraint trips_seats_booked_chk check (seats_booked between 0 and seats_total),
  -- Decided by Claude (B28): the exclusion's tstzrange needs a non-empty window; the writer's formula (02) always
  -- gives one, and this names the fault instead of a range error.
  constraint trips_window_chk check (window_end_at > departure_at),
  -- 02 §6.3.3: no two overlapping live trips per driver (btree_gist); 03 §1.3 maps 23P01 to booking_conflict.
  constraint trips_no_overlap exclude using gist (driver_id with =, tstzrange(departure_at, window_end_at) with &&)
    where (status in ('scheduled', 'boarding', 'in_progress'))
);
create index trips_route_line_idx on public.trips using gist (route_line) where status = 'scheduled';
create index trips_search_idx on public.trips (campus_id, direction, departure_at) where status = 'scheduled';
create index trips_driver_idx on public.trips (driver_id, status, departure_at);
create index trips_clock_idx on public.trips (status, departure_at);
alter table public.trips enable row level security;

-- 02 §6.3.4: the ordered waypoints. to_campus: origin (the driver's pin) → pickups → destination (the campus);
-- from_campus: origin (the campus) → drop-offs → destination (the driver's pin).
create table public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  seq smallint not null constraint trip_stops_seq_chk check (seq between 0 and 5),
  kind public.stop_kind not null,
  owner_id uuid references public.profiles (id) on delete set null,
  point extensions.geography(point, 4326),
  label text not null constraint trip_stops_label_chk check (private.is_clean_text(label, 120)),
  planned_eta_at timestamptz,
  promised_at timestamptz,
  leg_distance_m integer,
  leg_duration_s integer,
  status public.stop_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trip_stops_promised_chk check (kind = 'pickup' or promised_at is null)
);
create unique index trip_stops_seq_key on public.trip_stops (trip_id, seq) where status <> 'removed';
create unique index trip_stops_ends_key on public.trip_stops (trip_id, kind) where kind in ('origin', 'destination');
create index trip_stops_trip_idx on public.trip_stops (trip_id);
create index trip_stops_owner_idx on public.trip_stops (owner_id);
alter table public.trip_stops enable row level security;

-- 02 §9: the allowed status edges (03 §3.1 and §3.7), whoever the caller is; anything else raises invalid_state.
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

-- 02 §9: the BEFORE UPDATE OF status trigger each table with a state machine uses.
create function private.status_transition() returns trigger
language plpgsql set search_path = ''
as $$
begin
  perform private.check_transition(tg_table_name, old.status::text, new.status::text);
  return new;
end;
$$;
revoke all on function private.status_transition() from public, anon, authenticated, service_role;

create trigger trips_status before update of status on public.trips
  for each row execute function private.status_transition();
create trigger trips_touch before update on public.trips
  for each row execute function private.touch_updated_at();
create trigger trip_stops_status before update of status on public.trip_stops
  for each row execute function private.status_transition();
create trigger trip_stops_touch before update on public.trip_stops
  for each row execute function private.touch_updated_at();

-- 02 §5.3: the trip links, answered about the caller only. The driver alone for now: B33 adds the passengers
-- with a live booking to rls_trip_participant (rls_trip_passenger), B31 the pending requesters and invitees and
-- B33 a booking cancelled under 24 h ago to rls_trip_linked (BUILD-STEPS §0).
create function private.rls_trip_driver(p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.trips as t where t.id = p_trip and t.driver_id = (select auth.uid()))
$$;
create function private.rls_trip_participant(p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.rls_trip_driver(p_trip)
$$;
create function private.rls_trip_linked(p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.rls_trip_participant(p_trip)
$$;
revoke all on function private.rls_trip_driver(uuid) from public, anon, service_role;
revoke all on function private.rls_trip_participant(uuid) from public, anon, service_role;
revoke all on function private.rls_trip_linked(uuid) from public, anon, service_role;
grant execute on function private.rls_trip_driver(uuid) to authenticated;
grant execute on function private.rls_trip_participant(uuid) to authenticated;
grant execute on function private.rls_trip_linked(uuid) to authenticated;

-- 02 §6.3.3, §6.3.4: one select policy each, no write policy, no anon. Every trips column is granted (the X3
-- columns kept back by 02 come with X3); trip_stops' owner is not, so names come only from get_trip (08 V-4).
create policy trips_select on public.trips for select to authenticated using (
  driver_id = (select auth.uid()) or private.rls_trip_linked(id));
grant select on public.trips to authenticated;
create policy trip_stops_select on public.trip_stops for select to authenticated using (
  private.rls_trip_participant(trip_id));
grant select (id, trip_id, seq, kind, point, label, planned_eta_at, promised_at, leg_distance_m, leg_duration_s, status)
  on public.trip_stops to authenticated;
