-- B11 part b, P1-DB-2 and P1-DB-4's private tables (design 02 §6.13.1, §6.13.2; BUILD-STEPS B11, issue #87):
-- private.idempotency_keys and private.rate_limit_counters (system only: RLS on, no policy, no grant); the
-- 03 §1 helpers (assert_active_member, assert_not_deleted, assert_driver, idem_begin, idem_finish, emit as a
-- stub until B13, setting, feature, lock_key, and 08 §14's rl_hit); the 03 §1.6 rows of app_settings with
-- the visibility of 02 §6.11.8 (B03b has the public rows); and the settings registry's cross-key rules (03
-- §1.6, DL-16; 06 §9.9, §11). Every helper is owner-only (02 §5.1). Left for B11c: the inventory check, the
-- ERD, db:types and the boot runner.

-- 02 §6.13.1, 03 §1.4: the stored responses of client retries. Purged after 7 days (02 job_purge_counters).
create table private.idempotency_keys (
  user_id uuid not null,
  key uuid not null,
  rpc text not null,
  args_hash text not null,
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table private.idempotency_keys enable row level security; -- no policy, no grant
revoke all on private.idempotency_keys from public, anon, authenticated, service_role;

-- 02 §6.13.2, 08 §14: fixed-window counters. The action is stored as <action>@<window seconds> (one counter per
-- limit: 08 §14.2 gives one action two windows), the seconds a whole number in digits after the one '@' (the
-- CHECK). Kept until its window ends plus 48 h (02 job_purge_counters).
create table private.rate_limit_counters (
  action text not null constraint rate_limit_counters_action_chk check (action ~ '^[a-z][a-z0-9_.]*@[1-9][0-9]*$'),
  subject text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (action, subject, window_start)
);
alter table private.rate_limit_counters enable row level security; -- no policy, no grant
revoke all on private.rate_limit_counters from public, anon, authenticated, service_role;

-- 03 §1.2: the member is not deleted or being deleted (a suspended, banned or not yet onboarded member passes).
-- An id with no account row is a deleted account.
create function private.assert_not_deleted(p_uid uuid) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profile_private as pp where pp.user_id = p_uid and pp.account_status <> 'deleting'
  ) then
    raise exception using
      errcode = 'PT403',
      message = 'account_inactive',
      detail = json_build_object('reason', 'deleting')::text,
      hint = 'errors.account_inactive';
  end if;
end;
$$;

-- 03 §1.2: may the member act? Not deleting, not banned, no suspension still running, and onboarded: 02 §5.2's
-- onboarded_at holds the 18+ attestation and the current charter and privacy notice (complete_onboarding sets
-- it, a re-acceptance publish clears it), the same answer as private.is_active_member. No faculty, role or badge.
create function private.assert_active_member(p_uid uuid) returns void
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_reason text;
  v public.profile_private;
begin
  select * into v from public.profile_private as pp where pp.user_id = p_uid;
  v_reason := case
    when not found or v.account_status = 'deleting' then 'deleting'
    when v.account_status = 'banned' then 'banned'
    when v.account_status = 'suspended' and v.suspended_until > now() then 'suspended'
    when v.onboarded_at is null then 'onboarding_incomplete'
  end;
  if v_reason is not null then
    raise exception using
      errcode = 'PT403',
      message = 'account_inactive',
      detail = json_build_object('reason', v_reason)::text,
      hint = 'errors.account_inactive';
  end if;
end;
$$;

