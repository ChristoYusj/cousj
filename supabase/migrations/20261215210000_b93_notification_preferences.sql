-- B93 (X7, the per-type notification settings): docs/design/review-log.md X7-4, 03 §3.20, 05 M65.
-- A member's six push switches, keyed by event type (never by the generic lock-screen key, which some types
-- share). A muted type still writes its inbox row; only the push is skipped. Never muted, whatever the switches:
-- every push whose generic key is push.action_needed, push.account or push.staff, and trip.security_cancelled.
-- Everything here acts only while features.notification_preferences is on (off until G-X7).

-- 02 (X7-DB row): one row per member who changed a switch; no row means every switch on.
create table public.notification_preferences (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  requests boolean not null default true,
  trip_changes boolean not null default true,
  reminders boolean not null default true,
  messages boolean not null default true,
  saved_rides boolean not null default true,
  wallet boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security; -- no policy, no grant: through the RPCs
revoke all on public.notification_preferences from public, anon, authenticated, service_role;
comment on table public.notification_preferences is
  'B93, X7-4: a member''s push switches; read and set through get_ and set_notification_preferences only.';

-- X7-4: the switch an event type belongs to, or null for one under no switch (never muted, or in-app only).
-- booking.instant_created (B90) and booking.renewed (pushes on a price rise, X6) are listed ahead of their steps.
create function private.notification_switch(p_event text) returns text
language sql immutable parallel safe set search_path = ''
as $$
  select case
    when p_event in ('request.created', 'invite.created', 'invite.accepted', 'invite.declined', 'invite.expired',
      'booking.instant_created') then 'requests'
    when p_event in ('request.accepted', 'request.declined', 'request.expired', 'request.cancelled', 'trip.edited',
      'trip.route_changed', 'trip.cancelled', 'trip.started', 'booking.cancelled_by_passenger',
      'booking.removed_by_driver', 'booking.renewed', 'series_booking.ended', 'driver.at_pickup',
      'arrival.recorded', 'contest.resolved', 'late_arrival.marked') then 'trip_changes'
    when p_event in ('reminder.t60', 'reminder.t15', 'rating.requested') then 'reminders'
    when p_event = 'message.new' then 'messages'
    when p_event = 'saved_search.match' then 'saved_rides'
    when p_event like 'wallet.%' then 'wallet'
  end
$$;
revoke all on function private.notification_switch(text) from public, anon, authenticated, service_role;

-- X7-4: whether the member turned off the push of this event type. The generic key is the one this recipient
-- gets, so an event that is action needed on one side (late_arrival.marked to the driver) is never muted there.
create function private.push_muted(p_member_id uuid, p_event text, p_generic_key text) returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(
    p_generic_key not in ('push.action_needed', 'push.account', 'push.staff')
    and p_event <> 'trip.security_cancelled'
    and (select case private.notification_switch(p_event)
        when 'requests' then not n.requests
        when 'trip_changes' then not n.trip_changes
        when 'reminders' then not n.reminders
        when 'messages' then not n.messages
        when 'saved_rides' then not n.saved_rides
        when 'wallet' then not n.wallet
      end
      from public.notification_preferences as n where n.member_id = p_member_id),
    false)
$$;
revoke all on function private.push_muted(uuid, text, text) from public, anon, authenticated, service_role;

-- 03 §3.20 (b13a's body, unchanged but for the mute check after the push-token check): the inbox row, the
-- Realtime nudge and the dedupe stay as they were; a muted type queues no push.
create or replace function private.emit(
  p_event_type text, p_recipient_id uuid, p_ctx jsonb, p_dedupe_key text, p_not_before timestamptz default now())
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := (select auth.uid());
  v_entry constant jsonb := private.push_catalogue(p_event_type);
  v_ctx constant jsonb := coalesce(p_ctx, '{}');
  v_not_before timestamptz := coalesce(p_not_before, now());
  v_id uuid;
  v_quiet jsonb;
  v_local timestamp;
  v_start time;
  v_end time;
begin
  if v_entry is null then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'event_type', 'rule', 'catalogue')::text, hint = 'errors.invalid_input';
  end if;
  if p_recipient_id is null then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'recipient_id', 'rule', 'required')::text, hint = 'errors.invalid_input';
  end if;
  if not private.params_ok(v_ctx) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'ctx', 'rule', 'params')::text, hint = 'errors.invalid_input';
  end if;
  if exists (select 1 from jsonb_object_keys(v_ctx) as k
    where lower(k) in ('lat', 'lng', 'lon', 'long', 'latitude', 'longitude', 'coord', 'coords', 'coordinates',
      'position', 'location', 'geom', 'geometry', 'point')) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'ctx', 'rule', 'coordinate')::text, hint = 'errors.invalid_input';
  end if;
  if v_actor is not null and (v_actor = p_recipient_id or exists (
    select 1 from public.blocks as b where b.blocker_id = p_recipient_id and b.blocked_id = v_actor)) then
    return;
  end if;

  insert into public.notifications (user_id, type, ctx, dedupe_key)
  values (p_recipient_id, p_event_type, v_ctx, p_dedupe_key)
  on conflict (dedupe_key) do nothing
  returning id into v_id;
  if v_id is null then
    return; -- the same event again (03 RC-22)
  end if;
  perform private.broadcast('user:' || p_recipient_id::text, 'notification.created',
    jsonb_build_object('notification_id', v_id));

  if not (v_entry ->> 'push')::boolean
    or not exists (select 1 from public.push_tokens as t where t.user_id = p_recipient_id) then
    return;
  end if;
  -- B93, X7-4: the member turned this type's push off (the inbox row above stays).
  if private.feature('notification_preferences')
    and private.push_muted(p_recipient_id, p_event_type, v_entry ->> 'generic_key') then
    return;
  end if;
  if v_entry ->> 'priority' = 'low' then
    v_quiet := private.setting('notify.quiet_hours');
    v_start := (v_quiet ->> 'start')::time;
    v_end := (v_quiet ->> 'end')::time;
    v_local := v_not_before at time zone 'Asia/Beirut';
    if (v_start > v_end and (v_local::time >= v_start or v_local::time < v_end))
      or (v_start < v_end and v_local::time >= v_start and v_local::time < v_end) then
      v_not_before := ((v_local::date + case when v_start > v_end and v_local::time >= v_start then 1 else 0 end)
        + v_end) at time zone 'Asia/Beirut';
    end if;
  end if;
  insert into private.notification_outbox (notification_id, recipient_id, event_type, generic_key, priority,
    dedupe_key, not_before, next_attempt_at)
  values (v_id, p_recipient_id, p_event_type, v_entry ->> 'generic_key', v_entry ->> 'priority',
    coalesce(p_dedupe_key, 'notification:' || v_id::text), v_not_before, v_not_before)
  on conflict (dedupe_key) do nothing;
