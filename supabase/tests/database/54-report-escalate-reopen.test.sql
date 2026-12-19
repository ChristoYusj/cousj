-- B40 part 2, second half: public.admin_escalate_report and admin_reopen_report (design 06 §9.3, §5.3, §12; 03 §3.17).
-- Who may execute them is the generated matrix (supabase/tests/rpc/admin_escalate_report, admin_reopen_report); this
-- file proves what they do: the states they move between (an escalated report reopens as escalated), the reason they
-- require, the one audit row each writes, who is told, and the people they refuse (a self-action, a party).
-- Take, assign and dismiss are in 53-report-triage.test.sql. Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(80);
set local search_path = "$user", public, extensions;


create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as a persona (aal2 for MOD and ADM), keeping its effects: its jsonb result, or {state, message}
-- when it raises.
create function pg_temp.run_as(p_code text, p_sql text, p_aal1 boolean default false) returns jsonb
language plpgsql
as $$
declare
  v jsonb;
  v_state text;
  v_message text;
begin
  begin
    perform tests.authenticate_as(p_code, false, p_aal1);
    execute p_sql into v;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
    v := jsonb_build_object('state', v_state, 'message', v_message);
  end;
  reset role;
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

create function pg_temp.assign(p_code text, p_report text, p_assignee text default null) returns jsonb
language sql as $$
  select pg_temp.run_as(p_code, format('select public.admin_assign_report(%L, %L)', p_report, p_assignee))
$$;
create function pg_temp.dismiss(p_code text, p_report text, p_reason text default 'No rule was broken here.')
returns jsonb language sql as $$
  select pg_temp.run_as(p_code, format('select public.admin_dismiss_report(%L, %L)', p_report, p_reason))
$$;
create function pg_temp.escalate(p_code text, p_report text, p_reason text default 'Needs an admin to look at it.')
returns jsonb language sql as $$
  select pg_temp.run_as(p_code, format('select public.admin_escalate_report(%L, %L)', p_report, p_reason))
$$;
create function pg_temp.reopen(p_code text, p_report text, p_reason text default 'New evidence came in later.')
returns jsonb language sql as $$
  select pg_temp.run_as(p_code, format('select public.admin_reopen_report(%L, %L)', p_report, p_reason))
$$;

-- A report of its own, as the owner: n names it, the reporter U-REQ and the target U-UNR unless told otherwise.
create function pg_temp.rep(p_n int, p_status text, p_assigned text default null, p_reporter text default 'U-REQ',
  p_target text default 'U-UNR', p_trip uuid default null, p_conv uuid default null) returns text
language plpgsql as $$
declare
  v_id constant text := format('a3900000-0000-4000-8000-0000000002%s', lpad(p_n::text, 2, '0'));
begin
  delete from public.reports where id = v_id::uuid;
  insert into public.reports (id, reporter_id, target_kind, target_user_id, trip_id, conversation_id, category, source,
    evidence, status, assigned_to, closed_at, closed_by, resolution_reason)
  values (v_id::uuid, pg_temp.uid(p_reporter), 'member', pg_temp.uid(p_target), p_trip, p_conv, 'harassment', 'chat',
    jsonb_build_object('schema', 1), p_status::public.report_status, case when p_assigned is not null then pg_temp.uid(p_assigned) end,
    case when p_status in ('actioned', 'dismissed') then now() - interval '1 day' end,
    case when p_status in ('actioned', 'dismissed') then pg_temp.uid('MOD') end,
    case when p_status in ('actioned', 'dismissed') then 'An earlier decision on this report.' end);
  return v_id;
end;
$$;

create function pg_temp.state(p_report text) returns jsonb
language sql as $$
  select jsonb_build_object('status', r.status, 'assigned_to', r.assigned_to, 'closed_by', r.closed_by,
    'closed', r.closed_at is not null, 'resolution_reason', r.resolution_reason)
  from public.reports as r where r.id = p_report::uuid
$$;

create function pg_temp.audits(p_action text, p_report text) returns bigint
language sql as $$
  select count(*) from private.audit_log as a where a.action = p_action and a.entity = 'report' and a.entity_id = p_report
