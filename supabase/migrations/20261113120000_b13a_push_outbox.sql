-- B13a, the notification rail's database part (design 02 §6.6, P1-DB-4; 03 §1.7, §3.20, §4.1, §4.13, §6;
-- 01 §10.1; 08 §6.3, §14; BUILD-STEPS B13, issue #95): the in-app inbox (the source of truth), the push outbox
-- and the push tokens; private.emit with 03 §1.7's signature (B11b's stub; DL-17's operation key is B36's,
-- T-OUT-5); register_push_token and
-- unregister_push_token; the svc functions notify-dispatch and push-receipts call; the pg_net wake of those
-- Edge Functions and the pg_cron jobs outbox-sweep and push-receipts. The Edge Functions, the PushProvider and
-- the fake Expo Push server are B13b; the push credentials and the phone check B13c (decisions log, B13a).
-- Amended here (decided by Claude, delegated, recorded in 02 and the decisions log): an inbox row's id is a
-- uuid, the payload B12's notification.created carries (02 §7.2), and the wake sends a signed timestamp, not the
-- secret, because the pg_net queue is readable by PUBLIC on the Supabase image.

-- 02 §1.1: pg_net in extensions (its functions live in schema net), pg_cron in its own schema.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- 08 §14: register_push_token's daily limit (a new key of 08 §14's table).
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
values ('limits.push_tokens_per_day', '10', '{"type":"integer","minimum":1}', 'staff', true, 'limits', 'Core',
  'settings.limits.push_tokens_per_day.help');

