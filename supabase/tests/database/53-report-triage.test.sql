-- B40 part 2, report triage (design 06 §9.3, §5.3, §12; 03 §3.17; 02 §6.7.2): public.admin_assign_report (take, assign,
-- release), admin_dismiss_report, admin_escalate_report, admin_reopen_report. Who may execute them is the generated
-- matrix (supabase/tests/rpc/admin_*_report); this file proves what they do: the states they move between, the reason
-- they require, the one audit row each writes, who is told, and the people they refuse (a self-action, a party).
-- Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(144);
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
-- 1. admin_assign_report: take, assign, release (06 §9.3; no reason needed, one audit row)
-- ================================================================================================================
select pg_temp.rep(1, 'open');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000201', pg_temp.uid('MOD')::text) - 'updated_at',
  jsonb_build_object('id', 'a3900000-0000-4000-8000-000000000201', 'status', 'in_review', 'escalated', false,
    'closed_at', null, 'assigned_to', jsonb_build_object('user_id', pg_temp.uid('MOD'), 'display_name', 'Lina Fares')),
  'a moderator takes an open report: it is in_review and theirs');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000201') - 'resolution_reason',
  jsonb_build_object('status', 'in_review', 'assigned_to', pg_temp.uid('MOD'), 'closed_by', null, 'closed', false),
  'and the row says so');
select is(pg_temp.audit_row('report.assign', 'a3900000-0000-4000-8000-000000000201'),
  jsonb_build_object('actor', pg_temp.uid('MOD'),
    'diff', jsonb_build_object('status', jsonb_build_array('open', 'in_review'),
      'assigned_to', jsonb_build_array(null, pg_temp.uid('MOD'))), 'reason', null),
  'one report.assign audit row: the actor, the status and the assignee before and after, no reason (a workflow step)');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000201'), 1::bigint, 'and no other audit row on the report');
select is(pg_temp.assign('U-PAST', 'a3900000-0000-4000-8000-000000000201', pg_temp.uid('U-PAST')::text) ->> 'message',
  'invalid_state', 'another moderator cannot take a report that is already taken');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000201', pg_temp.uid('MOD')::text) ->> 'message',
  'invalid_state', 'nor can the assignee take it again');
select is(pg_temp.assign('U-PAST', 'a3900000-0000-4000-8000-000000000201') ->> 'message', 'forbidden',
  'another moderator cannot release it either');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000201'), 1::bigint, 'the refused calls write no audit row');

-- Release: the assignee, or an admin; back to open, no assignee.
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000201') ->> 'status', 'open',
  'the assignee releases the report: it is open again');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000201') - 'resolution_reason',
  jsonb_build_object('status', 'open', 'assigned_to', null, 'closed_by', null, 'closed', false), 'with no assignee');
select is(pg_temp.audit_row('report.assign', 'a3900000-0000-4000-8000-000000000201') -> 'diff',
  jsonb_build_object('status', jsonb_build_array('in_review', 'open'),
    'assigned_to', jsonb_build_array(pg_temp.uid('MOD'), null)), 'the release is audited the same way');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000201') ->> 'message', 'invalid_state',
  'releasing an open report is invalid_state');
select pg_temp.rep(2, 'in_review', 'MOD');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000202') ->> 'status', 'open',
  'an admin releases a report taken by a moderator');
select pg_temp.rep(3, 'escalated', 'MOD');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000203') ->> 'message', 'invalid_state',
  'an escalated report is not released (it stays with the admins)');

-- Assign to another: admin only; the assignee is an active staff member who is no party.
select pg_temp.rep(4, 'open');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('U-PAST')::text) ->> 'message',
  'forbidden', 'a moderator cannot assign a report to someone else');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000204') ->> 'status', 'open', 'it stays open');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('U-PAST')::text) ->> 'status',
  'in_review', 'an admin assigns an open report to a moderator: in_review');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000204') ->> 'assigned_to', pg_temp.uid('U-PAST')::text,
  'it is theirs');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('MOD')::text) ->> 'status',
  'in_review', 'an admin moves a report from one moderator to another: still in_review');
