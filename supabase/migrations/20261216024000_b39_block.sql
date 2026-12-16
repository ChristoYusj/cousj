-- B39 part 1 (design 02 DM-7, §5.3, §6.5.1, §6.7.1; 03 §1.1-§1.8, §3.4 RQ-6, §3.5 BK-11, §3.17, §3.20, §4.9, DL-9;
-- 05 M63, M63b; 08 §6.6, §14; BUILD-STEPS B39): a member blocks another. public.block_user writes the blocks row and,
-- in the same transaction, DL-9's effects: the pair's threads read-only now (closed_reason 'blocked'), their pending
-- requests cancelled (RQ-6) and their shared future active bookings ended as cancelled_by_system (BK-11: no fee, no
-- mark, a neutral notice, one audit row each). public.unblock_user removes the row and restores nothing;
-- public.list_blocked_users lists the caller's blocks; public.get_block_effects shows what a block would cancel
-- (private.block_shared_bookings, the one predicate both read). Hiding the pair from each other is already every
-- policy's and RPC's (private.block_set, private.is_blocked_between; 02 §5.3). Not here, re-created by their steps
-- (09 §10.1): invites and pins (B32: cancel the pair's pending invites and pins), series and standing bookings (B29,
-- B37: end the pair's standing bookings), live topics (B38a). No coordinate, e-mail or message body reaches a row.

-- 08 §14: block_user's daily limit (a new key of 08 §14's table), as B11b seeded limits.reports_per_day.
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
values ('limits.blocks_per_day', '50', '{"type":"integer","minimum":1}', 'staff', true, 'limits', 'Core',
  'settings.limits.blocks_per_day.help');

-- 03 §3.20, BK-11: booking.cancelled_by_system, the neutral notice of a system cancellation (a block here; moderation,
-- deletion and BK-4 later), to the booking's other member, in-app and pushed with the generic trip update. The text
-- never says why (08 §6.6). B13a's catalogue, copied whole with that row added.
create or replace function private.push_catalogue(p_event text) returns jsonb
language sql immutable parallel safe set search_path = ''
as $$
  select case when c.key is null then null
    else jsonb_build_object('push', c.key is not null and c.key <> '', 'generic_key', nullif(c.key, ''),
      'priority', c.priority) end
  from (select p_event as event) as e
  left join (values
    ('request.created', 'push.request', 'high'),
    ('request.accepted', 'push.trip_update', 'high'), ('request.declined', 'push.trip_update', 'high'),
    ('request.expired', 'push.trip_update', 'high'), ('request.cancelled', 'push.trip_update', 'high'),
    ('request.withdrawn', '', 'normal'), ('request.auto_withdrawn', '', 'normal'),
    ('request.needs_funds', 'push.action_needed', 'high'),
    ('invite.created', 'push.invite', 'high'),
    ('invite.accepted', 'push.trip_update', 'normal'), ('invite.declined', 'push.trip_update', 'normal'),
    ('invite.expired', 'push.trip_update', 'normal'),
    ('trip.edited', 'push.trip_update', 'high'), ('trip.route_changed', 'push.trip_update', 'high'),
    ('trip.cancelled', 'push.trip_update', 'high'), ('trip.started', 'push.trip_update', 'high'),
    ('trip.materialised', '', 'normal'), ('series.holiday_skipped', '', 'normal'),
    ('series.conflict_skipped', '', 'normal'),
    ('trip.holiday_prompt', 'push.action_needed', 'normal'),
    ('booking.cancelled_by_passenger', 'push.trip_update', 'high'),
    ('booking.removed_by_driver', 'push.trip_update', 'high'),
    ('booking.cancelled_by_system', 'push.trip_update', 'high'),
    ('booking.renewed', '', 'normal'),
    ('booking.renewal_needs_funds', 'push.action_needed', 'high'),
    ('series_booking.ended', 'push.trip_update', 'normal'),
    ('reminder.t60', 'push.reminder_60', 'high'), ('reminder.t15', 'push.reminder_15', 'high'),
    ('driver.at_pickup', 'push.trip_update', 'high'),
    ('noshow.marked', 'push.action_needed', 'high'), ('driver_no_show.reported', 'push.action_needed', 'high'),
    ('late_arrival.marked', 'push.action_needed', 'high'),
    ('arrival.recorded', 'push.trip_update', 'normal'),
    ('contest.opened', 'push.action_needed', 'high'), ('contest.resolved', 'push.trip_update', 'high'),
    ('message.new', 'push.message', 'normal'),
    ('rating.requested', 'push.rating', 'low'), ('rating.revealed', '', 'normal'),
    ('wallet.topup_completed', 'push.wallet', 'normal'), ('wallet.topup_failed', 'push.wallet', 'normal'),
    ('wallet.released', 'push.wallet', 'normal'), ('wallet.refunded', '', 'normal'),
    ('wallet.release_blocked', 'push.wallet', 'normal'), ('wallet.withdrawal_completed', 'push.wallet', 'normal'),
    ('wallet.withdrawal_failed', 'push.wallet', 'normal'), ('wallet.disabled', 'push.wallet', 'normal'),
    ('moderation.warned', 'push.account', 'high'), ('moderation.suspended', 'push.account', 'high'),
    ('moderation.banned', 'push.account', 'high'), ('moderation.lifted', 'push.account', 'high'),
    ('report.received', '', 'normal'), ('report.closed', '', 'normal'),
    ('export.ready', 'push.account', 'normal'), ('content.removed', 'push.account', 'normal'),
    ('trip.security_cancelled', 'push.trip_update', 'high'),
    ('live.started', '', 'normal'),
    ('vehicle.review_decided', 'push.account', 'normal'),
    ('wallet.hold_created', '', 'normal'),
    ('saved_search.match', 'push.trip_update', 'normal'),
    ('staff.report_new', 'push.staff', 'normal'), ('staff.report_escalated', 'push.staff', 'normal'),
    ('staff.contest_new', 'push.staff', 'normal'), ('staff.admin_granted', 'push.staff', 'normal'),
    ('staff.fuel_price_pending', 'push.staff', 'normal'), ('staff.release_blocked', 'push.staff', 'normal'),
    ('staff.wallet_invariants_red', 'push.staff', 'normal')
  ) as c (event, key, priority) on c.event = e.event
