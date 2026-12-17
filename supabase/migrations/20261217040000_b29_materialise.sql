-- B29 part 1b (design 03 §3.2, §6, §1.5, DL-6, DL-8, DL-16, DL-18, TR-1; 02 §6.3.1–§6.3.3; BUILD-STEPS B29, §0):
-- the hourly materialisation of weekly series. private.user_has_overlap is B33's (the driver's live trips and
-- live seats); private.copy_series_route gives an occurrence the series' base route and its two
-- stops; private.job_materialise_series(p_now) makes each series date whose departure is inside the publish
-- horizon, as 03 §3.2 writes it, without the renewal of standing bookings (B37 re-creates the job with it).

-- 03 §3.2: the occurrence's base route (the series' own, from its publish quote) and its two stops, as
-- publish_trip writes them (03 TR-1): to_campus, the driver's pin then the campus's point; from_campus, the
-- campus then the pin. The ETAs follow the occurrence's departure. A series with no route gives an
-- 'estimated' trip with no planned arrival.
create function private.copy_series_route(p_series uuid, p_trip uuid) returns void
language plpgsql set search_path = ''
as $$
declare
  v_series public.trip_series;
  v_trip public.trips;
  v_campus public.campuses;
  v_to boolean;
begin
  select * into strict v_series from public.trip_series as s where s.id = p_series;
  select * into strict v_trip from public.trips as t where t.id = p_trip and t.series_id = p_series;
  select * into strict v_campus from public.campuses as c where c.id = v_trip.campus_id;
  v_to := v_trip.direction = 'to_campus';
  update public.trips as t
  set route_line = v_series.route_line, route_distance_m = v_series.route_distance_m,
    route_duration_s = v_series.route_duration_s, base_distance_m = v_series.route_distance_m,
    base_duration_s = v_series.route_duration_s,
    route_status = (case when v_series.route_line is null then 'estimated' else 'ready' end)::public.route_status
  where t.id = p_trip;
  insert into public.trip_stops (trip_id, seq, kind, owner_id, point, label, planned_eta_at, leg_distance_m, leg_duration_s)
  select p_trip, s.seq, s.kind::public.stop_kind, s.owner_id, s.point, s.label, s.eta, s.leg_m, s.leg_s
  from (values
    (0, 'origin', case when v_to then v_trip.driver_id end, case when v_to then v_trip.home_pin else v_campus.location end,
      case when v_to then v_trip.home_label else v_campus.short_name end, v_trip.departure_at, null::integer, null::integer),
    (1, 'destination', case when v_to then null else v_trip.driver_id end,
      case when v_to then v_campus.location else v_trip.home_pin end,
      case when v_to then v_campus.short_name else v_trip.home_label end, v_trip.planned_arrival_at,
      v_series.route_distance_m, v_series.route_duration_s)
  ) as s (seq, kind, owner_id, point, label, eta, leg_m, leg_s);
end;
$$;
revoke all on function private.copy_series_route(uuid, uuid) from public, anon, authenticated, service_role;

-- 03 §3.2: one series' dates, from max(starts_on, today) to min(ends_on, the horizon's date), Beirut dates
-- (DL-6), stepped as whole days so the session's time zone never matters: a departure inside
-- trip.publish_min_lead or past the horizon is left (DL-16, T-SE-1); a skip date is left; a date the series
-- already made, in any status, is passed over before the holiday and overlap checks (else the occurrence would
-- conflict with itself; the key (series_id, occurrence_date) is the backstop, so a run is idempotent and never
-- makes a cancelled occurrence again); a holiday of the series' campus is recorded as holiday_skip unless
-- overridden or skip_holidays is off; a date the driver already drives is recorded as conflict_skip. Only an
-- active series makes dates (the job resumes a pause first, SE-3). Decided by Claude (B29 part 1b; decisions
-- log): a series whose driver may not drive at p_now (not an active member, or no current driver attestation,
-- 03 §1.2), whose campus is closed (DL-18) or who no longer holds the current live-location consent (B28)
-- makes nothing and records nothing. Notifications are in-app (03
-- §3.20): trip.materialised to the driver per occurrence, series.holiday_skipped and series.conflict_skipped
-- once a date (the standing passengers join with B37); private.emit drops them when the driver is the caller,
-- as at publish (SE-1). Errors propagate: the job isolates each series, publish_trip fails whole. Lock order:
-- the series row, then the driver's advisory lock (the series RPCs of part 2 keep it). Returns the trips made.
create function private.materialise_series(p_series_id uuid, p_now timestamptz) returns uuid[]
language plpgsql set search_path = ''
as $$
declare
  v_series public.trip_series;
  v_lead interval;
  v_horizon timestamptz;
  v_from date;
  v_to date;
  v_day date;
  v_dep timestamptz;
  v_latest timestamptz;
  v_planned timestamptz;
  v_window_end timestamptz;
  v_trip uuid;
  v_made uuid[] := '{}';
  v_kind public.series_exception_kind;
