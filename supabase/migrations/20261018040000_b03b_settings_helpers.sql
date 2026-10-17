-- B03b, P1-DB-1 (design 02 §13.2, continued): the check helpers (02 §1.4), the trigger helpers, the
-- transition guard (02 §9), the P1 enums (02 §4), app_settings (02 §6.11.8) and get_public_config()
-- (02 DM-2, 01 §6.1 C4). B03c adds the audit log and job runs.

-- 02 §1.4: the helpers used by CHECK constraints. Immutable, in private, with an empty search_path;
-- each case expression guards a cast, so a malformed value gives false, never an error.
create function private.is_clean_text(t text, max int) returns boolean
language sql immutable parallel safe set search_path = ''
as $$
  select char_length(t) between 1 and max and t !~ '[\x01-\x09\x0B-\x1F\x7F-\x9F]'
$$;

create function private.weekdays_ok(d smallint[]) returns boolean
language sql immutable parallel safe set search_path = ''
as $$
  select cardinality(d) > 0
     and d <@ '{1,2,3,4,5,6,7}'::smallint[]
     and cardinality(d) = (select count(distinct x) from unnest(d) as x)
$$;

create function private.arrival_evidence_ok(e jsonb) returns boolean
language sql immutable parallel safe set search_path = ''
as $$
  select case when jsonb_typeof(e) <> 'object' then false else
    not exists (
      select 1 from jsonb_object_keys(e) as k
      where k not in ('dist_bucket', 'acc_bucket', 'dwell_s', 'mocked_seen', 'teleport_seen', 'live_share', 'app_version'))
    and (not e ? 'dist_bucket' or case when jsonb_typeof(e -> 'dist_bucket') = 'string'
      then e ->> 'dist_bucket' in ('le150', 'le500', 'le2000', 'gt2000', 'unknown') else false end)
    and (not e ? 'acc_bucket' or case when jsonb_typeof(e -> 'acc_bucket') = 'string'
      then e ->> 'acc_bucket' in ('le20', 'le50', 'le100', 'gt100', 'unknown') else false end)
    and (not e ? 'dwell_s' or case when jsonb_typeof(e -> 'dwell_s') = 'number' and (e ->> 'dwell_s') ~ '^[0-9]{1,3}$'
      then (e ->> 'dwell_s')::int <= 600 and (e ->> 'dwell_s')::int % 10 = 0 else false end)
    and (not e ? 'mocked_seen' or jsonb_typeof(e -> 'mocked_seen') = 'boolean')
    and (not e ? 'teleport_seen' or jsonb_typeof(e -> 'teleport_seen') = 'boolean')
    and (not e ? 'live_share' or jsonb_typeof(e -> 'live_share') = 'boolean')
    and (not e ? 'app_version' or case when jsonb_typeof(e -> 'app_version') = 'string'
      then (e ->> 'app_version') ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,4}$' else false end)
  end
$$;

create function private.params_ok(p jsonb) returns boolean
language sql immutable parallel safe set search_path = ''
as $$
  select case when jsonb_typeof(p) <> 'object' then false else
    octet_length(p::text) <= 2048
    and not exists (select 1 from jsonb_each(p) as f where jsonb_typeof(f.value) not in ('string', 'number', 'boolean'))
  end
$$;

-- unaccent is stable; this wrapper names its dictionary, so it is safe to mark immutable for indexes.
create function private.search_key(a text, b text) returns text
language sql immutable parallel safe set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, a || ' ' || b))
$$;

create function private.plate_hint(p text) returns text
language sql immutable parallel safe set search_path = ''
as $$
  select '•• ' || right(regexp_replace(p, '\s', '', 'g'), 2)
$$;

-- Trigger helpers.
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Append-only tables (02 DM-12): every update, delete or truncate raises `forbidden`, except a delete
-- by the retention job, which sets the transaction-local `cousj.retention_job = 'on'`.
create function private.forbid_update_delete() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('cousj.retention_job', true), '') = 'on' then
    return old;
  end if;
  raise exception using
    errcode = 'PT403',
    message = 'forbidden',
    detail = json_build_object('table', tg_table_schema || '.' || tg_table_name, 'operation', lower(tg_op))::text,
    hint = 'errors.forbidden';
end;
$$;