$$;

-- 03 §1.7, DL-9 ("logged for moderators"): block.create (the actor and the member, no detail) and, per booking a block
-- cancels, booking.block_cancel {trip_id, booking_id}. The whole catalogue, as B39 part 2 (B36's trip.edit kept).
create or replace function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$
  select '{
    "role.grant": {"fields": ["role"], "reason": true},
    "role.revoke": {"fields": ["role"], "reason": true},
    "role.bootstrap": {"fields": ["role"], "reason": true},
    "consent.grant": {"fields": ["purpose"], "reason": false},
    "consent.withdraw": {"fields": ["purpose"], "reason": false},
    "trip.publish": {"fields": ["campus_id", "direction"], "reason": false},
    "trip.edit": {"fields": ["edit_seq", "changed"], "reason": false},
    "booking.create": {"fields": ["trip_id"], "reason": false},
    "report.create": {"fields": ["target_kind"], "reason": false},
    "block.create": {"fields": [], "reason": false},
    "booking.block_cancel": {"fields": ["trip_id", "booking_id"], "reason": false}
  }'::jsonb
$$;

-- 03 §3.17, DL-9: the pair's shared future active bookings, either way: a confirmed seat of one on the other's trip
-- that is scheduled or boarding and has not departed at p_now. Never a boarded seat or a trip in progress, a past or
-- final one, nor any booking with a third member. block_user cancels exactly these and get_block_effects shows exactly
-- these. B37 re-creates it for the materialised occurrences of a standing booking (the same rows, nothing more).
create function private.block_shared_bookings(p_a uuid, p_b uuid, p_now timestamptz)
returns table (booking_id uuid, trip_id uuid)
language sql stable set search_path = ''
as $$
  select b.id, t.id
  from public.bookings as b join public.trips as t on t.id = b.trip_id
  where b.status = 'confirmed'
    and t.status in ('scheduled', 'boarding')
    and t.departure_at > p_now
    and ((b.passenger_id = p_a and t.driver_id = p_b) or (b.passenger_id = p_b and t.driver_id = p_a))
