-- B42 part 2 (06 §9.4 Decision; 03 §3.12, BK-14, DL-19; T-VER-2's BK-14 part, T-VER-5's dispute part, T-VER-8):
-- admin_resolve_dispute. Who may execute it is the generated matrix (supabase/tests/rpc/); this file proves what it
-- does. Fictitious personas; rolled back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(82);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as a persona (aal2 for MOD and ADM by default), keeping its effects: its jsonb result, or
-- {state, message} when it raises.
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
  reset role; -- the session's own role again: it may switch triggers off for the arrangements
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- Arranges B1 (U-ACC's seat on T1) as BK-12 or BK-13 leave it: disputed, a disputed mark per role in p_marks, one open
-- dispute of p_subject, U-ACC unverified, the pickup code as asked. Written past the triggers.
create function pg_temp.arrange(p_subject text, p_before text, p_marks text[] default '{}', p_code boolean default false)
returns uuid
language plpgsql
as $$
declare
  v_dispute constant uuid := gen_random_uuid();
  v_mark bigint;
  v_role text;
begin
  set local session_replication_role = replica;
  delete from public.disputes where trip_id = 'a2800000-0000-4000-8000-000000000001';
  delete from public.reliability_events where booking_id = 'a3300000-0000-4000-8000-000000000001';
  delete from public.reports;
  update public.bookings set status = 'disputed', status_before_dispute = p_before::public.booking_status,
    cancelled_at = null, completed_at = null,
    pickup_code_at = case when p_code then now() - interval '1 hour' end
  where id = 'a3300000-0000-4000-8000-000000000001';
  update public.profiles set verified_at = null where id = pg_temp.uid('U-ACC');
  foreach v_role in array p_marks loop
    insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, status, contest_until)
    values (case v_role when 'passenger' then pg_temp.uid('U-ACC') else pg_temp.uid('U-DRV') end, v_role::public.trip_role,
      'no_show', 'a2800000-0000-4000-8000-000000000001', 'a3300000-0000-4000-8000-000000000001', 'disputed',
      now() + interval '1 day');
  end loop;
  select r.id into v_mark from public.reliability_events as r
  where r.booking_id = 'a3300000-0000-4000-8000-000000000001' order by r.id limit 1;
  insert into public.disputes (id, subject, trip_id, booking_id, reliability_event_id, opened_by, opened_role,
    against_user_id, reason_code, window_ends_at)
  values (v_dispute, p_subject::public.dispute_subject, 'a2800000-0000-4000-8000-000000000001',
    'a3300000-0000-4000-8000-000000000001', v_mark,
    case p_subject when 'passenger_no_show' then pg_temp.uid('U-ACC') when 'driver_no_show' then pg_temp.uid('U-DRV') end,
    case p_subject when 'passenger_no_show' then 'passenger' when 'driver_no_show' then 'driver' else 'system' end
      ::public.dispute_opener,
    case p_subject when 'passenger_no_show' then pg_temp.uid('U-DRV') when 'driver_no_show' then pg_temp.uid('U-ACC') end,
    case when p_subject in ('passenger_no_show', 'driver_no_show') then 'i_was_there' end, now() + interval '1 day');
  set local session_replication_role = origin;
  return v_dispute;
end;
$$;
-- The id of the mark of one role on B1.
create function pg_temp.mark(p_role text) returns bigint
language sql stable as $$
  select r.id from public.reliability_events as r
  where r.booking_id = 'a3300000-0000-4000-8000-000000000001' and r.role = p_role::public.trip_role
$$;
-- The marks argument for [role, decision, ...]: the booking's marks of those roles, each with its decision.
create function pg_temp.m(variadic p_pairs text[]) returns text
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('event_id', pg_temp.mark(p_pairs[i]), 'decision', p_pairs[i + 1])), '[]')::text
  from generate_subscripts(p_pairs, 1) as i where i % 2 = 1
$$;
-- One call of admin_resolve_dispute as p_code; arguments as literals. p_marks is jsonb text.
create function pg_temp.resolve(p_code text, p_dispute uuid, p_decision text, p_status text, p_marks text default '[]',
  p_reason text default 'The driver''s own record shows the pickup.', p_message text default null,
  p_key text default 'c4200000-0000-4000-8000-0000000000e1', p_amount text default 'null', p_aal1 boolean default false)
