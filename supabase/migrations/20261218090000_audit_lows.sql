-- Audit lows L2, L4, L8 and L9 (the 17 Dec 2026 security audit). Each function is re-created with
-- its final text plus the one change named at that place; signatures, grants and security settings are unchanged.
-- L2: a staff member who is a party to a contest (06 R-11, §5.3) neither lists nor reads it, as for reports.
-- L4: update_trip answers a number out of range with invalid_input. L8: admin_grant_role locks as the revoke does.
-- L9: create_ride_request answers a blocked caller before it locks the trip.

-- 06 R-11, §5.3: a party to a contest is its contester, its other side, the driver of its trip or a passenger of that
-- trip (the check admin_resolve_dispute makes with self_action_forbidden). Owner-only.
create function private.is_dispute_party(p_actor uuid, p_opened_by uuid, p_against uuid, p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(p_actor is not null and (
    p_actor = p_opened_by or p_actor = p_against
    or exists (select 1 from public.trips as t where t.id = p_trip and t.driver_id = p_actor)
    or exists (select 1 from public.bookings as b where b.trip_id = p_trip and b.passenger_id = p_actor)), false)
$$;
revoke all on function private.is_dispute_party(uuid, uuid, uuid, uuid) from public, anon, authenticated, service_role;

-- 06 §9.4 Queue: as before, without the contests the staff member is a party to.
create or replace function public.admin_list_disputes(p_filter jsonb default '{}', p_cursor jsonb default null,
  p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_filter jsonb := coalesce(p_filter, '{}'::jsonb);
  v_limit constant integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_subject public.dispute_subject;
  v_status public.dispute_status;
  v_decision public.dispute_decision;
  v_cur_at timestamptz;
  v_cur_id uuid;
  v_target_h integer;
  v_key text;
  v_rows jsonb;
  v_next jsonb;
  v_actor constant uuid := private.require_staff('moderator'); -- 06 §5.2: a live staff role in good standing, and MFA
begin
  if jsonb_typeof(v_filter) <> 'object' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'filter', 'rule', 'object')::text, hint = 'errors.invalid_input';
  end if;
  for v_key in select jsonb_object_keys(v_filter) loop
    if v_key not in ('subject', 'status', 'decision') then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'filter', 'rule', 'key', 'key', v_key)::text, hint = 'errors.invalid_input';
    end if;
  end loop;
  begin
    v_subject := (v_filter ->> 'subject')::public.dispute_subject;
    v_decision := (v_filter ->> 'decision')::public.dispute_decision;
    v_status := case when v_filter ? 'status' then (v_filter ->> 'status')::public.dispute_status
                     else 'open'::public.dispute_status end;
  exception when invalid_text_representation then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'filter', 'rule', 'value')::text, hint = 'errors.invalid_input';
  end;
  if p_cursor is not null and jsonb_typeof(p_cursor) <> 'null' then
    begin
      if jsonb_typeof(p_cursor) = 'object' and p_cursor ?& array['opened_at', 'id'] then
        v_cur_at := (p_cursor ->> 'opened_at')::timestamptz;
        v_cur_id := (p_cursor ->> 'id')::uuid;
      end if;
    exception when others then
      v_cur_at := null;
      v_cur_id := null;
    end;
    if v_cur_at is null or v_cur_id is null then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'cursor', 'rule', 'shape')::text, hint = 'errors.invalid_input';
    end if;
  end if;
  -- 06 §11: the overdue age, 120 h until the setting is registered.
  select coalesce((select (s.value #>> '{}')::integer from public.app_settings as s
                   where s.key = 'moderation.contest_target_h'), 120) into v_target_h;

  select coalesce(jsonb_agg(x.j order by x.n) filter (where x.n <= v_limit), '[]'::jsonb),
    case when count(*) > v_limit then
      (array_agg(jsonb_build_object('opened_at', x.opened_at, 'id', x.id) order by x.n) filter (where x.n = v_limit))[1]
    end
  into v_rows, v_next
  from (
    select row_number() over (order by d.opened_at, d.id) as n, d.opened_at, d.id,
      jsonb_build_object(
        'id', d.id,
        'subject', d.subject,
        'status', d.status,
        'decision', d.decision,
        'opened_at', d.opened_at,
        'window_ends_at', d.window_ends_at,
        'overdue', d.status = 'open' and d.opened_at < now() - pg_catalog.make_interval(hours => v_target_h),
        'opened_role', d.opened_role,
        'reason_code', d.reason_code,
        'contester', private.console_user_chip(d.opened_by),
        'other_party', private.console_user_chip(d.against_user_id),
        'trip_id', d.trip_id,
        'trip_date', t.departure_at) as j
    from public.disputes as d
    join public.trips as t on t.id = d.trip_id
    where not private.is_dispute_party(v_actor, d.opened_by, d.against_user_id, d.trip_id) -- 06 R-11
      and (v_status is null or d.status = v_status)
      and (v_subject is null or d.subject = v_subject)
      and (v_decision is null or d.decision = v_decision)
      and (v_cur_id is null or (d.opened_at, d.id) > (v_cur_at, v_cur_id))
    order by d.opened_at, d.id
    limit v_limit + 1
  ) as x;
  return jsonb_build_object('rows', v_rows, 'next_cursor', v_next);
end;
$$;
revoke all on function public.admin_list_disputes(jsonb, jsonb, integer) from public, anon, service_role;
grant execute on function public.admin_list_disputes(jsonb, jsonb, integer) to authenticated;
comment on function public.admin_list_disputes(jsonb, jsonb, integer) is
  'The contests queue (06 §9.4): moderator or admin with MFA; filters subject, status (default open), decision; keyset pages of 1 to 50 oldest first; leaves out a contest the caller is a party to (06 R-11); no e-mail, no role, no coordinate; not audited.';

-- 06 §9.4 Detail: B42's body with the pending marks (20261218020000), and a party gets not_found and no audit row.
create or replace function public.admin_get_dispute(p_dispute_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  d public.disputes;
  v_trip public.trips;
  v_booking public.bookings;
  v_campus text;
  v_here timestamptz;
  v_absent timestamptz;
  v_timeline jsonb;
begin
  select * into d from public.disputes as x where x.id = p_dispute_id;
  -- 06 R-11: a party to the contest does not even learn it exists, and no audit row is written (as admin_get_report).
  if not found or private.is_dispute_party(v_actor, d.opened_by, d.against_user_id, d.trip_id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'dispute_id')::text, hint = 'errors.not_found';
  end if;
  perform private.audit(v_actor, 'dispute.view', 'dispute', d.id::text, jsonb_build_object('subject', d.subject));
  select * into v_trip from public.trips as t where t.id = d.trip_id;
  select c.code into v_campus from public.campuses as c where c.id = v_trip.campus_id;
  select * into v_booking from public.bookings as b where b.id = d.booking_id;

  -- 03 DL-1: did the driver's « I'm here » come before « Absent »? Null when no « Absent » was marked.
  select min(e.received_at) filter (where e.kind = 'at_pickup'), min(e.received_at) filter (where e.kind = 'absent_marked')
  into v_here, v_absent
  from public.arrival_events as e where e.booking_id = d.booking_id;

  select coalesce(jsonb_agg(z.j order by z.at, z.ord), '[]'::jsonb) into v_timeline
  from (
    select b.confirmed_at as at, 0::bigint as ord,
      jsonb_build_object('kind', 'accepted', 'source', 'system', 'at', b.confirmed_at) as j
    from public.bookings as b where b.id = d.booking_id
    union all
    select b.window_start_at, 1,
      jsonb_build_object('kind', 'promised_pickup', 'source', 'system', 'at', b.window_start_at,
        'window_end_at', b.window_end_at)
    from public.bookings as b where b.id = d.booking_id
    union all
    select v_trip.latest_arrival_at, 2,
      jsonb_build_object('kind', 'promised_arrival', 'source', 'system', 'at', v_trip.latest_arrival_at)
    where v_trip.latest_arrival_at is not null
    union all
    select e.received_at, 10 + e.id,
      jsonb_build_object(
        'kind', e.kind,
        'source', case e.source when 'driver_tap' then 'driver' when 'passenger_tap' then 'passenger' else 'system' end,
        'at', e.received_at,
        'flags', to_jsonb(e.flags),
        -- 02 DM-10: the three buckets only, whatever the column holds; never a coordinate.
        'evidence', (select coalesce(jsonb_object_agg(k.key, k.value), '{}'::jsonb)
                     from jsonb_each(e.evidence) as k where k.key in ('dist_bucket', 'acc_bucket', 'dwell_s')))
    from (select a.* from public.arrival_events as a
          where a.trip_id = d.trip_id and (a.booking_id is null or a.booking_id = d.booking_id)
          order by a.received_at, a.id limit 200) as e
  ) as z;

  return jsonb_build_object(
    'id', d.id,
    'subject', d.subject,
    'status', d.status,
    'decision', d.decision,
    'decision_detail', d.decision_detail,
    'opened_at', d.opened_at,
    'window_ends_at', d.window_ends_at,
    'opened_role', d.opened_role,
    'reason_code', d.reason_code,
    'note', d.note,
    'resolved_at', d.resolved_at,
    'resolved_by', private.console_user_chip(d.resolved_by),
    'resolution_reason', d.resolution_reason,
    'contester', private.console_user_chip(d.opened_by),
    'other_party', private.console_user_chip(d.against_user_id),
    'contester_history', case when d.opened_by is null then null
      else private.console_dispute_history(d.opened_by, d.id) end,
    'other_party_history', case when d.against_user_id is null then null
      else private.console_dispute_history(d.against_user_id, d.id) end,
    'trip', jsonb_build_object('id', v_trip.id, 'direction', v_trip.direction, 'status', v_trip.status,
      'departure_at', v_trip.departure_at, 'latest_arrival_at', v_trip.latest_arrival_at, 'campus_code', v_campus),
    'booking', case when v_booking.id is null then null else jsonb_build_object(
      'id', v_booking.id, 'status', v_booking.status, 'window_start_at', v_booking.window_start_at,
      'window_end_at', v_booking.window_end_at, 'confirmed_at', v_booking.confirmed_at) end,
    'reliability_event', (select jsonb_build_object('kind', r.kind, 'role', r.role, 'status', r.status,
        'created_at', r.created_at, 'contest_until', r.contest_until)
      from public.reliability_events as r where r.id = d.reliability_event_id),
    -- 06 §9.4 Decision: p_marks of admin_resolve_dispute must list exactly these (the booking's disputed no-show marks,
    -- the same set and order that function locks), each answered with {event_id, decision}. The trip role only.
    'pending_marks', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.id, 'role', r.role) order by r.id)
      from public.reliability_events as r
      where r.booking_id = d.booking_id and r.kind = 'no_show' and r.status = 'disputed'), '[]'::jsonb),
    'at_pickup_before_absent', case when v_absent is null then null else coalesce(v_here < v_absent, false) end,
    'timeline', v_timeline,
    'related', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'subject', r.subject, 'status', r.status,
        'decision', r.decision, 'opened_role', r.opened_role) order by r.opened_at, r.id)
      from public.disputes as r where d.booking_id is not null and r.booking_id = d.booking_id and r.id <> d.id),
      '[]'::jsonb));
