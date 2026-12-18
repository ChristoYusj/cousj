-- B40 part 3, follow-up to the moderation-expiry job of 20261220120000 (design 03 §6, §3.17, §1.8). Two things the reviews of
-- that job asked for. (1) Expiry resumes the series the suspension paused, as an early lift does (§6: "resumes their series"):
-- a paused series dated on or before the Beirut day after the end resumes with the account; one paused beyond it is the
-- member's own pause and stays. (2) Jobs skip locked work rows (§1.8): a member whose profile row or user lock an apply or
-- lift holds is left for the next run, so the job, which keeps earlier members' locks until it commits, never waits on a
-- later one and cannot close a cycle with the apply (it takes passengers' user locks in trip order; 40P01, proven with two
-- sessions), nor on a series row that materialise_series holds. The series rows are locked between the profile row and the user lock, as the apply takes them. Forward-only:
-- the function is replaced, its privileges and its cron row stay.
create or replace function private.job_moderation_expiry(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_rows integer := 0;
  v_errors text[] := '{}'::text[];
  v_uid uuid;
  v_until timestamptz;
  v_current timestamptz;
  v_status public.account_status;
  v_series integer;
  v_locked integer;
begin
  insert into private.job_runs (job, started_at) values ('moderation-expiry', pg_catalog.clock_timestamp())
  returning id into v_run;
  for v_uid, v_until in
    select pp.user_id, pp.suspended_until from public.profile_private as pp
    where pp.account_status = 'suspended' and pp.suspended_until <= p_now order by pp.user_id
  loop
    begin
      -- 03 §1.8's order, as the apply takes it: the member's profile row, their series, then their user lock. A row an apply
      -- or lift holds is skipped (no row comes back, so the status below is null), as is a user lock that is held, since a
      -- wait there, holding earlier members' locks, could close a cycle with the apply (40P01); the next run takes them.
      select pp.account_status, pp.suspended_until into v_status, v_current from public.profile_private as pp
      where pp.user_id = v_uid for update skip locked;
      -- Re-read under the row lock (03 §1.5): a lift or a new suspension that committed since the scan has changed the row,
      -- and it has told the member itself.
      continue when v_status is distinct from 'suspended' or v_current is distinct from v_until;
      -- The series rows too are skipped when held (materialise_series' end step updates them without taking the profile row
      -- first, so a wait here could close a cycle with it): fewer rows locked than there are means one is held.
      select count(*) into v_series from public.trip_series as s where s.driver_id = v_uid and s.status in ('active', 'paused');
      select count(*) into v_locked from (select 1 from public.trip_series as s
        where s.driver_id = v_uid and s.status in ('active', 'paused') order by s.id for update skip locked) as l;
      continue when v_locked < v_series;
      if not pg_catalog.pg_try_advisory_xact_lock(private.lock_key('user', v_uid)) then
        continue;
      end if;
      perform private.recompute_account_status(v_uid, p_now);
      -- Re-checked under the lock (03 §1.5): a suspension applied meanwhile keeps the account suspended and says nothing.
      if exists (select 1 from public.profile_private as pp where pp.user_id = v_uid and pp.account_status = 'active') then
        -- 03 §6: the series it paused (until the Beirut day after its end, or an earlier date of the member's own) resume
        -- now, as an early lift resumes them; one paused beyond that day is the member's own pause and stays.
        update public.trip_series as s set status = 'active', paused_until = null
        where s.driver_id = v_uid and s.status = 'paused' and s.paused_until <= ((v_until at time zone 'Asia/Beirut')::date + 1);
        perform private.emit('moderation.lifted', v_uid, jsonb_build_object('expired', true),
          'moderation.expired:' || v_uid::text || ':' || floor(extract(epoch from v_until))::bigint::text);
        v_rows := v_rows + 1;
      end if;
    exception when others then
      v_errors := v_errors || ('expire: ' || sqlstate);
    end;
  end loop;
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;
-- The privileges are unchanged (owner only); restated so the migration says it (sql-conventions).
revoke all on function private.job_moderation_expiry(timestamptz) from public, anon, authenticated, service_role;
