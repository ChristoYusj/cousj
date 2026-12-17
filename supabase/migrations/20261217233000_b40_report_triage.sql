-- B40 part 2 (design 06 §9.3, §5.3, §12; 03 §3.17; 02 §6.7.2): the four report triage actions of the console.
-- public.admin_assign_report takes or releases a report (open and in_review) and lets an admin assign anyone,
-- admin_dismiss_report closes it as dismissed and tells the reporter, admin_escalate_report moves it to escalated and
-- tells every admin who is no party, admin_reopen_report (admin) brings a closed one back to in_review. Each action
-- writes one audit row, refuses the report's target (self_action_forbidden) and its other parties (involved_party,
-- 06 §5.3: the reporter, the driver and a passenger of its trip), and changes state only through
-- private.check_transition (the reports_status trigger). Not here: the conversation read and remove_message
-- (part 3b), the sanctions that close a report as actioned (part 3a), the moderation-expiry job.
-- audit_catalogue is replaced whole: main's list (as part 1b left it) plus the four actions.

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
    "report.reopen": {"fields": ["status"], "reason": true}
  }'::jsonb
$$;

-- 06 §5.3: the report's target is the actor's own account (self_action_forbidden); the reporter, the driver or a
-- passenger of the report's trip is an involved party (involved_party, a new code of 03 §1.3). Called first, before the
-- state is read, so a refusal says nothing about the report beyond what a party already knows.
create function private.refuse_report_party(p_actor uuid, p_reporter uuid, p_target uuid, p_trip uuid) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_actor is not null and p_actor = p_target then
    raise exception using errcode = 'PT403', message = 'self_action_forbidden', hint = 'errors.self_action_forbidden';
  end if;
  if private.is_report_party(p_actor, p_reporter, p_target, p_trip) then
    raise exception using errcode = 'PT403', message = 'involved_party', hint = 'errors.involved_party';
  end if;
end;
$$;
revoke all on function private.refuse_report_party(uuid, uuid, uuid, uuid) from public, anon, authenticated, service_role;

-- What every triage action returns: the report's state and its assignee, never the note, the evidence, the reason or
-- an e-mail. The console reads the rest through admin_get_report.
create function private.report_action_dto(p_report_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', r.id, 'status', r.status, 'escalated', r.status = 'escalated',
    'closed_at', r.closed_at, 'updated_at', r.updated_at,
    'assigned_to', case when a.id is not null then jsonb_build_object('user_id', a.id,
      'display_name', a.first_name || ' ' || a.last_name) end)
  from public.reports as r
  left join public.profiles as a on a.id = r.assigned_to
  where r.id = p_report_id
$$;
revoke all on function private.report_action_dto(uuid) from public, anon, authenticated, service_role;

-- 06 §9.3 Take / release. p_assignee is the staff member who takes the report: null releases it. A moderator takes an
-- open report for themself or releases their own; an admin assigns an open, in_review or escalated report to any
-- staff member who is no party, and releases anyone's in_review report. No reason (a workflow step); audited.
create function public.admin_assign_report(p_report_id uuid, p_assignee uuid default null) returns jsonb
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
revoke all on function public.admin_assign_report(uuid, uuid) from public, anon, service_role;
grant execute on function public.admin_assign_report(uuid, uuid) to authenticated;
comment on function public.admin_assign_report(uuid, uuid) is
  'Takes, assigns or releases a report (06 §9.3): moderator or admin with MFA; a moderator takes an open report or releases their own, an admin assigns anyone who is staff; never the report''s target or another party; audited report.assign.';

-- 06 §9.3 Dismiss: in_review (or escalated, an admin) to dismissed, with a reason; the reporter gets report.closed
-- (03 §3.17: the generic outcome, never the reason). The conversation's legal hold is not touched: a report's hold
-- stays until the retention job lets the thread go 30 days after the last report closes (02 §6.5.1).
create function public.admin_dismiss_report(p_report_id uuid, p_reason text) returns jsonb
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
revoke all on function public.admin_dismiss_report(uuid, text) from public, anon, service_role;
grant execute on function public.admin_dismiss_report(uuid, text) to authenticated;
comment on function public.admin_dismiss_report(uuid, text) is
  'Dismisses a report (06 §9.3): moderator or admin with MFA, a reason of 10 to 500 characters, an escalated report only by an admin, never the report''s target or another party; the reporter is told report.closed; audited report.dismiss.';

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
    then 'escalated' else 'in_review' end;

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