end;
$$;
revoke all on function private.emit(text, uuid, jsonb, text, timestamptz) from public, anon, authenticated, service_role;

-- 05 M65: the caller's six switches; every switch reads on without a row. Read like the other own reads.
create function public.get_notification_preferences() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.notification_preferences;
begin
  perform private.assert_not_deleted(v_uid);
  select * into v from public.notification_preferences as n where n.member_id = v_uid;
  return jsonb_build_object(
    'requests', coalesce(v.requests, true),
    'trip_changes', coalesce(v.trip_changes, true),
    'reminders', coalesce(v.reminders, true),
    'messages', coalesce(v.messages, true),
    'saved_rides', coalesce(v.saved_rides, true),
    'wallet', coalesce(v.wallet, true));
end;
$$;
revoke all on function public.get_notification_preferences() from public, anon, service_role;
grant execute on function public.get_notification_preferences() to authenticated;
comment on function public.get_notification_preferences() is
  'B93, 05 M65: the caller''s push switches by type; all on without a row.';

-- 05 M65: an active member sets any of the six switches; a null leaves that switch as it was. While
-- features.notification_preferences is off, a switch cannot be set (invalid_input, rule not_available); a call
-- that sets nothing returns the switches. Returns all six.
create function public.set_notification_preferences(
  p_requests boolean default null, p_trip_changes boolean default null, p_reminders boolean default null,
  p_messages boolean default null, p_saved_rides boolean default null, p_wallet boolean default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  if num_nonnulls(p_requests, p_trip_changes, p_reminders, p_messages, p_saved_rides, p_wallet) > 0 then
    if not private.feature('notification_preferences') then
      perform private.invalid_input('notification_preferences', 'not_available');
    end if;
    insert into public.notification_preferences as n (member_id, requests, trip_changes, reminders, messages,
      saved_rides, wallet)
    values (v_uid, coalesce(p_requests, true), coalesce(p_trip_changes, true), coalesce(p_reminders, true),
      coalesce(p_messages, true), coalesce(p_saved_rides, true), coalesce(p_wallet, true))
    on conflict (member_id) do update
    set requests = coalesce(p_requests, n.requests),
      trip_changes = coalesce(p_trip_changes, n.trip_changes),
      reminders = coalesce(p_reminders, n.reminders),
      messages = coalesce(p_messages, n.messages),
      saved_rides = coalesce(p_saved_rides, n.saved_rides),
      wallet = coalesce(p_wallet, n.wallet),
      updated_at = now();
  end if;
  return public.get_notification_preferences();
end;
$$;
revoke all on function public.set_notification_preferences(boolean, boolean, boolean, boolean, boolean, boolean)
  from public, anon, service_role;
grant execute on function public.set_notification_preferences(boolean, boolean, boolean, boolean, boolean, boolean)
  to authenticated;
comment on function public.set_notification_preferences(boolean, boolean, boolean, boolean, boolean, boolean) is
  'B93, 05 M65: set the caller''s push switches by type (null = unchanged); refused while the X7 flag is off.';
