-- B19 follow-up (design 08 §5 and §13.1: "every admin RPC requires an SSO in the same session within 8 h",
-- private.assert_recent_sso(interval '8 hours'), called by private.require_staff). The B19 migration wrote the
-- role and MFA checks and left this third one out; every console read and write (admin_list_staff, the audit,
-- grant and revoke, the later report and user reads) goes through require_staff, so one change closes it.
-- The order is: the role (forbidden), then MFA (mfa_required), then the SSO age (reauth_required, PT401).
-- The setting app.staff_mfa_required relaxes MFA only, never the SSO age. A session with no SSO row fails
-- closed. The body is B19's, the third check added; the function keeps its owner-only rights.
create or replace function private.require_staff(p_min_role public.staff_role) returns uuid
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
  perform private.assert_recent_sso(interval '8 hours');
  return v_uid;
end;
$$;
revoke all on function private.require_staff(public.staff_role) from public, anon, authenticated, service_role;
