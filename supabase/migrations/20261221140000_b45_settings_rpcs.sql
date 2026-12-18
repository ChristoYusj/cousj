-- B45 part 1 (design 06 §9.9, §9.10, §11; 03 §1.6; 02 §6.11.8; 08 §5.9): the settings registry's console RPCs.
--   1. admin_list_settings(p_group): the registry rows with their schema, version and help key. A moderator reads the
--      rules groups (06 §9.9: cancellations to money), an admin every group; nobody reads who saved a key.
--   2. admin_update_settings(p_changes, p_reason): admin, MFA, one reason for the whole save; every change names its
--      expected_version (version_conflict), is refused when the key is read-only (setting_not_editable), must match the
--      key's value_schema and its console rule (an auth.* or wallet.* key also needs the step-up SSO), and the cross-key pairs hold afterwards (late.grace_s under
--      late.full_refund_after_s; every top-up preset at most the maximum balance). The save is whole or nothing;
--      each key gets one new version and one settings.update audit row holding the old and the new value ("withheld" for
--      a value the audit log refuses, such as an e-mail address).
--   3. wallet.step_up_max_age gets a maximum of 60 minutes: admin_grant_role and admin_revoke_role read it as their
--      step-up window (B41), and without a maximum a saved huge value would turn that step-up off.
-- Not here, the next parts: admin_settings_history, the "applies to" and system-facts blocks, the production-only
-- refusals (auth.provider = keycloak, profile = demo; they need app.env, which is not a registry key yet) and the
-- console page. Forward-only: the audit catalogue is replaced whole (main's list plus settings.update).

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
    "block.system_cancel": {"fields": ["trip_id", "booking_id"], "reason": false},
    "console.access_denied": {"fields": ["cause"], "reason": false},
    "console.session_start": {"fields": [], "reason": false},
    "user.search": {"fields": ["mode", "query_length", "result_ids"], "reason": false},
    "user.view": {"fields": [], "reason": false},
    "dispute.view": {"fields": ["subject"], "reason": false},
    "dispute.resolve": {"fields": ["subject", "decision", "booking_status"], "reason": true},
    "report.view": {"fields": [], "reason": false},
    "report.assign": {"fields": ["status", "assigned_to"], "reason": false},
    "report.dismiss": {"fields": ["status"], "reason": true},
    "report.escalate": {"fields": ["status"], "reason": true},
    "report.reopen": {"fields": ["status"], "reason": true},
    "moderation.warn": {"fields": ["suggested", "reports"], "reason": true},
    "moderation.suspend": {"fields": ["suggested", "ends_at", "trips_cancelled", "bookings_cancelled", "reports"],
      "reason": true},
    "moderation.ban": {"fields": ["suggested", "trips_cancelled", "bookings_cancelled", "reports"], "reason": true},
    "moderation.lift": {"fields": ["lifts_action_id"], "reason": true},
    "settings.update": {"fields": ["key", "old", "new", "version"], "reason": true}
  }'::jsonb
$$;

-- 06 §9.10, §11: the per-key rules `value_schema` cannot say. The value already matches the schema's type (the caller
-- runs private.validate_setting first); each refusal is invalid_input with the key and the rule.
create function private.check_setting_rules(p_key text, p_value jsonb) returns void
language plpgsql immutable set search_path = ''
as $$
declare
  v_text constant text := p_value #>> '{}';
