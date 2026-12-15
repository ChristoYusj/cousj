-- B31 part 1d (design 03 §1.1, §1.5, §1.8, §3.4 RQ-5, §3.20, §6 trip-tick; 02 §6.13.4; BUILD-STEPS B31): a pending
-- request past its expiry becomes expired, and the passenger is told (request.expired, a push; the driver's To
-- answer box simply drops the row; decisions log, Sat 28 Nov 2026, B31 part 1d). The minute tick private.job_trip_tick runs it as its first sub-step; the
-- others of 03 §6 (advancing trips, reminders, contest windows, completion, live sessions) join with their steps.
-- Every job takes p_now and reads no clock of its own (03 §1.5).

-- 03 RQ-5: expires the pending requests whose expires_at is at or before p_now; returns how many.
create function private.job_expire_requests(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
  v public.ride_requests;
  v_trip public.trips;
  v_rows integer := 0;
begin
  -- 03 §1.8: queue-like work rows, FOR UPDATE SKIP LOCKED, each re-checked after the lock.
  for v_id in
    select r.id from public.ride_requests as r
    where r.status = 'pending' and r.expires_at <= p_now
    order by r.expires_at, r.id
    for update skip locked
  loop
    update public.ride_requests as r set status = 'expired', closed_reason = 'expiry', decided_at = p_now
    where r.id = v_id and r.status = 'pending' and r.expires_at <= p_now
    returning * into v;
    if found then
      v_rows := v_rows + 1;
      if v.passenger_id is not null then
        select * into v_trip from public.trips as t where t.id = v.trip_id;
        perform private.emit('request.expired', v.passenger_id,
          jsonb_build_object('request_id', v.id, 'trip_id', v.trip_id, 'campus_id', v_trip.campus_id,
            'direction', v_trip.direction),
          'request.expired:' || v.id::text, p_now);
      end if;
    end if;
  end loop;
  return v_rows;
end;
$$;
revoke all on function private.job_expire_requests(timestamptz) from public, anon, authenticated, service_role;

-- 03 §6 trip-tick (every minute): each sub-step in its own block, so one failing never stops the others; one
-- job_runs row a tick, its error naming the sub-step and the SQLSTATE only (no message: it could hold a value).
create function private.job_trip_tick(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_rows integer := 0;
  v_errors text[] := '{}'::text[];
begin
  insert into private.job_runs (job, started_at) values ('trip-tick', pg_catalog.clock_timestamp())
  returning id into v_run;
  begin
    v_rows := v_rows + private.job_expire_requests(p_now);
  exception when others then
    v_errors := v_errors || ('expire_requests: ' || sqlstate);
  end;
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;
revoke all on function private.job_trip_tick(timestamptz) from public, anon, authenticated, service_role;

-- 03 §6: in UTC, as the other jobs (b13a).
select cron.schedule('trip-tick', '* * * * *', 'select private.job_trip_tick(now())');
