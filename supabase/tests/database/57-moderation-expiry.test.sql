-- B40 part 3, last piece (FC1c): the moderation-expiry job (design 03 §6, §3.17), private.job_moderation_expiry. Its own
-- fixtures: U-ACC and U-INV are suspended for 7 days, U-REQ for 30 days, by the moderator MOD. The effects of a suspension
-- and the lift are 56-sanctions-suspend; here only the end of one. Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(22);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$ select p.user_id from tests.personas as p where p.code = p_code $$;
-- A suspension as the apply writes it (the action row, then the account recomputed), without its other effects.
create function pg_temp.suspend(p_code text, p_days int) returns void language plpgsql as $$
begin
  insert into public.moderation_actions (target_user_id, moderator_id, action, suspend_days, starts_at, ends_at, reason)
  values (pg_temp.uid(p_code), pg_temp.uid('MOD'), 'suspend', p_days, now(), now() + make_interval(days => p_days),
    'Repeated rude messages (fixture).');
  perform private.recompute_account_status(pg_temp.uid(p_code), now());
end;
$$;
create function pg_temp.acct(p_code text) returns jsonb language sql as $$
  select jsonb_build_object('status', pp.account_status, 'until', pp.suspended_until)
  from public.profile_private as pp where pp.user_id = pg_temp.uid(p_code) $$;
create function pg_temp.notes(p_code text) returns bigint language sql as $$
  select count(*) from public.notifications as n where n.user_id = pg_temp.uid(p_code) and n.type = 'moderation.lifted' $$;

create temp table t0 as select clock_timestamp() as t;
select pg_temp.suspend('U-ACC', 7);
select pg_temp.suspend('U-INV', 7);
select pg_temp.suspend('U-REQ', 30);

select is(private.job_moderation_expiry(now() + interval '3 days'), 0, 'three days in, nothing has ended');
select is(pg_temp.acct('U-ACC') ->> 'status', 'suspended', 'and a suspension stands');
select is(pg_temp.notes('U-ACC'), 0::bigint, 'and nobody is told it has ended');

-- The fixtures hold suspended accounts of their own: those due by day eight are counted before the job runs.
create temp table due as select pp.user_id from public.profile_private as pp
  where pp.account_status = 'suspended' and pp.suspended_until <= now() + interval '8 days';
select is((select count(*) from due where user_id in (pg_temp.uid('U-ACC'), pg_temp.uid('U-INV'))), 2::bigint, 'our two 7-day suspensions are due on day eight');
select is(private.job_moderation_expiry(now() + interval '8 days'), (select count(*)::int from due), 'on day eight the job returns each one it ended');
select is(pg_temp.acct('U-ACC'), jsonb_build_object('status', 'active', 'until', null), 'the account is active again');
select is(pg_temp.acct('U-INV') ->> 'status', 'active', 'and so is the other one');
select is(pg_temp.acct('U-REQ') ->> 'status', 'suspended', 'the 30-day suspension is not ended');
select is((select n.ctx from public.notifications as n where n.user_id = pg_temp.uid('U-ACC') and n.type = 'moderation.lifted'),
  jsonb_build_object('expired', true), 'the member is told it has ended, as an expiry');
select is(pg_temp.notes('U-INV'), 1::bigint, 'each member is told once');
select is(private.job_moderation_expiry(now() + interval '9 days'), 0, 'a second run finds nothing');
select is(pg_temp.notes('U-ACC'), 1::bigint, 'and tells nobody again');

-- A later suspension keeps the account suspended: the 7-day one ends, the 30-day one stands, so nothing is said.
select pg_temp.suspend('U-UNR', 7);
select pg_temp.suspend('U-UNR', 30);
select is(private.job_moderation_expiry(now() + interval '8 days'), 0, 'a member with a longer suspension still to run is not ended');
select is(pg_temp.notes('U-UNR'), 0::bigint, 'and is not told');

-- The series a suspension paused resume with the account (03 §6): S1 is U-DRV's, paused as the suspension sets it, until the
-- Beirut day after its end. A series paused beyond that day is the member's own pause and stays.
select pg_temp.suspend('U-DRV', 7);
update public.trip_series set status = 'paused', paused_until = ((now() + interval '7 days') at time zone 'Asia/Beirut')::date + 1
  where id = 'a2900000-0000-4000-8000-000000000001';
select is(private.job_moderation_expiry(now() + interval '3 days'), 0, 'U-DRV is not ended three days in');
select is((select s.status::text from public.trip_series as s where s.id = 'a2900000-0000-4000-8000-000000000001'), 'paused',
  'and the series stays paused');
select private.job_moderation_expiry(now() + interval '8 days');
select is((select jsonb_build_object('status', s.status, 'until', s.paused_until) from public.trip_series as s
  where s.id = 'a2900000-0000-4000-8000-000000000001'), jsonb_build_object('status', 'active', 'until', null),
  'when the suspension ends the series is active again');
select pg_temp.suspend('U-DRV', 7);
update public.trip_series set status = 'paused', paused_until = ((now() + interval '40 days') at time zone 'Asia/Beirut')::date
  where id = 'a2900000-0000-4000-8000-000000000001';
select private.job_moderation_expiry(now() + interval '8 days');
select is((select s.status::text || ' ' || pg_temp.acct('U-DRV')::text from public.trip_series as s
  where s.id = 'a2900000-0000-4000-8000-000000000001'), 'paused {"until": null, "status": "active"}',
  'a pause of the member''s own, beyond that day, stays while the account is active');

-- The job's re-check under its lock (03 §1.5): a profile row that still says "ended" while a suspension is in force
-- (as when one is applied between the job's scan and its lock) stays suspended, and nobody is told it has ended.
update public.profile_private set suspended_until = now() - interval '1 minute' where user_id = pg_temp.uid('U-REQ');
select is(private.job_moderation_expiry(now()), 0, 'a suspension applied meanwhile is not ended by the job');
select is(pg_temp.acct('U-REQ') ->> 'status', 'suspended', 'and the account stays suspended');

select cmp_ok((select count(*) from private.job_runs as j where j.job = 'moderation-expiry' and j.error is null
    and j.started_at >= (select t from t0)), '=', 8::bigint, 'each of our eight runs is recorded without an error');
select is((select count(*) from cron.job as j where j.jobname = 'moderation-expiry' and j.schedule = '4-59/5 * * * *'), 1::bigint,
  'and the job is scheduled every five minutes');

select * from finish();
rollback;