$$;
create function pg_temp.audit_all(p_report text) returns bigint
language sql as $$
  select count(*) from private.audit_log as a where a.entity = 'report' and a.entity_id = p_report
$$;
create function pg_temp.audit_row(p_action text, p_report text) returns jsonb
language sql as $$
  select jsonb_build_object('actor', a.actor_id, 'diff', a.diff, 'reason', a.reason)
  from private.audit_log as a where a.action = p_action and a.entity = 'report' and a.entity_id = p_report
  order by a.id desc limit 1
$$;
create function pg_temp.notes(p_user text, p_type text) returns bigint
language sql as $$
  select count(*) from public.notifications as n where n.user_id = pg_temp.uid(p_user) and n.type = p_type
$$;

-- The staff of this file: MOD and ADM (the personas), U-PAST a second moderator, U-PIN a second admin. The fixture
-- sessions of the others are aal1, so MFA is switched off, and the aal1 checks switch it on again.
insert into public.user_roles (user_id, role, granted_by, reason) values
  (pg_temp.uid('U-PAST'), 'moderator', pg_temp.uid('ADM'), 'a second moderator for the triage tests'),
  (pg_temp.uid('U-PIN'), 'admin', pg_temp.uid('ADM'), 'a second admin for the triage tests');
-- A suspended and a banned member who still hold a staff role (a sanction does not delete the role row): they hold no power.
insert into public.user_roles (user_id, role, granted_by, reason) values
  (pg_temp.uid('U-SUS'), 'moderator', pg_temp.uid('ADM'), 'a suspended moderator, for the triage tests'),
  (pg_temp.uid('U-BAN'), 'admin', pg_temp.uid('ADM'), 'a banned admin, for the triage tests');
select set_config('app.staff_mfa_required', 'off', true);

-- ================================================================================================================
-- 3. admin_escalate_report: in_review to escalated, every admin who is no party is told
-- ================================================================================================================
select pg_temp.rep(20, 'in_review', 'MOD', 'U-REQ', 'U-UNR');
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-000000000220', 'short') ->> 'message', 'reason_required',
  'a reason under 10 characters is refused');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000220') + pg_temp.notes('ADM', 'staff.report_escalated'), 0::bigint,
  'and nothing is written or sent');
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-000000000220') - 'updated_at',
  jsonb_build_object('id', 'a3900000-0000-4000-8000-000000000220', 'status', 'escalated', 'escalated', true,
    'closed_at', null, 'assigned_to', jsonb_build_object('user_id', pg_temp.uid('MOD'), 'display_name', 'Lina Fares')),
  'a moderator escalates an in_review report: escalated, still theirs');
select is(pg_temp.audit_row('report.escalate', 'a3900000-0000-4000-8000-000000000220'),
  jsonb_build_object('actor', pg_temp.uid('MOD'), 'diff', jsonb_build_object('status', jsonb_build_array('in_review', 'escalated')),
    'reason', 'Needs an admin to look at it.'), 'one report.escalate audit row with the reason');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000220'), 1::bigint, 'and only that one');
select is(pg_temp.notes('ADM', 'staff.report_escalated'), 1::bigint, 'an admin gets staff.report_escalated');
select is(pg_temp.notes('U-PIN', 'staff.report_escalated'), 1::bigint, 'so does the second admin');
select is((select n.ctx from public.notifications as n where n.user_id = pg_temp.uid('ADM') and n.type = 'staff.report_escalated'),
  jsonb_build_object('report_id', 'a3900000-0000-4000-8000-000000000220'), 'with the report id and nothing else');
select is(pg_temp.notes('MOD', 'staff.report_escalated') + pg_temp.notes('U-PAST', 'staff.report_escalated'), 0::bigint,
  'moderators are not told (every admin is)');
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-000000000220') ->> 'message', 'invalid_state',
  'an escalated report is not escalated again');