end;
$$;
revoke all on function public.admin_get_dispute(uuid) from public, anon, service_role;
grant execute on function public.admin_get_dispute(uuid) to authenticated;
comment on function public.admin_get_dispute(uuid) is
  'One contest with its timeline and its pending marks (06 §9.4): moderator or admin with MFA; audited as dispute.view; not_found, and no audit row, for a party to the contest (06 R-11); no e-mail, no member role, no coordinate (evidence buckets only).';

-- 03 §4.9, 06 §5.3: B41's body, with the revoke's lock.
create or replace function public.admin_grant_role(p_user_id uuid, p_role public.staff_role, p_reason text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid;
  v_reason text;
  v_status public.account_status;
  v_granted_at timestamptz;
  v_other uuid;
begin
  v_actor := private.require_staff('admin'); -- 06 §5.2: a live admin role in good standing, and MFA
  perform private.assert_recent_sso(
    pg_catalog.make_interval(mins => (private.setting('wallet.step_up_max_age') #>> '{}')::int));
  v_reason := private.require_reason(p_reason);
  if p_role is null then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'role', 'rule', 'required')::text,
      hint = 'errors.invalid_input';
  end if;
  if p_user_id = v_actor then
    raise exception using errcode = 'PT403', message = 'self_action_forbidden', hint = 'errors.self_action_forbidden';
  end if;
  -- Audit L8: the lock admin_revoke_role takes, then the caller's own standing again under it: a revoke of this admin
  -- that committed while this call waited (or a revoke still running) is seen, so one audited grant cannot slip through.
  perform 1 from public.user_roles as r where r.role = 'admin' order by r.user_id for update;
  perform private.require_staff('admin');
  select pp.account_status into v_status from public.profile_private as pp where pp.user_id = p_user_id for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
  end if;
  if v_status <> 'active' then
    raise exception using errcode = 'PT409', message = 'target_not_active', hint = 'errors.target_not_active';
  end if;
  insert into public.user_roles (user_id, role, granted_by, reason)
  values (p_user_id, p_role, v_actor, v_reason)
  on conflict (user_id, role) do nothing
  returning granted_at into v_granted_at;
  if v_granted_at is null then
    raise exception using errcode = 'PT409', message = 'already_has_role', hint = 'errors.already_has_role';
  end if;
  perform private.audit(v_actor, 'role.grant', 'user', p_user_id::text, jsonb_build_object('role', p_role), v_reason);
  if p_role = 'admin' then
    for v_other in
      select distinct r.user_id from public.user_roles as r
      where r.role = 'admin' and r.user_id <> v_actor and r.user_id <> p_user_id and private.has_role(r.user_id, 'admin')
    loop
      perform private.emit('staff.admin_granted', v_other, jsonb_build_object('user_id', p_user_id),
        'staff.admin_granted:' || p_user_id::text || ':' || v_other::text || ':'
          || (extract(epoch from pg_catalog.clock_timestamp()) * 1000000)::bigint::text);
    end loop;
  end if;
  return jsonb_build_object('user_id', p_user_id, 'role', p_role, 'granted_at', v_granted_at);
end;
$$;
revoke all on function public.admin_grant_role(uuid, public.staff_role, text) from public, anon, service_role;
grant execute on function public.admin_grant_role(uuid, public.staff_role, text) to authenticated;
comment on function public.admin_grant_role(uuid, public.staff_role, text) is
  'Grants moderator or admin (03 §4.9, 06 §5.3): admin in good standing with MFA (private.require_staff) and a step-up SSO within wallet.step_up_max_age, a 10-500 character reason, never self, active targets only; locks the admin rows as the revoke does and checks the admin role again under the lock; audited as role.grant; granting admin notifies every other admin (staff.admin_granted).';

-- 03 §4.5: #202's body, with the unlocked block check first.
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
  if (select count(*) from public.ride_requests as r where r.passenger_id = v_uid and r.status = 'pending'
        and r.expires_at > v_now) >= v_max then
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

-- 03 §4.2: B36's body, with the range guard.
create or replace function public.update_trip(p_trip_id uuid, p_expected_edit_seq integer, p_patch jsonb,
  p_scope text default 'occurrence', p_route_quote_id uuid default null, p_ack_late_risk boolean default false,
  p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v_trip public.trips;
  v jsonb;
begin
  perform private.assert_driver(v_uid);
  v_response := private.idem_begin(v_uid, 'update_trip', p_client_request_id, jsonb_build_object(
    'trip_id', p_trip_id, 'expected_edit_seq', p_expected_edit_seq, 'patch', p_patch, 'scope', p_scope,
    'route_quote_id', p_route_quote_id, 'ack_late_risk', coalesce(p_ack_late_risk, false)));
  if v_response is not null then
    return v_response;
  end if;
  if p_scope is distinct from 'occurrence' then
    perform private.invalid_input('scope', case when p_scope = 'series_future' then 'not_available' else 'allowed' end);
  end if;

  select * into v_trip from public.trips as t where t.id = p_trip_id;
  if not found or v_trip.driver_id is distinct from v_uid then
    perform private.not_found('trip_id');
  end if;
  -- 03 §1.8: the trip (level 3); the core re-reads it under the lock.
  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  if v_trip.edit_seq is distinct from p_expected_edit_seq then
    raise exception using errcode = 'PT409', message = 'version_conflict',
      detail = json_build_object('edit_seq', v_trip.edit_seq)::text, hint = 'errors.version_conflict';
  end if;
  perform private.rl_hit('update_trip', v_uid::text,
    (private.setting('limits.trip_edits_per_day') #>> '{}')::integer, interval '1 day');

  -- Audit L4: a number the database cannot hold (1e400 as a latitude) is invalid_input, not a raw 22003 (03 §1.3). The
  -- core's own changes are undone with the sub-transaction; its other refusals pass through untouched.
  begin
    v := private.update_trip_core(p_trip_id, v_uid, p_patch, p_route_quote_id, coalesce(p_ack_late_risk, false), null,
      v_now);
  exception when numeric_value_out_of_range then
    perform private.invalid_input('patch', 'number_range');
  end;
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('trip_ids', jsonb_build_array(p_trip_id),
    'edit_seq', v -> 'edit_seq', 'notified', v -> 'notified'));
end;
$$;
revoke all on function public.update_trip(uuid, integer, jsonb, text, uuid, boolean, uuid) from public, anon, service_role;
grant execute on function public.update_trip(uuid, integer, jsonb, text, uuid, boolean, uuid) to authenticated;
comment on function public.update_trip(uuid, integer, jsonb, text, uuid, boolean, uuid) is
  'B36, 03 §4.2: the driver edits one occurrence; the departure, the promise and the pin with an edit quote; a number the database cannot hold is invalid_input (number_range), not a raw 22003.';