-- 03 §1.2: an active member with a current licence-and-insurance attestation (02 §5.2's can_drive rule).
-- From X3 a paid trip also needs a vehicle (`vehicle_required`): that check arrives with the vehicles.
create function private.assert_driver(p_uid uuid) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_active_member(p_uid);
  if not exists (
    select 1 from public.attestations as a
    where a.user_id = p_uid and a.kind = 'driver_licence_insurance'
      and a.withdrawn_at is null and (a.valid_until is null or a.valid_until > now())
  ) then
    raise exception using
      errcode = 'PT403',
      message = 'driver_attestation_required',
      hint = 'errors.driver_attestation_required';
  end if;
end;
$$;

-- 03 §1.4: null for a new key (run the work) or a null key (no idempotency asked); the stored response for a
-- replay; idempotency_key_reused for the same key with another rpc or other arguments. A concurrent duplicate
-- waits on the primary key until the first transaction ends. A key row whose call stored no response is
-- refused rather than run twice. The arguments are hashed in jsonb's canonical text form.
create function private.idem_begin(p_uid uuid, p_rpc text, p_key uuid, p_args jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_hash constant text := encode(extensions.digest(coalesce(p_args, 'null'::jsonb)::text, 'sha256'), 'hex');
  v private.idempotency_keys;
begin
  if p_key is null then
    return null;
  end if;
  insert into private.idempotency_keys (user_id, key, rpc, args_hash)
  values (p_uid, p_key, p_rpc, v_hash)
  on conflict (user_id, key) do nothing;
  if found then
    return null;
  end if;
  select * into v from private.idempotency_keys as k where k.user_id = p_uid and k.key = p_key;
  if v.rpc is distinct from p_rpc or v.args_hash is distinct from v_hash then
    raise exception using
      errcode = 'PT422',
      message = 'idempotency_key_reused',
      detail = json_build_object('rpc', p_rpc)::text,
      hint = 'errors.idempotency_key_reused';
  end if;
  if v.response is null then
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object('rpc', p_rpc, 'state', 'unfinished')::text,
      hint = 'errors.invalid_state';
  end if;
  return v.response;
end;
$$;

-- 03 §1.4: stores the response on the key row (a JSON null for a SQL null) and returns it, so an RPC can end
-- with `return private.idem_finish(...)`.
create function private.idem_finish(p_uid uuid, p_key uuid, p_response jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if p_key is not null then
    update private.idempotency_keys as k set response = coalesce(p_response, 'null'::jsonb)
    where k.user_id = p_uid and k.key = p_key;
  end if;
  return p_response;
end;
$$;

-- 03 §1.7: the event emitter. A stub until B13 brings notifications and the outbox: it takes §1.7's
-- arguments and does nothing, so the RPCs of B11 to B12 can already call it.
create function private.emit(
  p_event_type text, p_recipient_id uuid, p_ctx jsonb, p_dedupe_key text, p_not_before timestamptz default now())
returns void
language sql volatile set search_path = ''
as $$
  select
$$;

-- 03 §1.6: a setting's stored value. An unknown key is a programming error (SQLSTATE XX000), never a silent null.
create function private.setting(p_key text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_value jsonb;
begin
  select s.value into v_value from public.app_settings as s where s.key = p_key;
  if not found then
    raise exception using
      errcode = 'XX000',
      message = 'setting_missing',
      detail = json_build_object('key', p_key)::text;
  end if;
  return v_value;
end;
$$;

-- 03 §1.2: features.<name> is true. An unknown or null name is off (fails closed).
create function private.feature(p_name text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select s.value = 'true'::jsonb from public.app_settings as s where s.key = 'features.' || p_name), false)
$$;

-- 03 §1.8: the advisory lock key of an object, pg_advisory_xact_lock(private.lock_key('user', uid)): the first
-- 64 bits of md5(kind ':' id), the same on every server and version. A null kind or id raises (XX000, a
-- programming error): a null key would make pg_advisory_xact_lock take no lock and raise nothing.
create function private.lock_key(p_kind text, p_id uuid) returns bigint
language plpgsql immutable parallel safe set search_path = ''
as $$
begin
  if p_kind is null or p_id is null then
    raise exception using
      errcode = 'XX000',
      message = 'lock_key_null';
  end if;
  return ('x' || left(md5(p_kind || ':' || p_id::text), 16))::bit(64)::bigint;
end;
$$;

-- 08 §14: one hit on a fixed-window counter. A window of whole days starts at a Beirut midnight (03 §1.5:
-- "today" is a Beirut day), the days counted from 1 Jan 1970, and ends at the Beirut midnight that many days
-- later (so a 23 or 25 hour day is one day); a shorter window is aligned on the epoch. Never the session zone.
-- The counter's action is p_action '@' the window's seconds, so an action's two limits (08 §14.2: 60 per 10 min
-- and 400 per day) never share a row when their windows start at the same instant (a Beirut midnight). A window
-- that is not whole seconds is invalid_input, so the stored seconds are always digits (the table's CHECK).
-- Above the limit, rate_limited (429) with {limit, retry_after_s}. It runs in the calling RPC's transaction,
-- so a refused call (the raise rolls the hit back) changes nothing. Returns the hits in the window.
create function private.rl_hit(p_action text, p_subject text, p_limit integer, p_window interval) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_seconds numeric;
  v_days integer;
  v_day date;
  v_start timestamptz;
  v_end timestamptz;
  v_hits integer;
begin
  if p_limit is null then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'p_limit', 'rule', 'required')::text,
      hint = 'errors.invalid_input';
  end if;
  if p_window is null or p_window <= interval '0' then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'p_window', 'rule', 'positive')::text,
      hint = 'errors.invalid_input';
  end if;
  v_seconds := extract(epoch from p_window);
  if v_seconds <> trunc(v_seconds) then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'p_window', 'rule', 'whole_seconds')::text,
      hint = 'errors.invalid_input';
  end if;
  if v_seconds % 86400 = 0 then
    v_days := (v_seconds / 86400)::integer;
    v_day := (now() at time zone 'Asia/Beirut')::date;
    v_day := date '1970-01-01' + (v_day - date '1970-01-01') / v_days * v_days;
    v_start := v_day::timestamp at time zone 'Asia/Beirut';
    v_end := (v_day + v_days)::timestamp at time zone 'Asia/Beirut';
  else
    v_start := to_timestamp(floor(extract(epoch from now()) / v_seconds) * v_seconds);
    v_end := v_start + p_window;
  end if;
  insert into private.rate_limit_counters as c (action, subject, window_start, hits)
  values (p_action || '@' || v_seconds::bigint::text, p_subject, v_start, 1)
  on conflict (action, subject, window_start) do update set hits = c.hits + 1
  returning c.hits into v_hits;
  if v_hits > p_limit then
    raise exception using
      errcode = 'PT429',
      message = 'rate_limited',
      detail = json_build_object(
        'limit', p_limit,
        'retry_after_s', greatest(1, ceil(extract(epoch from v_end - now())))::integer)::text,
      hint = 'errors.rate_limited';
  end if;
  return v_hits;