select is(pg_temp.notes('ADM', 'staff.report_escalated'), 1::bigint, 'and nobody is told twice');
-- The admins who are a party hear nothing, and the actor is not told of their own action; a block on the moderator
-- never hides it from an admin.
select pg_temp.rep(21, 'in_review', 'U-PAST', 'U-REQ', 'U-PIN');
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('ADM'), pg_temp.uid('U-PAST'));
select is(pg_temp.escalate('U-PAST', 'a3900000-0000-4000-8000-000000000221') ->> 'status', 'escalated',
  'a moderator escalates a report about the second admin');
select is(pg_temp.notes('U-PIN', 'staff.report_escalated'), 1::bigint, 'the admin it is about is not told (still the first one only)');
select is(pg_temp.notes('ADM', 'staff.report_escalated'), 2::bigint,
  'the first admin is told, though they blocked the moderator');
select pg_temp.rep(22, 'in_review', 'ADM', 'U-REQ', 'U-UNR');
select is(pg_temp.escalate('ADM', 'a3900000-0000-4000-8000-000000000222') ->> 'status', 'escalated', 'an admin may escalate too');
select is(pg_temp.notes('ADM', 'staff.report_escalated'), 2::bigint, 'the admin who did it is not told');
select is(pg_temp.notes('U-PIN', 'staff.report_escalated'), 2::bigint, 'the other admin is');
select pg_temp.rep(23, 'open');
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-000000000223') ->> 'message', 'invalid_state', 'an open report is not escalated');
select pg_temp.rep(24, 'dismissed');
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-000000000224') ->> 'message', 'invalid_state', 'nor a closed one');
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-0000000002ff') ->> 'message', 'not_found', 'an unknown report is not_found');
select is(pg_temp.escalate('U-REQ', 'a3900000-0000-4000-8000-000000000223') ->> 'message', 'forbidden', 'a non-staff member is forbidden');
-- Only admins in good standing are told, and never one who drives or rides the report's trip.
select is(pg_temp.notes('U-BAN', 'staff.report_escalated'), 0::bigint, 'a banned admin is not told');
insert into public.user_roles (user_id, role, granted_by, reason) values
  (pg_temp.uid('U-DRV'), 'admin', pg_temp.uid('ADM'), 'an admin who drives, for the escalation party test'),
  (pg_temp.uid('U-ACC'), 'admin', pg_temp.uid('ADM'), 'an admin who rides, for the escalation party test');
select pg_temp.rep(25, 'in_review', 'MOD', 'U-REQ', 'U-UNR', 'a2800000-0000-4000-8000-000000000001');
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-000000000225') ->> 'status', 'escalated', 'a report on a trip is escalated');
select is(pg_temp.notes('U-PIN', 'staff.report_escalated'), 3::bigint, 'an admin with no part in it is told');
select is(pg_temp.notes('U-DRV', 'staff.report_escalated') + pg_temp.notes('U-ACC', 'staff.report_escalated'), 0::bigint,
  'an admin who drives the trip or rides it is not told');
delete from public.user_roles where user_id in (pg_temp.uid('U-DRV'), pg_temp.uid('U-ACC')) and role = 'admin';

-- ================================================================================================================
-- 4. admin_reopen_report: admin only; actioned or dismissed back to in_review
-- ================================================================================================================
-- A held conversation: a reopening must leave the hold as it finds it (02 §6.5.1, #406).
update public.conversations set legal_hold = true where id = 'a3500000-0000-4000-8000-000000000001';
select pg_temp.rep(30, 'dismissed', 'MOD', 'U-REQ', 'U-UNR', null, 'a3500000-0000-4000-8000-000000000001');
select is(pg_temp.reopen('MOD', 'a3900000-0000-4000-8000-000000000230') ->> 'message', 'forbidden',
  'a moderator cannot reopen a report');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000230', 'short') ->> 'message', 'reason_required',
  'an admin needs a reason');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000230'), 0::bigint, 'the refused calls write no audit row');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000230') - 'updated_at',
  jsonb_build_object('id', 'a3900000-0000-4000-8000-000000000230', 'status', 'in_review', 'escalated', false, 'closed_at', null,
    'assigned_to', jsonb_build_object('user_id', pg_temp.uid('MOD'), 'display_name', 'Lina Fares')),
  'an admin reopens a dismissed report: in_review, no longer closed');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000230'),
  jsonb_build_object('status', 'in_review', 'assigned_to', pg_temp.uid('MOD'), 'closed_by', null, 'closed', false,
    'resolution_reason', null), 'the closing is cleared; the assignee is kept');
