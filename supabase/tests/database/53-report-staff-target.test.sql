-- B40, review finding M1 (design 06 §2 R-11, §5.3): a moderator cannot take or dismiss a report whose target holds a staff
-- role; an admin can. Escalate stays open to the moderator: their way out is "escalate to an admin". The checks come after
-- the party checks (the moderator's own account is self_action_forbidden, a report they filed or ride is involved_party)
-- and before the state is read. Who may execute the calls is the generated matrix; the rows of the rules are proven here.
-- Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(33);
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
-- 1. Take: a moderator is forbidden when the target holds a staff role
-- ================================================================================================================
select pg_temp.rep(1, 'open', null, 'U-REQ', 'ADM');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000201', pg_temp.uid('MOD')::text) ->> 'message', 'forbidden',
  'a moderator cannot take a report about an admin');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000201') ->> 'status', 'open', 'it stays open');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000201'), 0::bigint, 'and nothing is audited');
select pg_temp.rep(2, 'open', null, 'U-REQ', 'U-PAST');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000202', pg_temp.uid('MOD')::text) ->> 'message', 'forbidden',
  'nor one about another moderator');
select pg_temp.rep(3, 'open', null, 'U-REQ', 'U-SUS');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000203', pg_temp.uid('MOD')::text) ->> 'message', 'forbidden',
  'nor one about a suspended moderator: the role row is what counts');
select pg_temp.rep(4, 'open', null, 'U-REQ', 'U-UNR');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000204', pg_temp.uid('MOD')::text) ->> 'status', 'in_review',
  'a report about a member with no role is taken as before');
select pg_temp.rep(5, 'open', null, 'U-REQ', 'U-PAST');
select is(pg_temp.assign('ADM', 'a3900000-0000-4000-8000-000000000205', pg_temp.uid('ADM')::text) ->> 'status', 'in_review',
  'an admin takes a report about a moderator');
select pg_temp.rep(6, 'open', null, 'U-REQ', 'ADM');
select is(pg_temp.assign('U-PIN', 'a3900000-0000-4000-8000-000000000206', pg_temp.uid('U-PIN')::text) ->> 'status', 'in_review',
  'and the second admin one about the first');
-- An admin may hand a staff-target report to a moderator, who can still escalate it (not dismiss it, section 3) and let it go.
select pg_temp.rep(7, 'open', null, 'U-REQ', 'ADM');
select is(pg_temp.assign('U-PIN', 'a3900000-0000-4000-8000-000000000207', pg_temp.uid('MOD')::text) ->> 'status', 'in_review',
  'an admin assigns a report about an admin to a moderator');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000207') ->> 'status', 'open',
  'who can release it again: only the take is refused');
-- The refusal comes before the state is read: a report held by someone else answers forbidden, not invalid_state.
select pg_temp.rep(11, 'in_review', 'U-PAST', 'U-REQ', 'ADM');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000211', pg_temp.uid('MOD')::text) ->> 'message', 'forbidden',
  'a held report about an admin answers forbidden to a moderator, not invalid_state');
-- The party checks come first.
select pg_temp.rep(8, 'open', null, 'U-REQ', 'MOD');
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000208', pg_temp.uid('MOD')::text) ->> 'message', 'self_action_forbidden',
  'a report about the moderator themself is still self_action_forbidden');
select pg_temp.rep(9, 'open', null, 'U-PAST', 'ADM');
select is(pg_temp.assign('U-PAST', 'a3900000-0000-4000-8000-000000000209', pg_temp.uid('U-PAST')::text) ->> 'message', 'involved_party',
  'a report the moderator filed is still involved_party');
-- Revoking the role lifts it: the target is an ordinary member again.
select pg_temp.rep(10, 'open', null, 'U-REQ', 'U-PAST');
delete from public.user_roles where user_id = pg_temp.uid('U-PAST') and role = 'moderator';
select is(pg_temp.assign('MOD', 'a3900000-0000-4000-8000-000000000210', pg_temp.uid('MOD')::text) ->> 'status', 'in_review',
  'once the target no longer holds a role, a moderator takes it');
insert into public.user_roles (user_id, role, granted_by, reason)
  values (pg_temp.uid('U-PAST'), 'moderator', pg_temp.uid('ADM'), 'a second moderator for the triage tests');