-- 02 §6.6.1: the in-app inbox. Its text may name people (only the recipient reads it); never a coordinate or a
-- message body (03 §1.7). Only private.emit writes it; B25 brings mark_notifications_read.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null constraint notifications_type_chk
    check (char_length(type) <= 64 and type ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'),
  ctx jsonb not null default '{}' constraint notifications_ctx_chk check (private.params_ok(ctx)),
  deep_link text constraint notifications_deep_link_chk
    check (char_length(deep_link) <= 500 and deep_link ~ '^cousj(-staging|-dev)?://'),
  dedupe_key text unique constraint notifications_dedupe_key_chk check (char_length(dedupe_key) <= 200),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_id_created_at_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated using (
  user_id = (select auth.uid()));
grant select on public.notifications to authenticated;

-- 02 §6.6.2: the transactional outbox, written in the event's own transaction. ticket_ids holds Expo's ticket
-- ids with the push_tokens row each went to ({id, token_id}), never the token itself.
create table private.notification_outbox (
  id bigint generated always as identity primary key,
  notification_id uuid not null references public.notifications (id) on delete cascade,
  recipient_id uuid not null,
  event_type text not null constraint notification_outbox_event_type_chk
    check (char_length(event_type) <= 64 and event_type ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'),
  generic_key text not null constraint notification_outbox_generic_key_chk
    check (generic_key ~ '^push\.[a-z][a-z0-9_]{0,40}$'),
  priority text not null default 'normal' constraint notification_outbox_priority_chk
    check (priority in ('high', 'normal', 'low')),
  collapse_key text constraint notification_outbox_collapse_key_chk check (char_length(collapse_key) <= 200),
  dedupe_key text not null unique constraint notification_outbox_dedupe_key_chk check (char_length(dedupe_key) <= 200),
  not_before timestamptz not null default now(),
  status public.outbox_status not null default 'pending',
  attempts smallint not null default 0 constraint notification_outbox_attempts_chk check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  ticket_ids jsonb not null default '[]' constraint notification_outbox_ticket_ids_chk
    check (jsonb_typeof(ticket_ids) = 'array'),
  last_error text constraint notification_outbox_last_error_chk check (char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notification_outbox_due_idx on private.notification_outbox (status, next_attempt_at)
  where status in ('pending', 'failed');
create index notification_outbox_sent_idx on private.notification_outbox (sent_at) where status = 'sent';
create index notification_outbox_notification_id_idx on private.notification_outbox (notification_id);
alter table private.notification_outbox enable row level security; -- no policy, no grant (02 §6.6.2)
revoke all on private.notification_outbox from public, anon, authenticated, service_role;

-- 02 §6.6.3: a device's push token. Tokens are credentials: never readable by a client (08 §6.3).
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null unique constraint push_tokens_token_chk check (char_length(token) <= 255),
  provider public.push_provider not null default 'expo',
  platform public.device_platform not null,
  app_version text not null constraint push_tokens_app_version_chk
    check (app_version ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,4}$'),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index push_tokens_user_id_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security; -- no policy, no grant (02 §6.6.3)
revoke all on public.push_tokens from public, anon, authenticated, service_role;

-- 03 §3.20: the event catalogue. {push, generic_key, priority} of an event, or null for an event outside it.
-- An in-app event (I) has push false. Where 03 gives a role its own column (request.needs_funds is in-app for
-- the driver, late_arrival.marked and contest.* differ by side, booking.renewed pushes only on a price rise),
-- the row here is the push case, and the step that emits the event refines it (B33, B38c, B39, B41, X6).
create function private.push_catalogue(p_event text) returns jsonb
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

-- 01 §10.1, §4 row 16 (amended): wakes one of our Edge Functions through pg_net, which sends after the commit,
-- so a rolled-back event never wakes anything (03 §3.20 step 2). The address and the secret are Vault entries
-- set by the deploy script (internal_functions_url, internal_functions_secret); without both, or with an address
-- that is not http(s) or a secret under 32 characters, it queues nothing and returns null, and the one-minute
-- sweep tries again (PLAN F5). The header is `v1:<unix seconds>:<hex HMAC-SHA256(secret, name ':' seconds)>`,
-- never the secret: PUBLIC can read net.http_request_queue on the Supabase image, and the platform owns it.
-- Returns pg_net's request id.
create function private.call_function(p_name text) returns bigint
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_ts text;
begin
  if p_name is null or p_name not in ('notify-dispatch', 'push-receipts') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'name', 'rule', 'catalogue')::text, hint = 'errors.invalid_input';
  end if;
  select s.decrypted_secret into v_url from vault.decrypted_secrets as s where s.name = 'internal_functions_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets as s where s.name = 'internal_functions_secret';
  if v_url is null or v_url !~ '^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$'
    or v_secret is null or char_length(v_secret) < 32 then
    return null;
  end if;
  v_ts := floor(extract(epoch from pg_catalog.clock_timestamp()))::bigint::text;
  return net.http_post(
    url := rtrim(v_url, '/') || '/' || p_name,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-auth',
      'v1:' || v_ts || ':' || encode(extensions.hmac(p_name || ':' || v_ts, v_secret, 'sha256'), 'hex')),
    timeout_milliseconds := 5000);
end;
$$;

-- 03 §1.7: the event emitter. In the caller's transaction: the inbox row (one per dedupe_key) and its
-- notification.created broadcast on user:<recipient> (B12); then, for a push event whose recipient has a push
-- token, one outbox row with the generic key (unique dedupe_key; an event without one is keyed by its inbox
-- row). Never to the actor (auth.uid(), null in a job) about their own action, never to a member who blocked
-- the actor. A low event in quiet hours (notify.quiet_hours, Beirut time) waits for their end. ctx is checked
-- here as well as by the table: flat, and no coordinate key. An event outside the catalogue, a null recipient
-- or a bad ctx is a programming error of the calling RPC: invalid_input. The inbox row and the outbox row share
-- the dedupe key, so DL-17's one push per recipient per bulk operation (03 §3.20, T-OUT-5) needs the operation
-- key 03 §1.7 does not list yet: B36, the first bulk operation, adds it (round 1, 03 §1.7 amended).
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

-- 03 §3.20 step 2: an outbox insert wakes notify-dispatch once per statement, when a new row is due now.
create function private.outbox_wake() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from inserted as i where i.not_before <= now()) then
    perform private.call_function('notify-dispatch');
  end if;
  return null;
end;
$$;
create trigger notification_outbox_wake after insert on private.notification_outbox
  referencing new table as inserted for each statement execute function private.outbox_wake();

-- 03 §4.1: a device's token, after the member opted in. Not deleted (a suspended or banned member still gets
-- account notices); an Expo token, a platform, an x.y.z app version (02 §6.6.3); 10 new or moved tokens a
-- Beirut day (08 §14), since the app re-registers at each boot (05 §10.2): a refresh of the caller's own token
-- is not counted. Upsert by token: a token another member holds moves to the caller (a shared device); seen now.
create function public.register_push_token(p_token text, p_platform public.device_platform, p_app_version text)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_not_deleted(v_uid);
  if p_token is null or char_length(p_token) > 255
    or p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'token', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  if p_platform is null then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'platform', 'rule', 'required')::text, hint = 'errors.invalid_input';
  end if;
  if p_app_version is null or p_app_version !~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,4}$' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'app_version', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  if not exists (select 1 from public.push_tokens as t where t.token = p_token and t.user_id = v_uid) then
    perform private.rl_hit('register_push_token', v_uid::text,
      (private.setting('limits.push_tokens_per_day') #>> '{}')::integer, interval '1 day');
  end if;
  insert into public.push_tokens (user_id, token, platform, app_version)
  values (v_uid, p_token, p_platform, p_app_version)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform,
    app_version = excluded.app_version, last_seen_at = now();
  return '{"registered": true}'::jsonb;
end;
$$;
revoke all on function public.register_push_token(text, public.device_platform, text) from public, anon, service_role;
grant execute on function public.register_push_token(text, public.device_platform, text) to authenticated;
comment on function public.register_push_token(text, public.device_platform, text) is
  'B13a, 03 §4.1: stores the caller''s Expo push token (moves it from another member); 10 new a day (08 §14).';

-- 03 §4.1: deletes the caller's own token, at logout. Another member's token is left alone; a token already
-- gone is a no-op (natural idempotency).
create function public.unregister_push_token(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  if p_token is null or char_length(p_token) > 255 then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'token', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  delete from public.push_tokens as t where t.token = p_token and t.user_id = v_uid;
  return jsonb_build_object('removed', found);
end;
$$;
revoke all on function public.unregister_push_token(text) from public, anon, service_role;
grant execute on function public.unregister_push_token(text) to authenticated;
comment on function public.unregister_push_token(text) is
  'B13a, 03 §4.1: deletes the caller''s own push token (logout); a no-op otherwise.';

-- 03 §3.20 step 3: notify-dispatch claims up to p_batch due rows (pending or failed, not_before and
-- next_attempt_at passed), FOR UPDATE SKIP LOCKED, so two dispatchers never claim one row; each is set sending
-- with one attempt more. A due row whose recipient has no token left is cancelled (no_token). Each claimed row
-- comes with its recipient's tokens and its keys, never the inbox ctx: the lock-screen text is generic; and with
-- its attempt, the claim's token, which svc.outbox_mark requires (a sweep-reset claim's late result is stale).
create function svc.outbox_claim(p_batch integer) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v jsonb;
begin
  if p_batch is null or p_batch < 1 or p_batch > 100 then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'batch', 'rule', 'range')::text, hint = 'errors.invalid_input';
  end if;
  update private.notification_outbox as o set status = 'cancelled', last_error = 'no_token', claimed_at = null
  where o.id in (
    select d.id from private.notification_outbox as d
    where d.status in ('pending', 'failed') and d.not_before <= now() and d.next_attempt_at <= now()
      and not exists (select 1 from public.push_tokens as t where t.user_id = d.recipient_id)
    for update skip locked);
  with due as (
    select d.id from private.notification_outbox as d
    where d.status in ('pending', 'failed') and d.not_before <= now() and d.next_attempt_at <= now()
    order by d.next_attempt_at, d.id
    limit p_batch
    for update skip locked
  ), claimed as (
    update private.notification_outbox as o
    set status = 'sending', attempts = o.attempts + 1, claimed_at = now()
    from due where o.id = due.id
    returning o.id, o.attempts, o.notification_id, o.recipient_id, o.event_type, o.generic_key, o.priority,
      o.collapse_key
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'attempt', c.attempts, 'notification_id', c.notification_id, 'type', c.event_type,
      'generic_key', c.generic_key,
      'priority', c.priority, 'collapse_key', c.collapse_key, 'deep_link', n.deep_link,
      'tokens', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'token', t.token) order by t.id), '[]')
        from public.push_tokens as t where t.user_id = c.recipient_id))
    order by c.id), '[]')
  into v
  from claimed as c join public.notifications as n on n.id = c.notification_id;
  return v;