returns jsonb
language sql as $$
  select pg_temp.run_as(p_code, format(
    'select public.admin_resolve_dispute(%L, %L, %L, %s, %L::jsonb, %L, %L, %L)', p_dispute, p_decision, p_status,
    p_amount, p_marks, p_reason, p_message, p_key), p_aal1)
$$;
create function pg_temp.msg(p_dto jsonb) returns text language sql as $$ select p_dto ->> 'message' $$;
create function pg_temp.audits(p_dispute uuid) returns bigint
language sql as $$
  select count(*) from private.audit_log as a where a.action = 'dispute.resolve' and a.entity_id = p_dispute::text
$$;
create function pg_temp.d(p_dispute uuid) returns public.disputes
language sql as $$ select d from public.disputes as d where d.id = p_dispute $$;
create function pg_temp.bk() returns public.bookings
language sql as $$ select b from public.bookings as b where b.id = 'a3300000-0000-4000-8000-000000000001' $$;
create function pg_temp.mark_status(p_role text) returns text
language sql as $$
  select r.status::text from public.reliability_events as r
  where r.booking_id = 'a3300000-0000-4000-8000-000000000001' and r.role = p_role::public.trip_role
$$;

-- 1. The shape and the grants (03 §1.1).
select has_function('public', 'admin_resolve_dispute', array['uuid', 'public.dispute_decision',
  'public.booking_status', 'integer', 'jsonb', 'text', 'text', 'uuid'], 'admin_resolve_dispute exists');
select ok(has_function_privilege('authenticated',
  'public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb, text, text, uuid)',
  'execute'), 'authenticated may execute it');
select ok(not has_function_privilege('anon',
  'public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb, text, text, uuid)',
  'execute') and not has_function_privilege('service_role',
  'public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb, text, text, uuid)',
  'execute'), 'anon and service_role may not');
select ok((select p.prosecdef and p.proconfig = array['search_path=""'] from pg_proc as p where p.proname = 'admin_resolve_dispute' and p.pronamespace = 'public'::regnamespace),
  'it is SECURITY DEFINER with an empty search_path');
select ok(private.audit_catalogue() ?& array['role.grant', 'role.revoke', 'role.bootstrap', 'consent.grant',
  'consent.withdraw', 'trip.publish', 'trip.edit', 'booking.create', 'report.create', 'block.system_cancel',
  'console.access_denied', 'console.session_start', 'user.search', 'user.view', 'dispute.view', 'dispute.resolve'],
  'the audit catalogue keeps every earlier action and adds dispute.resolve');

-- T-VER-8: only the completing transitions reach the milestone. mark_verified is called by mark_verified_all alone;
-- mark_verified_all by the functions that perform BK-6, BK-14 and TR-8; nothing else writes verified_at; and among
-- the admin_* RPCs only the resolution (BK-14) calls it, none assigns the column.
select is((select array_agg(n.nspname || '.' || p.proname order by n.nspname,
  p.proname) from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace where n.nspname in ('public',
  'private', 'svc') and p.prosrc ~ 'mark_verified(\s|\()'), array['private.mark_verified_all'],
  'T-VER-8: only mark_verified_all calls mark_verified');
select is((select array_agg(n.nspname || '.' || p.proname order by n.nspname,
  p.proname) from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace where n.nspname in ('public',
  'private', 'svc') and p.prosrc ~ 'mark_verified_all' and p.proname <> 'mark_verified_all'),
  array['private.job_auto_close', 'private.job_complete_trips', 'public.admin_resolve_dispute',
  'public.confirm_arrival', 'public.report_arrival'], 'T-VER-8: the callers are BK-6 (three), TR-8 and BK-14');
select is((select array_agg(n.nspname || '.' || p.proname order by n.nspname,
  p.proname) from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace where n.nspname in ('public',
  'private', 'svc') and p.prosrc ~* '(set\s+verified_at|verified_at\s*:?=)'), array['private.mark_verified'],
  'T-VER-8: only mark_verified writes profiles.verified_at');

