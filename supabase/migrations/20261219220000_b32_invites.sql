-- B32 part 3a (design 02 §6.4.1, §6.4.2, §6.4.3; 03 §3.3 PR-3, §3.4 RQ-1, RQ-5, §3.7, §4.4, §4.5 create_invite;
-- 08 V-3 as amended by S0-96, V-5, V-6, §9.1, §9.2, AC-04; BUILD-STEPS B32): sending an invite. The driver of a
-- scheduled trip invites the owner of a matching open pin, on an invite quote the driver asked for (part 4 builds
-- trip-quote's invite mode); the passenger is told (invite.created). Until it is accepted (part 3b) an invite holds
-- no exact point: its pickup_point is null and its label is the pin's area locality, never the passenger's own
-- label (S0-96: the exact point reaches the driver whose invite the passenger accepts). The inviting driver reads
-- the pin row (02 §6.4.1's second branch) without its point and label, which leave the column grant; the owner
-- reads its own through the pin RPCs. A decline keeps the two apart for request.decline_cooldown_days (7) for a new
-- invite (08 §9.2; create_ride_request takes it in part 3b); invite.max_pending_per_trip and the new
-- invite.max_created_per_day cap the driver. The search flags the pins this trip already invited (M28's
-- "Invited"). Removing a pin cancels its pending invites (PR-3); an invite's expiry tells the driver.

-- 02 §6.4.3: the pin an invite comes from, and its quote (no FK: quotes are purged daily). The CHECK holds while
-- the invite is pending: the pin's own deletion, 7 days after its time (08 §20.4), sets the link null on a closed
-- invite, which 02's plain "kind = 'request' or passenger_request_id is not null" would refuse.
alter table public.ride_requests
  add column passenger_request_id uuid references public.passenger_requests (id) on delete set null,
  add column invite_quote_id uuid,
  add constraint ride_requests_invite_pin_chk
    check (kind = 'request' or passenger_request_id is not null or status <> 'pending');
create index ride_requests_passenger_request_idx on public.ride_requests (passenger_request_id)
  where passenger_request_id is not null;
-- #216's column grant, with the pin's id (its owner and its inviting driver know it); the quote's id stays out.
grant select (passenger_request_id) on public.ride_requests to authenticated;

-- 02 §6.4.2: the pin an invite quote prices.
alter table private.route_quotes add column subject_passenger_request_id uuid;

-- 02 §6.4.1's second branch: the caller sent a pending or accepted invite from the pin, its passenger outside the
-- caller's block set either way (DM-7), the caller an active member (DM-8). A declined, withdrawn, expired or
-- cancelled invite ends the view.
create function private.rls_pin_inviter(p_pin uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ride_requests as r
    where r.passenger_request_id = p_pin and r.kind = 'invite' and r.driver_id = (select auth.uid())
      and r.status in ('pending', 'accepted')
      and r.passenger_id is not null and not (r.passenger_id = any ((select private.rls_block_set())::uuid[])))
    and private.is_active_member((select auth.uid()))
$$;
revoke all on function private.rls_pin_inviter(uuid) from public, anon, service_role;
grant execute on function private.rls_pin_inviter(uuid) to authenticated;

drop policy passenger_requests_select on public.passenger_requests;
create policy passenger_requests_select on public.passenger_requests for select to authenticated using (
  passenger_id = (select auth.uid()) or private.rls_pin_inviter(id));
-- S0-96, 08 V-3, V-4: the point and the typed label leave the grant, for every reader (fail closed).
revoke select on public.passenger_requests from authenticated;
grant select (id, passenger_id, campus_id, direction, time_kind, local_date, local_time, needed_at, note, status,
  matched_booking_id, expires_at, created_at, updated_at) on public.passenger_requests to authenticated;

-- 08 §9.2: the two new keys.
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
select r.key, r.value::jsonb, r.value_schema::jsonb, 'staff'::public.setting_visibility, true, split_part(r.key, '.', 1),
  'Core', 'settings.' || r.key || '.help'
from (values
  ('invite.max_created_per_day', '20', '{"type":"integer","minimum":1}'),
  ('request.decline_cooldown_days', '7', '{"type":"integer","unit":"days","minimum":0}')
) as r (key, value, value_schema);

-- 08 §9.2, AC-04: the end of the cool-down between two members, the latest decline between them either way, of a
-- request or an invite, plus request.decline_cooldown_days of 24 h each; null when none is that recent.
create function private.decline_cooldown_until(p_a uuid, p_b uuid) returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select max(r.decided_at) + make_interval(hours => 24 * (private.setting('request.decline_cooldown_days') #>> '{}')::integer)
  from public.ride_requests as r
  where r.status = 'declined'
    and ((r.driver_id = p_a and r.passenger_id = p_b) or (r.driver_id = p_b and r.passenger_id = p_a))
$$;
revoke all on function private.decline_cooldown_until(uuid, uuid) from public, anon, authenticated, service_role;

-- 03 §3.7 step 3 for an invite quote: one the asker asked for, of this trip and pin, at the trip's route version,
-- holding every live stop by id in order and one new stop of the trip's kind within 1 m of the pin, not expired.
-- As check_insert_quote (#216), an unknown quote or another asker's is quote_unknown.
create function private.check_invite_quote(
  p_quote_id uuid,
  p_trip_id uuid,
  p_pin_id uuid,
  p_asker uuid,
  p_now timestamptz default now()
) returns private.route_quotes
language plpgsql stable set search_path = ''
as $$
declare
  v private.route_quotes;
  v_trip public.trips;
  v_pin public.passenger_requests;
  v_new jsonb;
  v_point extensions.geography;
begin
  select q.* into v from private.route_quotes as q
  where q.id = p_quote_id and q.mode = 'invite' and q.trip_id = p_trip_id and q.subject_passenger_request_id = p_pin_id;
  if not found or p_quote_id is null or p_trip_id is null or p_pin_id is null or p_asker is null
    or v.requested_by is distinct from p_asker then
    perform private.invalid_input('p_route_quote_id', 'quote_unknown');
  end if;
  select * into v_trip from public.trips as t where t.id = p_trip_id;
  select * into v_pin from public.passenger_requests as p where p.id = p_pin_id;
  if v.route_version is distinct from v_trip.route_version then
    raise exception using errcode = 'PT409', message = 'route_changed',
      detail = json_build_object('field', 'p_route_quote_id')::text, hint = 'errors.route_changed';
  end if;
  if jsonb_typeof(v.stops) is distinct from 'array'
    or array(select lower(s.x ->> 'stop_id') from jsonb_array_elements(v.stops) with ordinality as s (x, o)
        where s.x ->> 'stop_id' is not null order by s.o)
      is distinct from array(select ts.id::text from public.trip_stops as ts
        where ts.trip_id = p_trip_id and ts.status <> 'removed' order by ts.seq)
    or (select count(*) from jsonb_array_elements(v.stops) as s (x) where s.x ->> 'stop_id' is null) <> 1 then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;
  select s.x into v_new from jsonb_array_elements(v.stops) as s (x) where s.x ->> 'stop_id' is null;
  if jsonb_typeof(v_new -> 'point') = 'array' and jsonb_array_length(v_new -> 'point') = 2
    and jsonb_typeof(v_new -> 'point' -> 0) = 'number' and jsonb_typeof(v_new -> 'point' -> 1) = 'number' then
    v_point := extensions.st_setsrid(extensions.st_makepoint((v_new -> 'point' ->> 0)::float8,
      (v_new -> 'point' ->> 1)::float8), 4326)::extensions.geography;
  end if;
  -- Fails closed: a null distance (an empty or missing point) is no match.
  if v_new ->> 'kind' is distinct from (case when v_trip.direction = 'to_campus' then 'pickup' else 'dropoff' end)
    or v_point is null or v_pin.pin is null
    or coalesce(extensions.st_distance(v_point, v_pin.pin), 'Infinity') > 1 then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;
  if p_now is null or p_now >= v.expires_at then
    raise exception using errcode = 'PT409', message = 'quote_expired',
      detail = json_build_object('field', 'p_route_quote_id')::text, hint = 'errors.quote_expired';
  end if;
  return v;
end;
$$;
revoke all on function private.check_invite_quote(uuid, uuid, uuid, uuid, timestamptz)
  from public, anon, authenticated, service_role;

-- 03 §4.5 create_invite, RQ-1. Returns {request_id, expires_at, price_seen_minor} (no price until X3); idempotent
-- by p_client_request_id. The checks, the first failure wins: the driver (assert_driver); the note; the trip, the
-- caller's (else not_found, as an unknown one); the pin, visible to an invite: open, the passenger active,
-- accepting invites, not blocked either way, not the caller (else not_found: 08 §9.2, no arbitrary member id);
-- the trip scheduled; the pin matching the trip (campus, direction, day, ±match.time_window_min, the corridor:
-- invalid_input no_match, T-CAMP-5); the expiry ahead (DL-11, the pin's own included); a free seat; no pending
-- or accepted link; the cool-down; the caps; the quote (and its detour within match.max_detour_s); the late risk.
-- Locks (03 §1.8): the trip (level 3), then the passenger's advisory lock (level 4), as accept and the pin's
-- removal take it. No error detail echoes a coordinate.
create function public.create_invite(
  p_trip_id uuid,
  p_passenger_request_id uuid,
  p_note text default null,
  p_route_quote_id uuid default null,
  p_ack_late_risk boolean default false,
  p_client_request_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v_note text;
  v_trip public.trips;
  v_pin public.passenger_requests;
  v_expires timestamptz;
  v_until timestamptz;
  v_max integer;
  v_quote private.route_quotes;
  v_id uuid;
begin
  -- Auth (03 §4.5): the trip's driver, an active member with a valid driver attestation.
  perform private.assert_driver(v_uid);
  v_response := private.idem_begin(v_uid, 'create_invite', p_client_request_id, jsonb_build_object(
    'trip_id', p_trip_id, 'passenger_request_id', p_passenger_request_id, 'note', p_note,
    'route_quote_id', p_route_quote_id, 'ack_late_risk', p_ack_late_risk));
  if v_response is not null then
    return v_response;
  end if;

  -- The note (≤ 200 after 08 §15.2's normalisation; S0-104 sends it empty, the RPC still takes one).
  v_note := private.clean_text(p_note, true);
  if char_length(v_note) > least((private.setting('request.note_max_chars') #>> '{}')::integer, 200) then
    perform private.invalid_input('note', 'max_length');
  end if;

  -- The trip, the caller's (level 3).
  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;

  -- The pin, then its owner's lock (level 4), then the pin again under it.
  select * into v_pin from public.passenger_requests as p where p.id = p_passenger_request_id;
  if found and v_pin.passenger_id <> v_uid then
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_pin.passenger_id));
    select * into v_pin from public.passenger_requests as p where p.id = p_passenger_request_id for share;
  end if;
  if v_pin.id is null or v_pin.passenger_id = v_uid or v_pin.status <> 'open'
    or not private.is_active_member(v_pin.passenger_id) or private.is_blocked_between(v_uid, v_pin.passenger_id)
    or not exists (select 1 from public.profile_private as pp
                   where pp.user_id = v_pin.passenger_id and pp.accept_invites) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'passenger_request_id')::text, hint = 'errors.not_found';
  end if;

  if v_trip.status <> 'scheduled' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('status', v_trip.status)::text, hint = 'errors.invalid_state';
  end if;

  -- The match (08 §9.2; DL-18, T-CAMP-5), as search_passenger_requests filters it.
  if v_pin.campus_id <> v_trip.campus_id or v_pin.direction <> v_trip.direction
    or v_pin.local_date <> v_trip.occurrence_date
    or abs(extract(epoch from v_pin.needed_at - (case when v_trip.direction = 'to_campus' then v_trip.latest_arrival_at
          else v_trip.departure_at end))) > 60 * (private.setting('match.time_window_min') #>> '{}')::integer
    or v_trip.route_line is null
    or not extensions.st_dwithin(v_trip.route_line, v_pin.pin,
      (private.setting('match.corridor_radius_m') #>> '{}')::integer) then
    perform private.invalid_input('passenger_request_id', 'no_match');
  end if;

  -- DL-11: least(departure − request.expiry_before_departure, now + request.ttl, the pin's expiry) must be ahead.
  v_expires := least(
    v_trip.departure_at - make_interval(mins => (private.setting('request.expiry_before_departure') #>> '{}')::integer),
    v_now + make_interval(hours => (private.setting('request.ttl') #>> '{}')::integer),
    v_pin.expires_at);
  if v_expires <= v_now then
    raise exception using errcode = 'PT409', message = 'too_late',
      detail = json_build_object('closed_at', v_expires)::text, hint = 'errors.too_late';
  end if;

  if v_trip.is_full then
    raise exception using errcode = 'PT409', message = 'trip_full',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.trip_full';
  end if;

  -- One pending or accepted request or invite per passenger and trip.
  if exists (select 1 from public.ride_requests as r
             where r.trip_id = v_trip.id and r.passenger_id = v_pin.passenger_id and r.status in ('pending', 'accepted')) then
    raise exception using errcode = 'PT409', message = 'duplicate_request',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.duplicate_request';
  end if;

  -- 08 §9.2, AC-04: no new invite within the cool-down after a decline between the two.
  v_until := private.decline_cooldown_until(v_uid, v_pin.passenger_id);
  if v_until > v_now then
    raise exception using errcode = 'PT429', message = 'rate_limited',
      detail = json_build_object('limit', 'request.decline_cooldown_days',
        'retry_after_s', greatest(1, ceil(extract(epoch from v_until - v_now)))::integer)::text,
      hint = 'errors.rate_limited';
  end if;

  -- The caps: the trip's pending invites (its own detail, naming the setting), then the driver's day (08 §14).
  v_max := (private.setting('invite.max_pending_per_trip') #>> '{}')::integer;
  if (select count(*) from public.ride_requests as r
      where r.trip_id = v_trip.id and r.kind = 'invite' and r.status = 'pending') >= v_max then
    raise exception using errcode = 'PT429', message = 'rate_limited',
      detail = json_build_object('limit', 'invite.max_pending_per_trip', 'max', v_max)::text,
      hint = 'errors.rate_limited';
  end if;
  perform private.rl_hit('create_invite', v_uid::text,
    (private.setting('invite.max_created_per_day') #>> '{}')::integer, interval '1 day');

  -- The quote (03 §3.7 step 3), and the detour limit on it (04 §2.6, 08 §9.2).
  v_quote := private.check_invite_quote(p_route_quote_id, v_trip.id, v_pin.id, v_uid, v_now);
  if v_quote.detour_s > (private.setting('match.max_detour_s') #>> '{}')::integer then
    perform private.invalid_input('passenger_request_id', 'no_match');
  end if;
  -- 03 §3.7: to a campus, a stop that breaks the promise needs the driver's acknowledgement (S0-104).
  if v_trip.direction = 'to_campus' and v_quote.breaks_promise and not coalesce(p_ack_late_risk, false) then
    raise exception using errcode = 'PT409', message = 'late_risk_not_acknowledged',
      detail = json_build_object('campus_eta_at', v_quote.campus_eta_at, 'latest_arrival_at', v_trip.latest_arrival_at,
        'late_by_s', coalesce(v_quote.late_by_s,
          greatest(0, extract(epoch from v_quote.campus_eta_at - v_trip.latest_arrival_at))::integer))::text,
      hint = 'errors.late_risk_not_acknowledged';
  end if;

  -- RQ-1: the pending invite, with no point (S0-96) and the area's locality as its label; the quote's numbers
  -- are kept for the driver's later reads (outside the column grant, #216).
  begin
    insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, scope, passenger_request_id, pickup_point,
      pickup_label, note, status, expires_at, invite_quote_id, latest_quote_id, detour_m, detour_s, pickup_eta_at,
      campus_eta_at, breaks_promise)
    values ('invite', v_trip.id, v_pin.passenger_id, v_uid, 'occurrence', v_pin.id, null,
      coalesce(private.point_area(v_pin.pin) ->> 'locality', '—'), v_note, 'pending', v_expires, v_quote.id, v_quote.id,
      v_quote.detour_m, v_quote.detour_s,
      (select (s.x ->> 'eta_at')::timestamptz from jsonb_array_elements(v_quote.stops) as s (x)
       where s.x ->> 'stop_id' is null),
      v_quote.campus_eta_at, v_quote.breaks_promise)
    returning id into v_id;
  exception
    when unique_violation then
      raise exception using errcode = 'PT409', message = 'duplicate_request',
        detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.duplicate_request';
    when check_violation then
      perform private.invalid_input('request', 'check');
  end;
  perform private.emit('invite.created', v_pin.passenger_id,
    jsonb_build_object('request_id', v_id, 'trip_id', v_trip.id, 'campus_id', v_trip.campus_id,
      'direction', v_trip.direction),
    'invite.created:' || v_id::text);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('request_id', v_id,
    'expires_at', v_expires, 'price_seen_minor', null));
end;
$$;
revoke all on function public.create_invite(uuid, uuid, text, uuid, boolean, uuid) from public, anon, service_role;
grant execute on function public.create_invite(uuid, uuid, text, uuid, boolean, uuid) to authenticated;
comment on function public.create_invite(uuid, uuid, text, uuid, boolean, uuid) is
  'B32, 03 §4.5, 05 M28: the driver of a scheduled trip invites a matching open pin''s owner, on its invite quote.';

-- 03 PR-3: part 1's cancel_passenger_request, now also cancelling the pin's pending invites (closed_reason
-- pin_cancelled; 03 §3.20 names no event for it).
create or replace function public.cancel_passenger_request(p_passenger_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.passenger_requests;
begin
  perform private.assert_active_member(v_uid);
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select * into v from public.passenger_requests as p
  where p.id = p_passenger_request_id and p.passenger_id = v_uid
  for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'passenger_request_id')::text, hint = 'errors.not_found';
  end if;
  if v.status <> 'open' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('status', v.status)::text, hint = 'errors.invalid_state';
  end if;
  update public.passenger_requests as p set status = 'cancelled' where p.id = v.id;
  update public.ride_requests as r set status = 'cancelled', closed_reason = 'pin_cancelled', decided_at = now()
  where r.passenger_request_id = v.id and r.kind = 'invite' and r.status = 'pending';
  return jsonb_build_object('passenger_request_id', v.id, 'status', 'cancelled');
end;
$$;
revoke all on function public.cancel_passenger_request(uuid) from public, anon, service_role;
grant execute on function public.cancel_passenger_request(uuid) to authenticated;
comment on function public.cancel_passenger_request(uuid) is
  'B32, 03 PR-3: the owner removes an open request pin; its pending invites are cancelled with it.';

-- 03 RQ-5, PR-4: part 1's job, with each invite's expiry told to its driver (invite.expired, 03 §3.20); a request's
-- still goes to its passenger.
create or replace function private.job_expire_requests(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
  v public.ride_requests;
  v_trip public.trips;
  v_rows integer := 0;
begin
  -- 03 §1.8: queue-like work rows, FOR UPDATE SKIP LOCKED, each re-checked after the lock.
  for v_id in
    select r.id from public.ride_requests as r
    where r.status = 'pending' and r.expires_at <= p_now
    order by r.expires_at, r.id
    for update skip locked
  loop
    update public.ride_requests as r set status = 'expired', closed_reason = 'expiry', decided_at = p_now
    where r.id = v_id and r.status = 'pending' and r.expires_at <= p_now
    returning * into v;
    if found then
      v_rows := v_rows + 1;
      select * into v_trip from public.trips as t where t.id = v.trip_id;
      if v.kind = 'invite' and v.driver_id is not null then
        perform private.emit('invite.expired', v.driver_id,
          jsonb_build_object('request_id', v.id, 'trip_id', v.trip_id, 'campus_id', v_trip.campus_id,
            'direction', v_trip.direction),
          'invite.expired:' || v.id::text, p_now);
      elsif v.kind = 'request' and v.passenger_id is not null then
        perform private.emit('request.expired', v.passenger_id,
          jsonb_build_object('request_id', v.id, 'trip_id', v.trip_id, 'campus_id', v_trip.campus_id,
            'direction', v_trip.direction),
          'request.expired:' || v.id::text, p_now);
      end if;
    end if;
  end loop;
  -- PR-4: the pins, the same way.
  for v_id in
    select p.id from public.passenger_requests as p
    where p.status = 'open' and p.expires_at <= p_now
    order by p.expires_at, p.id
    for update skip locked
  loop
    update public.passenger_requests as p set status = 'expired'
    where p.id = v_id and p.status = 'open' and p.expires_at <= p_now;
    if found then
      v_rows := v_rows + 1;
    end if;
  end loop;
  return v_rows;
end;
$$;
revoke all on function private.job_expire_requests(timestamptz) from public, anon, authenticated, service_role;

-- 02 §12.2, M28: part 2's search (20261219130000's body), now flagging the pins this trip already invited.
-- 03 §4.4, 04 §2.6, 08 V-3: the open pins along the caller's own trip, at most match.max_results (≤ 20). The
-- checks: an active member; the trip exists and the caller drives it (else not_found, as an unknown trip: a pin
-- search never reveals someone else's trip); scheduled (else invalid_state); the two limits of 08 §14.2. A trip past
-- its invite cut-off (departure − request.expiry_before_departure, DL-11) has no pin to offer. Part 3a: a pin this
-- trip already invited (a pending invite of the caller) stays listed, flagged `invited` (02 §12.2, M28's "Invited" row).
create or replace function public.search_passenger_requests(p_trip_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_trip public.trips;
  v_to boolean;
  v_window_s integer;
  v_radius_m integer;
  v_bucket_s integer;
  v_limit integer;
  v_blocked uuid[];
begin
  perform private.assert_active_member(v_uid);
  select * into v_trip from public.trips as t where t.id = p_trip_id;
  if not found or v_trip.driver_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  if v_trip.status <> 'scheduled' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('status', v_trip.status)::text, hint = 'errors.invalid_state';
  end if;
  perform private.rl_hit('search_passenger_requests', v_uid::text,
    (private.setting('limits.pin_search_per_10min') #>> '{}')::integer, interval '10 minutes');
  perform private.rl_hit('search_passenger_requests', v_uid::text,
    (private.setting('limits.pin_search_per_day') #>> '{}')::integer, interval '1 day');
  if v_trip.route_line is null or v_trip.departure_at
      - make_interval(mins => (private.setting('request.expiry_before_departure') #>> '{}')::integer) <= v_now then
    return '[]'::jsonb;
  end if;

  v_to := v_trip.direction = 'to_campus';
  v_window_s := 60 * (private.setting('match.time_window_min') #>> '{}')::integer;
  v_radius_m := (private.setting('match.corridor_radius_m') #>> '{}')::integer;
  v_bucket_s := (private.setting('match.detour_bucket_s') #>> '{}')::integer;
  v_limit := least(20, (private.setting('match.max_results') #>> '{}')::integer);
  v_blocked := private.block_set(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'passenger_request_id', m.id,
        'passenger', jsonb_build_object('first_name', pr.first_name, 'last_name', pr.last_name,
          'verified', private.is_verified(m.passenger_id)),
        'area', private.point_area(m.pin),
        'time_kind', m.time_kind,
        'needed_at', m.needed_at,
        'note', m.note,
        -- The cheap estimate (04 §2.2's formula), in whole buckets of match.detour_bucket_s, the unit 04 §2.6 ranks
        -- by: to the second it would measure the pin's distance from the line to a few metres.
        'est_detour_s', m.bucket * v_bucket_s,
        'time_delta_s', m.dt_s::integer,
        'invited', m.invited)
      order by m.bucket, abs(m.dt_s), m.created_at, m.id)
    from (
      select p.id, p.passenger_id, p.pin, p.time_kind, p.needed_at, p.note, p.created_at, e.dt_s,
        ceil(e.est_s / v_bucket_s)::integer as bucket,
        exists (select 1 from public.ride_requests as i
                where i.trip_id = v_trip.id and i.passenger_request_id = p.id and i.kind = 'invite'
                  and i.driver_id = v_uid and i.status = 'pending') as invited
      from public.passenger_requests as p
      cross join lateral (select
          2 * extensions.st_distance(v_trip.route_line, p.pin) * 1.4 / 8.33 as est_s,
          extract(epoch from p.needed_at - (case when v_to then v_trip.latest_arrival_at else v_trip.departure_at end))
            as dt_s) as e
      -- The trip's campus, direction and day (DL-18, T-CAMP-5); open and before its own cut-off; the time fit; the
      -- corridor (GiST); not the caller's own pin; the passenger active, accepting invites (08 §9.1), not blocked
      -- either way (V-5); no pending or accepted request or invite (but the caller's own pending invite from this
      -- pin: it stays, flagged), and no live seat, on this trip.
      where p.status = 'open' and p.expires_at > v_now
        and p.campus_id = v_trip.campus_id and p.direction = v_trip.direction
        and p.local_date = v_trip.occurrence_date
        and abs(e.dt_s) <= v_window_s
        and extensions.st_dwithin(v_trip.route_line, p.pin, v_radius_m)
        and p.passenger_id <> v_uid
        and not (p.passenger_id = any (v_blocked))
        and private.is_active_member(p.passenger_id)
        and exists (select 1 from public.profile_private as pp
                    where pp.user_id = p.passenger_id and pp.accept_invites)
        and not exists (select 1 from public.ride_requests as r
                        where r.trip_id = v_trip.id and r.passenger_id = p.passenger_id
                          and r.status in ('pending', 'accepted')
                          and not (r.kind = 'invite' and r.status = 'pending' and r.passenger_request_id = p.id
                                   and r.driver_id = v_uid))
        and not exists (select 1 from public.bookings as b
                        where b.trip_id = v_trip.id and b.passenger_id = p.passenger_id
                          and b.status in ('confirmed', 'boarded'))
      order by ceil(e.est_s / v_bucket_s), abs(e.dt_s), p.created_at, p.id
      limit v_limit) as m
    join public.profiles as pr on pr.id = m.passenger_id), '[]'::jsonb);
end;
$$;
revoke all on function public.search_passenger_requests(uuid) from public, anon, service_role;
grant execute on function public.search_passenger_requests(uuid) to authenticated;
comment on function public.search_passenger_requests(uuid) is
  'B32, 03 §4.4, 08 V-3: the open pins along the caller''s scheduled trip, each as an area with the name and verified, and whether the caller already invited it.';

-- 05 M26: get_trip as 20261218190000 wrote it, with one change: the driver's pending_requests_count counts requests
-- only. The driver's own pending invites (this part's) are not in the To answer list, so they are no work to answer.
create or replace function public.get_trip(p_trip_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.trips;
  v_campus public.campuses;
  v_driver public.profiles;
  v_request public.ride_requests;
  v_booking public.bookings;
  v_pickup public.trip_stops;
  v_found boolean;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.trips as t where t.id = p_trip_id;
  v_found := found;
  -- 02 §5.3 rls_trip_passenger: a seat of the caller's on the trip in any status but a cancelled one (no
  -- awaiting_funds before X6). bookings_live_key allows one confirmed or boarded seat per trip; the newest wins.
  if v_found and v.driver_id is distinct from v_uid then
    select * into v_booking from public.bookings as b
    where b.trip_id = p_trip_id and b.passenger_id = v_uid
      and b.status in ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed')
    order by b.confirmed_at desc limit 1;
  end if;
  -- A booked passenger: unless a block separates them from the driver, either way (DM-7, as the requester's). A
  -- requester's request must still be ahead of its expiry, as in the boxes and the count (round 1).
  if not v_found
    or (v.driver_id is distinct from v_uid
      and (v_booking.id is null or private.is_blocked_between(v_uid, v.driver_id))
      and (not private.rls_trip_linked(p_trip_id) or not private.rls_trip_requester(p_trip_id)
        or private.is_blocked_between(v_uid, v.driver_id)
        or not exists (select 1 from public.ride_requests as r where r.trip_id = p_trip_id and r.passenger_id = v_uid
                       and r.status = 'pending' and r.expires_at > now()))) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  select * into v_campus from public.campuses as c where c.id = v.campus_id;
  select * into v_driver from public.profiles as p where p.id = v.driver_id;

  if v.driver_id = v_uid then
    return jsonb_build_object(
      'relation', 'driver',
      'id', v.id,
      'status', v.status,
      'is_full', v.is_full,
      'direction', v.direction,
      'campus', jsonb_build_object('id', v_campus.id, 'code', v_campus.code, 'short_name', v_campus.short_name),
      'departure_at', v.departure_at,
      'latest_arrival_at', v.latest_arrival_at,
      'planned_arrival_at', v.planned_arrival_at,
      'seats_total', v.seats_total,
      'seats_left', v.seats_total - v.seats_booked,
      'edit_seq', v.edit_seq,
      'route_version', v.route_version,
      'route_status', v.route_status,
      'notes', v.notes,
      'route', extensions.st_asencodedpolyline(v.route_line::extensions.geometry, 5),
      'driver', jsonb_build_object('id', v_driver.id, 'first_name', v_driver.first_name,
        'last_name', v_driver.last_name, 'verified', private.is_verified(v_driver.id)),
      'stops', coalesce((
        select jsonb_agg(jsonb_build_object(
          'seq', s.seq, 'kind', s.kind, 'label', s.label,
          'point', case when s.point is not null then jsonb_build_object(
            'lat', extensions.st_y(s.point::extensions.geometry), 'lng', extensions.st_x(s.point::extensions.geometry)) end,
          'eta_at', s.planned_eta_at, 'promised_at', s.promised_at, 'status', s.status) order by s.seq)
        from public.trip_stops as s where s.trip_id = v.id and s.status <> 'removed'), '[]'),
      'co_riders', '[]'::jsonb,
      -- 05 M26: the driver's count of pending requests (the To answer list holds them; its own invites are not there).
      'pending_requests_count', (select count(*) from public.ride_requests as r
        where r.trip_id = v.id and r.kind = 'request' and r.status = 'pending' and r.expires_at > now()),
      -- 03 §4.7, 05 M36: the trip's clock marks and, per seat, what the driver's buttons need.
      'boarding_at', v.boarding_at,
      'started_at', v.started_at,
      'arrived_at', v.arrived_at,
      -- S0-58, 03 TR-3: the driver's own Start trip tap, null until it (never the clock's started_at).
      'driver_started_at', v.driver_started_at,
      'seats', coalesce((
        select jsonb_agg(jsonb_build_object(
          'booking_id', y.id, 'status', y.status, 'pickup_seq', y.seq,
          'at_pickup_at', y.at_pickup_at, 'boarded_at', y.boarded_at,
          'here_opens_at', y.pickup_at - interval '15 minutes',
          'absent_opens_at', y.pickup_at
            + pg_catalog.make_interval(mins => (private.setting('noshow.absent_after_pickup') #>> '{}')::integer))
          order by y.seq nulls last, y.confirmed_at, y.id)
        from (select b.*, s.seq, private.pickup_at(b.id) as pickup_at
              from public.bookings as b left join public.trip_stops as s on s.id = b.pickup_stop_id
              where b.trip_id = v.id
                and b.status in ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed')) as y), '[]'));
  end if;

  -- The booked passenger (02 §7.1; 05 M26; 08 V-4): after acceptance every live stop at its exact point with its
  -- rider's full name and mark, so the route line through them shows nothing more and is given whole; the
  -- co-riders; the caller's own seat with its pickup's planned and promised times (the pickup range, 03 §3.7).
  -- Another rider is shown only where private.person shows one (DM-7: not across a block, nor suspended, banned
  -- or deleting); such a rider's stop is left out too, and the route with it (it runs through that stop). The conversation and
  -- the live session come with B35 and B38a; driver_started_at is here (the line above).
  if v_booking.id is not null then
    select * into v_pickup from public.trip_stops as s where s.id = v_booking.pickup_stop_id;
    return jsonb_build_object(
      'relation', 'passenger',
      'id', v.id,
      'status', v.status,
      'is_full', v.is_full,
      'direction', v.direction,
      'campus', jsonb_build_object('id', v_campus.id, 'code', v_campus.code, 'short_name', v_campus.short_name),
      'departure_at', v.departure_at,
      'latest_arrival_at', v.latest_arrival_at,
      'seats_left', v.seats_total - v.seats_booked,
      'edit_seq', v.edit_seq,
      'route_version', v.route_version,
      'notes', v.notes,
      'boarding_at', v.boarding_at,
      'started_at', v.started_at,
      'arrived_at', v.arrived_at,
      'driver_started_at', v.driver_started_at,
      'route', case when not exists (
          select 1 from public.trip_stops as h
          where h.trip_id = v.id and h.kind in ('pickup', 'dropoff') and h.status <> 'removed'
            and private.person(v_uid, h.owner_id) is null)
        then extensions.st_asencodedpolyline(v.route_line::extensions.geometry, 5) end,
      'driver', private.person(v_uid, v.driver_id),
      'stops', coalesce((
        select jsonb_agg(jsonb_build_object(
          'seq', x.seq, 'kind', x.kind, 'label', x.label,
          'point', case when x.point is not null then jsonb_build_object(
            'lat', extensions.st_y(x.point::extensions.geometry), 'lng', extensions.st_x(x.point::extensions.geometry)) end,
          'eta_at', x.planned_eta_at, 'promised_at', x.promised_at, 'status', x.status, 'rider', x.rider) order by x.seq)
        from (select s.*, case when s.kind in ('pickup', 'dropoff') then private.person(v_uid, s.owner_id) end as rider
              from public.trip_stops as s where s.trip_id = v.id and s.status <> 'removed') as x
        where x.kind in ('origin', 'destination') or x.rider is not null), '[]'),
      'co_riders', coalesce((
        select jsonb_agg(y.rider order by y.seq nulls last, y.rider ->> 'id')
        from (select private.person(v_uid, b.passenger_id) as rider, s.seq
              from public.bookings as b left join public.trip_stops as s on s.id = b.pickup_stop_id
              where b.trip_id = v.id and b.passenger_id is distinct from v_uid
                and b.status in ('confirmed', 'boarded', 'completed', 'no_show', 'driver_no_show', 'disputed')) as y
        where y.rider is not null), '[]'),
      -- changed: a driver's edit the passenger has not acknowledged yet, as list_my_trips counts it (B36).
      'my_booking', jsonb_build_object(
        'id', v_booking.id, 'status', v_booking.status, 'pickup_label', v_booking.pickup_label,
        'planned_eta_at', v_pickup.planned_eta_at, 'promised_at', v_pickup.promised_at,
        'changed', v_booking.status = 'confirmed' and v_booking.edit_seq_seen < v.edit_seq,
        -- 03 §4.7: the caller's own seat only; « Driver didn't come » opens at the pickup + 15 min (BK-8).
        'at_pickup_at', v_booking.at_pickup_at, 'boarded_at', v_booking.boarded_at,
        'driver_report_opens_at', private.pickup_at(v_booking.id)
          + pg_catalog.make_interval(mins => (private.setting('noshow.driver_report_after_pickup') #>> '{}')::integer)));
  end if;

  -- The requester: its own pending request; the trip's two ends, origin then destination, kind, label and point
  -- only; the estimated pickup, the departure plus the route's share up to the pickup (as search_trips computes it),
  -- only while the line is the one its driver published (above).
  select * into v_request from public.ride_requests as r
  where r.trip_id = v.id and r.passenger_id = v_uid and r.status = 'pending' and r.expires_at > now()
  order by r.created_at desc limit 1;
  return jsonb_build_object(
    'relation', 'requester',
    'id', v.id,
    'status', v.status,
    'is_full', v.is_full,
    'direction', v.direction,
    'campus', jsonb_build_object('id', v_campus.id, 'code', v_campus.code, 'short_name', v_campus.short_name),
    'departure_at', v.departure_at,
    'latest_arrival_at', v.latest_arrival_at,
    'seats_left', v.seats_total - v.seats_booked,
    'edit_seq', v.edit_seq,
    'route_version', v.route_version,
    'notes', v.notes,
    -- The route runs through the other riders' exact pickups (08 V-4, V-9): none for a requester. Interim, fail
    -- closed; waits for the student (doc item 19 (f); B33 part 2b review round 1).
    'route', null,
    -- The driver as every member read shows another member: null when suspended, banned or deleting (round 1).
    'driver', private.person(v_uid, v.driver_id),
    'ends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', s.kind, 'label', s.label,
        'point', case when s.point is not null then jsonb_build_object(
          'lat', extensions.st_y(s.point::extensions.geometry), 'lng', extensions.st_x(s.point::extensions.geometry)) end)
        order by case s.kind when 'origin' then 0 else 1 end)
      from public.trip_stops as s
      where s.trip_id = v.id and s.kind in ('origin', 'destination') and s.status <> 'removed'), '[]'),
    -- The other riders' pickups and drop-offs as search_trips shows them (BUILD-STEPS B30 S0-95, B31; 08 V-9).
    'stops', private.stop_view(v.id, private.setting('visibility.stops_before_acceptance') #>> '{}'),
    'my_request', jsonb_build_object(
      'id', v_request.id, 'status', v_request.status, 'pickup_label', v_request.pickup_label,
      'pickup', case when v_request.pickup_point is not null then jsonb_build_object(
        'lat', extensions.st_y(v_request.pickup_point::extensions.geometry),
        'lng', extensions.st_x(v_request.pickup_point::extensions.geometry)) end,
      'note', v_request.note, 'expires_at', v_request.expires_at),
    'est_pickup_eta_at', case
      when v.direction = 'to_campus' and v.route_line is not null and v.route_duration_s is not null
        and v_request.pickup_point is not null
        -- Interim, fail closed (doc item 19 (f)): none once a rider's stop has changed the line, since the share
        -- would be measured on a line through that rider's exact pickup.
        and v.route_version = 1
        and not exists (select 1 from public.trip_stops as rs
          where rs.trip_id = v.id and rs.kind in ('pickup', 'dropoff'))
      then v.departure_at + make_interval(secs => round(extensions.st_linelocatepoint(v.route_line::extensions.geometry,
        v_request.pickup_point::extensions.geometry) * v.route_duration_s)) end);
end;
$$;
revoke all on function public.get_trip(uuid) from public, anon, service_role;
grant execute on function public.get_trip(uuid) to authenticated;
comment on function public.get_trip(uuid) is
  'B28, B31, B33, B38, B38a, 02 §7.1: the trip page of a member linked to the trip, the driver (with the trip day''s seats), a booked passenger (every stop with names, 08 V-4; the trip day''s marks), both with driver_started_at, or a pending requester (no estimated pickup once the line changed, no driver_started_at); not_found otherwise.';

-- 08 §6.3, 03 §4.9: create_report as 20261218230000 wrote it, with one term more: the target's request note is read from
-- a request (kind = 'request') only. An invite now stores the driver's own note on a row whose passenger is the
-- report's target and whose driver is the reporter, which would show as the target's (audits/review-reports, 17 Dec).
create or replace function public.create_report(
  p_target_kind text,
  p_target_id text,
  p_category text,
  p_source text,
  p_note text default null,
  p_include_conversation boolean default false,
  p_client_request_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_include constant boolean := coalesce(p_include_conversation, false);
  v_response jsonb;
  v_note text;
  v_target uuid;
  v_trip uuid;
  v_booking uuid;
  v_conv uuid;
  v_message public.messages;
  v_id uuid;
  v_messages jsonb := '[]'::jsonb;
  v_request_note text;
  v_evidence jsonb;
  v_notification uuid;
begin
  -- 1-2. Not deleted (03 §4.9 Auth); a replay returns its stored response.
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'create_report', p_client_request_id, jsonb_build_object(
    'target_kind', p_target_kind, 'target_id', p_target_id, 'category', p_category, 'source', p_source,
    'note', p_note, 'include_conversation', v_include));
  if v_response is not null then
    return v_response;
  end if;

  -- 3. The inputs: 02's target kinds and enums; the X4 and X5 sources behind their flags; a note of at most 1000
  -- characters once cleaned (02's CHECK allows 2000; 03 §4.9 takes 1000).
  if p_target_kind is null or p_target_kind not in ('member', 'trip', 'message', 'rating') then
    perform private.invalid_input('target_kind', 'enum');
  end if;
  if p_target_kind = 'rating' then
    perform private.invalid_input('target_kind', 'not_available');
  end if;
  if p_category is null or not (p_category = any (enum_range(null::public.report_category)::text[])) then
    perform private.invalid_input('category', 'enum');
  end if;
  if p_source is null or not (p_source = any (enum_range(null::public.report_source)::text[])) then
    perform private.invalid_input('source', 'enum');
  end if;
  if (p_source = 'rating' and not private.feature('ratings')) or (p_source = 'urgence' and not private.feature('urgence')) then
    perform private.invalid_input('source', 'not_available');
  end if;
  v_note := private.clean_text(p_note, true);
  if v_note is not null and not private.is_clean_text(v_note, 1000) then
    perform private.invalid_input('note', 'length');
  end if;

  -- 4. The target and the ride context.
  if p_target_kind in ('member', 'trip') then
    if p_target_id is null
      or p_target_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      perform private.invalid_input('target_id', 'format');
    end if;
  elsif p_target_id is null or p_target_id !~ '^[0-9]{1,18}$' then
    perform private.invalid_input('target_id', 'format');
  end if;

  if p_target_kind = 'member' then
    v_target := p_target_id::uuid;
    if v_target = v_uid or not private.report_context(v_uid, v_target) then
      raise exception using errcode = 'PT404', message = 'not_found',
        detail = json_build_object('field', 'target_id')::text, hint = 'errors.not_found';
    end if;
    if v_include then
      -- The pair's latest thread, whatever a block says (a report is a safety act).
      -- A purged thread (purge_after <= now(), held or not) is hidden from both members (08 §6.4 (2)): never frozen
      -- as evidence and never held, so the pair's latest thread that is not purged, or none.
      select c.id into v_conv from public.conversations as c
      where ((c.driver_id = v_uid and c.passenger_id = v_target) or (c.passenger_id = v_uid and c.driver_id = v_target))
        and c.purge_after > v_now
      order by coalesce(c.last_message_at, c.opened_at) desc, c.id
      limit 1;
    end if;
    -- The target's request note, as the reporter (its driver) saw it: a request's only, never the driver's own invite note.
    select r.note into v_request_note from public.ride_requests as r
    where r.passenger_id = v_target and r.driver_id = v_uid and r.kind = 'request' and r.note is not null
    order by r.created_at desc limit 1;
  elsif p_target_kind = 'trip' then
    v_trip := p_target_id::uuid;
    if not private.trip_reportable(v_uid, v_trip) then
      raise exception using errcode = 'PT404', message = 'not_found',
        detail = json_build_object('field', 'target_id')::text, hint = 'errors.not_found';
    end if;
    select t.driver_id into v_target from public.trips as t where t.id = v_trip;
    select b.id into v_booking from public.bookings as b
    where b.trip_id = v_trip and b.passenger_id = v_uid order by b.created_at desc, b.id limit 1;
    if v_include then
      select c.id into v_conv from public.conversations as c
      -- The same rule: a purged thread is neither frozen as evidence nor held.
      where c.trip_id = v_trip and c.passenger_id = v_uid and c.driver_id = v_target and c.purge_after > v_now
      order by c.opened_at desc, c.id limit 1;
    end if;
  else
    -- A message the caller can read in its own thread (02 §5.4), written by the other member, not removed.
    select * into v_message from public.messages as m where m.id = p_target_id::bigint;
    if not found or v_message.sender_id is null or v_message.sender_id = v_uid or v_message.hidden_at is not null
      or not private.report_conversation_member(v_uid, v_message.conversation_id)
      -- Round 2 (L2): the member path's subject rule (02 §5.3): a banned or deleting sender is out of every context.
      or exists (select 1 from public.profile_private as pp
                 where pp.user_id = v_message.sender_id and pp.account_status in ('banned', 'deleting')) then
      raise exception using errcode = 'PT404', message = 'not_found',
        detail = json_build_object('field', 'target_id')::text, hint = 'errors.not_found';
    end if;
    v_target := v_message.sender_id;
    v_conv := v_message.conversation_id;
  end if;
  if v_conv is not null then
    select c.booking_id, c.trip_id into v_booking, v_trip from public.conversations as c where c.id = v_conv;
  end if;

  -- 5. 08 §14: at most limits.reports_per_day a Beirut day.
  perform private.rl_hit('create_report', v_uid::text, (private.setting('limits.reports_per_day') #>> '{}')::integer,
    interval '1 day');

  -- 6. 03 §1.8: the caller's lock (level 4), so two identical reports never both insert; an identical open report
  -- (same target and category) returns the existing id (03 §3.17).
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select r.id into v_id from public.reports as r
  where r.reporter_id = v_uid and r.target_kind = p_target_kind and r.category = p_category::public.report_category
    and r.status in ('open', 'in_review', 'escalated')
    and r.target_user_id is not distinct from v_target
    and (p_target_kind <> 'trip' or r.trip_id = v_trip)
    and (p_target_kind <> 'message' or r.message_id = v_message.id)
    -- Review round 1 (L2): a repeat that adds the reporter's yes to the conversation is not identical to a report
    -- that left it out, since the held thread is what the snapshot and the legal hold need. Critique (16 Dec, L1):
    -- the same thread, not any thread, so a newer thread is captured and held; and a message report holds its
    -- neighbours only if it was made with the yes (its snapshot has more than the message), or none exist.
    and (v_conv is null or r.conversation_id = v_conv)
    and (p_target_kind <> 'message' or not v_include or jsonb_array_length(r.evidence -> 'messages') > 1
      or not exists (select 1 from public.messages as x
                     where x.conversation_id = v_conv and x.hidden_at is null and x.id <> v_message.id))
  order by r.created_at, r.id limit 1;
  if v_id is not null then
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('report_id', v_id));
  end if;

  -- 7. The snapshot (06 §9.3 v1). A message: it, and with the reporter's yes the 10 before and the 10 after; a member
  -- or a trip with the reporter's yes: the thread's last 50. Removed messages are left out (the reporter no longer
  -- saw them).
  if v_conv is not null then
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id,
        'sender', case when m.sender_id = v_target then 'target' when m.sender_id = v_uid then 'reporter' else 'other' end,
        'sent_at', m.created_at, 'body', m.body) order by m.id), '[]')
    into v_messages
    from (
      select x.* from public.messages as x
      where p_target_kind = 'message' and x.id = v_message.id
      union all
      (select x.* from public.messages as x
       where p_target_kind = 'message' and v_include and x.conversation_id = v_conv and x.hidden_at is null
         and x.id < v_message.id order by x.id desc limit 10)
      union all
      (select x.* from public.messages as x
       where p_target_kind = 'message' and v_include and x.conversation_id = v_conv and x.hidden_at is null
         and x.id > v_message.id order by x.id limit 10)
      union all
      (select x.* from public.messages as x
       where p_target_kind <> 'message' and x.conversation_id = v_conv and x.hidden_at is null
       order by x.id desc limit 50)
    ) as m;
  end if;
  v_evidence := jsonb_build_object(
    'schema', 1,
    'captured_at', v_now,
    'target', (select jsonb_build_object('user_id', p.id, 'display_name', p.first_name || ' ' || p.last_name,
        -- Review round 1 (L3b): the faculty is on the person card, which a prospect reporting a trip never saw (05 M35).
        'faculty', case when p_target_kind <> 'trip' or v_booking is not null or v_request_note is not null
          then (select f.name from public.faculties as f where f.code = p.faculty_code) end)
      from public.profiles as p where p.id = v_target),
    'trip', case when v_trip is not null then private.report_trip_block(v_trip) end,
    'messages', v_messages,
    'request_note', v_request_note,
    'photo_path', null,
    'rating', null);

  insert into public.reports (reporter_id, target_kind, target_user_id, trip_id, booking_id, conversation_id, message_id,
    category, source, note, evidence)
  values (v_uid, p_target_kind, v_target, v_trip, v_booking, v_conv, v_message.id,
    p_category::public.report_category, p_source::public.report_source, v_note, v_evidence)
  returning id into v_id;

  -- 8. 02 §6.5.1, 08 §13.2: the thread is kept past its purge date while the report is open.
  if v_conv is not null then
    update public.conversations as c set legal_hold = true where c.id = v_conv and not c.legal_hold;
  end if;

  -- 9. 03 §3.20: report.received, in-app, to the reporter. private.emit never tells the actor about its own action,
  -- so the inbox row and its broadcast are written here as emit writes them (the catalogue gives it no push).
  insert into public.notifications (user_id, type, ctx, dedupe_key)
  values (v_uid, 'report.received', jsonb_build_object('report_id', v_id), 'report.received:' || v_id::text)
  on conflict (dedupe_key) do nothing
  returning id into v_notification;
  if v_notification is not null then
    perform private.broadcast('user:' || v_uid::text, 'notification.created',
      jsonb_build_object('notification_id', v_notification));
  end if;

  -- 10. The trail (03 §1.7): the kind only.
  perform private.audit(v_uid, 'report.create', 'report', v_id::text, jsonb_build_object('target_kind', p_target_kind));
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('report_id', v_id));
end;
$$;
revoke all on function public.create_report(text, text, text, text, text, boolean, uuid) from public, anon, service_role;
grant execute on function public.create_report(text, text, text, text, text, boolean, uuid) to authenticated;
comment on function public.create_report(text, text, text, text, text, boolean, uuid) is
  'B39, 03 §4.9: the caller reports a member, a trip or a message it met; the evidence snapshot, the legal hold.';

-- 03 §4.5, 08 §14, 05 §4.4: create_ride_request as 20261218090000 wrote it, with one term more: the pending-request cap
-- counts the caller's own requests (kind = 'request') only. An invite the caller received is the driver's act and
-- cannot be withdrawn by its passenger, so it must not fill the passenger's cap (Opus round 1, 17 Dec).
create or replace function public.create_ride_request(
  p_trip_id uuid,
  p_pickup_lat double precision,
  p_pickup_lng double precision,
  p_pickup_label text,
  p_note text default null,
  p_scope text default 'occurrence',
  p_passenger_request_id uuid default null,
  p_expected_price_minor bigint default null,
  p_client_request_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v_lat double precision;
  v_lng double precision;
  v_pin extensions.geography;
  v_label text;
  v_note text;
  v_trip public.trips;
  v_campus public.campuses;
  v_area jsonb;
  v_km double precision;
  v_expires timestamptz;
  v_conflict public.trips;
  v_max integer;
  v_id uuid;
  v_found boolean;
  v_stale uuid;
begin
  -- Auth (03 §4.5): an active member.
  perform private.assert_active_member(v_uid);
  v_response := private.idem_begin(v_uid, 'create_ride_request', p_client_request_id, jsonb_build_object(
    'trip_id', p_trip_id, 'pickup_lat', p_pickup_lat, 'pickup_lng', p_pickup_lng, 'pickup_label', p_pickup_label,
    'note', p_note, 'scope', p_scope, 'passenger_request_id', p_passenger_request_id,
    'expected_price_minor', p_expected_price_minor));
  if v_response is not null then
    return v_response;
  end if;

  -- The inputs, before any lock: the pin's numbers, the label (≤ 80, required) and the note (≤ 200), normalised
  -- (08 §15.2); the scope; what later steps bring (weekly with B29, a pin with B32, a price with X3: each refused as not_available until then).
  if p_pickup_lat is null or p_pickup_lng is null or not (p_pickup_lat between -90 and 90)
    or not (p_pickup_lng between -180 and 180) then
    perform private.invalid_input('pin', 'lat_lng');
  end if;
  v_lat := round(p_pickup_lat::numeric, 5)::double precision;
  v_lng := round(p_pickup_lng::numeric, 5)::double precision;
  v_pin := extensions.st_setsrid(extensions.st_makepoint(v_lng, v_lat), 4326)::extensions.geography;
  v_label := private.clean_text(p_pickup_label);
  if v_label is null then
    perform private.invalid_input('pickup_label', 'required');
  end if;
  if char_length(v_label) > 80 then
    perform private.invalid_input('pickup_label', 'max_length');
  end if;
  v_note := private.clean_text(p_note, true);
  -- The setting has no maximum; the column's CHECK holds 200 whatever it says (round 1).
  if char_length(v_note) > least((private.setting('request.note_max_chars') #>> '{}')::integer, 200) then
    perform private.invalid_input('note', 'max_length');
  end if;
  if p_scope is null or p_scope not in ('occurrence', 'weekly') then
    perform private.invalid_input('scope', 'one_of');
  end if;
  if p_scope = 'weekly' then
    perform private.invalid_input('scope', 'not_available');
  end if;
  if p_passenger_request_id is not null then
    perform private.invalid_input('passenger_request_id', 'not_available');
  end if;
  if p_expected_price_minor is not null then
    perform private.invalid_input('expected_price_minor', 'not_available');
  end if;

  -- 0. Audit L9: a blocked member who knows a trip id is answered from an unlocked read, so they never hold the
  -- driver's trip lock, not even briefly (accept_ride_request and decline do the same). Everything else is decided
  -- under the lock below, which reads the row again.
  select * into v_trip from public.trips as t where t.id = p_trip_id;
  if found and v_trip.driver_id is distinct from v_uid
    and coalesce(private.is_blocked_between(v_uid, v_trip.driver_id), false) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;

  -- 1. Lock the trip, then the caller (03 §1.8: trips before the per-user lock).
  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  v_found := found;
  if v_found and v_trip.driver_id = v_uid then
    -- 05 §4.4: "You can't request a seat on your own trip" (invalid_input, own_trip; round 1).
    perform private.invalid_input('trip_id', 'own_trip');
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));

  -- 2. Visible to the caller: scheduled, an active driver, no block either way; else not_found (03 §1.3).
  if not v_found or v_trip.status <> 'scheduled' or v_trip.driver_id is null
    or not private.is_active_member(v_trip.driver_id) or private.is_blocked_between(v_uid, v_trip.driver_id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;

  -- 3. The expiry must be ahead (DL-11): least(departure − request.expiry_before_departure, now + request.ttl).
  v_expires := least(
    v_trip.departure_at - make_interval(mins => (private.setting('request.expiry_before_departure') #>> '{}')::integer),
    v_now + make_interval(hours => (private.setting('request.ttl') #>> '{}')::integer));
  if v_expires <= v_now then
    raise exception using errcode = 'PT409', message = 'too_late',
      detail = json_build_object('closed_at', v_expires)::text, hint = 'errors.too_late';
  end if;

  -- 4. A free seat.
  if v_trip.is_full then
    raise exception using errcode = 'PT409', message = 'trip_full',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.trip_full';
  end if;

  -- 6. The pin: inside Lebanon's box and trip.pin_distance_km from the trip's campus (04 E11), as publish_trip
  -- checks it; the two copies merge into B30's private.check_pin_area when B30 lands (decisions log).
  select * into v_campus from public.campuses as c where c.id = v_trip.campus_id;
  if not (v_lng between 35.10 and 36.63 and v_lat between 33.05 and 34.70) then
    raise exception using errcode = 'PT400', message = 'pin_out_of_area',
      detail = json_build_object('field', 'pin', 'rule', 'outside_lebanon')::text, hint = 'errors.pin_out_of_area';
  end if;
  v_area := private.setting('trip.pin_distance_km');
  v_km := extensions.st_distance(v_pin, v_campus.location) / 1000;
  if v_km is null or v_km < (v_area ->> 'min')::double precision or v_km > (v_area ->> 'max')::double precision then
    raise exception using errcode = 'PT400', message = 'pin_out_of_area',
      detail = json_build_object('field', 'pin',
        'rule', case when v_km > (v_area ->> 'max')::double precision then 'too_far' else 'too_close' end)::text,
      hint = 'errors.pin_out_of_area';
  end if;

  -- 7. No pending or accepted request or invite for this pair. A pending row of this pair past its expiry that the
  -- tick has not closed yet is expired here first (RQ-5; issue #202), under its own lock (03 §1.8 level 5): the
  -- reads already treat it as gone, so it must not answer duplicate_request (nor would the pending key let the
  -- insert through). The caller is its passenger, whom private.emit never tells about its own call, so no
  -- request.expired goes out.
  for v_stale in
    select r.id from public.ride_requests as r
    where r.trip_id = v_trip.id and r.passenger_id = v_uid and r.status = 'pending' and r.expires_at <= v_now
    order by r.id for update
  loop
    perform private.expire_request(v_stale, v_now);
  end loop;
  if exists (select 1 from public.ride_requests as r
             where r.trip_id = v_trip.id and r.passenger_id = v_uid and r.status in ('pending', 'accepted')) then
    raise exception using errcode = 'PT409', message = 'duplicate_request',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.duplicate_request';
  end if;

  -- 8. No live trip the caller drives that meets this one (DL-18, any campus); its bookings join with B33 (the overlap helper is B29's, not built yet).
  select * into v_conflict from public.trips as t
  where t.driver_id = v_uid and t.status in ('scheduled', 'boarding', 'in_progress')
    and tstzrange(t.departure_at, t.window_end_at) && tstzrange(v_trip.departure_at, v_trip.window_end_at)
  order by t.departure_at, t.id
  limit 1;
  if found then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
      hint = 'errors.booking_conflict';
  end if;
  -- B33 part 3a (03 §4.5 step 8, DL-18): nor a live seat of the caller for the same need (the same direction on the
  -- same Beirut date, any campus) or on a trip whose window meets this one's; the detail names that trip, the
  -- caller's own. The caller's lock (level 4) is held since step 1.
  select t.* into v_conflict from public.bookings as b join public.trips as t on t.id = b.trip_id
  where b.passenger_id = v_uid and b.status in ('confirmed', 'boarded')
    and ((t.direction = v_trip.direction
        and (t.departure_at at time zone 'Asia/Beirut')::date = (v_trip.departure_at at time zone 'Asia/Beirut')::date)
      or tstzrange(t.departure_at, t.window_end_at) && tstzrange(v_trip.departure_at, v_trip.window_end_at))
  order by t.departure_at, t.id
  limit 1;
  if found then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
      hint = 'errors.booking_conflict';
  end if;

  -- 9. The caps: request.max_pending_per_passenger pending (its own detail, naming the setting, as 05 §4.4 expects), then
  -- request.max_created_per_day a Beirut day (08 §14). A pending request past its expiry no longer counts (#202).
  v_max := (private.setting('request.max_pending_per_passenger') #>> '{}')::integer;
  if (select count(*) from public.ride_requests as r where r.passenger_id = v_uid and r.kind = 'request'
        and r.status = 'pending' and r.expires_at > v_now) >= v_max then
    raise exception using errcode = 'PT429', message = 'rate_limited',
      detail = json_build_object('limit', 'request.max_pending_per_passenger', 'max', v_max)::text,
      hint = 'errors.rate_limited';
  end if;
  perform private.rl_hit('create_ride_request', v_uid::text,
    (private.setting('request.max_created_per_day') #>> '{}')::integer, interval '1 day');

  -- RQ-1: the pending request; the driver is told (03 §3.20: request.created, a push).
  begin
    insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, scope, pickup_point, pickup_label, note,
      status, expires_at)
    values ('request', v_trip.id, v_uid, v_trip.driver_id, 'occurrence', v_pin, v_label, v_note, 'pending', v_expires)
    returning id into v_id;
  exception
    when unique_violation then
      -- 02 §6.4.3: the pending key, if a concurrent call got there first.
      raise exception using errcode = 'PT409', message = 'duplicate_request',
        detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.duplicate_request';
    when check_violation then
      -- A table CHECK the steps above did not foresee: its message would hold the row (the pickup, the note), so
      -- only the field and the rule go out, as in publish_trip (round 1).
      perform private.invalid_input('request', 'check');
  end;
  perform private.emit('request.created', v_trip.driver_id,
    -- 03 §3.20: campus_id in ctx, the app renders the short name (T-CAMP-9; round 1).
    jsonb_build_object('request_id', v_id, 'trip_id', v_trip.id, 'campus_id', v_trip.campus_id,
      'direction', v_trip.direction),
    'request.created:' || v_id::text);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('request_id', v_id,
    'expires_at', v_expires, 'price_seen_minor', null));
end;
$$;
revoke all on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid)
  from public, anon, service_role;
grant execute on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid)
  to authenticated;
comment on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid) is
  'B31, 03 §4.5: asks for a seat on a published trip from a pickup pin, with an optional note; the driver is told; a blocked caller is answered not_found before the trip is locked.';