select is(pg_temp.audit_row('report.assign', 'a3900000-0000-4000-8000-000000000204') -> 'diff',
  jsonb_build_object('status', jsonb_build_array('in_review', 'in_review'),
    'assigned_to', jsonb_build_array(pg_temp.uid('U-PAST'), pg_temp.uid('MOD'))), 'and that is audited');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000203', pg_temp.uid('U-PAST')::text) ->> 'status',
  'escalated', 'an admin assigns an escalated report without leaving the state');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('ADM')::text) ->> 'status',
  'in_review', 'an admin takes a report for themself, whoever has it');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('U-REQ')::text) ->> 'message',
  'invalid_input', 'a member who is no staff cannot be the assignee');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('U-SUS')::text) ->> 'message',
  'invalid_input', 'nor a suspended member');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('U-DRV')::text) ->> 'message',
  'invalid_input', 'nor a member the staff roles never reached');
select pg_temp.rep(5, 'open', null, 'U-PAST', 'U-UNR');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000205', pg_temp.uid('U-PAST')::text) ->> 'message',
  'involved_party', 'the assignee who filed the report is a party: refused');
select pg_temp.rep(6, 'open', null, 'U-REQ', 'U-PAST');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000206', pg_temp.uid('U-PAST')::text) ->> 'message',
  'self_action_forbidden', 'the assignee the report is about is refused: it is their own account');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000206', pg_temp.uid('U-REQ')::text) ->> 'message',
  'invalid_input', 'and a non-staff assignee is invalid_input even then');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000206') ->> 'status', 'open', 'the refused assignments changed nothing');
select pg_temp.rep(7, 'dismissed');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000207', pg_temp.uid('MOD')::text) ->> 'message',
  'invalid_state', 'a closed report is not taken');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000207', pg_temp.uid('MOD')::text) ->> 'message',
  'invalid_state', 'nor assigned by an admin');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-0000000002ff', pg_temp.uid('MOD')::text) ->> 'message',
  'not_found', 'an unknown report is not_found');
select is(pg_temp.assign('U-REQ', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('U-REQ')::text) ->> 'message',
  'forbidden', 'a member with no staff role is forbidden');

-- ================================================================================================================
-- 2. admin_dismiss_report (06 §5.2, §9.3; 03 §3.17): a reason, closed, the reporter told, one audit row
-- ================================================================================================================
select pg_temp.rep(10, 'in_review', 'MOD', 'U-REQ', 'U-UNR', null, 'a3500000-0000-4000-8000-000000000001');
create temp table hold_before as select legal_hold from public.conversations where id = 'a3500000-0000-4000-8000-000000000001';
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000210', 'short') ->> 'message', 'reason_required',
  'a reason under 10 characters is refused');
select is(pg_temp.run_as('MOD', $$select public.admin_dismiss_report('a3900000-0000-4000-8000-000000000210', null)$$) ->> 'message',
  'reason_required', 'a missing reason is refused');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000210', repeat('x', 501)) ->> 'message', 'reason_required',
  'a reason over 500 characters is refused');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-0000000002ff', 'short') ->> 'message', 'reason_required',
  'the reason comes before the lookup, so a bad reason says nothing about a report');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000210'), 0::bigint, 'the refused calls write no audit row');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000210', '  No rule was broken here.  ') - 'updated_at' - 'closed_at',
  jsonb_build_object('id', 'a3900000-0000-4000-8000-000000000210', 'status', 'dismissed', 'escalated', false,
    'assigned_to', jsonb_build_object('user_id', pg_temp.uid('MOD'), 'display_name', 'Lina Fares')),
  'a moderator dismisses an in_review report');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000210'),
  jsonb_build_object('status', 'dismissed', 'assigned_to', pg_temp.uid('MOD'), 'closed_by', pg_temp.uid('MOD'),
    'closed', true, 'resolution_reason', 'No rule was broken here.'),
  'closed by them, with the reason trimmed, still assigned to the moderator who took it');
select is(pg_temp.audit_row('report.dismiss', 'a3900000-0000-4000-8000-000000000210'),
  jsonb_build_object('actor', pg_temp.uid('MOD'), 'diff', jsonb_build_object('status', jsonb_build_array('in_review', 'dismissed')),
    'reason', 'No rule was broken here.'), 'one report.dismiss audit row, the reason in its own column');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000210'), 1::bigint, 'and only that one');
