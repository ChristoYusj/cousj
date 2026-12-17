-- B40 part 2, second half (06 §9.3, §12): public.admin_escalate_report and public.admin_reopen_report. The first half
-- (20261218100000) holds the audit catalogue (all four report.* actions), private.refuse_report_party and
-- private.report_action_dto; nothing of them is created again here.

-- 06 §9.3, §12 Escalate: in_review to escalated, with a reason; every admin who is no party gets staff.report_escalated
-- (not the actor, who knows). 06 keeps the report in_review with an escalated_at flag; 02's report_status has the state
-- escalated, which part 1b's queue already filters on, so it is the state (decisions log).
create function public.admin_escalate_report(p_report_id uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_reason constant text := private.require_reason(p_reason);
  v_report public.reports;
  v_admin uuid;
  v_audit bigint;
  v_claims text;
begin
  select r.* into v_report from public.reports as r where r.id = p_report_id for update;
  if not found then
    perform private.not_found('report_id');
  end if;
  perform private.refuse_report_party(v_actor, v_report.reporter_id, v_report.target_user_id, v_report.trip_id);
  if v_report.status <> 'in_review' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v_report.status, 'allowed', array['in_review'])::text, hint = 'errors.invalid_state';
  end if;

  update public.reports as r set status = 'escalated' where r.id = v_report.id;
  v_audit := private.audit(v_actor, 'report.escalate', 'report', v_report.id::text,
    jsonb_build_object('status', jsonb_build_array('in_review', 'escalated')), v_reason);
  -- As the system's own notice (see admin_dismiss_report): a block between an admin and the moderator never hides it.
  v_claims := current_setting('request.jwt.claims', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  for v_admin in
    select distinct ur.user_id from public.user_roles as ur
    where ur.role = 'admin' and ur.user_id <> v_actor and private.has_role(ur.user_id, 'admin')
      and not private.is_report_party(ur.user_id, v_report.reporter_id, v_report.target_user_id, v_report.trip_id)
    order by ur.user_id
  loop
    perform private.emit('staff.report_escalated', v_admin, jsonb_build_object('report_id', v_report.id),
      'staff.report_escalated:' || v_report.id::text || ':' || v_audit::text || ':' || v_admin::text);
  end loop;
  perform pg_catalog.set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  return private.report_action_dto(v_report.id);
end;
$$;
revoke all on function public.admin_escalate_report(uuid, text) from public, anon, service_role;
grant execute on function public.admin_escalate_report(uuid, text) to authenticated;
comment on function public.admin_escalate_report(uuid, text) is
  'Escalates an in_review report to the admins (06 §9.3, §12): moderator or admin with MFA, a reason of 10 to 500 characters, never the report''s target or another party; every admin who is no party gets staff.report_escalated; audited report.escalate.';

-- 06 §9.3 Reopen: an admin brings an actioned or dismissed report back, with a reason: to in_review, or to escalated
-- when it was escalated before it closed ("from then only an admin decides", 06 §9.3; Opus critique, round 1: a
-- reopened escalated case must not fall back to any moderator). Whether it was ever escalated is read from the trail
-- (a report.escalate row): no RPC takes a report out of escalated except to close it, and a reopen returns it there,
-- so once escalated it stays an admin's. The closing is cleared (the earlier decision stays in its audit row); the
-- assignee is kept. The legal hold is not touched.
create function public.admin_reopen_report(p_report_id uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('admin');
  v_reason constant text := private.require_reason(p_reason);
  v_report public.reports;
  v_to public.report_status;
begin
  select r.* into v_report from public.reports as r where r.id = p_report_id for update;
  if not found then
    perform private.not_found('report_id');
  end if;
  perform private.refuse_report_party(v_actor, v_report.reporter_id, v_report.target_user_id, v_report.trip_id);
  if v_report.status not in ('actioned', 'dismissed') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v_report.status, 'allowed', array['actioned', 'dismissed'])::text,
      hint = 'errors.invalid_state';
  end if;

  v_to := case when exists (select 1 from private.audit_log as a
      where a.entity = 'report' and a.entity_id = v_report.id::text and a.action = 'report.escalate')
    then 'escalated'::public.report_status else 'in_review'::public.report_status end;

  -- Closed to in_review, then on to escalated: each step is an edge of 02's report_status (the reports_status trigger).
  update public.reports as r set status = 'in_review', closed_by = null, closed_at = null, resolution_reason = null
  where r.id = v_report.id;
  if v_to = 'escalated' then
    update public.reports as r set status = 'escalated' where r.id = v_report.id;
  end if;
  perform private.audit(v_actor, 'report.reopen', 'report', v_report.id::text,
    jsonb_build_object('status', jsonb_build_array(v_report.status, v_to)), v_reason);
  return private.report_action_dto(v_report.id);
end;
$$;
revoke all on function public.admin_reopen_report(uuid, text) from public, anon, service_role;
grant execute on function public.admin_reopen_report(uuid, text) to authenticated;
comment on function public.admin_reopen_report(uuid, text) is
  'Reopens an actioned or dismissed report (06 §9.3): admin with MFA, a reason of 10 to 500 characters, never the report''s target or another party; back to in_review, or to escalated when it was escalated before it closed; audited report.reopen.';