select is(pg_temp.audit_row('report.reopen', 'a3900000-0000-4000-8000-000000000230'),
  jsonb_build_object('actor', pg_temp.uid('ADM'), 'diff', jsonb_build_object('status', jsonb_build_array('dismissed', 'in_review')),
    'reason', 'New evidence came in later.'), 'one report.reopen audit row with the reason');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000230'), 1::bigint, 'and only that one');
select is((select legal_hold from public.conversations where id = 'a3500000-0000-4000-8000-000000000001'), true,
  'the conversation''s legal hold is not touched by a reopening');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000230') ->> 'message', 'invalid_state', 'an in_review report is not reopened');
select pg_temp.rep(31, 'actioned');
select is(pg_temp.reopen('U-PIN', 'a3900000-0000-4000-8000-000000000231') ->> 'status', 'in_review', 'an actioned report is reopened too');
select pg_temp.rep(32, 'open');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000232') ->> 'message', 'invalid_state', 'an open report is not reopened');
select pg_temp.rep(33, 'escalated');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000233') ->> 'message', 'invalid_state', 'nor an escalated one');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-0000000002ff') ->> 'message', 'not_found', 'an unknown report is not_found');
-- A reopened report can be dismissed again, and the reporter is told again.
select pg_temp.rep(34, 'dismissed', 'MOD', 'U-INV', 'U-UNR');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000234') ->> 'message', 'invalid_state', 'dismissed already (set-up check)');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000234') ->> 'status', 'in_review', 'reopened');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000234') ->> 'status', 'dismissed', 'and dismissed again');
select is(pg_temp.notes('U-INV', 'report.closed'), 1::bigint, 'the reporter is told once for this second dismissal');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000234') ->> 'status', 'in_review', 'reopened a second time');
select is(pg_temp.dismiss('ADM', 'a3900000-0000-4000-8000-000000000234') ->> 'status', 'dismissed', 'and dismissed a third time');
select is(pg_temp.notes('U-INV', 'report.closed'), 2::bigint, 'each dismissal tells the reporter (a repeat never swallows the next)');

-- A reopened escalated report goes back to the admins (06 §9.3: from escalation on, only an admin decides).
select pg_temp.rep(35, 'in_review', 'MOD', 'U-INV', 'U-UNR');
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-000000000235') ->> 'status', 'escalated', 'an escalated report (set-up)');
select is(pg_temp.dismiss('ADM', 'a3900000-0000-4000-8000-000000000235') ->> 'status', 'dismissed', 'dismissed by an admin');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000235') ->> 'status', 'escalated',
  'reopened: it is escalated again, not in_review');
select is(pg_temp.audit_row('report.reopen', 'a3900000-0000-4000-8000-000000000235') -> 'diff',
  jsonb_build_object('status', jsonb_build_array('dismissed', 'escalated')), 'the audit row says so');
select is(pg_temp.dismiss('U-PAST', 'a3900000-0000-4000-8000-000000000235') ->> 'message', 'forbidden',
  'a moderator cannot dismiss it again');
select is(pg_temp.dismiss('ADM', 'a3900000-0000-4000-8000-000000000235') ->> 'status', 'dismissed', 'an admin can');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000235') ->> 'status', 'escalated', 'and the next reopening is escalated too');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000235') - 'resolution_reason',
  jsonb_build_object('status', 'escalated', 'assigned_to', pg_temp.uid('MOD'), 'closed_by', null, 'closed', false),
  'the closing is cleared and the assignee kept');