$$;
revoke all on function private.block_shared_bookings(uuid, uuid, timestamptz)
  from public, anon, authenticated, service_role;

-- 03 §4.9, 08 §6.6: the target of a block or of its preview. Not the caller; a shared history, which is
-- private.report_context's (a pending request or a conversation, whatever a block says, so blocking back after being
-- blocked works and the answer reveals no block), else not_found: a stranger and an unknown id look the same.
create function private.check_block_target(p_uid uuid, p_target uuid) returns void
language plpgsql stable set search_path = ''
as $$
begin
  if p_target is null then
    perform private.invalid_input('user_id', 'required');
  end if;
  if p_target = p_uid then
    perform private.invalid_input('user_id', 'not_self');
  end if;
  if not private.report_context(p_uid, p_target) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'user_id')::text, hint = 'errors.not_found';
  end if;
end;
$$;
revoke all on function private.check_block_target(uuid, uuid) from public, anon, authenticated, service_role;

-- 03 §4.9, §3.17, DL-9: the caller blocks p_user_id. Checked in order, the first failure wins: an active member; a
-- replay returns its stored response (03 §1.4); the target (private.check_block_target); an existing block of the
-- caller is a success with no second effect and is not counted; at most limits.blocks_per_day a Beirut day (08 §14).
-- Then, in 03 §1.8's order (the trips of the shared bookings ascending, both members ascending, the pending requests,
-- the bookings, the threads): the blocks row; the pair's threads read-only now with closed_reason 'blocked' (first,
-- so the booking-cancel trigger's coalesce keeps it); the pending requests between them cancelled ('blocked', RQ-6);
-- the shared future active bookings ended as cancelled_by_system ('safety_block', BK-11: the seat and the stop given
-- back, no fee, no mark). The other member is told only of each cancellation, in neutral words
-- (booking.cancelled_by_system, in-app and push; request.cancelled in-app, as RQ-6 says), never of the block; the
-- caller, who acted, gets nothing (private.emit's rule). One audit row for the block and one per cancelled booking.
-- Returns {blocked, cancelled_bookings, cancelled_requests}. Invites and pins (B32), series and standing bookings
-- (B29, B37) and live topics (B38a) do not exist yet: those steps re-create this function to end them too.
-- Review round 1 (M1, 08 AZ-9): bookings and ride_requests are readable by their members once an unblock lifts the block
-- hiding them, so their reason columns never say 'safety_block' or 'blocked': the booking's cancel_reason_code stays null
-- and the request closes as 'party_inactive'. The truth stays in the staff-only audit rows (booking.block_cancel,
-- block.create). conversations.closed_reason is not granted to members, so it keeps 'blocked'.
create function public.block_user(p_user_id uuid, p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v_who uuid;
  v_id uuid;
  v_trip public.trips;
  v_req public.ride_requests;
  v_notification uuid;
  v_bookings integer := 0;
  v_requests integer := 0;
  v_trips uuid[] := '{}'::uuid[];
  v_none constant jsonb := jsonb_build_object('blocked', true, 'cancelled_bookings', 0, 'cancelled_requests', 0);
begin
  perform private.assert_active_member(v_uid);
  v_response := private.idem_begin(v_uid, 'block_user', p_client_request_id, jsonb_build_object('user_id', p_user_id));
  if v_response is not null then
    return v_response;
  end if;
  perform private.check_block_target(v_uid, p_user_id);
  if exists (select 1 from public.blocks as k where k.blocker_id = v_uid and k.blocked_id = p_user_id) then
    return private.idem_finish(v_uid, p_client_request_id, v_none);
  end if;
  perform private.rl_hit('block_user', v_uid::text, (private.setting('limits.blocks_per_day') #>> '{}')::integer,
    interval '1 day');

  -- 03 §1.8: the trips (level 3) of the shared bookings, ascending, collected without a lock first.
  perform 1 from public.trips as t
  where t.id in (select s.trip_id from private.block_shared_bookings(v_uid, p_user_id, v_now) as s)
  order by t.id for update;
  -- Both members (level 4), ascending: two crossing blocks of one pair wait for each other here.
  for v_who in select x from unnest(array[v_uid, p_user_id]) as x order by x loop
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_who));
  end loop;
  -- Under the caller's lock, a concurrent block of the same pair has committed or not started.
  if exists (select 1 from public.blocks as k where k.blocker_id = v_uid and k.blocked_id = p_user_id) then
    return private.idem_finish(v_uid, p_client_request_id, v_none);
  end if;
  -- The pending requests (level 5), the bookings (level 6), the threads (6½), each ascending.
  perform 1 from public.ride_requests as r
  where r.status = 'pending'
    and ((r.passenger_id = v_uid and r.driver_id = p_user_id) or (r.passenger_id = p_user_id and r.driver_id = v_uid))
  order by r.id for update;
  perform 1 from public.bookings as b
  where b.id in (select s.booking_id from private.block_shared_bookings(v_uid, p_user_id, v_now) as s)
  order by b.id for update;
  perform 1 from public.conversations as c
  where (c.driver_id = v_uid and c.passenger_id = p_user_id) or (c.driver_id = p_user_id and c.passenger_id = v_uid)
  order by c.id for update;

  insert into public.blocks (blocker_id, blocked_id, created_at) values (v_uid, p_user_id, v_now);

  -- 02 §6.5.1 ("a block sets it to now"), 03 §3.15: every thread of the pair, before the cancels below.
  update public.conversations as c
  set read_only_at = least(c.read_only_at, v_now), closed_reason = coalesce(c.closed_reason, 'blocked')
  where (c.driver_id = v_uid and c.passenger_id = p_user_id) or (c.driver_id = p_user_id and c.passenger_id = v_uid);

  -- RQ-6: the pending requests between them, either way (invites with B32).
  for v_req in
    select r.* from public.ride_requests as r
    where r.status = 'pending'
      and ((r.passenger_id = v_uid and r.driver_id = p_user_id) or (r.passenger_id = p_user_id and r.driver_id = v_uid))
    order by r.id
  loop
    perform private.cancel_request(v_req.id, 'party_inactive', v_now);
    v_requests := v_requests + 1;
    -- 03 RQ-6: request.cancelled in-app to the passenger when the passenger is the other member (a driver's to-answer
    -- box simply loses the row). Written as private.emit writes it, without the push the catalogue gives a trip
    -- cancellation, and skipped as emit skips a member who blocked the actor.
    if v_req.passenger_id = p_user_id and not exists (select 1 from public.blocks as k
        where k.blocker_id = p_user_id and k.blocked_id = v_uid) then
      v_notification := null;
      insert into public.notifications (user_id, type, ctx, dedupe_key)
      select p_user_id, 'request.cancelled', jsonb_build_object('request_id', v_req.id, 'trip_id', t.id,
          'campus_id', t.campus_id, 'direction', t.direction, 'departure_at', t.departure_at),
        'request.cancelled:' || v_req.id::text
      from public.trips as t where t.id = v_req.trip_id
      on conflict (dedupe_key) do nothing
      returning id into v_notification;
      if v_notification is not null then
        perform private.broadcast('user:' || p_user_id::text, 'notification.created',
          jsonb_build_object('notification_id', v_notification));
      end if;
    end if;
  end loop;

  -- DL-9, BK-11: the shared future active bookings, re-read under the locks.
  for v_id in
    select s.booking_id from private.block_shared_bookings(v_uid, p_user_id, v_now) as s order by s.booking_id
  loop
    select t.* into v_trip from public.trips as t join public.bookings as b on b.trip_id = t.id where b.id = v_id;
    perform private.end_booking(v_id, 'cancelled_by_system', null::public.cancel_reason, null, false, v_now);
    v_bookings := v_bookings + 1;
    perform private.emit('booking.cancelled_by_system', p_user_id,
      jsonb_build_object('booking_id', v_id, 'trip_id', v_trip.id, 'campus_id', v_trip.campus_id,
        'direction', v_trip.direction, 'departure_at', v_trip.departure_at),
      'booking.cancelled_by_system:' || v_id::text);
    perform private.audit(v_uid, 'booking.block_cancel', 'booking', v_id::text,
      jsonb_build_object('trip_id', v_trip.id, 'booking_id', v_id));
    if not (v_trip.id = any (v_trips)) then
      v_trips := v_trips || v_trip.id;
    end if;
  end loop;
  for v_id in select x from unnest(v_trips) as x order by x loop
    perform private.broadcast('trip:' || v_id::text, 'trip.updated', (select jsonb_build_object('trip_id', t.id,
      'edit_seq', t.edit_seq, 'route_version', t.route_version) from public.trips as t where t.id = v_id));
  end loop;

  perform private.audit(v_uid, 'block.create', 'user', p_user_id::text);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('blocked', true,
    'cancelled_bookings', v_bookings, 'cancelled_requests', v_requests));
