-- B39 follow-up (coordinator decision, Thu 17 Dec 2026, recorded in #440's note; design 08 §6.3, §6.4 (2); 02 §6.5.1;
-- 03 §4.9; BUILD-STEPS B39 part 2): a thread past conversations.purge_after is hidden from both members, so a member
-- report or a trip report filed WITH the reporter's yes to the conversation must never freeze that thread as
-- evidence nor set its legal hold. The report itself is still filed (a report is a safety act), without the thread.
-- A message report in a purged thread is not_found (#440, helper private.report_conversation_member): not tested here.
-- Fictitious personas; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(9);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- create_report as a persona: {"ok": response} or {state, message, detail}. Kept.
create function pg_temp.report(p_code text, p_kind text, p_target text, p_category text, p_source text,
  p_incl boolean default true) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    v := jsonb_build_object('ok', public.create_report(p_kind, p_target, p_category, p_source, null, p_incl, null));
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
    v := jsonb_build_object('state', v_state, 'message', v_message, 'detail', v_detail);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- What the report froze: (outcome, its conversation, the evidence's message count, C1's legal hold now).
create function pg_temp.frozen(p jsonb) returns text
language sql volatile as $$
  select row(case when p ? 'ok' then 'ok' else p ->> 'message' end, r.conversation_id,
    jsonb_array_length(r.evidence -> 'messages'),
    (select c.legal_hold from public.conversations as c where c.id = 'a3500000-0000-4000-8000-000000000001'))::text
  from (select 1) as one
  left join public.reports as r on r.id = (p #>> '{ok,report_id}')::uuid
$$;

-- C1 (a3500000-...0001, U-DRV and U-ACC, trip T1) has three messages and, here, no legal hold.
update public.conversations set legal_hold = false where id = 'a3500000-0000-4000-8000-000000000001';

-- 1-2. Controls, before the purge date: with the yes, the report freezes C1's three messages and holds it.
create temp table r1 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'spam', 'profile') as v;
select is(pg_temp.frozen((select v from r1)), '(ok,a3500000-0000-4000-8000-000000000001,3,t)',
  'before the purge date a member report with the yes freezes C1 and holds it');
update public.conversations set legal_hold = false where id = 'a3500000-0000-4000-8000-000000000001';
create temp table r2 as select pg_temp.report('U-ACC', 'trip', 'a2800000-0000-4000-8000-000000000001', 'other', 'trip') as v;
select is(pg_temp.frozen((select v from r2)), '(ok,a3500000-0000-4000-8000-000000000001,3,t)',
  'and so does a trip report with the yes');

-- 3. Past purge_after, not held: the report is filed, the thread is neither captured nor held.
update public.conversations set legal_hold = false, read_only_at = now() - interval '2 days',
  purge_after = now() - interval '1 day' where id = 'a3500000-0000-4000-8000-000000000001';
select is(pg_temp.frozen(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'unsafe_driving', 'profile')),
  '(ok,,0,f)', 'a purged thread is not frozen by a member report with the yes, and not held');

-- 3b. Both directions of the pair: the thread's driver reporting its passenger is not frozen or held either (the
-- bracketed member pick, so the purge term guards both sides of the pair).
select is(pg_temp.frozen(pg_temp.report('U-DRV', 'member', pg_temp.uid('U-ACC')::text, 'harassment', 'profile')),
  '(ok,,0,f)', 'the driver reporting the passenger with the yes: a purged thread is not frozen, not held');

-- 4. The date itself counts as purged (the chat RPCs use `purge_after <= now()`).
update public.conversations set purge_after = now() where id = 'a3500000-0000-4000-8000-000000000001';
select is(pg_temp.frozen(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'discrimination', 'profile')),
  '(ok,,0,f)', 'purge_after = now() is purged: not frozen, not held');

-- 5. A trip report: the trip block is still in the evidence, the thread is not.
create temp table r5 as select pg_temp.report('U-ACC', 'trip', 'a2800000-0000-4000-8000-000000000001',
  'inappropriate_message', 'trip') as v;
select is(pg_temp.frozen((select v from r5)), '(ok,,0,f)', 'a purged thread is not frozen by a trip report with the yes');
select is((select (r.evidence -> 'trip') is not null and (r.evidence -> 'target') is not null from r5
  join public.reports as r on r.id = (r5.v #>> '{ok,report_id}')::uuid), true,
  'the trip report keeps its trip and target evidence');

-- 6. Held and past the date: the report is filed without the thread, and the hold is left as it was.
update public.conversations set legal_hold = true, purge_after = now() - interval '1 day'
where id = 'a3500000-0000-4000-8000-000000000001';
select is(pg_temp.frozen(pg_temp.report('U-ACC', 'trip', 'a2800000-0000-4000-8000-000000000001', 'spam', 'trip')),
  '(ok,,0,t)', 'a held purged thread is not frozen either, and its hold is untouched');

-- 7. Only the two control reports (and the seeded RP1) name C1.
select is((select count(*)::int from public.reports where conversation_id = 'a3500000-0000-4000-8000-000000000001'), 3,
  'no report filed past the purge date names the thread');

select * from finish();
rollback;
