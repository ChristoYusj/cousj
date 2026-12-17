-- B31 part 1d, the request expiry (design 03 §1.1, §3.4 RQ-5, §3.20, §6 trip-tick; 02 §6.13.4): the job
-- private.job_expire_requests and the minute tick private.job_trip_tick that runs it, with one job_runs row a tick
-- and the pg_cron schedule. Everything is driven by p_now. Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(22);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- A request of p_code on T2 (U-DRV to CSM), as the owner, with its status and expiry. Returns its id.
create function pg_temp.rq(p_code text, p_status text, p_expires timestamptz) returns uuid
language sql as $$
  insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, pickup_label, status, expires_at, decided_at)
  values ('request', 'a2800000-0000-4000-8000-000000000002', pg_temp.uid(p_code), pg_temp.uid('U-DRV'), 'Jounieh highway exit',
    p_status::public.ride_request_status, p_expires, case when p_status <> 'pending' then now() - interval '1 hour' end)
  returning id
$$;

create function pg_temp.status(p_id uuid) returns text
language sql stable as $$
  select r.status::text from public.ride_requests as r where r.id = p_id
$$;

-- 1. The functions are the owner's (03 §1.1: jobs run as the owner, never from a client).
select ok(not has_function_privilege('authenticated', 'private.job_trip_tick(timestamp with time zone)', 'execute')
  and not has_function_privilege('anon', 'private.job_trip_tick(timestamp with time zone)', 'execute')
  and not has_function_privilege('authenticated', 'private.job_expire_requests(timestamp with time zone)', 'execute')
  and not has_function_privilege('anon', 'private.job_expire_requests(timestamp with time zone)', 'execute'),
  'neither job is executable by authenticated or anon');
select is((select j.schedule || ' ' || j.command from cron.job as j where j.jobname = 'trip-tick'),
  '* * * * * select private.job_trip_tick(now())', 'trip-tick runs every minute, in UTC (03 §6)');

-- 2. The rows: RQ1 (U-REQ, pending) is moved to expire 10 minutes ago in real time; others around it.
insert into public.push_tokens (user_id, token, platform, app_version)
values (pg_temp.uid('U-REQ'), 'ExponentPushToken[b31-u-req]', 'android', '1.0.0');
update public.ride_requests set expires_at = now() - interval '10 minutes' where id = 'a3100000-0000-4000-8000-000000000001';
create temp table rows_ as select
  pg_temp.rq('U-UNR', 'pending', now() + interval '1 hour') as later,
  pg_temp.rq('U-PIN', 'withdrawn', now() - interval '2 hours') as withdrawn,
  pg_temp.rq('U-PAST', 'declined', now() - interval '2 hours') as declined;

-- 3. p_now drives everything: a tick 20 minutes in the past expires nothing. The rows this file's ticks write are
-- those above runs_before: pg_cron's own trip-tick commits one every minute (as in 13-push-outbox).
-- The lock comes first: a cron tick in flight commits before the baseline, and any later one waits for the rollback.
lock table private.job_runs in share mode;
create temporary table runs_before on commit drop as select coalesce(max(r.id), 0) as id from private.job_runs as r;
select is(private.job_trip_tick(now() - interval '20 minutes'), 0, 'a tick at now − 20 min finds nothing due');
select is(pg_temp.status('a3100000-0000-4000-8000-000000000001'), 'pending', 'RQ1 is still pending: the job read p_now, not now()');

-- 4. The tick at now (03 RQ-5): RQ1 expires, the passenger is told (a push).
select is(private.job_trip_tick(now()), 1, 'a tick at now expires one request');
select is((select row(r.status, r.closed_reason, r.decided_at = now())::text from public.ride_requests as r
  where r.id = 'a3100000-0000-4000-8000-000000000001'), '(expired,expiry,t)', 'RQ1: expired, closed_reason expiry, decided at p_now');