end;
$$;
revoke all on function public.block_user(uuid, uuid) from public, anon, service_role;
grant execute on function public.block_user(uuid, uuid) to authenticated;
comment on function public.block_user(uuid, uuid) is
  'B39, 03 §4.9, DL-9: the caller blocks a member it met; shared future bookings end as system cancellations.';

-- 03 §4.9: the blocker removes its row; nothing is restored (no thread, request or booking comes back). Not deleted
-- (03 §1.2): a suspended or banned member may unblock. Idempotent: no row is no error. Returns {unblocked: true}.
create function public.unblock_user(p_user_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_not_deleted(v_uid);
  if p_user_id is null then
    perform private.invalid_input('user_id', 'required');
  end if;
  delete from public.blocks as k where k.blocker_id = v_uid and k.blocked_id = p_user_id;
  return jsonb_build_object('unblocked', true);
end;
$$;
revoke all on function public.unblock_user(uuid) from public, anon, service_role;
grant execute on function public.unblock_user(uuid) to authenticated;
comment on function public.unblock_user(uuid) is
  'B39, 03 §4.9: the blocker removes its block; visibility only, nothing cancelled comes back.';

-- 05 M63b: the caller's blocks, newest first: the member's id and full name (S0-34) and when; no Verified mark (05
-- M63: "full name only, no mark"), role, faculty or photo. Not deleted (03 §1.2). A blocked member's row goes with its
-- profile (02 §6.7.1 cascade), so every row has a name.
create function public.list_blocked_users() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_not_deleted(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', k.blocked_id, 'display_name', p.first_name || ' ' || p.last_name,
      'blocked_at', k.created_at) order by k.created_at desc, k.blocked_id)
    from public.blocks as k join public.profiles as p on p.id = k.blocked_id
    where k.blocker_id = v_uid), '[]');
