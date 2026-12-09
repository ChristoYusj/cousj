-- B28 review of Wed 9 Dec 2026 (design 03 §4.2 step 8, 08 §15.2, 08 §6.8): three fixes to the functions of
-- 20261128150000_b28_publish_trip.sql and 20261128160000_b28_trip_read.sql, both merged with the first batch of
-- the merge train. A merged migration never changes (02 §13.1 rule 2), so the fixes are re-created here, in the
-- same shapes, grants and comments:
--  1. private.clean_text: a line of only spaces between line breaks counts as empty, and the trim takes the
--     no-break and the ideographic space too.
--  2. public.publish_trip, step 8: the driver's own overlap compares the other live trip's drive (departure to
--     planned arrival) with [departure - 30 min, planned arrival + 30 min]; its stored window_end_at already
--     holds its own 30 min, so comparing with it counted the margin twice, and only when the later trip is
--     published second. The exclusion on trips stays the backstop.
--  3. private.broadcast: trip.updated's two counters must be the trip row's own values, so no free counter can
--     carry a latitude or a longitude; an unknown trip is refused.
-- The comments of public.get_trip and svc.get_trip_for_quote say "stops not removed" as the code reads; their
-- bodies are unchanged.

create or replace function private.clean_text(p_text text, p_multiline boolean default false) returns text
language sql immutable set search_path = ''
as $$
  select nullif(regexp_replace(normalize(regexp_replace(
    regexp_replace(regexp_replace(replace(p_text, E'\r\n', E'\n'), '[\u2028\u2029]', E'\n', 'g'),
      case when p_multiline then '[\x01-\x09\x0B-\x1F\x7F-\x9F\u202A-\u202E\u2066-\u2069]'
        else '[\x01-\x1F\x7F-\x9F\u202A-\u202E\u2066-\u2069]' end, '', 'g'),
    E'\n([ \u00A0\u3000]*\n){3,}', E'\n\n\n', 'g'), nfc), E'^[ \n\u00A0\u3000]+|[ \n\u00A0\u3000]+$', '', 'g'), '')
$$;
revoke all on function private.clean_text(text, boolean) from public, anon, authenticated, service_role;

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

  -- 7. A weekly repeat comes with B29.
  if p_repeat is not null then
    perform private.invalid_input('repeat', 'not_available');
  end if;

  -- 8. The driver's own overlap, at any campus (DL-18): a live trip of the caller whose drive (departure to
  -- planned arrival) meets [departure − 30 min, planned arrival + 30 min]. The planned arrival is the quote's
  -- drive shifted to the departure. The other trip's stored window_end_at already holds its own 30 min, so
  -- comparing with it would count the margin twice, and only when the later trip is published second (review
  -- of Wed 9 Dec 2026); the exclusion below stays the backstop. The driver's own bookings join with B33.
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

create or replace function private.broadcast(p_topic text, p_event text, p_payload jsonb) returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_prefix text;
  v_key text;
  v_value jsonb;
  v_kinds jsonb;
  v_required text[];
  v_ok boolean;
begin
  if p_topic is null
    or p_topic !~ '^[a-z]+:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'topic', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  v_prefix := split_part(p_topic, ':', 1);
  if v_prefix not in ('user', 'trip') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'topic', 'rule', 'prefix')::text, hint = 'errors.invalid_input';
  end if;
  if p_event is null or not (
    (v_prefix = 'user' and p_event in ('notification.created', 'account.changed'))
    or (v_prefix = 'trip' and p_event = 'trip.updated')) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'event', 'rule', 'catalogue')::text, hint = 'errors.invalid_input';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'object')::text, hint = 'errors.invalid_input';
  end if;
  if (select count(*) from jsonb_object_keys(p_payload)) > 8 then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'size')::text, hint = 'errors.invalid_input';
  end if;
  -- Each event's keys, the kind of value each takes, and the keys it must carry (02 §7.2; 05 §8).
  v_kinds := case p_event
    when 'notification.created' then '{"notification_id": "uuid"}'::jsonb
    when 'account.changed' then '{"status": "account_status"}'::jsonb
    when 'trip.updated' then '{"trip_id": "topic_uuid", "edit_seq": "counter", "route_version": "counter"}'::jsonb
  end;
  v_required := case p_event
    when 'notification.created' then array['notification_id']
    when 'account.changed' then array['status']
    when 'trip.updated' then array['trip_id', 'edit_seq', 'route_version']
  end;
  for v_key, v_value in select e.key, e.value from jsonb_each(p_payload) as e loop
    if v_key in ('lat', 'lng', 'lon', 'long', 'latitude', 'longitude', 'coord', 'coords', 'coordinates',
                 'position', 'location', 'geom', 'geometry', 'point') then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'payload', 'rule', 'coordinate')::text, hint = 'errors.invalid_input';
    end if;
    v_ok := case v_kinds ->> v_key
      when 'uuid' then jsonb_typeof(v_value) = 'string'
        and (v_value #>> '{}') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      when 'topic_uuid' then jsonb_typeof(v_value) = 'string' and (v_value #>> '{}') = split_part(p_topic, ':', 2)
      when 'counter' then jsonb_typeof(v_value) = 'number' and (v_value #>> '{}') ~ '^[0-9]{1,10}$'
        and (v_value #>> '{}')::bigint <= 2147483647
      when 'account_status' then jsonb_typeof(v_value) = 'string'
        and (v_value #>> '{}') = any (enum_range(null::public.account_status)::text[])
      else false
    end;
    if not v_ok then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'payload', 'rule', 'ids_and_states')::text,
        hint = 'errors.invalid_input';
    end if;
  end loop;
  if not (p_payload ?& v_required) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'ids_and_states')::text,
      hint = 'errors.invalid_input';
  end if;
  if p_event = 'trip.updated' and not exists (
    select 1 from public.trips as t
    where t.id = private.topic_uuid(p_topic)
      and t.edit_seq = (p_payload ->> 'edit_seq')::integer
      and t.route_version = (p_payload ->> 'route_version')::integer) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'current')::text, hint = 'errors.invalid_input';
  end if;
  perform realtime.send(p_payload, p_event, p_topic, true);
end;
$$;
revoke all on function private.broadcast(text, text, jsonb) from public, anon, authenticated, service_role;