-- A report that was never escalated reopens to in_review, even when another report was.
select pg_temp.rep(36, 'dismissed', 'MOD', 'U-INV', 'U-UNR');
select is(pg_temp.reopen('ADM', 'a3900000-0000-4000-8000-000000000236') ->> 'status', 'in_review', 'a never-escalated report reopens to in_review');
select is(pg_temp.dismiss('U-PAST', 'a3900000-0000-4000-8000-000000000236') ->> 'status', 'dismissed', 'and a moderator may dismiss it');

-- ================================================================================================================
-- 5. Parties and self-actions are refused by every RPC (06 §5.3): the target is a self-action, the reporter, the
-- trip's driver and a passenger of the trip are involved parties. Nothing changes, nothing is audited or sent.
-- ================================================================================================================
-- U-DRV (driver of T1) and U-ACC (passenger on T1) are made moderators; MOD files and is the target of reports; ADM too.
insert into public.user_roles (user_id, role, granted_by, reason) values
  (pg_temp.uid('U-DRV'), 'moderator', pg_temp.uid('ADM'), 'a moderator who drives, for the party tests'),
  (pg_temp.uid('U-ACC'), 'moderator', pg_temp.uid('ADM'), 'a moderator who rides, for the party tests');
create function pg_temp.party_checks(p_actor text, p_n int, p_reporter text, p_target text, p_trip uuid) returns void
language plpgsql as $$
declare
  v_review text;
  v_closed text;
  v_before bigint;
  v_notes bigint;
begin
  v_review := pg_temp.rep(p_n + 1, 'in_review', 'MOD', p_reporter, p_target, p_trip);
  v_closed := pg_temp.rep(p_n + 2, 'dismissed', 'MOD', p_reporter, p_target, p_trip);
  select count(*) into v_before from private.audit_log as a where a.entity = 'report' and a.entity_id in (v_review, v_closed);
  select count(*) into v_notes from public.notifications as n where n.type in ('report.closed', 'staff.report_escalated');
  perform set_config('cousj.party_results', to_jsonb(array[
    pg_temp.escalate(p_actor, v_review) ->> 'message',
    pg_temp.reopen(p_actor, v_closed) ->> 'message'])::text, true);
  perform set_config('cousj.party_unchanged', (v_before = (select count(*) from private.audit_log as a
      where a.entity = 'report' and a.entity_id in (v_review, v_closed))
    and v_notes = (select count(*) from public.notifications as n where n.type in ('report.closed', 'staff.report_escalated'))
    and pg_temp.state(v_review) ->> 'status' = 'in_review' and pg_temp.state(v_closed) ->> 'status' = 'dismissed')::text, true);
end;
$$;
-- The actor is the target of the report: self_action_forbidden (an admin reopens, so ADM is the actor there).
select pg_temp.party_checks('MOD', 40, 'U-REQ', 'MOD', null);
select is(current_setting('cousj.party_results')::jsonb, to_jsonb(array['self_action_forbidden', 'forbidden']),
  'the moderator the report is about: escalate says self_action_forbidden (reopen is an admin''s: forbidden)');
select is(current_setting('cousj.party_unchanged')::boolean, true, 'and nothing changed, nothing was audited or sent');
select is(pg_temp.reopen('ADM', pg_temp.rep(45, 'dismissed', null, 'U-REQ', 'ADM')) ->> 'message', 'self_action_forbidden',
  'an admin cannot reopen a report about themself');
select is(pg_temp.reopen('ADM', pg_temp.rep(46, 'dismissed', null, 'ADM', 'U-UNR')) ->> 'message', 'involved_party',
  'nor one they filed');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000245') + pg_temp.audit_all('a3900000-0000-4000-8000-000000000246'),
  0::bigint, 'and neither is audited');
-- The actor filed the report.
select pg_temp.party_checks('MOD', 50, 'MOD', 'U-UNR', null);
select is(current_setting('cousj.party_results')::jsonb, to_jsonb(array['involved_party', 'forbidden']),
  'a moderator who filed the report: escalate says involved_party (reopen is an admin''s, so forbidden)');