end;
$$;
revoke all on function svc.outbox_claim(integer) from public, anon, authenticated;
grant execute on function svc.outbox_claim(integer) to service_role;
comment on function svc.outbox_claim(integer) is
  'B13a, 03 §3.20: notify-dispatch claims up to 100 due outbox rows (sending, attempts + 1), with their tokens.';

-- 03 §3.20 steps 3-4: records what Expo answered, per claimed row: [{id, attempt, ok, retry?, error?, tickets?}].
-- Only a row still sending under the same claim (its attempt) moves, once, so a retried mark, or the late result
-- of a claim the sweep reset and another dispatcher took again, changes nothing: ok → sent with its tickets
-- ({id, token_id}); a retryable failure (network, 429, 5xx) → failed, tried again after 2^attempts minutes,
-- or dead at notify.max_attempts; any other failure → dead. An error is a code (no payload echo, 02 §6.6.2).
-- Dead tokens are pruned by svc.prune_push_token. Returns {marked, skipped}.
create function svc.outbox_mark(p_results jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_max constant integer := (private.setting('notify.max_attempts') #>> '{}')::integer;
  v_result jsonb;
  v_row private.notification_outbox;
  v_marked integer := 0;
  v_skipped integer := 0;
begin
  if p_results is null or jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) > 100 then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'results', 'rule', 'array')::text, hint = 'errors.invalid_input';
  end if;
  for v_result in select e.value from jsonb_array_elements(p_results) as e loop
    if jsonb_typeof(v_result) <> 'object' or jsonb_typeof(v_result -> 'id') is distinct from 'number'
      or (v_result ->> 'id') !~ '^[0-9]{1,18}$' or jsonb_typeof(v_result -> 'ok') is distinct from 'boolean'
      or (v_result ? 'retry' and jsonb_typeof(v_result -> 'retry') <> 'boolean') then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'results', 'rule', 'id_and_ok')::text, hint = 'errors.invalid_input';
    end if;
    if v_result ? 'error' and (jsonb_typeof(v_result -> 'error') <> 'string'
      or (v_result ->> 'error') !~ '^[A-Za-z0-9_.:-]{1,100}$') then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'results', 'rule', 'error_code')::text, hint = 'errors.invalid_input';
    end if;
    if v_result ? 'tickets' and (jsonb_typeof(v_result -> 'tickets') <> 'array'
      or jsonb_array_length(v_result -> 'tickets') > 100 or exists (
        select 1 from jsonb_array_elements(v_result -> 'tickets') as t
        where case when jsonb_typeof(t.value) <> 'object' then true
          else jsonb_typeof(t.value -> 'id') is distinct from 'string'
            or jsonb_typeof(t.value -> 'token_id') is distinct from 'string'
            or (t.value ->> 'id') !~ '^[A-Za-z0-9_-]{1,100}$'
            or (t.value ->> 'token_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            or (select count(*) from jsonb_object_keys(t.value)) <> 2 end)) then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'results', 'rule', 'tickets')::text, hint = 'errors.invalid_input';
    end if;
    if jsonb_typeof(v_result -> 'attempt') is distinct from 'number' or (v_result ->> 'attempt') !~ '^[0-9]{1,5}$' then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'results', 'rule', 'attempt')::text, hint = 'errors.invalid_input';
    end if;
    select * into v_row from private.notification_outbox as o
    where o.id = (v_result ->> 'id')::bigint and o.status = 'sending' and o.attempts = (v_result ->> 'attempt')::integer
    for update;
    if not found then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    if (v_result ->> 'ok')::boolean then
      update private.notification_outbox as o
      set status = 'sent', sent_at = now(), claimed_at = null, last_error = null,
        ticket_ids = coalesce(v_result -> 'tickets', '[]')
      where o.id = v_row.id;
    elsif coalesce((v_result ->> 'retry')::boolean, false) and v_row.attempts < v_max then
      update private.notification_outbox as o
      set status = 'failed', claimed_at = null, last_error = v_result ->> 'error',
        next_attempt_at = now() + pg_catalog.make_interval(mins => (2 ^ v_row.attempts)::integer)
      where o.id = v_row.id;
    else
      update private.notification_outbox as o
      set status = 'dead', claimed_at = null, last_error = v_result ->> 'error'
      where o.id = v_row.id;
    end if;
    v_marked := v_marked + 1;
  end loop;
  return jsonb_build_object('marked', v_marked, 'skipped', v_skipped);
end;
$$;
revoke all on function svc.outbox_mark(jsonb) from public, anon, authenticated;
grant execute on function svc.outbox_mark(jsonb) to service_role;
comment on function svc.outbox_mark(jsonb) is
  'B13a, 03 §3.20: records the push results of claimed rows (sent, failed with back-off, or dead); once per claim.';

-- 03 §3.20 step 5: the tickets push-receipts reads, [{ticket_id, token}]: those of rows sent 15 to 35 minutes
-- ago, after Expo's recommended 15 minutes and well inside its 24 hours. The job runs every 15 minutes (03 §6)
-- and each run's window is set by when it reaches this function, so the windows overlap by 5 minutes: a run
-- up to 5 minutes later after its tick than the one before still reads every ticket, and a ticket in the
-- overlap is read twice, which changes nothing (round 1). A ticket whose token is gone is left out.
create function svc.push_receipts_due() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('ticket_id', k.value ->> 'id', 'token', t.token)
    order by o.id, k.value ->> 'id'), '[]')
  from private.notification_outbox as o
  cross join lateral jsonb_array_elements(o.ticket_ids) as k
  join public.push_tokens as t on t.id::text = k.value ->> 'token_id'
  where o.status = 'sent' and o.sent_at > now() - interval '35 minutes' and o.sent_at <= now() - interval '15 minutes'