end;
$$;
revoke all on function public.list_blocked_users() from public, anon, service_role;
grant execute on function public.list_blocked_users() to authenticated;
comment on function public.list_blocked_users() is
  'B39, 05 M63b: the caller''s blocked members, newest first, full name only.';

-- 05 M63 (read): what block_user would cancel now, for the confirmation sheet: {bookings: [{trip_id, departure_at,
-- direction, campus_short_name}]} by departure, from private.block_shared_bookings, so the two never differ. The same
-- caller and target checks as block_user; nothing about either member's other bookings; nothing is written.
create function public.get_block_effects(p_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  perform private.check_block_target(v_uid, p_user_id);
  return jsonb_build_object('bookings', coalesce((
    select jsonb_agg(jsonb_build_object('trip_id', t.id, 'departure_at', t.departure_at, 'direction', t.direction,
      'campus_short_name', c.short_name) order by t.departure_at, t.id)
    from private.block_shared_bookings(v_uid, p_user_id, now()) as s
    join public.trips as t on t.id = s.trip_id
    join public.campuses as c on c.id = t.campus_id), '[]'));
end;
$$;
revoke all on function public.get_block_effects(uuid) from public, anon, service_role;
grant execute on function public.get_block_effects(uuid) to authenticated;
comment on function public.get_block_effects(uuid) is
  'B39, 05 M63: the shared future active bookings a block would cancel; read only.';
