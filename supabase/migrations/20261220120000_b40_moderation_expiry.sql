-- B40 part 3, last piece (FC1c): the moderation-expiry job (design 03 §3.17, §6). private.job_moderation_expiry returns an
-- account to active when its suspension ends (or keeps it suspended for the later one that remains), and tells the member
-- once. It runs every five minutes. The effects, the lift and private.recompute_account_status are 20261220110000.

-- 03 §6 moderation-expiry (every five minutes): a suspension whose end has passed returns the account to active (or to the
-- later one that remains), and the member is told. Each account in its own block, so one failing never stops the others.
create function private.job_moderation_expiry(p_now timestamptz default now()) returns integer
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
begin
  insert into private.job_runs (job, started_at) values ('moderation-expiry', pg_catalog.clock_timestamp())
  returning id into v_run;
  for v_uid, v_until in
    select pp.user_id, pp.suspended_until from public.profile_private as pp
    where pp.account_status = 'suspended' and pp.suspended_until <= p_now order by pp.user_id
  loop
    begin
      -- 03 §1.8's order, as the apply takes it: the member's profile row, then their user lock.
      select pp.account_status, pp.suspended_until into v_status, v_current from public.profile_private as pp
      where pp.user_id = v_uid for update;
      perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
      -- Re-read under the lock (03 §1.5): a lift or a new suspension that committed since the scan has changed the row,
      -- and it has told the member itself.
      continue when v_status is distinct from 'suspended' or v_current is distinct from v_until;
      perform private.recompute_account_status(v_uid, p_now);
      -- Re-checked under the lock (03 §1.5): a suspension applied meanwhile keeps the account suspended and says nothing.
      if exists (select 1 from public.profile_private as pp where pp.user_id = v_uid and pp.account_status = 'active') then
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

-- 03 §6: in UTC, as the other jobs.
select cron.schedule('moderation-expiry', '4-59/5 * * * *', 'select private.job_moderation_expiry(now())');