-- 2. Who may call (06 §5.2): staff with MFA only. The dispute stays open after each refusal.
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger']) as d \gset
select is(pg_temp.msg(pg_temp.resolve('U-ACC', :'d', 'void', 'completed',
  pg_temp.m('passenger', 'void'))), 'forbidden',
  'the contester may not decide their own contest');
select is(pg_temp.msg(pg_temp.resolve('U-DRV', :'d', 'void', 'completed', pg_temp.m('passenger', 'void'))),
  'forbidden', 'nor the other side');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed', pg_temp.m('passenger', 'void'),
  p_aal1 => true)), 'mfa_required', 'a moderator before MFA may not decide');

-- 3. Inputs and states, each refused with the contest left open (03 §1.3 codes).
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed', '[]', 'too short')), 'reason_required',
  'a reason under 10 characters is refused');
select is(pg_temp.msg(pg_temp.run_as('MOD',
  format( 'select public.admin_resolve_dispute(%L, ''void'', ''completed'', null, ''[]''::jsonb, ''A clear enough reason.'', null, null)',
  :'d'))), 'invalid_input', 'a missing client request id is refused');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'passenger_absent', 'no_show', pg_temp.m('passenger', 'confirm'))),
  'invalid_input', 'a decision that does not fit the subject is refused (a no-show contest takes uphold or void)');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'no_show', pg_temp.m('passenger', 'void'))),
  'invalid_input', 'void with the booking left no_show is refused');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'uphold', 'completed', pg_temp.m('passenger', 'confirm'))),
  'invalid_input', 'uphold with the booking completed is refused');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed', '[]')), 'invalid_input',
  'the marks must list the pending mark (missing)');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed', pg_temp.m('passenger', 'confirm'))),
  'invalid_input', 'a mark decision that contradicts the contest decision is refused');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed', pg_temp.m('passenger', 'void', 'passenger',
  'void'))), 'invalid_input', 'a mark listed twice is refused');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed',
  format('[{"event_id": %s, "decision": "void"}]', pg_temp.mark('passenger') + 1000))), 'invalid_input',
  'a mark that is not this booking''s is refused');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed', '{"event_id": 1}')), 'invalid_input',
  'marks that are not a list are refused');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed', pg_temp.m('passenger', 'void'),
  p_amount => '100')), 'invalid_input', 'a driver amount is refused until X6''s wallet exists');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d', 'void', 'completed', pg_temp.m('passenger', 'void'),
  p_message => repeat('x', 301))), 'invalid_input', 'a user message over 300 characters is refused');
select is(pg_temp.msg(pg_temp.resolve('MOD', 'd4200000-0000-4000-8000-0000000000ff', 'void', 'completed')),
  'not_found', 'an unknown contest is refused');
select is((pg_temp.d(:'d')).status::text, 'open', 'every refusal above left the contest open');
select is((select count(*) from public.notifications where type = 'contest.resolved'), 0::bigint, 'and sent nothing');
select is(pg_temp.audits(:'d'), 0::bigint, 'and no audit row');

-- A decided or withdrawn contest is final (06 §9.4: no reopen); a contest whose booking is not disputed is refused.
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger']) as d2 \gset
update public.disputes set status = 'withdrawn' where id = :'d2';
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d2', 'void', 'completed', pg_temp.m('passenger', 'void'))),
  'invalid_state', 'a withdrawn contest is refused');
update public.disputes set status = 'open' where id = :'d2';
update public.bookings set status = 'no_show', status_before_dispute = null
where id = 'a3300000-0000-4000-8000-000000000001';
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d2', 'void', 'completed', pg_temp.m('passenger', 'void'))),
  'invalid_state', 'a contest whose booking is not disputed is refused');

-- A moderator who is a party may not decide (the moderator is the contester, the other side, or the seat's driver).
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger']) as d3 \gset
update public.disputes set opened_by = pg_temp.uid('MOD') where id = :'d3';
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d3', 'void', 'completed', pg_temp.m('passenger', 'void'))),
  'self_action_forbidden', 'a moderator who opened the contest may not decide it');
