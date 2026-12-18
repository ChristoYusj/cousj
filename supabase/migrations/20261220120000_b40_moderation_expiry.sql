-- B40 part 3, last piece (FC1c): the moderation-expiry job (design 03 §6 moderation-expiry, §3.17). A suspension whose end
-- has passed returns the account to active (or keeps it suspended while a later suspension remains), and the member is told.
-- Every five minutes; each account in its own block, so one failing never stops the others. Owner only (no grant).
-- A member whose profile row or user lock an apply or lift holds is left for the next run (03 §1.8: jobs skip locked work rows), so the
-- job never waits on a row while it holds another account's locks. The series a suspension paused resume with the account (03 §6).
create function private.job_moderation_expiry(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_rows integer := 0;
  v_errors text[] := '{}'::text[];
  v_uid uuid;
  v_until timestamptz;
begin
  insert into private.job_runs (job, started_at) values ('moderation-expiry', pg_catalog.clock_timestamp())
  returning id into v_run;
  for v_uid, v_until in
    select pp.user_id, pp.suspended_until from public.profile_private as pp
    where pp.account_status = 'suspended' and pp.suspended_until <= p_now order by pp.user_id
  loop
    begin
      -- 03 §1.8's order, as the apply takes it: the member's profile row, their series, then their user lock.
      perform 1 from public.profile_private as pp where pp.user_id = v_uid for update skip locked;
      if not found then
        continue;
      end if;
      perform 1 from public.trip_series as s where s.driver_id = v_uid and s.status in ('active', 'paused') order by s.id for update;
      -- Not waited for: the apply takes passengers' user locks in trip order, so a wait here, holding earlier members' locks,
      -- could close a cycle with it (40P01). A locked member is left for the next run.
      if not pg_catalog.pg_try_advisory_xact_lock(private.lock_key('user', v_uid)) then
        continue;
      end if;
      perform private.recompute_account_status(v_uid, p_now);
      -- Re-checked under the lock (03 §1.5): a suspension applied meanwhile keeps the account suspended and says nothing.
      if exists (select 1 from public.profile_private as pp where pp.user_id = v_uid and pp.account_status = 'active') then
        -- The series it paused (until the Beirut day after its end, or an earlier date of the member's own) resume now,
        -- as an early lift resumes them; one paused beyond that day is the member's own pause and stays.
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
revoke all on function private.job_moderation_expiry(timestamptz) from public, anon, authenticated, service_role;
comment on function private.job_moderation_expiry(timestamptz) is
  'moderation-expiry (03 §6): returns an account to active when its last suspension has ended, and tells the member; each account in its own block.';

select cron.schedule('moderation-expiry', '4-59/5 * * * *', 'select private.job_moderation_expiry(now())');