end;
$$;

-- The settings registry's cross-key rules (03 §1.6, DL-16; 06 §9.9, §11): outside the demo profile,
-- trip.publish_min_lead stays above request.expiry_before_departure (compared as durations, each in the unit
-- of its value_schema); the product wallet ceilings stay at or below the legal ones. A constraint trigger
-- deferred to commit, so one save (admin_update_settings, 06) may change both keys of a pair; a delete of one
-- of these keys is checked the same way. It fails closed: an operand it cannot read (a missing key, a
-- duration with no unit) raises settings_registry_unreadable (XX000, like setting_missing) instead of skipping
-- the rule. SECURITY DEFINER, because a deferred trigger runs as the role in force at commit (authenticated
-- for an admin_* RPC called through PostgREST), which RLS would hide the staff rows from. It takes one
-- settings advisory lock before it reads (03 §1.8), so two saves that each change one key of a pair run their
-- checks one after the other and the second reads the first. That holds only under READ COMMITTED (a stricter
-- isolation reads its old snapshot after the lock), so any other level is refused, as b03c's audit chain does.
-- A rename of one of these keys is checked like its delete; a truncate is refused (forbidden).
create function private.check_settings_registry() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_profile text;
  v_lead interval;
  v_cutoff interval;
  v_product numeric;
  v_legal numeric;
  v_pair record;