update public.disputes set opened_by = pg_temp.uid('U-ACC'), against_user_id = pg_temp.uid('MOD') where id = :'d3';
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d3', 'void', 'completed', pg_temp.m('passenger', 'void'))),
  'self_action_forbidden', 'nor the other side');
update public.disputes set against_user_id = pg_temp.uid('U-DRV') where id = :'d3';
update public.bookings set passenger_id = pg_temp.uid('ADM') where id = 'a3300000-0000-4000-8000-000000000001';
select is(pg_temp.msg(pg_temp.resolve('ADM', :'d3', 'void', 'completed', pg_temp.m('passenger', 'void'))),
  'self_action_forbidden', 'nor an admin who rides the booking');
update public.bookings set passenger_id = pg_temp.uid('U-ACC') where id = 'a3300000-0000-4000-8000-000000000001';

-- 4. passenger_no_show void -> completed (BK-14): the mark is voided, the booking completes, the passenger earns the
-- Verified milestone (T-VER-2's BK-14 part, the seat having been boarded by code).
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger'], true) as d4 \gset
select pg_temp.resolve('MOD', :'d4', 'void', 'completed',
  pg_temp.m('passenger', 'void'), 'The pickup is in the driver''s own log.',
  'We checked the trip log.', 'c4200000-0000-4000-8000-0000000000e4') as r4 \gset
select is((pg_temp.d(:'d4')).decision::text, 'void', 'the contest records the decision');
select is((pg_temp.d(:'d4')).resolved_by, pg_temp.uid('MOD'), 'and the moderator');
select is((pg_temp.d(:'d4')).resolution_reason, 'The pickup is in the driver''s own log.', 'and the internal reason');
select ok((pg_temp.d(:'d4')).resolved_at is not null and (pg_temp.d(:'d4')).status = 'decided', 'and the time, status decided');
select is((pg_temp.bk()).status::text, 'completed', 'the booking is completed (BK-14)');
select is(pg_temp.mark_status('passenger'), 'voided', 'the contested mark is voided');
select ok((select p.verified_at is not null from public.profiles as p where p.id = pg_temp.uid('U-ACC')),
  'T-VER-2: BK-14 to completed earns the passenger the Verified milestone');
select is((select p.verified_at from public.profiles as p where p.id = pg_temp.uid('U-ACC')),
  (pg_temp.bk()).completed_at, 'at the completion instant');
select is(pg_temp.audits(:'d4'), 1::bigint, 'one dispute.resolve audit row');
select is((select a.diff from private.audit_log as a where a.action = 'dispute.resolve' and a.entity_id = :'d4'),
  '{"subject": "passenger_no_show", "decision": "void", "booking_status": "completed"}'::jsonb,
  'carrying the subject, the decision and the state, never the reason text or the message');
select is((select a.reason from private.audit_log as a where a.action = 'dispute.resolve' and a.entity_id = :'d4'),
  'The pickup is in the driver''s own log.', 'and the reason in its own column');
select is((select count(*) from public.notifications as n where n.type = 'contest.resolved' and n.ctx ->> 'dispute_id' = :'d4'),
  2::bigint, 'contest.resolved goes to both members');
select is((select n.ctx ->> 'outcome' from public.notifications as n where n.type = 'contest.resolved' and n.user_id = pg_temp.uid('U-ACC') and n.ctx ->> 'dispute_id' = :'d4'),
  'accepted', 'the contester is told it was accepted');
select is((select n.ctx ->> 'message' from public.notifications as n where n.type = 'contest.resolved' and n.user_id = pg_temp.uid('U-DRV') and n.ctx ->> 'dispute_id' = :'d4'),
  'We checked the trip log.', 'with the optional message to both');
select ok(not exists (select 1 from public.notifications as n where n.type = 'contest.resolved' and n.ctx::text like '%driver''s own log%'),
  'and the internal reason in no notification');

-- Idempotent on the client request id: the same call again changes nothing and answers the same; the same key with
-- other arguments is refused.
select is(pg_temp.resolve('MOD', :'d4', 'void', 'completed', pg_temp.m('passenger', 'void'),
  'The pickup is in the driver''s own log.', 'We checked the trip log.', 'c4200000-0000-4000-8000-0000000000e4'),
  :'r4'::jsonb, 'a replay returns the first answer');
select is(pg_temp.audits(:'d4'), 1::bigint, 'with no second audit row');
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d4', 'uphold', 'no_show', pg_temp.m('passenger', 'confirm'),
  'The pickup is in the driver''s own log.', 'We checked the trip log.', 'c4200000-0000-4000-8000-0000000000e4')),
  'idempotency_key_reused', 'the same key with other arguments is refused');
