-- B34 part 1 (design 03 §3.20 "Reminders are scanned, not pre-scheduled", §6 trip-tick; BUILD-STEPS B34): the trip
-- reminders. Every minute, the tick looks for reminders due in (p_now − 10 min, p_now]: for each confirmed booking at
-- its pickup − 60 and − 15 min (the pickup is the stop's promised time to a campus, the departure from one, 03 BK),
-- and for the driver of each trip with a confirmed booking at its departure − 60 and − 15 min. Each is keyed by the
-- booking or trip and the instant it was due, so a repeat is a no-op, an edited time gives a new reminder, and a
-- reminder more than 10 min late is never sent ("in 60 min" too late). The push is the generic `push.reminder_60` or
-- `push.reminder_15` (the catalogue, b13a); the inbox row's ctx carries what the inbox text reads (03 §3.20 as built,
-- B25): the trip, the booking, the campus and direction, the instants as UTC ISO strings, the driver's full name for
-- a passenger, and the role. No place and no coordinate.

create function private.job_enqueue_reminders(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v record;
  v_rows integer := 0;
  v_key text;
  v_ctx jsonb;
begin
  for v in
    -- Passengers: a confirmed seat on a trip not yet over.
    select 'passenger' as role, b.passenger_id as recipient, 'reminder.t' || m.mins as event,
      b.id::text as subject, t.id as trip_id, b.id as booking_id, t.campus_id, t.direction, t.departure_at,
      p.pickup_at, p.pickup_at - make_interval(mins => m.mins) as due,
      d.first_name || ' ' || d.last_name as driver_name
    from public.bookings as b
    join public.trips as t on t.id = b.trip_id
    left join public.trip_stops as s on s.id = b.pickup_stop_id
    -- To a campus with its pickup stop gone there is no pickup time: no reminder, rather than one at the departure.
    cross join lateral (select case when t.direction = 'to_campus' then s.promised_at
      else t.departure_at end as pickup_at) as p
    cross join (values (60), (15)) as m (mins)
    left join public.profiles as d on d.id = t.driver_id
    where b.status = 'confirmed' and b.passenger_id is not null
      and t.status in ('scheduled', 'boarding', 'in_progress')
      -- The pickup is within the trip's span (03: at most 3 h after the departure); the index reads the departure.
      and t.departure_at > p_now - interval '4 hours' and t.departure_at <= p_now + interval '60 minutes'
      and p.pickup_at is not null
      and p.pickup_at - make_interval(mins => m.mins) > p_now - interval '10 minutes'
      and p.pickup_at - make_interval(mins => m.mins) <= p_now
    union all
    -- Drivers: a trip not yet started that has a confirmed seat.
    select 'driver', t.driver_id, 'reminder.t' || m.mins, t.id::text, t.id, null, t.campus_id, t.direction,
      t.departure_at, null, t.departure_at - make_interval(mins => m.mins), null
    from public.trips as t
    cross join (values (60), (15)) as m (mins)
    where t.status in ('scheduled', 'boarding') and t.driver_id is not null
      -- The departure is within the next hour, so the index reads it; the exact window follows.
      and t.departure_at > p_now and t.departure_at <= p_now + interval '60 minutes'
      and t.departure_at - make_interval(mins => m.mins) > p_now - interval '10 minutes'
      and t.departure_at - make_interval(mins => m.mins) <= p_now
      and exists (select 1 from public.bookings as b where b.trip_id = t.id and b.status = 'confirmed')
  loop
    v_key := v.event || ':' || v.subject || ':' || floor(extract(epoch from v.due))::bigint::text;
    continue when exists (select 1 from public.notifications as n where n.dedupe_key = v_key);
    v_ctx := jsonb_build_object('trip_id', v.trip_id, 'campus_id', v.campus_id, 'direction', v.direction,
      'departure_at', to_char(v.departure_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'role', v.role);
    if v.role = 'passenger' then
      v_ctx := v_ctx || jsonb_build_object('booking_id', v.booking_id,
        'pickup_at', to_char(v.pickup_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
        || jsonb_strip_nulls(jsonb_build_object('driver_name', v.driver_name));
    end if;
    perform private.emit(v.event, v.recipient, v_ctx, v_key, p_now);
    v_rows := v_rows + 1;
  end loop;
  return v_rows;
end;
$$;
revoke all on function private.job_enqueue_reminders(timestamptz) from public, anon, authenticated, service_role;

-- 03 §6 trip-tick: B38's tick (20261216008000_b38_arrival) with the reminders added in 03 §6's order, after the request
-- expiry, each sub-step in its own block, so one failing never stops the others; one job_runs row a tick, its error
-- naming the sub-step and the SQLSTATE only.
create or replace function private.job_trip_tick(p_now timestamptz) returns integer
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
    v_rows := v_rows + private.job_advance_trips(p_now);
  exception when others then
    v_errors := v_errors || ('advance_trips: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_expire_requests(p_now);
  exception when others then
    v_errors := v_errors || ('expire_requests: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_enqueue_reminders(p_now);
  exception when others then
    v_errors := v_errors || ('enqueue_reminders: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_close_contest_windows(p_now);
  exception when others then
    v_errors := v_errors || ('close_contest_windows: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_complete_trips(p_now);
  exception when others then
    v_errors := v_errors || ('complete_trips: ' || sqlstate);
  end;
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;
revoke all on function private.job_trip_tick(timestamptz) from public, anon, authenticated, service_role;
