-- B40 review finding M1 (design 06 §2 R-11, §5.3): a moderator can no longer take or dismiss a report whose target holds a
-- staff role (any row of user_roles, so a suspended moderator counts); an admin still can. A forbidden answer comes after
-- the party checks (self_action_forbidden, involved_party) and before the state is read. Escalating stays open to the
-- moderator, so their path is "escalate to an admin"; releasing a report they hold stays open too. Both functions are
-- re-created from their current definitions (20261218100000) with that one check added; grants and signatures are unchanged.

create or replace function public.admin_assign_report(p_report_id uuid, p_assignee uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_admin constant boolean := private.has_role(v_actor, 'admin');
  v_report public.reports;
  v_to public.report_status;
  v_allowed text[];
begin
  select r.* into v_report from public.reports as r where r.id = p_report_id for update;
  if not found then
    perform private.not_found('report_id');
  end if;
  perform private.refuse_report_party(v_actor, v_report.reporter_id, v_report.target_user_id, v_report.trip_id);

  if p_assignee is null then -- release
    v_allowed := array['in_review'];
    if v_report.status::text <> all (v_allowed) then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v_report.status, 'allowed', v_allowed)::text, hint = 'errors.invalid_state';
    end if;
    if not v_admin and v_report.assigned_to is distinct from v_actor then
      raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
    end if;
    v_to := 'open';
  else -- take, or assign (admin)
    if p_assignee <> v_actor and not v_admin then
      raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
    end if;
    -- 06 R-11: a moderator takes no report about a staff member (any role row, whatever the member's standing); an
    -- admin decides it. A release stays open to the moderator who holds one.
    if not v_admin and exists (select 1 from public.user_roles as ur where ur.user_id = v_report.target_user_id) then
      raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
    end if;
    v_allowed := case when v_admin then array['open', 'in_review', 'escalated'] else array['open'] end;
    if v_report.status::text <> all (v_allowed) then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v_report.status, 'allowed', v_allowed)::text, hint = 'errors.invalid_state';
    end if;
    -- The assignee is an active staff member (a moderator or an admin in good standing) and no party to the report.
    if not private.has_role(p_assignee, 'moderator') then
      perform private.invalid_input('assignee', 'staff');
    end if;
    perform private.refuse_report_party(p_assignee, v_report.reporter_id, v_report.target_user_id, v_report.trip_id);
    v_to := case when v_report.status = 'open' then 'in_review' else v_report.status end;
  end if;

  update public.reports as r set status = v_to, assigned_to = p_assignee where r.id = v_report.id;
  perform private.audit(v_actor, 'report.assign', 'report', v_report.id::text,
    jsonb_build_object('status', jsonb_build_array(v_report.status, v_to),
      'assigned_to', jsonb_build_array(v_report.assigned_to, p_assignee)));
  return private.report_action_dto(v_report.id);
end;
$$;

-- The same grants as before (create or replace keeps them); stated again so the migration stands on its own.
revoke all on function public.admin_assign_report(uuid, uuid) from public, anon, service_role;
grant execute on function public.admin_assign_report(uuid, uuid) to authenticated;
comment on function public.admin_assign_report(uuid, uuid) is
  'Takes, assigns or releases a report (06 §9.3): moderator or admin with MFA; a moderator takes an open report (not one about a staff member) or releases their own, an admin assigns anyone who is staff; never the report''s target or another party; audited report.assign.';

create or replace function public.admin_dismiss_report(p_report_id uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_reason constant text := private.require_reason(p_reason);
  v_now constant timestamptz := now();
  v_report public.reports;
  v_audit bigint;
  v_claims text;
begin
  select r.* into v_report from public.reports as r where r.id = p_report_id for update;
  if not found then
    perform private.not_found('report_id');
  end if;
  perform private.refuse_report_party(v_actor, v_report.reporter_id, v_report.target_user_id, v_report.trip_id);
  -- 06 R-11: a moderator does not decide a report about a staff member (any role row, whatever the member's standing);
  -- an admin does. The moderator's way out is to escalate it. Before the state is read, so an open report says the same.
  if exists (select 1 from public.user_roles as ur where ur.user_id = v_report.target_user_id)
     and not private.has_role(v_actor, 'admin') then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
  if v_report.status not in ('in_review', 'escalated') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v_report.status, 'allowed', array['in_review', 'escalated'])::text,
      hint = 'errors.invalid_state';
  end if;
  if v_report.status = 'escalated' and not private.has_role(v_actor, 'admin') then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;

  update public.reports as r set status = 'dismissed', closed_by = v_actor, closed_at = v_now, resolution_reason = v_reason
  where r.id = v_report.id;
  v_audit := private.audit(v_actor, 'report.dismiss', 'report', v_report.id::text,
    jsonb_build_object('status', jsonb_build_array(v_report.status, 'dismissed')), v_reason);
  if v_report.reporter_id is not null then
    -- private.emit skips a recipient who blocked the acting member and staff are members: the outcome is sent as the
    -- system's (no acting member), so a block on the moderator never hides it. The claims come back right after.
    v_claims := current_setting('request.jwt.claims', true);
    perform pg_catalog.set_config('request.jwt.claims', '', true);
    perform private.emit('report.closed', v_report.reporter_id, jsonb_build_object('report_id', v_report.id),
      'report.closed:' || v_report.id::text || ':' || v_audit::text);
    perform pg_catalog.set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  end if;
  return private.report_action_dto(v_report.id);
end;
$$;

-- The same grants as before (create or replace keeps them); stated again so the migration stands on its own.
revoke all on function public.admin_dismiss_report(uuid, text) from public, anon, service_role;
grant execute on function public.admin_dismiss_report(uuid, text) to authenticated;
comment on function public.admin_dismiss_report(uuid, text) is
  'Dismisses a report (06 §9.3): moderator or admin with MFA, a reason of 10 to 500 characters, an escalated report or one about a staff member only by an admin, never the report''s target or another party; the reporter is told report.closed; audited report.dismiss.';