select is(pg_temp.msg(pg_temp.resolve('ADM', :'d4', 'void', 'completed', pg_temp.m('passenger', 'void'),
  p_key => 'c4200000-0000-4000-8000-0000000000e5')), 'invalid_state',
  'a decided contest is final: a new key is refused');

-- 5. uphold -> no_show: the mark is confirmed, nothing is earned, an earned milestone is untouched (T-VER-5).
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger'], true) as d5 \gset
select pg_temp.resolve('ADM', :'d5', 'uphold', 'no_show',
  pg_temp.m('passenger', 'confirm'), p_key => 'c4200000-0000-4000-8000-0000000000e6')
  as r5 \gset
select is((pg_temp.bk()).status::text, 'no_show', 'an admin upholds: the booking stays no_show');
select is(pg_temp.mark_status('passenger'), 'confirmed', 'the mark is confirmed');
select ok((select p.verified_at is null from public.profiles as p where p.id = pg_temp.uid('U-ACC')),
  'T-VER-2: a resolution to no_show earns nothing');
select is((select n.ctx ->> 'outcome' from public.notifications as n where n.type = 'contest.resolved' and n.user_id = pg_temp.uid('U-ACC') and n.ctx ->> 'dispute_id' = :'d5'),
  'not_accepted', 'the contester is told it was not accepted');

-- T-VER-2 / T-VER-5: a completion by BK-14 for a seat not boarded by code earns nothing (DL-19's amendment of 16 Dec);
-- cancelled_by_system leaves an earned milestone as it was.
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger'], false) as d6 \gset
select pg_temp.resolve('MOD', :'d6', 'void', 'completed',
  pg_temp.m('passenger', 'void'), p_key => 'c4200000-0000-4000-8000-0000000000e7')
  as r6 \gset
select ok((select p.verified_at is null from public.profiles as p where p.id = pg_temp.uid('U-ACC')),
  'a seat completed without the pickup code earns nothing');
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger'], false) as d7 \gset
update public.profiles set verified_at = '2026-11-02 07:55+02' where id = pg_temp.uid('U-ACC');
select pg_temp.resolve('MOD', :'d7', 'void', 'cancelled_by_system',
  pg_temp.m('passenger', 'void'), p_key => 'c4200000-0000-4000-8000-0000000000e8')
  as r7 \gset
select is((pg_temp.bk()).status::text, 'cancelled_by_system', 'a resolution to cancelled_by_system ends the booking');
select is((select p.verified_at from public.profiles as p where p.id = pg_temp.uid('U-ACC')),
  '2026-11-02 07:55+02'::timestamptz, 'T-VER-5: an earned milestone is as it was');

-- 6. driver_no_show: the driver contests; void clears the mark, uphold confirms it.
select pg_temp.arrange('driver_no_show', 'driver_no_show', array['driver']) as d8 \gset
select pg_temp.resolve('MOD', :'d8', 'void', 'completed',
  pg_temp.m('driver', 'void'), p_key => 'c4200000-0000-4000-8000-0000000000e9')
  as r8 \gset
select is(pg_temp.mark_status('driver'), 'voided', 'a driver_no_show contest voided clears the driver''s mark');
select is((pg_temp.bk()).status::text, 'completed', 'and the booking completes');
select pg_temp.arrange('driver_no_show', 'driver_no_show', array['driver']) as d9 \gset
select pg_temp.resolve('MOD', :'d9', 'uphold', 'driver_no_show',
  pg_temp.m('driver', 'confirm'), p_key => 'c4200000-0000-4000-8000-0000000000ea')
  as r9 \gset
select is(pg_temp.mark_status('driver'), 'confirmed', 'upheld: the driver''s mark is confirmed');
select is((pg_temp.bk()).status::text, 'driver_no_show', 'and the booking stays driver_no_show');

-- 7. conflicting_no_show (BK-13): two marks, decided together.
select pg_temp.arrange('conflicting_no_show', 'driver_no_show', array['driver', 'passenger']) as d10 \gset
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d10', 'passenger_absent', 'no_show',
  pg_temp.m('passenger', 'confirm'))), 'invalid_input',
  'both marks must be decided: one listed is refused');
