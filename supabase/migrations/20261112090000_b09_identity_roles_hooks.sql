-- B09, P1-DB-2 (design 02 §13.3): the identity tables (02 §6.1: faculties, profiles, profile_private,
-- private.identity_links, private.session_sso, user_roles), the standing and role helpers (02 §5.2), the
-- ride context with its "self" branch only (02 §5.3; BUILD-STEPS §0: B31, B33 and B35 add the others),
-- the step-up check (08 §5.9), the ban hash (08 §13.3), the two auth hooks (08 §5.5), the role RPCs
-- (03 §4.9, 06 §5.3) and the bootstrap (06 §5.7). private.audit() now reads user_roles for the actor kind
-- (B03c). Left for later steps, because they name tables that do not exist yet (BUILD-STEPS §0): hook rule
-- B8 (private.banned_subjects, B40), faculties.campus_id and profiles.home_campus_id (campuses, B11), the
-- MFA check of private.require_staff (B19) and the staff.admin_granted notification (private.emit, B13).

-- 02 §6.1.9: the controlled faculty list behind the optional profiles.faculty_code.
create table public.faculties (
  code text primary key check (code ~ '^[A-Z0-9_]{2,16}$'),
  name text not null check (private.is_clean_text(name, 120)),
  kind public.faculty_kind not null,
  active boolean not null default true,
  sort smallint not null default 0
);
alter table public.faculties enable row level security;
create policy faculties_select on public.faculties for select to authenticated using (true);
grant select on public.faculties to authenticated;

-- 02 §6.1.1: the member card. badge is console-only and never granted (S0-19, S0-37).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null check (private.is_clean_text(first_name, 60)),
  last_name text not null check (private.is_clean_text(last_name, 60)),
  faculty_code text references public.faculties (code) on delete restrict,
  badge public.member_badge,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
grant select (id, first_name, last_name, faculty_code, is_demo) on public.profiles to authenticated;

-- 02 §6.1.2: the member's own account state and preferences.
create table public.profile_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  account_status public.account_status not null default 'active',
  suspended_until timestamptz,
  status_changed_at timestamptz not null default now(),
  badge_source public.badge_source,
  onboarded_at timestamptz,
  locale text not null default 'en' check (locale in ('en', 'fr', 'ar')),
  accept_invites boolean not null default true,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_private_suspension_chk check ((account_status = 'suspended') = (suspended_until is not null))
);
create index profile_private_status_idx on public.profile_private (account_status) where account_status <> 'active';
alter table public.profile_private enable row level security;
create policy profile_private_select on public.profile_private for select to authenticated using (
  user_id = (select auth.uid()));
create trigger profile_private_touch before update on public.profile_private
  for each row execute function private.touch_updated_at();
grant select (user_id, account_status, suspended_until, status_changed_at, onboarded_at, locale, accept_invites,
  deletion_requested_at, created_at, updated_at) on public.profile_private to authenticated;

-- 02 §6.1.3: the IdP link, keyed on tid + oid (never the e-mail or the UPN).
create table private.identity_links (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  provider text not null check (provider in ('azure', 'keycloak')),
  issuer text not null,
  tid uuid not null,
  oid uuid not null,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+$'),
  email_domain text not null generated always as (lower(split_part(email, '@', 2))) stored,
  first_seen_at timestamptz not null default now(),
  last_sso_at timestamptz not null default now(),
  constraint identity_links_tid_oid_key unique (tid, oid)
);
alter table private.identity_links enable row level security; -- no policy, no grant
revoke all on private.identity_links from public, anon, authenticated, service_role;

-- 02 §6.1.4: the real SSO behind each session, for step-up (08 §5.9).
create table private.session_sso (
  session_id uuid primary key, -- = auth.sessions.id; the cleanup job joins auth.sessions
  user_id uuid not null references public.profiles (id) on delete cascade,
  sso_at timestamptz not null
);
create index session_sso_user_idx on private.session_sso (user_id);
alter table private.session_sso enable row level security; -- no policy, no grant
revoke all on private.session_sso from public, anon, authenticated, service_role;