select is((select row(n.ctx ->> 'request_id', n.ctx ->> 'trip_id',
    n.ctx ->> 'campus_id' = (select c.id::text from public.campuses as c where c.code = 'CST'), n.ctx ->> 'direction')::text
  from public.notifications as n where n.user_id = pg_temp.uid('U-REQ') and n.type = 'request.expired'),
  '(a3100000-0000-4000-8000-000000000001,a2800000-0000-4000-8000-000000000001,t,to_campus)',
  'request.expired in the passenger''s inbox, with the campus id and direction (03 §3.20)');
select is((select count(*)::int from private.notification_outbox as o
  where o.recipient_id = pg_temp.uid('U-REQ') and o.dedupe_key = 'request.expired:a3100000-0000-4000-8000-000000000001'), 1,
  'and pushed to the passenger');
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-DRV') and n.type = 'request.expired'), 0,
  'the driver gets no notice: its To answer box drops the row (03 RQ-5, as amended)');
select is(pg_temp.status((select later from rows_)), 'pending', 'a request expiring later is untouched');
select is(pg_temp.status((select withdrawn from rows_)) || ' ' || pg_temp.status((select declined from rows_)), 'withdrawn declined',
  'closed requests are untouched, though their expiry passed');

-- 5. A second run at the same instant changes nothing (idempotent).
select is(private.job_trip_tick(now()), 0, 'a second tick at the same instant expires nothing');
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-REQ') and n.type = 'request.expired'), 1,
  'and sends nothing again');

-- 6. One job_runs row a tick (02 §6.13.4): its job, its rows, no error.
select is((select count(*)::int from private.job_runs as j where j.job = 'trip-tick' and j.id > (select b.id from runs_before as b)), 3, 'three ticks, three job_runs rows');
select is((select row(j.rows, j.error, j.finished_at is not null)::text from private.job_runs as j where j.job = 'trip-tick' and j.id > (select b.id from runs_before as b)
  order by j.id desc offset 1 limit 1), '(1,,t)', 'the second tick''s row: one request, no error, finished');

-- 7. A tick later expires the later request with its own p_now, and one whose expiry is that very instant (round 1:
-- the job takes expires_at <= p_now). The push waits for no one: not_before is the tick's p_now, never the clock.
insert into public.push_tokens (user_id, token, platform, app_version)
values (pg_temp.uid('U-UNR'), 'ExponentPushToken[b31-u-unr]', 'android', '1.0.0');
create temp table edge as select pg_temp.rq('U-INV', 'pending', now() + interval '2 hours') as id;
-- Three rows: the two requests, and the fixture's live session LS1 (active for two hours from now), which the tick's
-- live-cap sub-step ends at that instant (B38a part 2, 03 §6; 49-live-topic proves that step).
select is(private.job_trip_tick(now() + interval '2 hours'), 3,
  'a tick two hours on expires the later request and the one due at that instant, and caps the fixture''s live session');
select is((select r.decided_at from public.ride_requests as r where r.id = (select later from rows_)), now() + interval '2 hours',
  'decided at that p_now');
select is(pg_temp.status((select id from edge)), 'expired', 'expires_at = p_now is due (round 1)');
select is((select o.not_before from private.notification_outbox as o
  where o.dedupe_key = 'request.expired:' || (select later from rows_)::text), now() + interval '2 hours',
  'the passenger''s push is due at the tick''s p_now, not the clock''s (round 1)');

-- 8. A failing sub-step is recorded and does not abort the tick (03 §6: each sub-step in its own block).
create or replace function private.job_expire_requests(p_now timestamptz) returns integer
language plpgsql as $$
begin
  raise exception using errcode = 'XX001', message = 'planted failure';
end;
$$;
select lives_ok($$select private.job_trip_tick(now() + interval '3 hours')$$, 'the tick survives a failing sub-step');
select is((select row(j.rows, j.error, j.finished_at is not null)::text from private.job_runs as j where j.job = 'trip-tick' and j.id > (select b.id from runs_before as b)
  order by j.id desc limit 1), '(0,"expire_requests: XX001",t)', 'its job_runs row names the sub-step and the SQLSTATE, no message');
select is((select count(*)::int from private.job_runs as j where j.job = 'trip-tick' and j.id > (select b.id from runs_before as b)), 5, 'and is written');

select * from finish();
rollback;