select pg_temp.resolve('MOD', :'d10', 'passenger_absent', 'no_show',
  pg_temp.m('driver', 'void', 'passenger', 'confirm'), p_key => 'c4200000-0000-4000-8000-0000000000eb') as r10 \gset
select is(pg_temp.mark_status('passenger') || ',' || pg_temp.mark_status('driver'), 'confirmed,voided',
  'passenger_absent: the passenger''s mark stands, the driver''s is voided');
select is((pg_temp.bk()).status::text, 'no_show', 'and the booking is no_show');
select is((select n.ctx ->> 'outcome' from public.notifications as n where n.type = 'contest.resolved' and n.user_id = pg_temp.uid('U-ACC') and n.ctx ->> 'dispute_id' = :'d10'),
  'decided', 'a system contest has no contester: both are told it was decided');
select pg_temp.arrange('conflicting_no_show', 'driver_no_show', array['driver', 'passenger']) as d11 \gset
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d11', 'driver_absent', 'no_show',
  pg_temp.m('passenger', 'void', 'driver', 'confirm'))), 'invalid_input', 'driver_absent needs the booking driver_no_show');
select pg_temp.resolve('MOD', :'d11', 'both_void', 'cancelled_by_system',
  pg_temp.m('passenger', 'void', 'driver', 'void'), p_key => 'c4200000-0000-4000-8000-0000000000ec') as r11 \gset
select is(pg_temp.mark_status('passenger') || ',' || pg_temp.mark_status('driver'), 'voided,voided',
  'both_void: neither mark stands');
select is((pg_temp.bk()).status::text, 'cancelled_by_system', 'and the booking is cancelled_by_system');

-- 8. interrupted_trip (TR-7): no mark; the decision records, the booking's state carries the effect.
select pg_temp.arrange('interrupted_trip', 'boarded') as d12 \gset
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d12', 'uphold', 'completed',
  '[{"event_id": 1, "decision": "confirm"}]')), 'invalid_input', 'a contest with no mark takes no mark decisions');
select pg_temp.resolve('MOD', :'d12', 'void', 'completed', '[]', p_key => 'c4200000-0000-4000-8000-0000000000ed') as r12 \gset
select is((pg_temp.bk()).status::text, 'completed', 'an interrupted trip''s seat resolved to completed');

-- 9. A trip-level contest (no booking) is not decidable here: B38c adds it with its bookings.
select pg_temp.arrange('interrupted_trip', 'boarded') as d13 \gset
update public.disputes set booking_id = null where id = :'d13';
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d13', 'void', 'completed', '[]',
  p_key => 'c4200000-0000-4000-8000-0000000000ee')), 'invalid_state', 'a contest with no booking is refused');

-- A member who blocked the moderator still hears the outcome (the notice is sent as the system's).
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger']) as d14 \gset
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-ACC'), pg_temp.uid('MOD'));
select pg_temp.resolve('MOD', :'d14', 'void', 'completed', pg_temp.m('passenger', 'void'),
  p_key => 'c4200000-0000-4000-8000-0000000000ef') as r14 \gset
select is((select count(*) from public.notifications as n where n.type = 'contest.resolved'
  and n.ctx ->> 'dispute_id' = :'d14'), 2::bigint, 'a block on the moderator hides nothing: both members are told');
-- A moderator who rode the same trip (a co-passenger) is a party too.
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger']) as d15 \gset
update public.bookings set passenger_id = pg_temp.uid('MOD') where id = 'a3300000-0000-4000-8000-000000000002';
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d15', 'void', 'completed', pg_temp.m('passenger', 'void'))),
  'self_action_forbidden', 'a moderator who rode the same trip may not decide');
