-- B19, the database part (design 06 §4.2, §4.5, §5.2, §10, §17; 08 §23 P1.3): the console's staff gate.
-- private.require_staff: a live staff role in good standing (02 §5.2's has_role, read from user_roles, so a
-- revocation or a suspension takes effect at the next call) and MFA: the JWT's aal is aal2 unless the database
-- setting app.staff_mfa_required is exactly 'off'. A missing or any other value keeps MFA on (fails closed);
-- only the database owner can set it (alter database ... set), never the console.
-- admin_whoami: who the caller is, for the console's routing; any signed-in member, before MFA; it says
-- nothing about anyone else, and audits console.access_denied for a member who may not enter.
-- admin_session_start: a staff session starts (audited console.session_start).
-- admin_grant_role and admin_revoke_role gain the MFA check through require_staff (B09 left it for B19).
-- audit_catalogue is replaced whole: main's list when this lands (B33's booking.create, B36's trip.edit, B39's
-- report.create and block.system_cancel included) plus the two console actions; 46-console-staff checks that
-- every earlier entry survives unchanged.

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
    "console.session_start": {"fields": [], "reason": false}
  }'::jsonb
$$;

-- 06 §5.2: every admin_* RPC but admin_whoami starts with this. Returns the caller's id.
create function private.require_staff(p_min_role public.staff_role) returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  if v_uid is null or p_min_role is null or not private.has_role(v_uid, p_min_role) then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
  if coalesce(current_setting('app.staff_mfa_required', true), 'on') <> 'off'
     and coalesce((select auth.jwt()) ->> 'aal', 'aal1') <> 'aal2' then
    raise exception using errcode = 'PT403', message = 'mfa_required', hint = 'errors.mfa_required';
  end if;
  return v_uid;
end;
$$;
revoke all on function private.require_staff(public.staff_role) from public, anon, authenticated, service_role;

-- 06 §4.2 step 4: {user_id, display_name, roles, account_status, aal, mfa: {required, enrolled}, environment,
-- wallet_provider, flags}. roles are the rows the caller holds; the console enters only when require_staff
-- would pass, which the server checks again on every call. A member who may not enter is audited as
-- console.access_denied, at most once per 10 minutes, with the cause (not_staff, account_inactive; 06 §4.6)
-- and no other data.
create function public.admin_whoami() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_status public.account_status;
  v_name text;
  v_roles jsonb;
begin
  if v_uid is null then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
  select pp.account_status into v_status from public.profile_private as pp where pp.user_id = v_uid;
  select p.first_name || ' ' || p.last_name into v_name from public.profiles as p where p.id = v_uid;
  select coalesce(jsonb_agg(r.role order by r.role), '[]'::jsonb) into v_roles
  from public.user_roles as r where r.user_id = v_uid;
  -- At most one denied row per member per 10 minutes, so a loop of calls cannot grow the append-only trail
  -- (review round 1, finding 2).
  if not private.has_role(v_uid, 'moderator') and not exists (
    select 1 from private.audit_log as a
    where a.actor_id = v_uid and a.action = 'console.access_denied' and a.at > now() - interval '10 minutes'
  ) then
    perform private.audit(
      v_uid, 'console.access_denied', 'user', v_uid::text,
      jsonb_build_object('cause', case when v_roles = '[]'::jsonb then 'not_staff' else 'account_inactive' end));
  end if;
  return jsonb_build_object(
    'user_id', v_uid,
    'display_name', v_name,
    'roles', v_roles,
    'account_status', v_status,
    'aal', coalesce((select auth.jwt()) ->> 'aal', 'aal1'),
    'mfa', jsonb_build_object(
      'required', coalesce(current_setting('app.staff_mfa_required', true), 'on') <> 'off',
      'enrolled', exists (
        select 1 from auth.mfa_factors as f
        where f.user_id = v_uid and f.factor_type = 'totp' and f.status = 'verified')),
    'environment', private.setting('app.environment_label') #>> '{}',
    'wallet_provider', private.setting('wallet.provider') #>> '{}',
    'flags', coalesce(
      (select jsonb_object_agg(substr(s.key, char_length('features.') + 1), s.value = 'true'::jsonb order by s.key)
       from public.app_settings as s where s.key like 'features.%'),
      '{}'::jsonb));
end;
$$;
revoke all on function public.admin_whoami() from public, anon, service_role;
grant execute on function public.admin_whoami() to authenticated;
comment on function public.admin_whoami() is
  'Who the caller is, for the console''s routing (06 §4.2): any signed-in member, before MFA; about no one else. Audits console.access_denied for a member who may not enter.';

-- 06 §4.2 step 5: the staff session starts once MFA is passed.
create function public.admin_session_start() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_now constant timestamptz := now();
begin
  perform private.audit(v_actor, 'console.session_start', 'user', v_actor::text);
  return jsonb_build_object('started_at', v_now);
end;
$$;
revoke all on function public.admin_session_start() from public, anon, service_role;
grant execute on function public.admin_session_start() to authenticated;
comment on function public.admin_session_start() is
  'Starts a staff console session (06 §4.2): moderator or admin, with MFA; audited as console.session_start.';

-- 03 §4.9, 06 §5.3: unchanged but for the caller check, now private.require_staff('admin') (role and MFA).
create or replace function public.admin_grant_role(p_user_id uuid, p_role public.staff_role, p_reason text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid;
  v_reason text;
  v_status public.account_status;
  v_granted_at timestamptz;
begin
  v_actor := private.require_staff('admin'); -- 06 §5.2: a live admin role in good standing, and MFA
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

revoke all on function public.admin_grant_role(uuid, public.staff_role, text) from public, anon, service_role;
grant execute on function public.admin_grant_role(uuid, public.staff_role, text) to authenticated;
comment on function public.admin_grant_role(uuid, public.staff_role, text) is
  'Grants moderator or admin (03 §4.9, 06 §5.3): admin in good standing with MFA (private.require_staff) and a step-up SSO, a 10-500 character reason, never self, active targets only; audited as role.grant.';

create or replace function public.admin_revoke_role(p_user_id uuid, p_role public.staff_role, p_reason text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid;
  v_reason text;
  v_others int;
begin
  v_actor := private.require_staff('admin'); -- 06 §5.2: a live admin role in good standing, and MFA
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
revoke all on function public.admin_revoke_role(uuid, public.staff_role, text) from public, anon, service_role;
grant execute on function public.admin_revoke_role(uuid, public.staff_role, text) to authenticated;
comment on function public.admin_revoke_role(uuid, public.staff_role, text) is
  'Revokes moderator or admin (03 §4.9, 06 §5.3): admin in good standing with MFA (private.require_staff) and a step-up SSO, a reason, never self, never the last active admin; audited as role.revoke.';
