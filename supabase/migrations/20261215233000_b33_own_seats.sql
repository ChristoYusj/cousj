-- B33 part 3a (design 03 §4.2 step 8, §4.5 step 8, DL-18; 02 §6.4.5; BUILD-STEPS §0): the person's own live seats
-- (confirmed or boarded bookings) join the overlap checks the person-level rule needs. publish_trip (B28) compared
-- the new trip with the caller's own trips only, so a member holding a seat as a passenger could publish a trip in
-- the same hours and be driver and passenger at once; create_ride_request (B31 part 1b) read only the trips the
-- caller drives. Both are re-created unchanged but for one block after that check:
--   publish_trip refuses a live seat whose trip's drive (departure to planned arrival, else its live window end)
--   meets [departure - 30 min, planned arrival + 30 min), as 20261128170000_b28_review_fixes.sql reads the driver's
--   own trips (the body is 20261215080000_b28_quote_departure.sql's, its quote-departure check kept);
--   create_ride_request refuses a live seat for the same need (the same direction on the same Beirut
--   date, any campus) or on a trip whose window meets the requested one, as accept would (private.user_has_overlap).
-- Each names the seat's trip, the caller's own. The person's advisory lock (03 §1.8 level 4) is held before either
-- read. A merged migration never changes (02 §13.1 rule 2), so both functions are re-created here.

-- 03 §4.2: publish_trip, as 20261215080000_b28_quote_departure.sql made it, with the driver's seats (above).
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

  -- 6. The one-off times (DL-6, DL-16): the lead and the horizon, the Beirut window, the promise.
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
  v_start := (private.setting('trip.local_time_window') ->> 'start')::time;
  v_end := (private.setting('trip.local_time_window') ->> 'end')::time;
  v_local := p_departure_at at time zone 'Asia/Beirut';
  if v_local::time < v_start or date_trunc('minute', v_local)::time > v_end then
    perform private.invalid_input('departure_at', 'local_time_window');
  end if;
  if v_to then
    if p_latest_arrival_at is null then
      perform private.invalid_input('latest_arrival_at', 'required');
    end if;
    -- The table's bounds hold whatever the quote or the setting says (B28 round 1): the promise is at least a
    -- minute after departure and at most 3 h, so no raw check_violation ever reaches the client.
    v_drive_s := greatest(v_quote.duration_s, 60);
    if p_latest_arrival_at < p_departure_at + make_interval(secs => v_drive_s) then
      raise exception using errcode = 'PT400', message = 'promise_impossible',
        detail = json_build_object('field', 'latest_arrival_at', 'minutes', ceil(v_drive_s / 60.0)::integer,
          'earliest', p_departure_at + make_interval(secs => v_drive_s))::text,
        hint = 'errors.promise_impossible';
    end if;
    v_span_s := least((private.setting('trip.max_promise_span') #>> '{}')::integer * 3600, 10800);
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

  -- 6b. The quote is for this departure (B28 quote-departure check): its first stop leaves at p_departure_at, to the
  -- second, since a quote made for another departure has another drive (04 §3.4). A missing time fails closed.
  if coalesce(abs(extract(epoch from p_departure_at - (v_quote.stops -> 0 ->> 'eta_at')::timestamptz)) >= 1, true) then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;

  -- 7. A weekly repeat comes with B29.
  if p_repeat is not null then
    perform private.invalid_input('repeat', 'not_available');
  end if;

  -- 8. The driver's own overlap, at any campus (DL-18): a live trip of the caller whose drive (departure to
  -- planned arrival) meets [departure − 30 min, planned arrival + 30 min]. The planned arrival is the quote's
  -- drive shifted to the departure. The other trip's stored window_end_at already holds its own 30 min, so
  -- comparing with it would count the margin twice, and only when the later trip is published second (review
  -- of Wed 9 Dec 2026); the exclusion below stays the backstop. The caller's own bookings follow below (B33).
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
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
  -- meets the same range. The exclusion on trips cannot see a trip that another member drives.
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

  -- The trip (route_version 1) and its two stops, the campus end at the campus's point (03 TR-1, §3.7). The
  -- label is the driver's, else the quote's for the driver's end (a place or locality, 04 §3.3).
  v_home_label := coalesce(v_label, v_quote.stops -> (case when v_to then 0 else -1 end) ->> 'label');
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
  'B28, 03 §4.2: publishes the caller''s one-off trip to or from one campus from its publish quote.';

-- 03 §4.5: create_ride_request, as 20261128210000_b31_request_rpcs.sql made it, with the caller's seats (above).
create or replace function public.create_ride_request(
  p_trip_id uuid,
  p_pickup_lat double precision,
  p_pickup_lng double precision,
  p_pickup_label text,
  p_note text default null,
  p_scope text default 'occurrence',
  p_passenger_request_id uuid default null,
  p_expected_price_minor bigint default null,
  p_client_request_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v_lat double precision;
  v_lng double precision;
  v_pin extensions.geography;
  v_label text;
  v_note text;
  v_trip public.trips;
  v_campus public.campuses;
  v_area jsonb;
  v_km double precision;
  v_expires timestamptz;
  v_conflict public.trips;
  v_max integer;
  v_id uuid;
  v_found boolean;
begin
  -- Auth (03 §4.5): an active member.
  perform private.assert_active_member(v_uid);
  v_response := private.idem_begin(v_uid, 'create_ride_request', p_client_request_id, jsonb_build_object(
    'trip_id', p_trip_id, 'pickup_lat', p_pickup_lat, 'pickup_lng', p_pickup_lng, 'pickup_label', p_pickup_label,
    'note', p_note, 'scope', p_scope, 'passenger_request_id', p_passenger_request_id,
    'expected_price_minor', p_expected_price_minor));
  if v_response is not null then
    return v_response;
  end if;

  -- The inputs, before any lock: the pin's numbers, the label (≤ 80, required) and the note (≤ 200), normalised
  -- (08 §15.2); the scope; what later steps bring (weekly with B29, a pin with B32, a price with X3: each refused as not_available until then).
  if p_pickup_lat is null or p_pickup_lng is null or not (p_pickup_lat between -90 and 90)
    or not (p_pickup_lng between -180 and 180) then
    perform private.invalid_input('pin', 'lat_lng');
  end if;
  v_lat := round(p_pickup_lat::numeric, 5)::double precision;
  v_lng := round(p_pickup_lng::numeric, 5)::double precision;
  v_pin := extensions.st_setsrid(extensions.st_makepoint(v_lng, v_lat), 4326)::extensions.geography;
  v_label := private.clean_text(p_pickup_label);
  if v_label is null then
    perform private.invalid_input('pickup_label', 'required');
  end if;
  if char_length(v_label) > 80 then
    perform private.invalid_input('pickup_label', 'max_length');
  end if;
  v_note := private.clean_text(p_note, true);
  -- The setting has no maximum; the column's CHECK holds 200 whatever it says (round 1).
  if char_length(v_note) > least((private.setting('request.note_max_chars') #>> '{}')::integer, 200) then
    perform private.invalid_input('note', 'max_length');
  end if;
  if p_scope is null or p_scope not in ('occurrence', 'weekly') then
    perform private.invalid_input('scope', 'one_of');
  end if;
  if p_scope = 'weekly' then
    perform private.invalid_input('scope', 'not_available');
  end if;
  if p_passenger_request_id is not null then
    perform private.invalid_input('passenger_request_id', 'not_available');
  end if;
  if p_expected_price_minor is not null then
    perform private.invalid_input('expected_price_minor', 'not_available');
  end if;

  -- 1. Lock the trip, then the caller (03 §1.8: trips before the per-user lock).
  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  v_found := found;
  if v_found and v_trip.driver_id = v_uid then
    -- 05 §4.4: "You can't request a seat on your own trip" (invalid_input, own_trip; round 1).
    perform private.invalid_input('trip_id', 'own_trip');
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));

  -- 2. Visible to the caller: scheduled, an active driver, no block either way; else not_found (03 §1.3).
  if not v_found or v_trip.status <> 'scheduled' or v_trip.driver_id is null
    or not private.is_active_member(v_trip.driver_id) or private.is_blocked_between(v_uid, v_trip.driver_id) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;

  -- 3. The expiry must be ahead (DL-11): least(departure − request.expiry_before_departure, now + request.ttl).
  v_expires := least(
    v_trip.departure_at - make_interval(mins => (private.setting('request.expiry_before_departure') #>> '{}')::integer),
    v_now + make_interval(hours => (private.setting('request.ttl') #>> '{}')::integer));
  if v_expires <= v_now then
    raise exception using errcode = 'PT409', message = 'too_late',
      detail = json_build_object('closed_at', v_expires)::text, hint = 'errors.too_late';
  end if;

  -- 4. A free seat.
  if v_trip.is_full then
    raise exception using errcode = 'PT409', message = 'trip_full',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.trip_full';
  end if;

  -- 6. The pin: inside Lebanon's box and trip.pin_distance_km from the trip's campus (04 E11), as publish_trip
  -- checks it; the two copies merge into B30's private.check_pin_area when B30 lands (decisions log).
  select * into v_campus from public.campuses as c where c.id = v_trip.campus_id;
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

  -- 7. No pending or accepted request or invite for this pair.
  if exists (select 1 from public.ride_requests as r
             where r.trip_id = v_trip.id and r.passenger_id = v_uid and r.status in ('pending', 'accepted')) then
    raise exception using errcode = 'PT409', message = 'duplicate_request',
      detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.duplicate_request';
  end if;

  -- 8. No live trip the caller drives that meets this one (DL-18, any campus); its bookings join with B33 (the overlap helper is B29's, not built yet).
  select * into v_conflict from public.trips as t
  where t.driver_id = v_uid and t.status in ('scheduled', 'boarding', 'in_progress')
    and tstzrange(t.departure_at, t.window_end_at) && tstzrange(v_trip.departure_at, v_trip.window_end_at)
  order by t.departure_at, t.id
  limit 1;
  if found then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
      hint = 'errors.booking_conflict';
  end if;
  -- B33 part 3a (03 §4.5 step 8, DL-18): nor a live seat of the caller for the same need (the same direction on the
  -- same Beirut date, any campus) or on a trip whose window meets this one's; the detail names that trip, the
  -- caller's own. The caller's lock (level 4) is held since step 1.
  select t.* into v_conflict from public.bookings as b join public.trips as t on t.id = b.trip_id
  where b.passenger_id = v_uid and b.status in ('confirmed', 'boarded')
    and ((t.direction = v_trip.direction
        and (t.departure_at at time zone 'Asia/Beirut')::date = (v_trip.departure_at at time zone 'Asia/Beirut')::date)
      or tstzrange(t.departure_at, t.window_end_at) && tstzrange(v_trip.departure_at, v_trip.window_end_at))
  order by t.departure_at, t.id
  limit 1;
  if found then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
      hint = 'errors.booking_conflict';
  end if;

  -- 9. The caps: request.max_pending_per_passenger pending (its own detail, naming the setting, as 05 §4.4 expects), then
  -- request.max_created_per_day a Beirut day (08 §14).
  v_max := (private.setting('request.max_pending_per_passenger') #>> '{}')::integer;
  if (select count(*) from public.ride_requests as r where r.passenger_id = v_uid and r.status = 'pending') >= v_max then
    raise exception using errcode = 'PT429', message = 'rate_limited',
      detail = json_build_object('limit', 'request.max_pending_per_passenger', 'max', v_max)::text,
      hint = 'errors.rate_limited';
  end if;
  perform private.rl_hit('create_ride_request', v_uid::text,
    (private.setting('request.max_created_per_day') #>> '{}')::integer, interval '1 day');

  -- RQ-1: the pending request; the driver is told (03 §3.20: request.created, a push).
  begin
    insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, scope, pickup_point, pickup_label, note,
      status, expires_at)
    values ('request', v_trip.id, v_uid, v_trip.driver_id, 'occurrence', v_pin, v_label, v_note, 'pending', v_expires)
    returning id into v_id;
  exception
    when unique_violation then
      -- 02 §6.4.3: the pending key, if a concurrent call got there first.
      raise exception using errcode = 'PT409', message = 'duplicate_request',
        detail = json_build_object('trip_id', v_trip.id)::text, hint = 'errors.duplicate_request';
    when check_violation then
      -- A table CHECK the steps above did not foresee: its message would hold the row (the pickup, the note), so
      -- only the field and the rule go out, as in publish_trip (round 1).
      perform private.invalid_input('request', 'check');
  end;
  perform private.emit('request.created', v_trip.driver_id,
    -- 03 §3.20: campus_id in ctx, the app renders the short name (T-CAMP-9; round 1).
    jsonb_build_object('request_id', v_id, 'trip_id', v_trip.id, 'campus_id', v_trip.campus_id,
      'direction', v_trip.direction),
    'request.created:' || v_id::text);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('request_id', v_id,
    'expires_at', v_expires, 'price_seen_minor', null));
end;
$$;
revoke all on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid)
  from public, anon, service_role;
grant execute on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid)
  to authenticated;
comment on function public.create_ride_request(uuid, double precision, double precision, text, text, text, uuid, bigint, uuid) is
  'B31, 03 §4.5: asks for a seat on a published trip from a pickup pin, with an optional note; the driver is told.';