-- 02 §9: a status may change only along an edge listed for its table. The edges are a JSON object
-- {table: {from: [to, ...]}}; each table's migration replaces this function with the full list (no
-- table has edges yet). An unchanged status always passes.
create function private.check_transition(p_table text, p_from text, p_to text) returns void
language plpgsql set search_path = ''
as $$
declare
  v_edges constant jsonb := '{}'::jsonb;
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

-- 02 §4: the P1 enums.
create type public.member_badge as enum ('student', 'teacher', 'psg');
create type public.badge_source as enum ('idp_role', 'email_domain', 'self_declared', 'admin');
create type public.account_status as enum ('active', 'suspended', 'banned', 'deleting');
create type public.staff_role as enum ('moderator', 'admin');
create type public.attestation_kind as enum ('age_18_plus', 'driver_licence_insurance');
create type public.consent_purpose as enum ('charter', 'privacy_notice', 'location_pin', 'live_location', 'notifications', 'wallet_terms');
create type public.consent_action as enum ('grant', 'withdraw');
create type public.legal_document_kind as enum ('charter', 'privacy_notice', 'live_location_notice', 'wallet_terms', 'licences');
create type public.faculty_kind as enum ('faculty', 'school', 'institute', 'service');
create type public.setting_visibility as enum ('public', 'member', 'staff');
create type public.place_kind as enum ('landmark', 'highway_exit', 'meeting_point', 'campus_gate');
create type public.actor_kind as enum ('member', 'moderator', 'admin', 'system');
create type public.outbox_status as enum ('pending', 'sending', 'sent', 'failed', 'dead', 'cancelled');
create type public.push_provider as enum ('expo', 'fcm', 'apns');
create type public.device_platform as enum ('android', 'ios');

-- 02 §6.11.8: a setting's schema is a small JSON-Schema subset: type (string, number, integer, boolean,
-- object, array, null), enum (an array), minimum and maximum (numbers) and items (a schema, checked even
-- when the value has no item). Review round 1: a malformed schema is refused when it is written.
create function private.schema_ok(s jsonb) returns boolean
language plpgsql immutable set search_path = ''
as $$
begin
  if jsonb_typeof(s) is distinct from 'object' then
    return false;
  end if;
  if s ? 'type' and not (jsonb_typeof(s -> 'type') = 'string'
      and s ->> 'type' in ('string', 'number', 'integer', 'boolean', 'object', 'array', 'null')) then
    return false;
  end if;
  if s ? 'enum' and jsonb_typeof(s -> 'enum') <> 'array' then
    return false;
  end if;
  if s ? 'minimum' and jsonb_typeof(s -> 'minimum') <> 'number' then
    return false;
  end if;
  if s ? 'maximum' and jsonb_typeof(s -> 'maximum') <> 'number' then
    return false;
  end if;
  if s ? 'items' and not private.schema_ok(s -> 'items') then
    return false;
  end if;
  return true;
end;
$$;

-- Whether a setting's value matches its schema (above).
create function private.value_matches(v jsonb, s jsonb) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  v_type constant text := jsonb_typeof(v);
  v_item jsonb;