select is(pg_temp.notes('U-REQ', 'report.closed'), 1::bigint, 'the reporter is told the report was reviewed (in-app)');
select is((select n.ctx from public.notifications as n where n.user_id = pg_temp.uid('U-REQ') and n.type = 'report.closed'),
  jsonb_build_object('report_id', 'a3900000-0000-4000-8000-000000000210'), 'with the report id and nothing else: never the reason or the outcome');
select is(pg_temp.notes('U-UNR', 'report.closed'), 0::bigint, 'the reported member is told nothing');
select is((select legal_hold from public.conversations where id = 'a3500000-0000-4000-8000-000000000001'),
  (select legal_hold from hold_before), 'the conversation''s legal hold is not touched (the retention job keeps it, 02 §6.5.1)');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000210') ->> 'message', 'invalid_state',
  'a dismissed report is not dismissed again');
select is(pg_temp.notes('U-REQ', 'report.closed'), 1::bigint, 'and the reporter is not told twice');
-- The hold: dismissing a report never lets go of the conversation while a contest on its booking is open (the flag
-- does not say who set it, #406), and a report's own hold stays until retention (02 §6.5.1).
update public.conversations set legal_hold = true where id = 'a3500000-0000-4000-8000-000000000001';
select is((select count(*) from public.disputes where booking_id = 'a3300000-0000-4000-8000-000000000001' and status = 'open'),
  1::bigint, 'set-up: a contest on the conversation''s booking is open');
select pg_temp.rep(15, 'in_review', 'MOD', 'U-REQ', 'U-UNR', null, 'a3500000-0000-4000-8000-000000000001');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000215') ->> 'status', 'dismissed',
  'a report on that conversation is dismissed');
select is((select legal_hold from public.conversations where id = 'a3500000-0000-4000-8000-000000000001'), true,
  'the conversation stays held while the contest is open');
select is((select count(*) from public.disputes where booking_id = 'a3300000-0000-4000-8000-000000000001' and status = 'open'),
  1::bigint, 'and the contest is untouched');
-- Block-proof: a reporter who blocked the moderator still learns the outcome.
select pg_temp.rep(11, 'in_review', 'MOD', 'U-BLK', 'U-UNR');
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-BLK'), pg_temp.uid('MOD'));
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000211') ->> 'status', 'dismissed',
  'a report whose reporter blocked the moderator is dismissed');
select is(pg_temp.notes('U-BLK', 'report.closed'), 1::bigint, 'and that reporter is still told');
-- States.
select pg_temp.rep(12, 'open');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000212') ->> 'message', 'invalid_state',
  'an open report is taken before it is dismissed');
select pg_temp.rep(13, 'actioned');
select is(pg_temp.dismiss('ADM', 'a3900000-0000-4000-8000-000000000213') ->> 'message', 'invalid_state',
  'an actioned report is not dismissed');
select pg_temp.rep(14, 'escalated', 'MOD');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000214') ->> 'message', 'forbidden',
  'a moderator cannot dismiss an escalated report');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000214') ->> 'status', 'escalated', 'it stays escalated');
select is(pg_temp.dismiss('ADM', 'a3900000-0000-4000-8000-000000000214') ->> 'status', 'dismissed',
  'an admin does');
select is(pg_temp.audit_row('report.dismiss', 'a3900000-0000-4000-8000-000000000214') -> 'diff',
  jsonb_build_object('status', jsonb_build_array('escalated', 'dismissed')), 'from escalated, audited as such');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-0000000002ff') ->> 'message', 'not_found', 'an unknown report is not_found');
select is(pg_temp.dismiss('U-REQ', 'a3900000-0000-4000-8000-000000000212') ->> 'message', 'forbidden', 'a non-staff member is forbidden');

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

-- ================================================================================================================
-- 4. admin_reopen_report: admin only; actioned or dismissed back to in_review
-- ================================================================================================================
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
  'the conversation''s legal hold (set in section 2) is not touched by a reopening');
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
  v_open text;
  v_review text;
  v_closed text;
  v_esc text;
  v_before bigint;
  v_notes bigint;