begin
  if p_key = 'support.contact_email' then
    -- Valid e-mail; empty is allowed (06 §9.10 allows it outside production only; app.env is not a registry key yet).
    if v_text <> '' and not (char_length(v_text) <= 254 and v_text ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$') then
      perform private.invalid_input(p_key, 'email');
    end if;
  elsif p_key = 'app.environment_label' then
    if v_text <> '' and not private.is_clean_text(v_text, 60) then
      perform private.invalid_input(p_key, 'max_length');
    end if;
  elsif p_key = 'app.min_version' then
    if jsonb_typeof(p_value) <> 'object'
       or exists (select 1 from jsonb_object_keys(p_value) as k where k not in ('android', 'ios'))
       or not (p_value ?& array['android', 'ios'])
       or exists (
         select 1 from jsonb_each(p_value) as e
         where jsonb_typeof(e.value) <> 'string' or (e.value #>> '{}') !~ '^[0-9]{1,3}[.][0-9]{1,3}[.][0-9]{1,4}$') then
      perform private.invalid_input(p_key, 'semver');
    end if;
  elsif p_key = 'route.osrm_dataset_version' then
    if v_text !~ '^[A-Za-z0-9._:-]{1,64}$' then
      perform private.invalid_input(p_key, 'format');
    end if;
  elsif p_key = 'moderation.denylist' then
    -- Security review F2: every chat send scans this list; 500 terms of at most 100 characters.
    if jsonb_array_length(p_value) > 500 or exists (select 1 from jsonb_array_elements_text(p_value) as t where char_length(t) > 100) then
      perform private.invalid_input(p_key, 'max_length');
    end if;
  elsif p_key in ('map.tiles_url', 'map.glyphs_url', 'map.sprite_url') then
    if v_text <> '' and not (char_length(v_text) <= 2048 and v_text ~ '^https://[^[:space:]]+$') then
      perform private.invalid_input(p_key, 'https');
    end if;
  end if;
end;
$$;
revoke all on function private.check_setting_rules(text, jsonb) from public, anon, authenticated, service_role;

-- 06 §9.9, §9.10: the registry rows. A moderator reads the rules groups only (the key prefix is the group: 06 §9.9's
-- tables); an admin reads every group. Not audited (06 §10). The row shape is 06 §11's; `updated_by` stays out.
create or replace function public.admin_list_settings(p_group text default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid;
  v_admin boolean;
  v_rules constant text[] := array['cancel', 'noshow', 'contest', 'request', 'invite', 'trip', 'match', 'chat',
    'reliability', 'moderation', 'late', 'arrival', 'release', 'series'];
begin
  v_uid := private.require_staff('moderator');
  v_admin := private.has_role(v_uid, 'admin');
  if not v_admin and p_group is not null and not (p_group = any (v_rules)) then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'key', s.key, 'value', s.value, 'value_schema', s.value_schema, 'editable', s.editable,
      'group', s.setting_group, 'phase', s.phase, 'description_key', s.description_key, 'version', s.version,
      'updated_at', s.updated_at, 'reason', s.reason) order by s.setting_group, s.key)
    from public.app_settings as s
    where (p_group is null or s.setting_group = p_group) and (v_admin or s.setting_group = any (v_rules))
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_settings(text) from public, anon, service_role;
grant execute on function public.admin_list_settings(text) to authenticated;
comment on function public.admin_list_settings(text) is
  'The settings registry (06 §9.9, §9.10, §11): moderator (rules groups only) or admin (all) with MFA; one row per key with value, value_schema, editable, group, phase, description_key, version, updated_at and reason; never who saved it; not audited.';

-- 06 §9.9, §11; 03 §1.6: a save of one or more keys, applied whole or not at all.
create or replace function public.admin_update_settings(p_changes jsonb, p_reason text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid;
  v_reason text;
  v_item jsonb;
  v_row public.app_settings;
  v_keys text[];
  v_out jsonb := '[]'::jsonb;
  v_updated_at timestamptz;
  v_old jsonb;
  v_new jsonb;
begin
  v_actor := private.require_staff('admin');
  v_reason := private.require_reason(p_reason);
  if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 50 then
    perform private.invalid_input('changes', 'list_of_1_to_50');
  end if;
  for v_item in select e from jsonb_array_elements(p_changes) as e loop
    if jsonb_typeof(v_item) <> 'object'
       or not (v_item ?& array['key', 'value', 'expected_version'])
       or exists (select 1 from jsonb_object_keys(v_item) as k where k not in ('key', 'value', 'expected_version'))
       or jsonb_typeof(v_item -> 'key') <> 'string'
       or jsonb_typeof(v_item -> 'expected_version') <> 'number'
       or (v_item ->> 'expected_version') !~ '^[0-9]{1,9}$' then
      perform private.invalid_input('changes', 'shape');
    end if;
  end loop;
  v_keys := array(select e ->> 'key' from jsonb_array_elements(p_changes) as e);
  -- Security review F1, 08 §5.9: a change to a wallet limit or an auth.* setting needs a step-up SSO within
  -- wallet.step_up_max_age (that key and the kill switches are wallet.* keys too). Checked before any value is read.
  if exists (select 1 from unnest(v_keys) as k where k like 'auth.%' or k like 'wallet.%') then
    perform private.assert_recent_sso(
      pg_catalog.make_interval(mins => (private.setting('wallet.step_up_max_age') #>> '{}')::int));
  end if;
  if (select count(distinct k) from unnest(v_keys) as k) <> cardinality(v_keys) then
    perform private.invalid_input('changes', 'duplicate_key');
  end if;
  -- The registry's pair checks read other rows: one settings lock for the whole save (the registry's own trigger takes
  -- it too), valid under READ COMMITTED only (03 §1.8).
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('isolation', pg_catalog.current_setting('transaction_isolation'))::text,
      hint = 'errors.invalid_state';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('settings', '00000000-0000-0000-0000-000000000000'::uuid));
  for v_item in select e from jsonb_array_elements(p_changes) as e order by e ->> 'key' loop
    select * into v_row from public.app_settings as s where s.key = v_item ->> 'key' for update;
    if not found then
      raise exception using errcode = 'PT404', message = 'not_found',
        detail = json_build_object('key', v_item ->> 'key')::text, hint = 'errors.not_found';
    end if;
    if not v_row.editable then
      raise exception using errcode = 'PT403', message = 'setting_not_editable',
        detail = json_build_object('key', v_row.key)::text, hint = 'errors.setting_not_editable';
    end if;
    if v_row.version <> (v_item ->> 'expected_version')::integer then
      raise exception using errcode = 'PT409', message = 'version_conflict',
        detail = json_build_object('key', v_row.key, 'version', v_row.version)::text, hint = 'errors.version_conflict';
    end if;
    perform private.validate_setting(v_row.key, v_item -> 'value');
    perform private.check_setting_rules(v_row.key, v_item -> 'value');
    -- Opus critique M1: value_matches accepts 11.0 for an integer key, and a reader that casts it with ::int then fails
    -- (22P02). An integer is stored as plain digits, at most 15 of them; so is each item of an integer list.
    -- Round 2: and inside the range of the int4 the readers cast to (2147483647); the units below get a real maximum.
    if v_row.value_schema ->> 'type' = 'integer'
       and ((v_item ->> 'value') !~ '^-?[0-9]{1,10}$' or abs((v_item ->> 'value')::numeric) > 2147483647) then
      perform private.invalid_input(v_row.key, 'integer');
    elsif v_row.value_schema ->> 'type' = 'array' and v_row.value_schema #>> '{items,type}' = 'integer'
          and exists (select 1 from jsonb_array_elements(v_item -> 'value') as e
                      where (e #>> '{}') !~ '^-?[0-9]{1,10}$' or abs((e #>> '{}')::numeric) > 2147483647) then
      perform private.invalid_input(v_row.key, 'integer');
    end if;
    if v_row.value = v_item -> 'value' then
      perform private.invalid_input(v_row.key, 'no_change');
    end if;
    update public.app_settings as s
    set value = v_item -> 'value', version = s.version + 1, updated_by = v_actor, reason = v_reason
    where s.key = v_row.key
    returning s.updated_at into v_updated_at;
    -- 08 §13.4: a diff holds no e-mail, phone number or coordinate (private.diff_ok); such a value is logged as
    -- "withheld" (the contact address, a map URL with a token) and the key and version still show who changed what.
    -- A number the log mistakes for a coordinate (three decimals) is logged as text with a decimal comma instead.
    v_old := case when private.diff_ok(v_row.value) then v_row.value
      when jsonb_typeof(v_row.value) = 'number' and private.diff_ok(to_jsonb(replace(v_row.value #>> '{}', '.', ',')))
        then to_jsonb(replace(v_row.value #>> '{}', '.', ','))
      else '"withheld"'::jsonb end;
    v_new := case when private.diff_ok(v_item -> 'value') then v_item -> 'value'
      when jsonb_typeof(v_item -> 'value') = 'number'
        and private.diff_ok(to_jsonb(replace((v_item -> 'value') #>> '{}', '.', ',')))
        then to_jsonb(replace((v_item -> 'value') #>> '{}', '.', ','))
      else '"withheld"'::jsonb end;
    perform private.audit(v_actor, 'settings.update', 'setting', v_row.key,
      jsonb_build_object('key', v_row.key, 'old', v_old, 'new', v_new, 'version', v_row.version + 1), v_reason);
    v_out := v_out || jsonb_build_object(
      'key', v_row.key, 'value', v_item -> 'value', 'version', v_row.version + 1, 'updated_at', v_updated_at);
  end loop;
  -- 06 §9.9, §11: the cross-key checks, once every key of the save is in place (the wallet and trip pairs are the
  -- registry trigger's, at commit).
  if v_keys && array['late.grace_s', 'late.full_refund_after_s']
     and (select (g.value #>> '{}')::numeric >= (f.value #>> '{}')::numeric
          from public.app_settings as g, public.app_settings as f
          where g.key = 'late.grace_s' and f.key = 'late.full_refund_after_s') then
    perform private.invalid_input('late.grace_s', 'less_than');
  end if;
  if v_keys && array['wallet.topup_presets_minor', 'wallet.max_balance_minor']
     and exists (
       select 1 from public.app_settings as p, public.app_settings as m, jsonb_array_elements(p.value) as e
       where p.key = 'wallet.topup_presets_minor' and m.key = 'wallet.max_balance_minor'
         and (e #>> '{}')::numeric > (m.value #>> '{}')::numeric) then
    perform private.invalid_input('wallet.topup_presets_minor', 'at_most');
  end if;
  return v_out;
end;
$$;
revoke all on function public.admin_update_settings(jsonb, text) from public, anon, service_role;
grant execute on function public.admin_update_settings(jsonb, text) to authenticated;
comment on function public.admin_update_settings(jsonb, text) is
  'Saves registry keys (06 §9.9, §11): admin with MFA, a 10-500 character reason shared by the save, each change {key, value, expected_version} (version_conflict, setting_not_editable, the key''s value_schema and console rule, no unchanged value), the cross-key pairs after it; whole or nothing; one new version and one settings.update audit row (old and new value) per key.';

-- Opus critique M2: four object-valued keys have only {"type":"object"} for a schema, so a save of {} would pass and a
-- reader's time-window guard would stop checking. Each stays read-only (06 §11: editable = false until its own
-- rules exist) until the part that writes its shape rules (06 §9.10: ETA windows, quiet hours, the local time window,
-- the pin distance); app.min_version has its rule in check_setting_rules. The version is not moved.
update public.app_settings
set editable = false
where key in ('eta.tod_factors', 'notify.quiet_hours', 'trip.local_time_window', 'trip.pin_distance_km');

-- Round 2 (an in-range integer such as chat.max_chars = 3000000000, or trip.publish_horizon = 100000000, makes the
-- readers that cast or multiply it fail): every integer key with a unit and no maximum gets one that keeps the readers'
-- arithmetic inside int4; the keys with no unit are held to 1,000,000 by the same update. No stored value is above them.
update public.app_settings
set value_schema = value_schema || jsonb_build_object('maximum', case value_schema ->> 'unit'
  when 'days' then 366 when 'hours' then 8760 when 'minutes' then 525600 when 'seconds' then 604800
  when 'months' then 120 when 'metres' then 100000 when 'minor' then 100000000 else 1000000 end)
where value_schema ->> 'type' = 'integer' and not value_schema ? 'maximum' and key not like 'fixture.%';

-- 08 §5.9: the step-up window (wallet.step_up_max_age, minutes) is at most an hour. The stored value is kept, or
-- lowered to the maximum; the version is not moved (a migration is not a save).
update public.app_settings
set value_schema = '{"type":"integer","unit":"minutes","minimum":1,"maximum":60}'::jsonb,
    value = to_jsonb(least((value #>> '{}')::integer, 60))
where key = 'wallet.step_up_max_age';
