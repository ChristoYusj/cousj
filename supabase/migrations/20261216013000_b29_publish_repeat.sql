-- B29 part 1c (design 03 §3.2 SE-1, §4.2 steps 6, 7, 8, 9 and Effects; 02 §6.3.1; BUILD-STEPS B29):
-- publish_trip takes a weekly repeat. The repeat's checks are step 7; a repeat takes no one-off time (step 6)
-- and no publish-time overlap check (step 8: private.materialise_series checks each date); the trip_series row
-- comes from the caller's publish quote and its dates inside the horizon are made inline (SE-1). The function is
-- re-created whole (forward-only); its one-off path is main's latest body (20261215233000_b33_own_seats: B28's
-- step 6b quote-departure check and B33's own-seats check, which stays on the one-off path: a series checks the
-- same per date with private.user_has_overlap), merged three ways at landing (Wed 16 Dec 2026).

-- 03 §4.2 step 7: a repeat's date, "YYYY-MM-DD" and a real day, else invalid_input (p_field, date). A JSON null
-- or a missing key is null.
create function private.repeat_date(p_val jsonb, p_field text) returns date
language plpgsql stable set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_val), 'null') = 'null' then
    return null;
  end if;
  if jsonb_typeof(p_val) <> 'string' or (p_val #>> '{}') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    perform private.invalid_input(p_field, 'date');
  end if;
  begin
    return (p_val #>> '{}')::date; -- ISO input, read the same whatever the DateStyle
  exception when datetime_field_overflow or invalid_datetime_format then
    perform private.invalid_input(p_field, 'date');
  end;
end;
$$;
revoke all on function private.repeat_date(jsonb, text) from public, anon, authenticated, service_role;

-- 03 §4.2: publishes one trip, or a weekly series with its dates inside the horizon (SE-1). Inputs are trimmed
-- and their control characters stripped (03 §4); no error detail echoes a coordinate (08 §20.7). Returns
-- {series_id, trip_ids, first_departure_at}; idempotent by p_client_request_id (03 §1.4).
create or replace function public.publish_trip(
  p_direction text,
  p_campus_id uuid,
  p_pin_lat double precision,
  p_pin_lng double precision,
  p_pin_label text default null,
  p_departure_at timestamptz default null,
  p_latest_arrival_at timestamptz default null,
  p_repeat jsonb default null,
  p_seats smallint default null,
  p_notes text default null,
  p_price_mode text default null,
  p_price_cap_minor bigint default null,
  p_vehicle_id uuid default null,
  p_instant_booking boolean default null,
  p_route_quote_id uuid default null,
  p_client_request_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v_campus public.campuses;
  v_direction public.trip_direction;
  v_pin extensions.geography;
  v_quote private.route_quotes;
  v_area jsonb;
  v_km double precision;
  v_label text;
  v_notes text;
  v_lead integer;
  v_latest timestamptz;
  v_span_s integer;
  v_drive_s integer;
  v_lat double precision;
  v_lng double precision;
  v_start time;
  v_end time;
  v_local timestamp;
  v_latest_local timestamp;
  v_leg_s integer;
  v_planned timestamptz;
  v_window_end timestamptz;
  v_conflict public.trips;
  v_trip_id uuid;
  v_home_label text;
  v_to constant boolean := p_direction = 'to_campus';
  c_repeat_keys constant text[] := array['weekdays', 'local_departure_time', 'local_latest_arrival_time', 'starts_on',
    'ends_on', 'skip_holidays'];
  v_key text;
  v_val jsonb;
  v_weekdays smallint[];
  v_dep_time time;
  v_latest_time time;
  v_gap_s integer;
  v_starts date;
  v_ends date;
  v_skip_holidays boolean := true;
  v_series_id uuid;
  v_made uuid[];
  v_first timestamptz;
begin
  perform private.assert_driver(v_uid);
  -- 1. Idempotency: a replay returns the stored response. The instants are hashed as epoch seconds, so a retry
  -- from a session in another time zone is the same call (round 2).
  v_response := private.idem_begin(v_uid, 'publish_trip', p_client_request_id, jsonb_build_object(
    'direction', p_direction, 'campus_id', p_campus_id, 'pin_lat', p_pin_lat, 'pin_lng', p_pin_lng,
    'pin_label', p_pin_label, 'departure_at', extract(epoch from p_departure_at),
    'latest_arrival_at', extract(epoch from p_latest_arrival_at),
    'repeat', p_repeat, 'seats', p_seats, 'notes', p_notes, 'price_mode', p_price_mode,
    'price_cap_minor', p_price_cap_minor, 'vehicle_id', p_vehicle_id, 'instant_booking', p_instant_booking,
    'route_quote_id', p_route_quote_id));
  if v_response is not null then
    return v_response;
  end if;

  -- 2. An active campus (a closed or missing one is not_found, 03 DL-18) and a direction; the pin's numbers.
  select * into v_campus from public.campuses as c where c.id = p_campus_id and c.active;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'campus_id')::text, hint = 'errors.not_found';
  end if;
  if p_direction is null or p_direction not in ('to_campus', 'from_campus') then
    perform private.invalid_input('direction', 'one_of');
  end if;
  v_direction := p_direction::public.trip_direction;
  if p_pin_lat is null or p_pin_lng is null or not (p_pin_lat between -90 and 90)
    or not (p_pin_lng between -180 and 180) then
    perform private.invalid_input('pin', 'lat_lng');
  end if;
  -- 02 §1.2, 04 §1.1: rounded to 5 decimals (about 1 m) before the point is built.
  v_lat := round(p_pin_lat::numeric, 5)::double precision;
  v_lng := round(p_pin_lng::numeric, 5)::double precision;
  v_pin := extensions.st_setsrid(extensions.st_makepoint(v_lng, v_lat), 4326)::extensions.geography;

  -- 3. The caller's unexpired publish quote for this pin, campus and direction (B15).
  v_quote := private.check_publish_quote(v_uid, p_route_quote_id, v_campus.id, v_direction, v_pin, v_now);

  -- 4. Inside Lebanon's box (04 E11) and trip.pin_distance_km from the campus's point.
  if not (v_lng between 35.10 and 36.63 and v_lat between 33.05 and 34.70) then
    raise exception using errcode = 'PT400', message = 'pin_out_of_area',
      detail = json_build_object('field', 'pin', 'rule', 'outside_lebanon')::text, hint = 'errors.pin_out_of_area';
  end if;
  v_area := private.setting('trip.pin_distance_km');
  v_km := extensions.st_distance(v_pin, v_campus.location) / 1000;
  if v_km is null or v_km < (v_area ->> 'min')::double precision or v_km > (v_area ->> 'max')::double precision then
    raise exception using errcode = 'PT400', message = 'pin_out_of_area',
      detail = json_build_object('field', 'pin',
        'rule', case when v_km > (v_area ->> 'max')::double precision then 'too_far' else 'too_close' end)::text,
      hint = 'errors.pin_out_of_area';
  end if;

  -- 5. Seats 1–4 (X1's car limit comes with X1); the label (≤ 80) and the note (≤ 300), normalised (08 §15.2).
  if p_seats is null or p_seats not between 1 and 4 then
    perform private.invalid_input('seats', 'seats_1_to_4');
  end if;
  v_label := private.clean_text(p_pin_label);
  if char_length(v_label) > 80 then
    perform private.invalid_input('pin_label', 'max_length');
  end if;
  v_notes := private.clean_text(p_notes, true);
  if char_length(v_notes) > 300 then
    perform private.invalid_input('notes', 'max_length');
  end if;

  -- 6. The one-off times (DL-6, DL-16): the lead and the horizon, the Beirut window, the promise. A repeat
  -- takes none of them (B29: its times are the repeat's, step 7).
  v_start := (private.setting('trip.local_time_window') ->> 'start')::time;
  v_end := (private.setting('trip.local_time_window') ->> 'end')::time;
  v_span_s := least((private.setting('trip.max_promise_span') #>> '{}')::integer * 3600, 10800);
  -- The table's bounds hold whatever the quote or the setting says (B28 round 1): the promise is at least a
  -- minute after departure and at most 3 h, so no raw check_violation ever reaches the client.
  v_drive_s := greatest(v_quote.duration_s, 60);
  if p_repeat is not null then
    if p_departure_at is not null then
      perform private.invalid_input('departure_at', 'not_with_repeat');
    end if;
    if p_latest_arrival_at is not null then
      perform private.invalid_input('latest_arrival_at', 'not_with_repeat');
    end if;
  else
    if p_departure_at is null then
      perform private.invalid_input('departure_at', 'required');
    end if;
    v_lead := (private.setting('trip.publish_min_lead') #>> '{}')::integer;
    v_latest := private.publish_horizon_end(v_now);
    if p_departure_at < v_now + make_interval(mins => v_lead) then
      raise exception using errcode = 'PT400', message = 'horizon_exceeded',
        detail = json_build_object('field', 'departure_at', 'rule', 'min_lead', 'minutes', v_lead,
          'earliest', v_now + make_interval(mins => v_lead))::text,
        hint = 'errors.horizon_exceeded';
    end if;
    if p_departure_at > v_latest then
      raise exception using errcode = 'PT400', message = 'horizon_exceeded',
        detail = json_build_object('field', 'departure_at', 'rule', 'horizon',
          'days', (private.setting('trip.publish_horizon') #>> '{}')::integer, 'latest', v_latest)::text,
        hint = 'errors.horizon_exceeded';
    end if;
    v_local := p_departure_at at time zone 'Asia/Beirut';
    if v_local::time < v_start or date_trunc('minute', v_local)::time > v_end then
      perform private.invalid_input('departure_at', 'local_time_window');
    end if;
    if v_to then
      if p_latest_arrival_at is null then
        perform private.invalid_input('latest_arrival_at', 'required');
      end if;
      if p_latest_arrival_at < p_departure_at + make_interval(secs => v_drive_s) then
        raise exception using errcode = 'PT400', message = 'promise_impossible',
          detail = json_build_object('field', 'latest_arrival_at', 'minutes', ceil(v_drive_s / 60.0)::integer,
            'earliest', p_departure_at + make_interval(secs => v_drive_s))::text,
          hint = 'errors.promise_impossible';
      end if;
      if p_latest_arrival_at > p_departure_at + make_interval(secs => v_span_s) then
        perform private.invalid_input('latest_arrival_at', 'max_promise_span');
      end if;
      v_latest_local := p_latest_arrival_at at time zone 'Asia/Beirut';
      if v_latest_local::date <> v_local::date or date_trunc('minute', v_latest_local)::time > v_end then
        perform private.invalid_input('latest_arrival_at', 'local_time_window');
      end if;
    elsif p_latest_arrival_at is not null then
      perform private.invalid_input('latest_arrival_at', 'from_campus_has_no_promise');
    end if;
  end if;

  -- 6b. The quote is for this departure (B28 quote-departure check): its first stop leaves at p_departure_at, to the
  -- second, since a quote made for another departure has another drive (04 §3.4). A missing time fails closed.
  if coalesce(abs(extract(epoch from p_departure_at - (v_quote.stops -> 0 ->> 'eta_at')::timestamptz)) >= 1, true) then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;

  -- 7. The weekly repeat (B29; 03 §4.2 step 7, DL-6): an object of the known keys only; the weekdays a
  -- non-empty list of distinct whole numbers 1 (Monday) to 7, stored in order; the local times "HH:MM" in
  -- 05:00–22:59; to the campus a latest arrival at least the quote's drive and at most trip.max_promise_span
  -- after the departure, from it none; starts_on a "YYYY-MM-DD" date from today (Beirut); ends_on none or from
  -- starts_on; skip_holidays a boolean, true when left out. A field is named repeat.<key>.
  if p_repeat is not null then
    if jsonb_typeof(p_repeat) <> 'object' then
      perform private.invalid_input('repeat', 'object');
    end if;
    select k into v_key from jsonb_object_keys(p_repeat) as k where k <> all (c_repeat_keys) order by k limit 1;
    if v_key is not null then
      perform private.invalid_input('repeat.' || left(v_key, 40), 'unknown_key'); -- review: never the whole key
    end if;
    v_val := p_repeat -> 'weekdays';
    if coalesce(jsonb_typeof(v_val), 'null') = 'null' then
      perform private.invalid_input('repeat.weekdays', 'required');
    end if;
    if (case when jsonb_typeof(v_val) <> 'array' then true
      else jsonb_array_length(v_val) = 0
        or exists (select 1 from jsonb_array_elements(v_val) as e where e::text !~ '^[1-7]$')
        or (select count(distinct e::text) from jsonb_array_elements(v_val) as e) <> jsonb_array_length(v_val) end) then
      perform private.invalid_input('repeat.weekdays', 'weekdays');
    end if;
    v_weekdays := array(select e::text::smallint from jsonb_array_elements(v_val) as e order by 1);
    v_val := p_repeat -> 'local_departure_time';
    if coalesce(jsonb_typeof(v_val), 'null') = 'null' then
      perform private.invalid_input('repeat.local_departure_time', 'required');
    end if;
    if jsonb_typeof(v_val) <> 'string' or (v_val #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      perform private.invalid_input('repeat.local_departure_time', 'hh_mm');
    end if;
    v_dep_time := (v_val #>> '{}')::time;
    if v_dep_time < v_start or v_dep_time > v_end then
      perform private.invalid_input('repeat.local_departure_time', 'local_time_window');
    end if;
    v_val := p_repeat -> 'local_latest_arrival_time';
    if v_to then
      if coalesce(jsonb_typeof(v_val), 'null') = 'null' then
        perform private.invalid_input('repeat.local_latest_arrival_time', 'required');
      end if;
      if jsonb_typeof(v_val) <> 'string' or (v_val #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        perform private.invalid_input('repeat.local_latest_arrival_time', 'hh_mm');
      end if;
      v_latest_time := (v_val #>> '{}')::time;
      -- Whole seconds of the same day: the times are in 05:00–23:59, so nothing wraps at midnight.
      v_gap_s := extract(epoch from v_latest_time - v_dep_time)::integer;
      if v_gap_s < v_drive_s then
        raise exception using errcode = 'PT400', message = 'promise_impossible',
          detail = json_build_object('field', 'repeat.local_latest_arrival_time',
            'minutes', ceil(v_drive_s / 60.0)::integer,
            -- Review round 1: past the window's end, or past trip.max_promise_span (its targeted check), no
            -- promise is possible, so no earliest is named.
            'earliest', case when extract(epoch from v_dep_time) + ceil(v_drive_s / 60.0) * 60
                <= extract(epoch from v_end) and ceil(v_drive_s / 60.0) * 60 <= v_span_s then to_char(make_interval(secs => (extract(epoch from v_dep_time)
              + ceil(v_drive_s / 60.0) * 60)::double precision), 'HH24:MI') end)::text,
          hint = 'errors.promise_impossible';
      end if;
      if v_gap_s > v_span_s then
        perform private.invalid_input('repeat.local_latest_arrival_time', 'max_promise_span');
      end if;
      if v_latest_time > v_end then
        perform private.invalid_input('repeat.local_latest_arrival_time', 'local_time_window');
      end if;
    elsif coalesce(jsonb_typeof(v_val), 'null') <> 'null' then
      perform private.invalid_input('repeat.local_latest_arrival_time', 'from_campus_has_no_promise');
    end if;
    v_starts := private.repeat_date(p_repeat -> 'starts_on', 'repeat.starts_on');
    if v_starts is null then
      perform private.invalid_input('repeat.starts_on', 'required');
    end if;
    if v_starts < (v_now at time zone 'Asia/Beirut')::date then
      perform private.invalid_input('repeat.starts_on', 'not_before_today');
    end if;
    v_ends := private.repeat_date(p_repeat -> 'ends_on', 'repeat.ends_on');
    if v_ends < v_starts then
      perform private.invalid_input('repeat.ends_on', 'before_starts_on');
    end if;
    v_val := p_repeat -> 'skip_holidays';
    if coalesce(jsonb_typeof(v_val), 'null') not in ('null', 'boolean') then
      perform private.invalid_input('repeat.skip_holidays', 'boolean');
    end if;
    v_skip_holidays := coalesce((v_val #>> '{}')::boolean, true);
  end if;

  -- 8. One-off: the driver's own overlap, at any campus (DL-18): a live trip of the caller whose drive (departure to
  -- planned arrival) meets [departure − 30 min, planned arrival + 30 min]. The planned arrival is the quote's
  -- drive shifted to the departure. The other trip's stored window_end_at already holds its own 30 min, so
  -- comparing with it would count the margin twice, and only when the later trip is published second (review
  -- of Wed 9 Dec 2026); the exclusion below stays the backstop. The caller's own bookings follow below (B33). A series
  -- checks each date as it makes it (03 §3.2, private.materialise_series). Review round 1 (B29 part 1c):
  -- both paths take the driver's lock here, before step 9's rate-limit row, so publish_trip's lock order is
  -- always the driver's lock, the counter row, then (a series) the new series row; materialise_series takes the
  -- lock again, which changes nothing. In the old order a series held the counter row and waited for the lock
  -- while a one-off held the lock and waited for the row: a deadlock (40P01).
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  if p_repeat is null then
    v_leg_s := greatest(0, extract(epoch from (v_quote.stops -> -1 ->> 'eta_at')::timestamptz
      - (v_quote.stops -> 0 ->> 'eta_at')::timestamptz))::integer;
    v_planned := p_departure_at + make_interval(secs => v_leg_s);
    v_window_end := coalesce(p_latest_arrival_at, v_planned) + interval '30 minutes';
    select * into v_conflict from public.trips as t
    where t.driver_id = v_uid and t.status in ('scheduled', 'boarding', 'in_progress')
      and tstzrange(t.departure_at, coalesce(t.planned_arrival_at, t.window_end_at))
        && tstzrange(p_departure_at - interval '30 minutes', v_planned + interval '30 minutes')
    order by t.departure_at, t.id
    limit 1;
    if found then
      raise exception using errcode = 'PT409', message = 'booking_conflict',
        detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
        hint = 'errors.booking_conflict';
    end if;
    -- The caller's own live seats count too (DL-18, person level): a confirmed or boarded booking whose trip's drive
    -- meets the same range. The exclusion on trips cannot see a trip that another member drives. A series checks
    -- the same with private.user_has_overlap as it makes each date (B29, materialise_series).
    select t.* into v_conflict from public.bookings as b join public.trips as t on t.id = b.trip_id
    where b.passenger_id = v_uid and b.status in ('confirmed', 'boarded')
      and t.status in ('scheduled', 'boarding', 'in_progress')
      and tstzrange(t.departure_at, coalesce(t.planned_arrival_at, t.window_end_at))
        && tstzrange(p_departure_at - interval '30 minutes', v_planned + interval '30 minutes')
    order by t.departure_at, t.id
    limit 1;
    if found then
      raise exception using errcode = 'PT409', message = 'booking_conflict',
        detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
        hint = 'errors.booking_conflict';
    end if;
  end if;

  -- 9. At most limits.trips_per_day publishes a Beirut day, every campus together (a series counts once, B29).
  perform private.rl_hit('publish_trip', v_uid::text, (private.setting('limits.trips_per_day') #>> '{}')::integer,
    interval '1 day');

  -- 10. X1, X3 and X7 come with their extras: only the defaults pass.
  if p_vehicle_id is not null then
    perform private.invalid_input('vehicle_id', 'not_available');
  end if;
  if coalesce(p_price_mode, 'auto') <> 'auto' then
    perform private.invalid_input('price_mode', 'not_available');
  end if;
  if p_price_cap_minor is not null then
    perform private.invalid_input('price_cap_minor', 'not_available');
  end if;
  if coalesce(p_instant_booking, false) then
    perform private.invalid_input('instant_booking', 'not_available');
  end if;

  -- 11. The current live-location consent, in either direction (S0-58; the student, Sat 28 Nov 2026).
  if not private.has_consent(v_uid, 'live_location', private.consent_version('live_location')) then
    raise exception using errcode = 'PT409', message = 'live_consent_required',
      detail = json_build_object('purpose', 'live_location')::text, hint = 'errors.live_consent_required';
  end if;

  -- The label is the driver's, else the quote's for the driver's end (a place or locality, 04 §3.3).
  v_home_label := coalesce(v_label, v_quote.stops -> (case when v_to then 0 else -1 end) ->> 'label');

  -- A series (SE-1): the rule with the quote's base route (its line only when the quote is not an estimate,
  -- so its occurrences are 'estimated' as a one-off from that quote would be), then each date inside the
  -- horizon, made now; one audit row and one rate-limit hit for the series.
  if p_repeat is not null then
    begin
      insert into public.trip_series (driver_id, campus_id, direction, home_pin, home_label, weekdays,
        local_departure_time, local_latest_arrival_time, seats_total, notes, starts_on, ends_on, skip_holidays,
        route_line, route_distance_m, route_duration_s)
      values (v_uid, v_campus.id, v_direction, v_pin, v_home_label, v_weekdays, v_dep_time, v_latest_time, p_seats,
        v_notes, v_starts, v_ends, v_skip_holidays,
        case when not v_quote.estimated and v_quote.provider <> 'fallback' then v_quote.route_line end,
        v_quote.distance_m, v_quote.duration_s)
      returning id into v_series_id;
    exception when check_violation then
      perform private.invalid_input('trip_series', 'check');
    end;
    begin
      v_made := private.materialise_series(v_series_id, v_now);
    exception when check_violation then
      -- Review round 1: no input is known to reach a trips CHECK here (the series' own CHECKs hold the same
      -- bounds), but its message would hold the row (the pin's EWKB), so only the field and the rule go out.
      perform private.invalid_input('trip_series', 'check');
    end;
    select min(t.departure_at) into v_first from public.trips as t where t.id = any (v_made);
    perform private.audit(v_uid, 'trip.publish', 'trip_series', v_series_id::text,
      jsonb_build_object('campus_id', v_campus.id, 'direction', v_direction), null);
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v_series_id,
      'trip_ids', to_jsonb(v_made), 'first_departure_at', v_first));
  end if;

  -- The trip (route_version 1) and its two stops, the campus end at the campus's point (03 TR-1, §3.7).
  begin
    insert into public.trips (occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at,
      latest_arrival_at, planned_arrival_at, window_end_at, seats_total, route_line, route_distance_m, route_duration_s,
      base_distance_m, base_duration_s, route_version, route_status, osrm_dataset_version, notes)
    values (v_local::date, v_uid, v_campus.id, v_direction, v_pin, v_home_label, p_departure_at,
      p_latest_arrival_at, v_planned, v_window_end, p_seats, v_quote.route_line, v_quote.distance_m,
      v_quote.duration_s, v_quote.base_distance_m, v_quote.base_duration_s, 1,
      (case when v_quote.estimated or v_quote.provider = 'fallback' then 'estimated' else 'ready' end)::public.route_status,
      v_quote.osrm_dataset_version, v_notes)
    returning id into v_trip_id;
  exception when exclusion_violation then
    -- 03 §1.3: the overlap exclusion (02 §6.3.3) never reaches the client.
    select * into v_conflict from public.trips as t
    where t.driver_id = v_uid and t.status in ('scheduled', 'boarding', 'in_progress')
      and tstzrange(t.departure_at, t.window_end_at) && tstzrange(p_departure_at, v_window_end)
    order by t.departure_at, t.id
    limit 1;
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
      hint = 'errors.booking_conflict';
  when check_violation then
    -- B28 round 1: a table CHECK the steps above did not foresee; its message would hold the row (the pin's
    -- EWKB), so only the field and the rule go out.
    perform private.invalid_input('trip', 'check');
  end;
  insert into public.trip_stops (trip_id, seq, kind, owner_id, point, label, planned_eta_at, leg_distance_m, leg_duration_s)
  select v_trip_id, s.seq, s.kind::public.stop_kind, s.owner_id, s.point, s.label, s.eta, s.leg_m, s.leg_s
  from (values
    (0, 'origin', case when v_to then v_uid end, case when v_to then v_pin else v_campus.location end,
      case when v_to then v_home_label else v_campus.short_name end, p_departure_at, null::integer, null::integer),
    (1, 'destination', case when v_to then null else v_uid end, case when v_to then v_campus.location else v_pin end,
      case when v_to then v_campus.short_name else v_home_label end, v_planned, v_quote.distance_m, v_quote.duration_s)
  ) as s (seq, kind, owner_id, point, label, eta, leg_m, leg_s);
  perform private.audit(v_uid, 'trip.publish', 'trip', v_trip_id::text,
    jsonb_build_object('campus_id', v_campus.id, 'direction', v_direction), null);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', null,
    'trip_ids', jsonb_build_array(v_trip_id), 'first_departure_at', p_departure_at));
end;
$$;
revoke all on function public.publish_trip(text, uuid, double precision, double precision, text, timestamptz, timestamptz,
  jsonb, smallint, text, text, bigint, uuid, boolean, uuid, uuid) from public, anon, service_role;
grant execute on function public.publish_trip(text, uuid, double precision, double precision, text, timestamptz,
  timestamptz, jsonb, smallint, text, text, bigint, uuid, boolean, uuid, uuid) to authenticated;
comment on function public.publish_trip(text, uuid, double precision, double precision, text, timestamptz, timestamptz,
  jsonb, smallint, text, text, bigint, uuid, boolean, uuid, uuid) is
  'B28, B29, 03 §4.2: publishes the caller''s one-off trip, or weekly series, to or from one campus from its publish quote.';