begin
  -- A SQL NULL never matches (the JSON value null is 'null'::jsonb); nor does a malformed schema.
  if v is null or not private.schema_ok(s) then
    return false;
  end if;
  if s ? 'type' then
    if s ->> 'type' = 'integer' then
      if v_type <> 'number' then
        return false;
      end if;
      if (v #>> '{}')::numeric <> trunc((v #>> '{}')::numeric) then
        return false;
      end if;
    elsif v_type is distinct from s ->> 'type' then
      return false;
    end if;
  end if;
  if s ? 'enum' then
    if jsonb_typeof(s -> 'enum') <> 'array' then
      return false;
    end if;
    if not exists (select 1 from jsonb_array_elements(s -> 'enum') as e where e = v) then
      return false;
    end if;
  end if;
  if s ? 'minimum' or s ? 'maximum' then
    if v_type <> 'number' then
      return false;
    end if;
    if s ? 'minimum' and (v #>> '{}')::numeric < (s ->> 'minimum')::numeric then
      return false;
    end if;
    if s ? 'maximum' and (v #>> '{}')::numeric > (s ->> 'maximum')::numeric then
      return false;
    end if;
  end if;
  if s ? 'items' then
    if v_type <> 'array' then
      return false;
    end if;
    for v_item in select jsonb_array_elements(v) loop
      if not private.value_matches(v_item, s -> 'items') then
        return false;
      end if;
    end loop;
  end if;
  return true;
end;
$$;

create table public.app_settings (
  key text primary key check (key ~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$'),
  value jsonb not null,
  value_schema jsonb not null,
  visibility public.setting_visibility not null default 'staff',
  editable boolean not null default true,
  setting_group text not null,
  phase text not null check (phase ~ '^(P1|Core|X[1-7])$'),
  description_key text not null,
  version integer not null default 1,
  updated_by uuid, -- its foreign key to profiles(id) (on delete set null) arrives with profiles, P1-DB-2
  reason text,
  updated_at timestamptz not null default now(),
  constraint app_settings_value_matches check (private.value_matches(value, value_schema))
);

alter table public.app_settings enable row level security;
create policy app_settings_select on public.app_settings for select to authenticated using (
  visibility in ('public', 'member'));
grant select (key, value, value_schema, visibility, editable, setting_group, phase, description_key, version, updated_at)
  on public.app_settings to authenticated;
create trigger app_settings_touch before update on public.app_settings
  for each row execute function private.touch_updated_at();

-- For the RPCs that change a setting (admin_update_settings, 06): refuses an unknown key or a value
-- outside its schema with the 03 §1.3 codes.
create function private.validate_setting(p_key text, p_value jsonb) returns void
language plpgsql stable set search_path = ''
as $$
declare
  v_schema jsonb;
begin
  select s.value_schema into v_schema from public.app_settings as s where s.key = p_key;
  if not found then
    raise exception using
      errcode = 'PT404',
      message = 'not_found',
      detail = json_build_object('key', p_key)::text,
      hint = 'errors.not_found';
  end if;
  if not private.value_matches(p_value, v_schema) then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'value', 'rule', 'value_schema', 'key', p_key)::text,
      hint = 'errors.invalid_input';
  end if;
end;
$$;

-- The public rows (02 §6.11.8; 01 §6.1 C4; 06 §9.10). Neutral defaults: each environment's deploy
-- script sets its own values, and B14 sets the map URLs.
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key) values
  ('auth.provider', '"keycloak"', '{"type":"string","enum":["keycloak","azure"]}', 'public', true, 'public_config', 'P1', 'settings.auth.provider.help'),
  ('app.min_version', '{"android":"0.0.0","ios":"0.0.0"}', '{"type":"object"}', 'public', true, 'public_config', 'P1', 'settings.app.min_version.help'),
  ('app.maintenance', 'false', '{"type":"boolean"}', 'public', true, 'public_config', 'P1', 'settings.app.maintenance.help'),
  ('app.environment_label', '""', '{"type":"string"}', 'public', true, 'public_config', 'P1', 'settings.app.environment_label.help'),
  ('wallet.provider', '"mock"', '{"type":"string","enum":["mock"]}', 'public', false, 'system', 'X6', 'settings.wallet.provider.help'),
  ('map.tiles_source', '"self"', '{"type":"string","enum":["self","openfreemap"]}', 'public', true, 'public_config', 'P1', 'settings.map.tiles_source.help'),
  ('map.tiles_url', '""', '{"type":"string"}', 'public', true, 'public_config', 'P1', 'settings.map.tiles_url.help'),
  ('map.glyphs_url', '""', '{"type":"string"}', 'public', true, 'public_config', 'P1', 'settings.map.glyphs_url.help'),
  ('map.sprite_url', '""', '{"type":"string"}', 'public', true, 'public_config', 'P1', 'settings.map.sprite_url.help'),
  ('support.contact_email', '""', '{"type":"string"}', 'public', true, 'support', 'P1', 'settings.support.contact_email.help');

-- 02 DM-2: the only function anon may execute. It returns {key: value} for the public rows.
create function public.get_public_config() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_object_agg(s.key, s.value), '{}'::jsonb)
  from public.app_settings as s
  where s.visibility = 'public'
$$;
revoke all on function public.get_public_config() from public, anon;
grant execute on function public.get_public_config() to anon, authenticated;
comment on function public.get_public_config() is
  'The public runtime config (design 01 §6.1 C4): {key: value} for every app_settings row with visibility public. The only function anon may execute (02 DM-2, T-GRANT-1).';
