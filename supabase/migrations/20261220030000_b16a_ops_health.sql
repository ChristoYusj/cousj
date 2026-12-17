-- B16a part 4: ops-health's snapshot (design 01 §14.4, §14.5; 03 §6). The watchdog probe calls the Edge
-- Function ops-health with its header token; the function calls this with the server's key and decides what is
-- stale. Counts, times and job names only: never a member's data, a job's command text or an error text.
--   outbox_lag_s       how long the oldest due push row (pending, or failed and due to retry) has waited
--   outbox_failed_24h  push rows created in the 24 hours before p_now that have given up (dead); the outbox
--                      keeps no time of death, and the figure is reported, not a threshold
--   jobs               every pg_cron job: its name, schedule and active flag; its last success (a finished
--                      private.job_runs row with no error, up to p_now); its failed runs of the last 24 hours
--                      (job_runs rows with an error, and pg_cron runs that failed). A job must write job_runs
--                      under its pg_cron name, or ops-health calls it stale: every later job does (03 §6).
create function svc.ops_health(p_now timestamptz) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'outbox_lag_s', coalesce((
      select pg_catalog.floor(extract(epoch from p_now - pg_catalog.min(o.next_attempt_at)))
      from private.notification_outbox as o
      where o.status in ('pending', 'failed') and o.next_attempt_at <= p_now), 0),
    'outbox_failed_24h', (
      select pg_catalog.count(*) from private.notification_outbox as o
      where o.status = 'dead' and o.created_at > p_now - interval '24 hours' and o.created_at <= p_now),
    'jobs', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'job', j.jobname,
          'schedule', j.schedule,
          'active', j.active,
          'last_success_at', (
            select pg_catalog.max(r.finished_at) from private.job_runs as r
            where r.job = j.jobname and r.error is null and r.finished_at <= p_now),
          'failed_24h', (
            select pg_catalog.count(*) from private.job_runs as r
            where r.job = j.jobname and r.error is not null
              and r.started_at > p_now - interval '24 hours' and r.started_at <= p_now)
          + (
            select pg_catalog.count(*) from cron.job_run_details as d
            where d.jobid = j.jobid and d.status = 'failed'
              and d.start_time > p_now - interval '24 hours' and d.start_time <= p_now))
        order by j.jobname)
      from cron.job as j), '[]'::jsonb))
$$;
revoke all on function svc.ops_health(timestamptz) from public, anon, authenticated;
grant execute on function svc.ops_health(timestamptz) to service_role;
comment on function svc.ops_health(timestamptz) is
  'B16a, 01 §14.5: counts and times for ops-health (outbox lag, dead push rows, pg_cron jobs); no member data.';