update public.bookings set passenger_id = pg_temp.uid('U-CXL') where id = 'a3300000-0000-4000-8000-000000000002';
update public.trips set driver_id = pg_temp.uid('MOD') where id = 'a2800000-0000-4000-8000-000000000001';
select is(pg_temp.msg(pg_temp.resolve('MOD', :'d15', 'void', 'completed', pg_temp.m('passenger', 'void'))),
  'self_action_forbidden', 'nor the trip''s driver');

-- 11. DL-19 (review of 17 Dec, L2): a completion by BK-14 also earns the trip's driver the Verified milestone when the
-- trip is completed and this seat, boarded by code, is its completed one; a seat without the code earns the driver nothing.
update public.trips set driver_id = pg_temp.uid('U-DRV') where id = 'a2800000-0000-4000-8000-000000000001'; -- (put back after 9)
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger'], true) as d17 \gset
set local session_replication_role = replica;
update public.trips set status = 'completed' where id = 'a2800000-0000-4000-8000-000000000001';
update public.profiles set verified_at = null where id = pg_temp.uid('U-DRV');
set local session_replication_role = origin;
select pg_temp.resolve('MOD', :'d17', 'void', 'completed', pg_temp.m('passenger', 'void'),
  p_key => 'c4200000-0000-4000-8000-0000000000f1') as r17 \gset
select is((pg_temp.bk()).status::text, 'completed', 'L2: the booking completes');
select is((select p.verified_at from public.profiles as p where p.id = pg_temp.uid('U-DRV')), (pg_temp.bk()).completed_at,
  'L2: the driver of the completed trip earns the Verified milestone at the completion instant');
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger'], false) as d18 \gset
update public.profiles set verified_at = null where id = pg_temp.uid('U-DRV');
select pg_temp.resolve('MOD', :'d18', 'void', 'completed', pg_temp.m('passenger', 'void'),
  p_key => 'c4200000-0000-4000-8000-0000000000f2') as r18 \gset
select ok((select p.verified_at is null from public.profiles as p where p.id = pg_temp.uid('U-DRV')),
  'L2: a seat completed without the pickup code earns the driver nothing');
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger'], true) as d19 \gset
set local session_replication_role = replica;
update public.trips set status = 'boarding' where id = 'a2800000-0000-4000-8000-000000000001';
update public.profiles set verified_at = null where id = pg_temp.uid('U-DRV');
set local session_replication_role = origin;
select pg_temp.resolve('MOD', :'d19', 'void', 'completed', pg_temp.m('passenger', 'void'),
  p_key => 'c4200000-0000-4000-8000-0000000000f3') as r19 \gset
select ok((select p.verified_at is null from public.profiles as p where p.id = pg_temp.uid('U-DRV')),
  'L2: a trip that is not completed earns its driver nothing');

-- 10. The console's own path: admin_get_dispute's pending_marks is exactly what p_marks needs (two conflicting marks).
-- (The case above made the moderator the trip's driver: put U-DRV back.)
update public.trips set driver_id = pg_temp.uid('U-DRV') where id = 'a2800000-0000-4000-8000-000000000001';
select pg_temp.arrange('passenger_no_show', 'no_show', array['passenger', 'driver']) as d16 \gset
select coalesce(pg_temp.run_as('MOD', format('select public.admin_get_dispute(%L)', :'d16')) -> 'pending_marks', '[]'::jsonb) as pm \gset
select is(:'pm'::jsonb, format('[{"event_id": %s, "role": "passenger"}, {"event_id": %s, "role": "driver"}]',
  pg_temp.mark('passenger'), pg_temp.mark('driver'))::jsonb, 'the read lists both conflicting marks');
select pg_temp.resolve('MOD', :'d16', 'void', 'completed',
  (select jsonb_agg(jsonb_build_object('event_id', m ->> 'event_id', 'decision', 'void'))::text
   from jsonb_array_elements(:'pm'::jsonb) as m),
  p_key => 'c4200000-0000-4000-8000-0000000000f0') as r16 \gset
select is((pg_temp.d(:'d16')).status::text, 'decided', 'the marks built from pending_marks decide the contest');
select is(pg_temp.run_as('MOD', format('select public.admin_get_dispute(%L)', :'d16')) -> 'pending_marks', '[]'::jsonb,
  'once decided, no mark is pending');

select * from finish();
rollback;