-- 02 §6.1.6: the only extra powers; admin implies moderator.
create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.staff_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  reason text not null check (private.is_clean_text(reason, 500)),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;
create policy user_roles_select on public.user_roles for select to authenticated using (
  user_id = (select auth.uid()));
grant select (user_id, role, granted_at) on public.user_roles to authenticated;

-- B03b left this foreign key for P1-DB-2.
alter table public.app_settings
  add constraint app_settings_updated_by_fkey foreign key (updated_by) references public.profiles (id) on delete set null;

-- 02 §5.2: may the member act socially? (onboarded, and active or past the end of a suspension)
create function private.is_active_member(p_uid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profile_private as pp
    where pp.user_id = p_uid
      and pp.onboarded_at is not null
      and (pp.account_status = 'active'
           or (pp.account_status = 'suspended' and pp.suspended_until <= now())))
$$;

-- 02 §5.2, 03 §1.2: the live role lookup; admin implies moderator; only while the member is active.
create function private.has_role(p_uid uuid, p_role public.staff_role) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_active_member(p_uid)
     and exists (select 1 from public.user_roles as ur
                 where ur.user_id = p_uid and (ur.role = p_role or ur.role = 'admin'))
$$;

-- 02 §5.3: the "no directory" rule. B09 ships the "self" branch only (BUILD-STEPS §0).
create function private.in_ride_context(p_viewer uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(p_subject = p_viewer, false)
$$;

create function private.rls_in_ride_context(p_subject uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.in_ride_context((select auth.uid()), p_subject)
$$;

create policy profiles_select on public.profiles for select to authenticated using (
  id = (select auth.uid()) or private.rls_in_ride_context(id));

-- 08 §5.9: the one step-up check. It reads the SSO time of the caller's own session.
create function private.assert_recent_sso(p_max interval) returns void
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_session text := (select auth.jwt()) ->> 'session_id';
  v_sso timestamptz;
begin
  if v_session ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select s.sso_at into v_sso from private.session_sso as s
    where s.session_id = v_session::uuid and s.user_id = (select auth.uid());
  end if;
  if v_sso is null or now() - v_sso > p_max then
    raise exception using
      errcode = 'PT401',
      message = 'reauth_required',
      hint = 'errors.reauth_required';
  end if;
end;
$$;

-- 02 §6.1.11, 08 §13.3: HMAC-SHA256(ban_hash_key, tid ':' oid), the key in Supabase Vault. Fails closed.
create function private.subject_hash(p_tid uuid, p_oid uuid) returns bytea
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_key text;
begin
  select s.decrypted_secret into v_key from vault.decrypted_secrets as s where s.name = 'ban_hash_key';
  if v_key is null or v_key = '' then
    raise exception using errcode = 'PT500', message = 'ban_hash_key_missing';
  end if;
  return extensions.hmac(p_tid::text || ':' || p_oid::text, v_key, 'sha256');
end;
$$;

-- 08 §5.5: is a value on one of the comma-separated allow-lists the deploy script sets as a database
-- setting (02 §1.1)? A missing or empty list allows nothing.
create function private.auth_allowed(p_setting text, p_value text) returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(
    lower(btrim(p_value)) = any (
      select lower(btrim(x)) from unnest(string_to_array(current_setting(p_setting, true), ',')) as x
      where btrim(x) <> ''),
    false)
$$;

-- 08 §5.5 B3 to B5 (and C2): the tenant, the object id and the member account, from the claims the
-- provider wrote at custom_claims.
create function private.claims_eligible(p_claims jsonb) returns boolean
language sql stable set search_path = ''
as $$
  select jsonb_typeof(p_claims) = 'object'
     and private.auth_allowed('app.auth_allowed_tids', p_claims ->> 'tid')
     and coalesce(p_claims ->> 'oid' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', false)
     and coalesce(p_claims -> 'acct' in ('0'::jsonb, '"0"'::jsonb), false)
$$;

-- 08 §5.5: the Before User Created hook, rules B1 to B9 in order; the first failure wins and every refusal
-- is the same 403 not_eligible. GoTrue sends the user before it exists: the claims are the provider's,
-- copied into user.user_metadata, and user.identities is still empty (B09 record, from a real sign-in), so
-- B2 refuses more than one identity and C1 checks "exactly one" on every token. B8 (an active ban)
-- arrives with private.banned_subjects in B40. A refusal is logged with its rule and the provider only.
create function private.hook_before_user_created(event jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user constant jsonb := event -> 'user';
  v_claims constant jsonb := v_user -> 'user_metadata' -> 'custom_claims';
  v_provider constant text := v_user -> 'app_metadata' ->> 'provider';
  v_rule text;
begin
  v_rule := case
    when jsonb_typeof(v_user) is distinct from 'object' then 'B0'
    when not private.auth_allowed('app.auth_allowed_providers', v_provider) then 'B1'
    when coalesce(jsonb_array_length(case when jsonb_typeof(v_user -> 'identities') = 'array' then v_user -> 'identities' end), 0) > 1
      or (v_user ? 'identities' and jsonb_typeof(v_user -> 'identities') <> 'array') then 'B2'
    when not private.auth_allowed('app.auth_allowed_tids', v_claims ->> 'tid') then 'B3'
    when not coalesce(v_claims ->> 'oid' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', false) then 'B4'
    when not coalesce(v_claims -> 'acct' in ('0'::jsonb, '"0"'::jsonb), false) then 'B5'
    when not private.auth_allowed('app.auth_allowed_email_domains', substring(v_user ->> 'email' from '@([^@]*)$')) then 'B6'
    when (v_claims -> 'xms_edov') is distinct from 'true'::jsonb then 'B7'
    when exists (select 1 from private.identity_links as l
                 where l.tid = (v_claims ->> 'tid')::uuid and l.oid = (v_claims ->> 'oid')::uuid) then 'B9'
  end;
  if v_rule is null then
    return '{}'::jsonb;
  end if;
  raise log 'cousj.auth.refused hook=before_user_created rule=% provider=%', v_rule, coalesce(v_provider, '-');
  return '{"error": {"http_code": 403, "message": "not_eligible"}}'::jsonb;
exception when others then
  raise log 'cousj.auth.refused hook=before_user_created rule=error sqlstate=%', sqlstate;
  return '{"error": {"http_code": 403, "message": "not_eligible"}}'::jsonb;
end;
$$;

-- 02 §6.1.1: a name from the IdP, cleaned so a sign-in never fails on it (control characters out, at
-- most 60 characters); null when nothing is left.
create function private.clean_name(p_name text) returns text
language sql immutable set search_path = ''
as $$
  select nullif(btrim(left(btrim(regexp_replace(p_name, '[\x01-\x1F\x7F-\x9F]+', ' ', 'g')), 60)), '')
$$;

-- 08 §5.5: the Custom Access Token hook, on every token (refreshes included): C1 one identity of an allowed
-- provider; C2 its tenant, object id and member account again; C3 the first-login provisioning (after B6
-- and B7 again), or the stored link must match; C5 the 30-day session; C6 no token while the account is
-- being deleted; C4 the SSO time of a real sign-in; C7 the claims app_status and app_priv (UI only: RLS and
-- RPCs read user_roles live). Everything is read from auth.identities, never from user_metadata. Fails
-- closed: any error is a refusal, and the provisioning is rolled back with it.
create function private.hook_custom_access_token(event jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  c_refused constant jsonb := '{"error": {"http_code": 403, "message": "not_eligible"}}'::jsonb;
  v_uid uuid;
  v_claims jsonb := event -> 'claims';
  v_session uuid;
  v_count int;
  v_provider text;
  v_data jsonb;
  v_cc jsonb;
  v_link private.identity_links;
  v_status public.account_status;
  v_created timestamptz;
  v_name text;
  v_first text;
  v_last text;
  v_badge public.member_badge;
  v_source public.badge_source;
  v_priv jsonb;
begin
  v_uid := (event ->> 'user_id')::uuid;
  v_session := (v_claims ->> 'session_id')::uuid;
  -- C1
  select count(*)::int into v_count from auth.identities as i where i.user_id = v_uid;
  if v_count <> 1 then
    raise log 'cousj.auth.refused hook=custom_access_token rule=C1';
    return c_refused;
  end if;
  select i.provider, i.identity_data into v_provider, v_data from auth.identities as i where i.user_id = v_uid;
  if not private.auth_allowed('app.auth_allowed_providers', v_provider) then
    raise log 'cousj.auth.refused hook=custom_access_token rule=C1 provider=%', v_provider;
    return c_refused;
  end if;
  -- C2
  v_cc := v_data -> 'custom_claims';
  if not private.claims_eligible(v_cc) then
    raise log 'cousj.auth.refused hook=custom_access_token rule=C2 provider=%', v_provider;
    return c_refused;
  end if;
  -- C3
  select * into v_link from private.identity_links as l where l.user_id = v_uid;
  if not found then
    -- B6 and B7 again at the first provisioning: an account created before the Before User Created hook
    -- existed (the B08a review R2-2) never passed them (08 §5.5 C3, amended by B09).
    if not private.auth_allowed('app.auth_allowed_email_domains', substring(v_data ->> 'email' from '@([^@]*)$')) then
      raise log 'cousj.auth.refused hook=custom_access_token rule=C3/B6 provider=%', v_provider;
      return c_refused;
    end if;
    if (v_cc -> 'xms_edov') is distinct from 'true'::jsonb then
      raise log 'cousj.auth.refused hook=custom_access_token rule=C3/B7 provider=%', v_provider;
      return c_refused;
    end if;
    v_name := private.clean_name(coalesce(v_data ->> 'name', v_data ->> 'full_name'));
    v_first := coalesce(private.clean_name(coalesce(v_data ->> 'given_name', v_cc ->> 'given_name')),
      private.clean_name(split_part(v_name, ' ', 1)), '.');
    v_last := coalesce(private.clean_name(coalesce(v_data ->> 'family_name', v_cc ->> 'family_name')),
      private.clean_name(substr(v_name, char_length(split_part(v_name, ' ', 1)) + 2)), '.');
    -- 08 §5.2: the member role, kept for console totals only: the IdP's app role, else the e-mail domain
    -- of the students (net.usj.edu.lb, and its demo mirror net.demo.usj.test, 01 §8.1), else unknown.
    select r.value::public.member_badge into v_badge
    from jsonb_array_elements_text(case when jsonb_typeof(v_cc -> 'roles') = 'array' then v_cc -> 'roles' else '[]' end)
      with ordinality as r (value, n)
    where r.value in ('student', 'teacher', 'psg')
    order by r.n
    limit 1;
    if v_badge is not null then
      v_source := 'idp_role';
    elsif lower(split_part(v_data ->> 'email', '@', 2)) in ('net.usj.edu.lb', 'net.demo.usj.test') then
      v_badge := 'student';
      v_source := 'email_domain';
    end if;
    insert into public.profiles (id, first_name, last_name, badge) values (v_uid, v_first, v_last, v_badge);
    insert into public.profile_private (user_id, badge_source) values (v_uid, v_source);
    insert into private.identity_links (user_id, provider, issuer, tid, oid, email)
    values (v_uid, v_provider, coalesce(v_data ->> 'iss', ''), (v_cc ->> 'tid')::uuid, (v_cc ->> 'oid')::uuid,
      v_data ->> 'email');
  elsif v_link.provider is distinct from v_provider
     or v_link.tid is distinct from (v_cc ->> 'tid')::uuid
     or v_link.oid is distinct from (v_cc ->> 'oid')::uuid then
    raise log 'cousj.auth.refused hook=custom_access_token rule=C3 provider=%', v_provider;
    return c_refused;
  end if;
  -- C5
  select s.created_at into v_created from auth.sessions as s where s.id = v_session and s.user_id = v_uid;
  if v_created is null or now() - v_created > interval '30 days' then
    return '{"error": {"http_code": 401, "message": "reauth_required"}}'::jsonb;
  end if;
  -- C6
  select pp.account_status into v_status from public.profile_private as pp where pp.user_id = v_uid;
  if v_status is null or v_status = 'deleting' then
    return '{"error": {"http_code": 403, "message": "account_inactive"}}'::jsonb;
  end if;
  -- C4: an allow-list. Only an IdP sign-in ('oauth', what GoTrue sends for the app's PKCE sign-in) is an
  -- SSO for step-up (08 §5.9); an MFA verify, a refresh or an event without a method sets no SSO time.
  if (event ->> 'authentication_method') = 'oauth' then
    update private.identity_links set last_sso_at = now() where user_id = v_uid;
    insert into private.session_sso (session_id, user_id, sso_at) values (v_session, v_uid, now())
    on conflict (session_id) do update set sso_at = excluded.sso_at where private.session_sso.user_id = excluded.user_id;
  end if;
  -- C7
  select coalesce(jsonb_agg(ur.role::text order by ur.role), '[]') into v_priv
  from public.user_roles as ur where ur.user_id = v_uid and v_status = 'active';
  return jsonb_build_object('claims', v_claims || jsonb_build_object('app_status', v_status::text, 'app_priv', v_priv));
exception when others then
  raise log 'cousj.auth.refused hook=custom_access_token rule=error sqlstate=%', sqlstate;
  return c_refused;
end;
$$;

-- 08 §5.5: GoTrue runs the hooks as supabase_auth_admin, which may reach the schema and the two hooks only.
grant usage on schema private to supabase_auth_admin;
revoke all on function private.hook_before_user_created(jsonb) from public, anon, authenticated, service_role;
revoke all on function private.hook_custom_access_token(jsonb) from public, anon, authenticated, service_role;
grant execute on function private.hook_before_user_created(jsonb) to supabase_auth_admin;
grant execute on function private.hook_custom_access_token(jsonb) to supabase_auth_admin;

-- 03 §1.7: the actor kind is read from user_roles now (B03c wrote member for every actor until B09).
create or replace function private.audit(
  p_actor uuid,
  p_action text,
  p_entity text,
  p_entity_id text,
  p_diff jsonb default '{}',
  p_reason text default null
) returns bigint
language plpgsql set search_path = ''
as $$
declare
  v_entry constant jsonb := private.audit_catalogue() -> p_action;
  v_headers constant text := current_setting('request.headers', true);
  v_request_id text;
  v_key text;
  v_id bigint;
begin
  if v_entry is null then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'action', 'rule', 'catalogue')::text,
      hint = 'errors.invalid_input';
  end if;
  if coalesce((v_entry ->> 'reason')::boolean, false) and coalesce(p_reason, '') !~ '[^[:space:]]' then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'reason', 'rule', 'required')::text,
      hint = 'errors.invalid_input';
  end if;
  if p_diff is not null and jsonb_typeof(p_diff) <> 'object' then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'diff', 'rule', 'object')::text,
      hint = 'errors.invalid_input';
  end if;
  for v_key in select jsonb_object_keys(coalesce(p_diff, '{}')) loop
    if not coalesce((v_entry -> 'fields') ? v_key, false) then
      raise exception using
        errcode = 'PT400',
        message = 'invalid_input',
        detail = json_build_object('field', 'diff', 'rule', 'catalogue', 'key', v_key)::text,
        hint = 'errors.invalid_input';
    end if;
  end loop;
  begin
    v_request_id := case when coalesce(v_headers, '') = '' then null else v_headers::json ->> 'x-request-id' end;
  exception when others then
    v_request_id := null;
  end;
  if v_request_id !~ '^[A-Za-z0-9._-]{1,64}$' or not private.no_personal_data(v_request_id) then
    v_request_id := null;
  end if;
  insert into private.audit_log (actor_id, actor_kind, action, entity, entity_id, diff, reason, request_id)
  values (
    p_actor,
    case
      when p_actor is null then 'system'
      when exists (select 1 from public.user_roles as r where r.user_id = p_actor and r.role = 'admin') then 'admin'
      when exists (select 1 from public.user_roles as r where r.user_id = p_actor and r.role = 'moderator') then 'moderator'
      else 'member'
    end::public.actor_kind,
    p_action,
    p_entity,
    p_entity_id,
    coalesce(p_diff, '{}'),
    p_reason,
    v_request_id
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- 08 §13.4, 06 §17: the whole catalogue so far (each step's migration replaces it).
create or replace function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$
  select '{
    "role.grant": {"fields": ["role"], "reason": true},
    "role.revoke": {"fields": ["role"], "reason": true},
    "role.bootstrap": {"fields": ["role"], "reason": true}
  }'::jsonb
$$;

-- 06 §5.4: a staff reason, trimmed, 10 to 500 characters, or reason_required.
create function private.require_reason(p_reason text) returns text
language plpgsql immutable set search_path = ''
as $$
declare
  v_reason constant text := btrim(p_reason);
begin
  if v_reason is null or char_length(v_reason) not between 10 and 500 or not private.is_clean_text(v_reason, 500) then
    raise exception using
      errcode = 'PT400',
      message = 'reason_required',
      hint = 'errors.reason_required';
  end if;
  return v_reason;
end;
$$;

-- 03 §4.9, 06 §5.3, §9.6: an admin grants a staff role. The caller is an active admin (02 §5.2; the MFA
-- check of private.require_staff arrives with B19), with an SSO in this session less than 10 minutes old
-- (08 §5.9, wallet.step_up_max_age; the setting row arrives with B11); a reason; never on their own
-- account; only to an active account; audited in the same transaction.
create function public.admin_grant_role(p_user_id uuid, p_role public.staff_role, p_reason text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor constant uuid := (select auth.uid());
  v_reason text;
  v_status public.account_status;
  v_granted_at timestamptz;
begin
  if v_actor is null or not private.has_role(v_actor, 'admin') then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
  perform private.assert_recent_sso(interval '10 minutes');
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
  return jsonb_build_object('user_id', p_user_id, 'role', p_role, 'granted_at', v_granted_at);
end;
$$;
revoke all on function public.admin_grant_role(uuid, public.staff_role, text) from public, anon;
grant execute on function public.admin_grant_role(uuid, public.staff_role, text) to authenticated;
comment on function public.admin_grant_role(uuid, public.staff_role, text) is
  'Grants moderator or admin (03 §4.9, 06 §5.3): admin with a step-up SSO, a 10-500 character reason, never self, active targets only; audited as role.grant.';

-- The same checks for a revoke; the role must be held; the last active admin stays (06 §5.3). The admin
-- rows are locked first, so two admins revoking each other cannot both pass the count.
create function public.admin_revoke_role(p_user_id uuid, p_role public.staff_role, p_reason text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor constant uuid := (select auth.uid());
  v_reason text;
  v_others int;
begin
  if v_actor is null or not private.has_role(v_actor, 'admin') then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
  perform private.assert_recent_sso(interval '10 minutes');
  v_reason := private.require_reason(p_reason);
  if p_role is null then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'role', 'rule', 'required')::text,
      hint = 'errors.invalid_input';
  end if;
  perform 1 from public.user_roles as r where r.role = 'admin' order by r.user_id for update;
  if not exists (select 1 from public.user_roles as r where r.user_id = p_user_id and r.role = p_role) then
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object('role', p_role, 'state', 'not_held')::text,
      hint = 'errors.invalid_state';
  end if;
  if p_role = 'admin' then
    -- An admin who can act: in good standing (02 §5.2's is_active_member, as has_role reads it).
    select count(*)::int into v_others
    from public.user_roles as r
    where r.role = 'admin' and r.user_id <> p_user_id and private.is_active_member(r.user_id);
    if v_others = 0 then
      raise exception using errcode = 'PT409', message = 'last_admin', hint = 'errors.last_admin';
    end if;
  end if;
  if p_user_id = v_actor then
    raise exception using errcode = 'PT403', message = 'self_action_forbidden', hint = 'errors.self_action_forbidden';
  end if;
  delete from public.user_roles as r where r.user_id = p_user_id and r.role = p_role;
  perform private.audit(v_actor, 'role.revoke', 'user', p_user_id::text, jsonb_build_object('role', p_role), v_reason);
  return jsonb_build_object('user_id', p_user_id, 'role', p_role);
end;
$$;
revoke all on function public.admin_revoke_role(uuid, public.staff_role, text) from public, anon;
grant execute on function public.admin_revoke_role(uuid, public.staff_role, text) to authenticated;
comment on function public.admin_revoke_role(uuid, public.staff_role, text) is
  'Revokes moderator or admin (03 §4.9, 06 §5.3): admin with a step-up SSO, a reason, never self, never the last active admin; audited as role.revoke.';

-- 06 §5.7: the first admin (and break-glass), by tenant id + object id only, never an e-mail. Run by
-- infra/scripts/bootstrap-admin.sh as the database owner on the server; no API role may call it.
create function private.bootstrap_admin(p_tid uuid, p_oid uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid;
  v_status public.account_status;
begin
  select l.user_id into v_uid from private.identity_links as l where l.tid = p_tid and l.oid = p_oid;
  if v_uid is null then
    raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
  end if;
  select pp.account_status into v_status from public.profile_private as pp where pp.user_id = v_uid for update;
  if v_status is distinct from 'active' then
    raise exception using errcode = 'PT409', message = 'target_not_active', hint = 'errors.target_not_active';
  end if;
  insert into public.user_roles (user_id, role, granted_by, reason) values (v_uid, 'admin', null, 'deployment bootstrap')
  on conflict (user_id, role) do nothing;
  if not found then
    raise exception using errcode = 'PT409', message = 'already_has_role', hint = 'errors.already_has_role';
  end if;
  perform private.audit(null, 'role.bootstrap', 'user', v_uid::text, '{"role": "admin"}', 'deployment bootstrap');
  return v_uid;
end;
$$;

revoke all on function private.is_active_member(uuid) from public, anon, authenticated, service_role;
revoke all on function private.has_role(uuid, public.staff_role) from public, anon, authenticated, service_role;
revoke all on function private.in_ride_context(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function private.rls_in_ride_context(uuid) from public, anon, service_role;
grant execute on function private.rls_in_ride_context(uuid) to authenticated;
revoke all on function private.assert_recent_sso(interval) from public, anon, authenticated, service_role;
revoke all on function private.subject_hash(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function private.auth_allowed(text, text) from public, anon, authenticated, service_role;
revoke all on function private.claims_eligible(jsonb) from public, anon, authenticated, service_role;
revoke all on function private.clean_name(text) from public, anon, authenticated, service_role;
revoke all on function private.require_reason(text) from public, anon, authenticated, service_role;
revoke all on function private.bootstrap_admin(uuid, uuid) from public, anon, authenticated, service_role;