begin
  v_open := pg_temp.rep(p_n, 'open', null, p_reporter, p_target, p_trip);
  v_review := pg_temp.rep(p_n + 1, 'in_review', 'MOD', p_reporter, p_target, p_trip);
  v_closed := pg_temp.rep(p_n + 2, 'dismissed', 'MOD', p_reporter, p_target, p_trip);
  v_esc := pg_temp.rep(p_n + 3, 'escalated', 'MOD', p_reporter, p_target, p_trip);
  select count(*) into v_before from private.audit_log as a where a.entity = 'report' and a.entity_id in (v_open, v_review, v_closed, v_esc);
  select count(*) into v_notes from public.notifications as n where n.type in ('report.closed', 'staff.report_escalated');
  perform set_config('cousj.party_results', jsonb_build_array(
    pg_temp.assign(p_actor, v_open, pg_temp.uid(p_actor)::text) ->> 'message',
    pg_temp.assign(p_actor, v_review) ->> 'message',
    pg_temp.dismiss(p_actor, v_review) ->> 'message',
    pg_temp.escalate(p_actor, v_review) ->> 'message',
    pg_temp.reopen(p_actor, v_closed) ->> 'message',
    pg_temp.dismiss(p_actor, v_esc) ->> 'message')::text, true);
  perform set_config('cousj.party_unchanged', (v_before = (select count(*) from private.audit_log as a
      where a.entity = 'report' and a.entity_id in (v_open, v_review, v_closed, v_esc))
    and v_notes = (select count(*) from public.notifications as n where n.type in ('report.closed', 'staff.report_escalated'))
    and pg_temp.state(v_open) ->> 'status' = 'open' and pg_temp.state(v_review) ->> 'status' = 'in_review'
    and pg_temp.state(v_closed) ->> 'status' = 'dismissed' and pg_temp.state(v_esc) ->> 'status' = 'escalated')::text, true);
end;
$$;
-- The actor is the target of the report: self_action_forbidden on every RPC (an admin reopens, so ADM is the actor there).
select pg_temp.party_checks('MOD', 40, 'U-REQ', 'MOD', null);
select is(current_setting('cousj.party_results')::jsonb,
  to_jsonb(array['self_action_forbidden', 'self_action_forbidden', 'self_action_forbidden', 'self_action_forbidden',
    'forbidden', 'self_action_forbidden']),
  'the moderator the report is about: take, release, dismiss, escalate and dismiss-escalated say self_action_forbidden (reopen is an admin''s: forbidden)');
select is(current_setting('cousj.party_unchanged')::boolean, true, 'and nothing changed, nothing was audited or sent');
select is(pg_temp.reopen('ADM', pg_temp.rep(45, 'dismissed', null, 'U-REQ', 'ADM')) ->> 'message', 'self_action_forbidden',
  'an admin cannot reopen a report about themself');
select is(pg_temp.reopen('ADM', pg_temp.rep(46, 'dismissed', null, 'ADM', 'U-UNR')) ->> 'message', 'involved_party',
  'nor one they filed');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000245') + pg_temp.audit_all('a3900000-0000-4000-8000-000000000246'),
  0::bigint, 'and neither is audited');
-- The actor filed the report.
select pg_temp.party_checks('MOD', 50, 'MOD', 'U-UNR', null);
select is(current_setting('cousj.party_results')::jsonb,
  to_jsonb(array['involved_party', 'involved_party', 'involved_party', 'involved_party', 'forbidden', 'involved_party']),
  'a moderator who filed the report: involved_party everywhere (reopen is an admin''s, so forbidden)');
select is(current_setting('cousj.party_unchanged')::boolean, true, 'nothing changed');
-- The actor drives the report''s trip, or rides it.
select pg_temp.party_checks('U-DRV', 60, 'U-REQ', 'U-UNR', 'a2800000-0000-4000-8000-000000000001');
select is(current_setting('cousj.party_results')::jsonb,
  to_jsonb(array['involved_party', 'involved_party', 'involved_party', 'involved_party', 'forbidden', 'involved_party']),
  'a moderator who drives the trip of the report is an involved party');