select is(current_setting('cousj.party_unchanged')::boolean, true, 'nothing changed');
-- The actor drives the report's trip, or rides it.
select pg_temp.party_checks('U-DRV', 60, 'U-REQ', 'U-UNR', 'a2800000-0000-4000-8000-000000000001');
select is(current_setting('cousj.party_results')::jsonb, to_jsonb(array['involved_party', 'forbidden']),
  'a moderator who drives the trip of the report is an involved party');
select is(current_setting('cousj.party_unchanged')::boolean, true, 'nothing changed');
select pg_temp.party_checks('U-ACC', 70, 'U-REQ', 'U-UNR', 'a2800000-0000-4000-8000-000000000001');
select is(current_setting('cousj.party_results')::jsonb, to_jsonb(array['involved_party', 'forbidden']), 'and so is one who rides it');
select is(current_setting('cousj.party_unchanged')::boolean, true, 'nothing changed');
select is(current_setting('cousj.party_unchanged')::boolean, true, 'nothing changed');
-- A staff member who is a party to a closed report is refused a reopen by role first, then by party.
select is(pg_temp.reopen('U-PIN', pg_temp.rep(80, 'dismissed', null, 'U-PIN', 'U-UNR')) ->> 'message', 'involved_party',
  'the second admin cannot reopen a report they filed');
select is(pg_temp.reopen('U-PIN', pg_temp.rep(81, 'dismissed', null, 'U-REQ', 'U-PIN')) ->> 'message', 'self_action_forbidden',
  'nor one about them');
-- A party reaches the answer without learning anything about an unknown report: it is not_found, as for anyone.
select is(pg_temp.dismiss('U-DRV', 'a3900000-0000-4000-8000-0000000002fe') ->> 'message', 'not_found',
  'an unknown report is not_found for a party-to-be, too');
-- ================================================================================================================
-- 6. Staff only, with MFA; a report is never changed by anyone else
-- ================================================================================================================
select pg_temp.rep(90, 'in_review', 'MOD');
select set_config('app.staff_mfa_required', 'on', true);
select is(pg_temp.run_as('MOD', $$select public.admin_escalate_report('a3900000-0000-4000-8000-000000000290', 'Needs an admin to look at it.')$$, true)
  ->> 'message', 'mfa_required', 'a moderator without MFA is refused');
select is(pg_temp.run_as('ADM', $$select public.admin_reopen_report('a3900000-0000-4000-8000-000000000290', 'New evidence came in later.')$$, true)
  ->> 'message', 'mfa_required', 'so is an admin');
select is(pg_temp.run_as('U-SUS', $$select public.admin_escalate_report('a3900000-0000-4000-8000-000000000290', 'Needs an admin to look at it.')$$)
  ->> 'message', 'forbidden', 'a suspended moderator holds no staff power');
select is(pg_temp.reopen('U-BAN', 'a3900000-0000-4000-8000-000000000290') ->> 'message', 'forbidden', 'a banned admin cannot reopen');
select is(pg_temp.run_as('anon', $$select public.admin_escalate_report('a3900000-0000-4000-8000-000000000290', 'Needs an admin to look at it.')$$) ->> 'state',
  '42501', 'anon cannot call escalate');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000290') ->> 'status', 'in_review', 'the report is as it was');
select is(has_function_privilege('anon', 'public.admin_reopen_report(uuid, text)', 'EXECUTE'), false, 'anon has no execute on reopen');
select is(has_function_privilege('authenticated', 'public.admin_reopen_report(uuid, text)', 'EXECUTE'), true, 'authenticated has execute');
select is((select count(*) from pg_proc as p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('admin_escalate_report', 'admin_reopen_report')
  and p.prosecdef and p.proconfig @> array['search_path=""']), 2::bigint,
  'both are SECURITY DEFINER with an empty search_path');
select is((select count(*) from pg_proc as p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('admin_escalate_report', 'admin_reopen_report')
  and pg_get_functiondef(p.oid) ~ 'user_metadata'), 0::bigint, 'neither reads user_metadata');

select * from finish();
rollback;
