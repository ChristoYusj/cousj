-- B41 part 2 (06 §9.6, §10; 08 §5.9; BUILD-STEPS B41 and its carried follow-up of Mon 16 Nov 2026):
--   1. admin_list_staff: every member who holds a staff role, for the console's Staff page (C06, admin only).
--   2. admin_grant_role and admin_revoke_role read the step-up window from the setting wallet.step_up_max_age
--      (minutes) instead of a fixed 10 minutes, so B45's settings page can change it. Both bodies are B19's
--      (20261217012000), unchanged but for that one line and, in the grant, the staff.admin_granted event.
--   3. admin_grant_role tells every other admin when an admin is granted (06 §9.6, §12; the decisions-log row of
--      Fri 27 Nov 2026 made the event B41's).
-- No table or column is added, so no inventory row and no ERD change.

-- 06 §9.6: one row per staff member, in name order; the roles in the order they were granted. A row never carries
-- an e-mail, a reason, the member role or a position. The last console sign-in is the member's latest
-- console.session_start audit row; MFA enrolled is a verified TOTP factor (as admin_whoami reads it). A read: no
-- audit row (06 §10).
create function public.admin_list_staff() returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_staff('admin'); -- 06 §5.2: a live admin role in good standing, and MFA
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'user_id', s.user_id,
        'display_name', s.display_name,
        'account_status', s.account_status,
        'roles', s.roles,
        'last_sign_in_at', s.last_sign_in_at,
        'mfa_enrolled', s.mfa_enrolled
      ) order by s.display_name, s.user_id)
    from (
      select
        m.user_id,
        p.first_name || ' ' || p.last_name as display_name,
        pp.account_status,
        (select jsonb_agg(jsonb_build_object(
            'role', r.role,
            'granted_at', r.granted_at,
            'granted_by', case when g.id is null then null else
              jsonb_build_object('user_id', g.id, 'display_name', g.first_name || ' ' || g.last_name) end
          ) order by r.granted_at, r.role)
         from public.user_roles as r
         left join public.profiles as g on g.id = r.granted_by
         where r.user_id = m.user_id) as roles,
        (select max(a.at) from private.audit_log as a
         where a.entity = 'user' and a.entity_id = m.user_id::text and a.actor_id = m.user_id
           and a.action = 'console.session_start') as last_sign_in_at,
        exists (
          select 1 from auth.mfa_factors as f
          where f.user_id = m.user_id and f.factor_type = 'totp' and f.status = 'verified') as mfa_enrolled
      from (select distinct ur.user_id from public.user_roles as ur) as m
      join public.profiles as p on p.id = m.user_id
      join public.profile_private as pp on pp.user_id = m.user_id
    ) as s
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_staff() from public, anon, service_role;
grant execute on function public.admin_list_staff() to authenticated;
comment on function public.admin_list_staff() is
  'Every member who holds a staff role (06 §9.6): name, status, roles with who granted them and when, last console sign-in, MFA enrolled. Admin in good standing with MFA (private.require_staff); no e-mail; not audited (a read).';

-- 03 §4.9, 06 §5.3, 08 §5.9: B19's body; the step-up window is the setting wallet.step_up_max_age, in minutes
-- (an integer of at least 1, validated by the settings schema). An unreadable value raises, so the check fails
-- closed. Granting admin tells every other admin in good standing (staff.admin_granted; the granter and the new
-- admin are not told; ctx names the new admin by id only). The key carries the time of the grant, so a member
-- granted again after a revoke is a new event.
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
  'Grants moderator or admin (03 §4.9, 06 §5.3): admin in good standing with MFA (private.require_staff) and a step-up SSO within wallet.step_up_max_age, a 10-500 character reason, never self, active targets only; audited as role.grant; granting admin notifies every other admin (staff.admin_granted).';

-- 03 §4.9, 06 §5.3, 08 §5.9: B19's body; the step-up window is the setting wallet.step_up_max_age, as above.
create or replace function public.admin_revoke_role(p_user_id uuid, p_role public.staff_role, p_reason text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid;
  v_reason text;
  v_others int;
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
  'Revokes moderator or admin (03 §4.9, 06 §5.3): admin in good standing with MFA (private.require_staff) and a step-up SSO within wallet.step_up_max_age, a reason, never self, never the last active admin; audited as role.revoke.';