begin
  select * into v_series from public.trip_series as s where s.id = p_series_id for update;
  if not found or v_series.status <> 'active' then
    return v_made;
  end if;
  if not private.is_active_member(v_series.driver_id)
    or not exists (select 1 from public.attestations as a
      where a.user_id = v_series.driver_id and a.kind = 'driver_licence_insurance' and a.withdrawn_at is null
        and (a.valid_until is null or a.valid_until > p_now))
    or not exists (select 1 from public.campuses as c where c.id = v_series.campus_id and c.active)
    -- Review round 1 (B29 rebuild): publish_trip's live-location consent (B28, the student's "Keep 8 Oct
    -- rule"), asked again at each run, so a withdrawal or a newer notice stops new occurrences.
    or not private.has_consent(v_series.driver_id, 'live_location', private.consent_version('live_location')) then
    return v_made;
  end if;
  -- publish_trip's lock: the overlap read and the insert see the driver's trips whole.
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_series.driver_id));
  v_lead := make_interval(mins => (private.setting('trip.publish_min_lead') #>> '{}')::integer);
  v_horizon := private.publish_horizon_end(p_now);
  v_from := greatest(v_series.starts_on, (p_now at time zone v_series.tz)::date);
  v_to := least(coalesce(v_series.ends_on, 'infinity'::date), (v_horizon at time zone v_series.tz)::date);
  for v_day in select v_from + n from generate_series(0, v_to - v_from) as n loop
    continue when not (extract(isodow from v_day)::smallint = any (v_series.weekdays));
    v_dep := (v_day + v_series.local_departure_time) at time zone v_series.tz; -- DST-safe (03 §1.5)
    continue when v_dep <= p_now + v_lead or v_dep > v_horizon;
    continue when exists (select 1 from public.trip_series_exceptions as x
      where x.series_id = v_series.id and x.local_date = v_day and x.kind = 'skip');
    continue when exists (select 1 from public.trips as t where t.series_id = v_series.id and t.occurrence_date = v_day);
    v_latest := (v_day + v_series.local_latest_arrival_time) at time zone v_series.tz;
    v_planned := v_dep + make_interval(secs => v_series.route_duration_s);
    v_window_end := coalesce(v_latest, v_planned, v_dep + interval '2 hours') + interval '30 minutes';
    v_kind := null;
    v_trip := null;
    if v_series.skip_holidays and private.is_holiday(v_day, v_series.campus_id)
      and not exists (select 1 from public.trip_series_exceptions as x
        where x.series_id = v_series.id and x.local_date = v_day and x.kind = 'holiday_override') then
      v_kind := 'holiday_skip';
    -- B33's helper over the occurrence's whole window (the range trips_no_overlap holds, 02 §6.3.3): the driver's
    -- live trips and the driver's own live seats as a passenger (DL-18, any campus).
    elsif private.user_has_overlap(v_series.driver_id, v_dep, v_window_end) then
      v_kind := 'conflict_skip';
    else
      begin
        insert into public.trips (series_id, occurrence_date, driver_id, campus_id, direction, home_pin, home_label,
          departure_at, latest_arrival_at, planned_arrival_at, window_end_at, seats_total, route_version, notes)
        values (v_series.id, v_day, v_series.driver_id, v_series.campus_id, v_series.direction, v_series.home_pin,
          v_series.home_label, v_dep, v_latest, v_planned, v_window_end,
          v_series.seats_total, 1, v_series.notes)
        on conflict (series_id, occurrence_date) where series_id is not null do nothing
        returning id into v_trip;
      exception when exclusion_violation then
        v_kind := 'conflict_skip'; -- trips_no_overlap (02 §6.3.3), the backstop against a concurrent publish
      end;
    end if;
    if v_kind is not null then
      insert into public.trip_series_exceptions (series_id, local_date, kind)
      values (v_series.id, v_day, v_kind)
      on conflict on constraint trip_series_exceptions_key do nothing
      returning id into v_trip;
      if v_trip is not null then
        perform private.emit(case v_kind when 'holiday_skip' then 'series.holiday_skipped'
            else 'series.conflict_skipped' end, v_series.driver_id,
          jsonb_build_object('series_id', v_series.id, 'local_date', v_day),
          concat_ws(':', 'series.' || v_kind, v_series.id, v_day));
      end if;
      continue;
    end if;
    continue when v_trip is null; -- made by a concurrent run: idempotent
    perform private.copy_series_route(v_series.id, v_trip);
    perform private.emit('trip.materialised', v_series.driver_id,
      jsonb_build_object('trip_id', v_trip, 'series_id', v_series.id, 'local_date', v_day),
      'trip.materialised:' || v_trip);
    v_made := v_made || v_trip;
  end loop;
  if cardinality(v_made) > 0 then
    update public.trip_series as s
    set materialised_through = greatest(s.materialised_through,
      (select max(t.occurrence_date) from public.trips as t where t.id = any (v_made)))
    where s.id = v_series.id;
  end if;
  return v_made;
end;
$$;
revoke all on function private.materialise_series(uuid, timestamptz) from public, anon, authenticated, service_role;

-- 03 §3.2, §6 materialise-series (hourly at :05). First SE-4: a series whose ends_on has passed ends. Then each
-- active series, and each paused one whose paused_until has come (SE-3, resumed here), runs
-- private.materialise_series in its own block: a failure rolls back that series' dates only, and the run's
-- job_runs row names the series and the SQLSTATE, nothing else.
create function private.job_materialise_series(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_made integer := 0;
  v_errors text[] := '{}';
  v_series public.trip_series;
begin
  insert into private.job_runs (job, started_at) values ('materialise-series', pg_catalog.clock_timestamp())
  returning id into v_run;

  -- SE-4: ends_on has passed (03 §3.2); the standing bookings end with B37.
  update public.trip_series as s set status = 'ended', paused_until = null, ended_at = p_now
  where s.status in ('active', 'paused') and s.ends_on < (p_now at time zone s.tz)::date;

  for v_series in
    select * from public.trip_series as s
    where s.status = 'active'
       or (s.status = 'paused' and s.paused_until is not null and s.paused_until <= (p_now at time zone s.tz)::date)
    -- Review round 1 (Opus): the drivers' advisory locks are taken in ascending driver id (03 §1.8), as
    -- accept_ride_request takes its two, so the job and an accept never wait on each other in a cycle.
    order by s.driver_id, s.id
    for update skip locked
  loop
    begin
      if v_series.status = 'paused' then
        update public.trip_series as s set status = 'active', paused_until = null where s.id = v_series.id; -- SE-3
      end if;
      v_made := v_made + cardinality(private.materialise_series(v_series.id, p_now));
    exception when others then
      v_errors := v_errors || (v_series.id::text || ': ' || sqlstate);
    end;
  end loop;

  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_made,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_made;
end;
$$;
revoke all on function private.job_materialise_series(timestamptz) from public, anon, authenticated, service_role;

-- 03 §6: hourly at :05, UTC.
select cron.schedule('materialise-series', '5 * * * *', 'select private.job_materialise_series(now())');
