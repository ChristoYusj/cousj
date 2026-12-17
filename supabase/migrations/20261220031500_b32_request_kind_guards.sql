-- B32 part 3a, part A (design 02 §6.4.3, 03 §3.4 RQ-1, §4.5, §4.9; 05 M26, §4.4; 08 §14): three reads and a cap that
-- take requests only, ahead of create_invite (part B). An invite is a ride_requests row of kind 'invite', written by
-- the driver, so (1) the driver's pending_requests_count in get_trip no longer counts its own invites (they are not
-- in the To answer list), (2) create_report reads the target's request note from a request only (an invite will
-- store the driver's own note on a row whose passenger is the target and whose driver is the reporter, which would
-- show as the target's: audits/review-reports-17dec.md), and (3) create_ride_request's pending cap counts the
-- caller's own requests only (an invite the passenger received cannot be withdrawn by it and must not fill its cap:
-- Opus review of part B, 17 Dec). Each function is its latest body on main word for word but for one term
-- (kind = 'request'); same signature, ACL and comment. No table, column or grant changes.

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
-- a request (kind = 'request') only. An invite (part B) stores the driver's own note on a row whose passenger is the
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