$$;
revoke all on function svc.push_receipts_due() from public, anon, authenticated;
grant execute on function svc.push_receipts_due() to service_role;
comment on function svc.push_receipts_due() is
  'B13a, 03 §3.20: the Expo tickets of rows sent 15 to 35 minutes ago, with their tokens, for push-receipts.';

-- 03 §3.20 step 4: Expo says DeviceNotRegistered, so the token is deleted (stop sending to it).
create function svc.prune_push_token(p_token text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
begin
  delete from public.push_tokens as t where t.token = p_token;
  return found;
end;
$$;
revoke all on function svc.prune_push_token(text) from public, anon, authenticated;
grant execute on function svc.prune_push_token(text) to service_role;
comment on function svc.prune_push_token(text) is
  'B13a, 03 §3.20: deletes a push token Expo reported as DeviceNotRegistered.';

-- 03 §6 outbox-sweep (every minute; PLAN F5): rows stuck in sending for more than 5 minutes go back to
-- pending, or dead at notify.max_attempts; pending or failed rows at the limit are dead; when due rows exist,
-- it wakes notify-dispatch (a wake pg_net missed). Each sub-step in its own block; one job_runs row.
create function private.job_outbox_sweep(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_max integer;
  v_reset integer := 0;
  v_dead integer := 0;
  v_error text;
begin
  insert into private.job_runs (job, started_at) values ('outbox-sweep', pg_catalog.clock_timestamp())
  returning id into v_run;
  begin
    v_max := (private.setting('notify.max_attempts') #>> '{}')::integer;
    update private.notification_outbox as o
    set status = case when o.attempts >= v_max then 'dead'::public.outbox_status else 'pending' end,
      claimed_at = null, last_error = coalesce(o.last_error, 'stuck_sending')
    where o.status = 'sending' and o.claimed_at < p_now - interval '5 minutes';
    get diagnostics v_reset = row_count;
    update private.notification_outbox as o set status = 'dead', last_error = coalesce(o.last_error, 'max_attempts')
    where o.status in ('pending', 'failed') and o.attempts >= v_max;
    get diagnostics v_dead = row_count;
  exception when others then
    v_error := 'reset: ' || sqlstate;
  end;
  begin
    if exists (select 1 from private.notification_outbox as o
      where o.status in ('pending', 'failed') and o.not_before <= p_now and o.next_attempt_at <= p_now) then
      perform private.call_function('notify-dispatch');
    end if;
  exception when others then
    v_error := concat_ws('; ', v_error, 'wake: ' || sqlstate);
  end;
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_reset + v_dead, error = v_error
  where r.id = v_run;
  return v_reset + v_dead;
end;
$$;

-- 03 §6 push-receipts (every 15 minutes at :11): wakes the Edge Function when tickets sent 15 to 35 minutes
-- before p_now exist (svc.push_receipts_due's window); one job_runs row.
create function private.job_push_receipts(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_rows integer := 0;
  v_error text;
begin
  insert into private.job_runs (job, started_at) values ('push-receipts', pg_catalog.clock_timestamp())
  returning id into v_run;
  begin
    select count(*) into v_rows from private.notification_outbox as o
    where o.status = 'sent' and o.ticket_ids <> '[]'::jsonb
      and o.sent_at > p_now - interval '35 minutes' and o.sent_at <= p_now - interval '15 minutes';
    if v_rows > 0 then
      perform private.call_function('push-receipts');
    end if;
  exception when others then
    v_error := 'wake: ' || sqlstate;
  end;
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows, error = v_error
  where r.id = v_run;
  return v_rows;
end;
$$;

revoke all on function private.push_catalogue(text) from public, anon, authenticated, service_role;
revoke all on function private.call_function(text) from public, anon, authenticated, service_role;
revoke all on function private.emit(text, uuid, jsonb, text, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.outbox_wake() from public, anon, authenticated, service_role;
revoke all on function private.job_outbox_sweep(timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.job_push_receipts(timestamptz) from public, anon, authenticated, service_role;

-- 03 §6: the two jobs, in UTC.
select cron.schedule('outbox-sweep', '* * * * *', 'select private.job_outbox_sweep(now())');
select cron.schedule('push-receipts', '11-59/15 * * * *', 'select private.job_push_receipts(now())');
