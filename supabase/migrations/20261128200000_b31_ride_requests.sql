-- B31 part 1a (design 02 §4, §5.3, §6.3.4, §6.4.3, §9; 03 §3.4; 08 §6.3, §6.4, DM-5, DM-7; BUILD-STEPS B31, §0):
-- the seat request's table and the links it makes. public.ride_requests holds a passenger's request for a seat
-- (an invite, kind 'invite', comes with B32's passenger pins); it is read through RLS by its two members only,
-- and written by RPCs only (part 1b: create_ride_request, withdraw_ride_request). A pending request links the
-- requester to the trip row (private.rls_trip_requester, the driver not blocked either way; no stop row) and the
-- two members to each other (branch (1) of private.in_ride_context). The columns are the Core ones of this part;
-- those of later steps come with them: passenger_request_id and invite_quote_id with B32, booking_id, latest_quote_id and the
-- quote's detour, ETAs and breaks_promise with B33, price_seen_minor with X3.

-- 02 §4: the enums.
create type public.ride_request_kind as enum ('request', 'invite');
create type public.request_scope as enum ('occurrence', 'weekly');
create type public.ride_request_status as enum ('pending', 'accepted', 'declined', 'withdrawn', 'expired', 'cancelled');

-- 02 §6.4.3: a request (or, from B32, an invite) between one passenger and one trip, with its expiry.
create table public.ride_requests (
  id uuid primary key default gen_random_uuid(),
  kind public.ride_request_kind not null,
  trip_id uuid not null references public.trips (id) on delete cascade,
  passenger_id uuid references public.profiles (id) on delete set null,
  driver_id uuid references public.profiles (id) on delete set null,
  scope public.request_scope not null default 'occurrence',
  pickup_point extensions.geography(point, 4326),
  pickup_label text not null constraint ride_requests_pickup_label_chk check (private.is_clean_text(pickup_label, 120)),
  note text constraint ride_requests_note_chk check (private.is_clean_text(note, 200)),
  status public.ride_request_status not null default 'pending',
  closed_reason text,
  expires_at timestamptz not null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ride_requests_passenger_chk check (passenger_id is not null or status <> 'pending'),
  constraint ride_requests_not_own_chk check (passenger_id <> driver_id)
);
create unique index ride_requests_pending_key on public.ride_requests (trip_id, passenger_id) where status = 'pending';
create index ride_requests_driver_idx on public.ride_requests (driver_id, status, created_at desc);
create index ride_requests_passenger_idx on public.ride_requests (passenger_id, status, created_at desc);
create index ride_requests_trip_idx on public.ride_requests (trip_id, status);
create index ride_requests_expiry_idx on public.ride_requests (expires_at) where status = 'pending';
create index ride_requests_pair_idx on public.ride_requests (driver_id, passenger_id) where status = 'pending';
create index ride_requests_pair_mirror_idx on public.ride_requests (passenger_id, driver_id) where status = 'pending';
alter table public.ride_requests enable row level security;
-- A block either way hides the row from both members (DM-7; 03 §3.17; 08 V-5): the driver must not keep the
-- blocker's exact pickup, label and note (B31 1c round 2).
create policy ride_requests_select on public.ride_requests for select to authenticated using (
  (passenger_id = (select auth.uid())
    and (driver_id is null or not (driver_id = any ((select private.rls_block_set())::uuid[]))))
  or (driver_id = (select auth.uid())
    and (passenger_id is null or not (passenger_id = any ((select private.rls_block_set())::uuid[])))));
grant select on public.ride_requests to authenticated;

-- 02 §9: the edges of B28 and the ride request's (03 §3.4): pending → every closed state, none back.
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
create trigger ride_requests_status before update of status on public.ride_requests
  for each row execute function private.status_transition();
create trigger ride_requests_touch before update on public.ride_requests
  for each row execute function private.touch_updated_at();

-- 02 §5.3: a pending request or invite of the caller on the trip, whose driver is not in the caller's block set
-- (DM-7: every social branch excludes a block, though 02 §5.3's branch had no block check), the caller an active member (DM-8: a non-own
-- branch needs it; round 1). Once accepted, the booking governs (B33).
create function private.rls_trip_requester(p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ride_requests as r
    where r.trip_id = p_trip and r.passenger_id = (select auth.uid()) and r.status = 'pending'
      and r.driver_id is not null and not (r.driver_id = any ((select private.rls_block_set())::uuid[])))
    and private.is_active_member((select auth.uid()))
$$;
revoke all on function private.rls_trip_requester(uuid) from public, anon, service_role;
grant execute on function private.rls_trip_requester(uuid) to authenticated;

-- 02 §5.3: linked = a participant (the driver until B33) or a requester; B33 adds the booking cancelled under 24 h.
create or replace function private.rls_trip_linked(p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.rls_trip_participant(p_trip) or private.rls_trip_requester(p_trip)
$$;
revoke all on function private.rls_trip_linked(uuid) from public, anon, service_role;
grant execute on function private.rls_trip_linked(uuid) to authenticated;

-- 02 §6.3.4: trip_stops_select stays B28's, the trip's participants only. A requester reads no stop row directly:
-- the column grant would give it every row's leg and seq, which with the route line place another rider's pickup
-- (round 2, fail closed: only the two ends as points, never a pickup; 08 V-9). The trip's ends (origin and destination, in the trip's direction) reach a
-- requester through get_trip in part 1c, without legs or seq.

-- 02 §5.3: the "no directory" rule with branch (1), a pending request or invite between the two members. B33 adds
-- branch (3), the bookings, and B35 branch (2), the conversations (BUILD-STEPS §0). A viewer that is not an active
-- member, a block either way, or a banned or deleting subject ends every branch but "self".
create or replace function private.in_ride_context(p_viewer uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when p_viewer is null or p_subject is null then false
    when p_subject = p_viewer then true
    when not private.is_active_member(p_viewer) then false
    when private.is_blocked_between(p_viewer, p_subject) then false
    when exists (select 1 from public.profile_private as t
                 where t.user_id = p_subject and t.account_status in ('banned', 'deleting')) then false
    else exists (
      select 1 from public.ride_requests as r
      where r.status = 'pending'
        and ((r.driver_id = p_viewer and r.passenger_id = p_subject)
          or (r.passenger_id = p_viewer and r.driver_id = p_subject)))
  end
$$;
revoke all on function private.in_ride_context(uuid, uuid) from public, anon, authenticated, service_role;