select is(current_setting('cousj.party_unchanged')::boolean, true, 'nothing changed');
select pg_temp.party_checks('U-ACC', 70, 'U-REQ', 'U-UNR', 'a2800000-0000-4000-8000-000000000001');
select is(current_setting('cousj.party_results')::jsonb,
  to_jsonb(array['involved_party', 'involved_party', 'involved_party', 'involved_party', 'forbidden', 'involved_party']),
  'and so is one who rides it');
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
select is(pg_temp.run_as('MOD', $$select public.admin_dismiss_report('a3900000-0000-4000-8000-000000000290', 'No rule was broken here.')$$, true)
  ->> 'message', 'mfa_required', 'a moderator without MFA is refused');
select is(pg_temp.run_as('ADM', $$select public.admin_reopen_report('a3900000-0000-4000-8000-000000000290', 'New evidence came in later.')$$, true)
  ->> 'message', 'mfa_required', 'so is an admin');
select is(pg_temp.run_as('U-SUS', $$select public.admin_escalate_report('a3900000-0000-4000-8000-000000000290', 'Needs an admin to look at it.')$$)
  ->> 'message', 'forbidden', 'a suspended moderator holds no staff power');
select is(pg_temp.dismiss('U-SUS', 'a3900000-0000-4000-8000-000000000290') ->> 'message', 'forbidden', 'nor can they dismiss');
select is(pg_temp.assign('U-SUS', 'a3900000-0000-4000-8000-000000000290', pg_temp.uid('U-SUS')::text) ->> 'message', 'forbidden', 'or take a report');
select is(pg_temp.reopen('U-BAN', 'a3900000-0000-4000-8000-000000000290') ->> 'message', 'forbidden', 'a banned admin cannot reopen');
select is(pg_temp.run_as('anon', $$select public.admin_assign_report('a3900000-0000-4000-8000-000000000290', null)$$) ->> 'state',
  '42501', 'anon cannot call it');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000290') ->> 'status', 'in_review', 'the report is as it was');
-- No client writes the table: the grants are unchanged (select columns for the reporter only).
select is(has_table_privilege('authenticated', 'public.reports', 'UPDATE'), false, 'no client can update reports');
select is(has_function_privilege('anon', 'public.admin_reopen_report(uuid, text)', 'EXECUTE'), false, 'anon has no execute');
select is(has_function_privilege('authenticated', 'public.admin_reopen_report(uuid, text)', 'EXECUTE'), true, 'authenticated has execute');
select is((select count(*) from pg_proc as p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('admin_assign_report', 'admin_dismiss_report', 'admin_escalate_report', 'admin_reopen_report')
  and p.prosecdef and p.proconfig @> array['search_path=""']), 4::bigint,
  'all four are SECURITY DEFINER with an empty search_path');
select is((select count(*) from pg_proc as p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('admin_assign_report', 'admin_dismiss_report', 'admin_escalate_report', 'admin_reopen_report')
  and pg_get_functiondef(p.oid) ~ 'user_metadata'), 0::bigint, 'none reads user_metadata');
-- The audit catalogue carries the four actions and keeps the older ones.
select is((select array(select k from jsonb_object_keys(private.audit_catalogue()) as t (k)
  where k in ('report.assign', 'report.dismiss', 'report.escalate', 'report.reopen', 'report.view', 'dispute.resolve',
    'user.view') order by k)),
  array['dispute.resolve', 'report.assign', 'report.dismiss', 'report.escalate', 'report.reopen', 'report.view', 'user.view'],
  'the catalogue has the four report actions and keeps the older ones');
select is(private.audit_catalogue() -> 'report.assign' ->> 'reason', 'false', 'taking or releasing needs no reason');
select is((select count(*) from jsonb_each(private.audit_catalogue()) as t (k, v)
  where k in ('report.dismiss', 'report.escalate', 'report.reopen') and (v ->> 'reason')::boolean), 3::bigint,
  'the other three require one');
select is(pg_get_functiondef('private.audit_catalogue()'::regprocedure) ~ 'report\.assign', true, 'the catalogue function names the new actions');

select * from finish();
rollback;