-- ================================================================================================================
-- 2. Dismiss: the same refusal, before the state is read; the audit, the reporter and the state stay as they were
-- ================================================================================================================
select pg_temp.rep(20, 'in_review', 'MOD', 'U-REQ', 'ADM');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000220') ->> 'message', 'forbidden',
  'a moderator cannot dismiss a report about an admin (the proof of the review: P3)');
select is(pg_temp.state('a3900000-0000-4000-8000-000000000220'),
  jsonb_build_object('status', 'in_review', 'assigned_to', pg_temp.uid('MOD'), 'closed_by', null, 'closed', false, 'resolution_reason', null),
  'it is still in review, not closed');
select is(pg_temp.audit_all('a3900000-0000-4000-8000-000000000220') + pg_temp.notes('U-REQ', 'report.closed'), 0::bigint,
  'with no audit row and no word to the reporter');
select pg_temp.rep(21, 'in_review', 'MOD', 'U-REQ', 'U-PAST');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000221') ->> 'message', 'forbidden', 'nor one about another moderator');
select pg_temp.rep(22, 'open', null, 'U-REQ', 'ADM');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000222') ->> 'message', 'forbidden',
  'and an open one answers forbidden, not invalid_state');
select pg_temp.rep(23, 'in_review', 'MOD', 'U-REQ', 'U-UNR');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000223') ->> 'status', 'dismissed',
  'a report about a member with no role is dismissed as before');
select is(pg_temp.notes('U-REQ', 'report.closed'), 1::bigint, 'and the reporter is told');
select pg_temp.rep(24, 'escalated', 'MOD', 'U-REQ', 'U-PAST');
select is(pg_temp.dismiss('ADM', 'a3900000-0000-4000-8000-000000000224') ->> 'status', 'dismissed',
  'an admin dismisses an escalated report about a moderator');
select pg_temp.rep(25, 'in_review', 'U-PIN', 'U-REQ', 'ADM');
select is(pg_temp.dismiss('U-PIN', 'a3900000-0000-4000-8000-000000000225') ->> 'status', 'dismissed',
  'and the second admin one about the first');
select pg_temp.rep(26, 'in_review', 'MOD', 'U-REQ', 'MOD');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000226') ->> 'message', 'self_action_forbidden',
  'a report about the moderator themself is still self_action_forbidden');
select pg_temp.rep(27, 'in_review', 'U-PAST', 'U-PAST', 'ADM');
select is(pg_temp.dismiss('U-PAST', 'a3900000-0000-4000-8000-000000000227') ->> 'message', 'involved_party',
  'a report the moderator filed is still involved_party');

-- ================================================================================================================
-- 3. Escalate stays open: the moderator's way out is an admin
-- ================================================================================================================
select is(pg_temp.escalate('MOD', 'a3900000-0000-4000-8000-000000000220') ->> 'status', 'escalated',
  'a moderator escalates a report about an admin');
select is(pg_temp.audits('report.escalate', 'a3900000-0000-4000-8000-000000000220'), 1::bigint, 'with its one audit row');
select is(pg_temp.dismiss('MOD', 'a3900000-0000-4000-8000-000000000220') ->> 'message', 'forbidden',
  'and still cannot dismiss it');
select is(pg_temp.dismiss('U-PIN', 'a3900000-0000-4000-8000-000000000220') ->> 'status', 'dismissed',
  'an admin who is no party decides it');

-- ================================================================================================================
-- 4. The function is as it was in the rest of its shape
-- ================================================================================================================
select is((select count(*) from pg_proc as p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('admin_assign_report', 'admin_dismiss_report')
  and p.prosecdef and p.proconfig @> array['search_path=""']), 2::bigint,
  'both are SECURITY DEFINER with an empty search_path');
select is((select count(*) from pg_proc as p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('admin_assign_report', 'admin_dismiss_report') and pg_get_functiondef(p.oid) ~ 'user_metadata'), 0::bigint,
  'neither reads user_metadata');
select is(has_function_privilege('anon', 'public.admin_dismiss_report(uuid, text)', 'EXECUTE'), false, 'anon has no execute on dismiss');
select is(has_function_privilege('authenticated', 'public.admin_dismiss_report(uuid, text)', 'EXECUTE'), true, 'authenticated has execute');

select * from finish();
rollback;