begin
  if tg_op = 'TRUNCATE' then
    raise exception using
      errcode = 'PT403',
      message = 'forbidden',
      detail = json_build_object('table', tg_table_schema || '.' || tg_table_name, 'operation', 'truncate')::text,
      hint = 'errors.forbidden';
  end if;
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object(
        'isolation', pg_catalog.current_setting('transaction_isolation'), 'allowed', json_build_array('read committed'))::text,
      hint = 'errors.invalid_state';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('settings', '00000000-0000-0000-0000-000000000000'));
  select s.value #>> '{}' into v_profile from public.app_settings as s where s.key = 'profile';
  if v_profile is null then
    raise exception using errcode = 'XX000', message = 'settings_registry_unreadable',
      detail = json_build_object('key', 'profile')::text;
  end if;
  select (s.value #>> '{}')::float8 * ('1 ' || (s.value_schema ->> 'unit'))::interval into v_lead
  from public.app_settings as s where s.key = 'trip.publish_min_lead';
  if v_lead is null then
    raise exception using errcode = 'XX000', message = 'settings_registry_unreadable',
      detail = json_build_object('key', 'trip.publish_min_lead')::text;
  end if;
  select (s.value #>> '{}')::float8 * ('1 ' || (s.value_schema ->> 'unit'))::interval into v_cutoff
  from public.app_settings as s where s.key = 'request.expiry_before_departure';
  if v_cutoff is null then
    raise exception using errcode = 'XX000', message = 'settings_registry_unreadable',
      detail = json_build_object('key', 'request.expiry_before_departure')::text;
  end if;
  if v_profile <> 'demo' and v_lead <= v_cutoff then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object(
        'field', 'trip.publish_min_lead', 'rule', 'greater_than', 'than', 'request.expiry_before_departure')::text,
      hint = 'errors.invalid_input';
  end if;
  for v_pair in
    select t.product, t.legal from (values
      ('wallet.max_balance_minor', 'wallet.legal.max_balance_minor'),
      ('wallet.max_inflow_month_minor', 'wallet.legal.max_inflow_month_minor')) as t (product, legal)
  loop
    select (p.value #>> '{}')::numeric into v_product from public.app_settings as p where p.key = v_pair.product;
    if v_product is null then
      raise exception using errcode = 'XX000', message = 'settings_registry_unreadable',
        detail = json_build_object('key', v_pair.product)::text;
    end if;
    select (l.value #>> '{}')::numeric into v_legal from public.app_settings as l where l.key = v_pair.legal;
    if v_legal is null then
      raise exception using errcode = 'XX000', message = 'settings_registry_unreadable',
        detail = json_build_object('key', v_pair.legal)::text;
    end if;
    if v_product > v_legal then
      raise exception using
        errcode = 'PT400',
        message = 'invalid_input',
        detail = json_build_object('field', v_pair.product, 'rule', 'at_most', 'than', v_pair.legal)::text,
        hint = 'errors.invalid_input';
    end if;
  end loop;
  return null;
end;
$$;

create constraint trigger app_settings_registry after insert or update on public.app_settings
  deferrable initially deferred for each row
  when (new.key in ('profile', 'trip.publish_min_lead', 'request.expiry_before_departure') or new.key like 'wallet.%')
  execute function private.check_settings_registry();
create constraint trigger app_settings_registry_rename after update of key on public.app_settings
  deferrable initially deferred for each row
  when (old.key in ('profile', 'trip.publish_min_lead', 'request.expiry_before_departure') or old.key like 'wallet.%')
  execute function private.check_settings_registry();
create constraint trigger app_settings_registry_delete after delete on public.app_settings
  deferrable initially deferred for each row
  when (old.key in ('profile', 'trip.publish_min_lead', 'request.expiry_before_departure') or old.key like 'wallet.%')
  execute function private.check_settings_registry();
create trigger app_settings_registry_truncate before truncate on public.app_settings
  for each statement execute function private.check_settings_registry();

revoke all on function private.assert_not_deleted(uuid) from public, anon, authenticated, service_role;
revoke all on function private.assert_active_member(uuid) from public, anon, authenticated, service_role;
revoke all on function private.assert_driver(uuid) from public, anon, authenticated, service_role;
revoke all on function private.idem_begin(uuid, text, uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function private.idem_finish(uuid, uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function private.emit(text, uuid, jsonb, text, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.setting(text) from public, anon, authenticated, service_role;
revoke all on function private.feature(text) from public, anon, authenticated, service_role;
revoke all on function private.lock_key(text, uuid) from public, anon, authenticated, service_role;
revoke all on function private.rl_hit(text, text, integer, interval) from public, anon, authenticated, service_role;
revoke all on function private.check_settings_registry() from public, anon, authenticated, service_role;

-- 03 §1.6: the tunables, with the visibility of 02 §6.11.8 (member: features.*, profile, the member-facing
-- rules, the wallet limits; everything else staff). A duration or a distance is a number in the unit its
-- value_schema names (06 §11). Every features.* flag is false and read-only until its step's migration
-- (06 §9.10); live_location turns on in B38a. campus.multi_enabled is retired and not created (S0-30). The
-- demo column of 03 §1.6 is not stored here: the timing-profile switch (06 §9.10) brings it.
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
select r.key, r.value::jsonb, r.value_schema::jsonb, r.visibility::public.setting_visibility, r.editable,
  split_part(r.key, '.', 1), r.phase, 'settings.' || r.key || '.help'
from (values
  ('features.vehicles', 'false', '{"type":"boolean"}', 'member', false, 'X1'),
  ('features.live_location', 'false', '{"type":"boolean"}', 'member', false, 'Core'),
  ('features.pricing', 'false', '{"type":"boolean"}', 'member', false, 'X3'),
  ('features.ratings', 'false', '{"type":"boolean"}', 'member', false, 'X4'),
  ('features.urgence', 'false', '{"type":"boolean"}', 'member', false, 'X5'),
  ('features.wallet', 'false', '{"type":"boolean"}', 'member', false, 'X6'),
  ('features.instant_booking', 'false', '{"type":"boolean"}', 'member', false, 'X7'),
  ('features.saved_searches', 'false', '{"type":"boolean"}', 'member', false, 'X7'),
  ('features.group_chat', 'false', '{"type":"boolean"}', 'member', false, 'X7'),
  ('features.notification_preferences', 'false', '{"type":"boolean"}', 'member', false, 'X7'),
  ('features.place_search', 'false', '{"type":"boolean"}', 'member', false, 'X7'),
  ('features.offline_card', 'false', '{"type":"boolean"}', 'member', false, 'X7'),
  ('profile', '"standard"', '{"type":"string","enum":["standard","demo"]}', 'member', true, 'Core'),
  ('trip.publish_horizon', '7', '{"type":"integer","unit":"days","minimum":1}', 'member', true, 'Core'),
  ('trip.publish_min_lead', '30', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'Core'),
  ('trip.min_lead', '15', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'Core'),
  ('trip.local_time_window', '{"start":"05:00","end":"22:59"}', '{"type":"object"}', 'staff', true, 'Core'),
  ('trip.boarding_lead', '15', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'Core'),
  ('trip.pin_distance_km', '{"min":1,"max":100}', '{"type":"object","unit":"km"}', 'staff', true, 'Core'),
  ('trip.max_promise_span', '3', '{"type":"integer","unit":"hours","minimum":1}', 'staff', true, 'Core'),
  ('trip.pickup_dwell_s', '60', '{"type":"integer","unit":"seconds","minimum":0}', 'staff', true, 'Core'),
  ('trip.auto_close_after', '120', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'Core'),
  ('trip.arrival_reminder_after', '30', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'Core'),
  ('request.expiry_before_departure', '15', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'Core'),
  ('request.ttl', '12', '{"type":"integer","unit":"hours","minimum":1}', 'staff', true, 'Core'),
  ('request.max_pending_per_passenger', '5', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('request.max_created_per_day', '20', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('request.note_max_chars', '200', '{"type":"integer","minimum":1}', 'member', true, 'Core'),
  ('invite.max_pending_per_trip', '8', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('invite.max_detour_growth_s', '300', '{"type":"integer","unit":"seconds","minimum":0}', 'staff', true, 'Core'),
  ('match.time_window_min', '30', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'Core'),
  ('match.corridor_radius_m', '3000', '{"type":"integer","unit":"metres","minimum":1}', 'staff', true, 'Core'),
  ('match.max_detour_s', '1200', '{"type":"integer","unit":"seconds","minimum":0}', 'staff', true, 'Core'),
  ('match.refine_top_n', '10', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('route.quote_ttl', '10', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'Core'),
  ('route.shift_notify_threshold_s', '300', '{"type":"integer","unit":"seconds","minimum":0}', 'staff', true, 'Core'),
  ('pin.max_open_per_passenger', '5', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('cancel.passenger_late_before', '2', '{"type":"integer","unit":"hours","minimum":0}', 'member', true, 'Core'),
  ('cancel.passenger_late_fee_pct', '50', '{"type":"integer","unit":"percent","minimum":0,"maximum":100}', 'member', true, 'X6'),
  ('cancel.driver_late_before', '12', '{"type":"integer","unit":"hours","minimum":0}', 'member', true, 'Core'),
  ('cancel.driver_reason_max_chars', '140', '{"type":"integer","minimum":1}', 'member', false, 'Core'),
  ('cancel.grace_after_accept_min', '0', '{"type":"integer","unit":"minutes","minimum":0}', 'member', true, 'Core'),
  ('noshow.absent_after_pickup', '5', '{"type":"integer","unit":"minutes","minimum":1}', 'member', true, 'Core'),
  ('noshow.driver_report_after_pickup', '15', '{"type":"integer","unit":"minutes","minimum":1}', 'member', true, 'Core'),
  ('contest.window', '1440', '{"type":"integer","unit":"minutes","minimum":1}', 'member', true, 'Core'),
  ('late.grace_s', '300', '{"type":"integer","unit":"seconds","minimum":0}', 'member', true, 'Core'),
  ('late.full_refund_after_s', '900', '{"type":"integer","unit":"seconds","minimum":0}', 'member', true, 'Core'),
  ('late.half_refund_pct', '50', '{"type":"integer","unit":"percent","minimum":0,"maximum":100}', 'member', true, 'Core'),
  ('late.reevaluate_window', '15', '{"type":"integer","unit":"minutes","minimum":1}', 'member', true, 'Core'),
  ('release.t1_window', '60', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'X6'),
  ('release.t2_window', '1440', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'X6'),
  ('arrival.too_early_floor_s', '300', '{"type":"integer","unit":"seconds","minimum":0}', 'staff', true, 'Core'),
  ('arrival.too_early_leg_factor', '0.5', '{"type":"number","minimum":0,"maximum":1}', 'staff', true, 'Core'),
  ('series.max_unfunded_renewals', '2', '{"type":"integer","minimum":0}', 'staff', true, 'X6'),
  ('series.renewal_funds_deadline', '12', '{"type":"integer","unit":"hours","minimum":1}', 'staff', true, 'X6'),
  ('chat.read_only_after_trip', '24', '{"type":"integer","unit":"hours","minimum":1}', 'staff', false, 'Core'),
  ('chat.read_only_after_cancel', '2', '{"type":"integer","unit":"hours","minimum":1}', 'staff', true, 'Core'),
  ('chat.purge_after_trip', '30', '{"type":"integer","unit":"days","minimum":1}', 'staff', false, 'Core'),
  ('chat.max_chars', '1000', '{"type":"integer","minimum":1}', 'member', true, 'Core'),
  ('chat.max_per_minute', '30', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('ratings.window', '7', '{"type":"integer","unit":"days","minimum":1}', 'member', true, 'X4'),
  ('ratings.min_for_average', '3', '{"type":"integer","minimum":1}', 'member', true, 'X4'),
  ('ratings.prompt_after_arrival', '30', '{"type":"integer","unit":"minutes","minimum":0}', 'member', true, 'X4'),
  ('reliability.window', '12', '{"type":"integer","unit":"months","minimum":1}', 'staff', false, 'Core'),
  ('moderation.suspend_days', '[7,30]', '{"type":"array","unit":"days","items":{"type":"integer","minimum":1}}', 'staff', false, 'Core'),
  ('moderation.ban_requires_admin', 'true', '{"type":"boolean"}', 'staff', false, 'Core'),
  ('limits.trips_per_day', '10', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('limits.reports_per_day', '10', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('limits.exports_per_day', '1', '{"type":"integer","minimum":1}', 'staff', true, 'Core'),
  ('wallet.enabled', 'false', '{"type":"boolean"}', 'member', false, 'X6'),
  ('wallet.legal.max_balance_minor', '300000', '{"type":"integer","unit":"minor","minimum":0}', 'member', false, 'X6'),
  ('wallet.legal.max_inflow_month_minor', '1000000', '{"type":"integer","unit":"minor","minimum":0}', 'member', false, 'X6'),
  ('wallet.max_balance_minor', '300000', '{"type":"integer","unit":"minor","minimum":0}', 'member', true, 'X6'),
  ('wallet.max_inflow_month_minor', '1000000', '{"type":"integer","unit":"minor","minimum":0}', 'member', true, 'X6'),
  ('wallet.topup_presets_minor', '[500,1000,2000]', '{"type":"array","unit":"minor","items":{"type":"integer","minimum":1}}', 'member', true, 'X6'),
  ('wallet.topup_min_minor', '100', '{"type":"integer","unit":"minor","minimum":1}', 'member', true, 'X6'),
  ('wallet.withdraw_min_minor', '100', '{"type":"integer","unit":"minor","minimum":1}', 'member', true, 'X6'),
  ('wallet.max_paid_trips_per_driver_day', '2', '{"type":"integer","minimum":0}', 'staff', true, 'X6'),
  ('wallet.step_up_max_age', '10', '{"type":"integer","unit":"minutes","minimum":1}', 'staff', true, 'X6'),
  ('notify.quiet_hours', '{"start":"22:00","end":"07:00","low_priority_only":true}', '{"type":"object"}', 'staff', true, 'Core'),
  ('notify.max_attempts', '6', '{"type":"integer","minimum":1}', 'staff', true, 'Core')
) as r (key, value, value_schema, visibility, editable, phase);
