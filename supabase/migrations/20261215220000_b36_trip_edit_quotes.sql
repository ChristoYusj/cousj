-- B36 part 3b (03 §3.7, §3.8 steps 3 to 5, §4.2 update_trip; 02 §6.3.5; 04 §3.3; 05 M30, M32): the edits that
-- need an edit quote. A scheduled trip's departure, latest arrival and driver's pin change only with the caller's
-- unexpired edit quote for the trip's current route (mode 'edit', stored by the trip-quote function as
-- svc.store_route_quote writes it, L11). The same value rules as publish_trip (the lead is trip.min_lead), the
-- driver's own overlap, the promise (a quote that misses it needs the ack), every pickup promised again at its new
-- time, the pending requests' expiry recomputed, and a moved pin recorded as a distance, never a point.

-- The caller's edit quote for the trip: stored for this trip and driver (quote_unknown), on the trip's route version
-- (route_changed), the trip's live stops in their order and nothing else, starting at the new departure, the
-- driver's end within 1 m of the new pin (quote_mismatch, fail closed), unexpired (quote_expired).
create function private.check_edit_quote(
  p_quote_id uuid,
  p_trip public.trips,
  p_driver uuid,
  p_departure_at timestamptz,
  p_pin extensions.geography,
  p_now timestamptz
) returns private.route_quotes
language plpgsql stable set search_path = ''
as $$
declare
  v private.route_quotes;
  v_end jsonb;
  v_point extensions.geography;
begin
  select q.* into v from private.route_quotes as q
  where q.id = p_quote_id and q.mode = 'edit' and q.trip_id = p_trip.id and q.requested_by = p_driver;
  if not found or p_quote_id is null or p_driver is null then
    perform private.invalid_input('p_route_quote_id', 'quote_unknown');
  end if;
  if v.route_version is distinct from p_trip.route_version then
    raise exception using errcode = 'PT409', message = 'route_changed',
      detail = json_build_object('field', 'p_route_quote_id')::text, hint = 'errors.route_changed';
  end if;
  if jsonb_typeof(v.stops) is distinct from 'array' or jsonb_array_length(v.stops) < 2
    or array(select lower(s.x ->> 'stop_id') from jsonb_array_elements(v.stops) with ordinality as s (x, o) order by s.o)
      is distinct from array(select ts.id::text from public.trip_stops as ts
        where ts.trip_id = p_trip.id and ts.status <> 'removed' order by ts.seq)
    or (v.stops -> 0 ->> 'eta_at')::timestamptz is distinct from p_departure_at then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;
  -- The driver's end: the start to the campus, the last stop from it.
  v_end := case when p_trip.direction = 'to_campus' then v.stops -> 0 else v.stops -> -1 end;
  if jsonb_typeof(v_end -> 'point') = 'array' and jsonb_array_length(v_end -> 'point') = 2
    and jsonb_typeof(v_end -> 'point' -> 0) = 'number' and jsonb_typeof(v_end -> 'point' -> 1) = 'number' then
    v_point := extensions.st_setsrid(extensions.st_makepoint((v_end -> 'point' ->> 0)::float8,
      (v_end -> 'point' ->> 1)::float8), 4326)::extensions.geography;
  end if;
  if v_end ->> 'kind' is distinct from (case when p_trip.direction = 'to_campus' then 'origin' else 'destination' end)
    or v_point is null or p_pin is null
    or coalesce(extensions.st_distance(v_point, p_pin), 'Infinity') > 1 then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;
  if p_now is null or p_now >= v.expires_at then
    raise exception using errcode = 'PT409', message = 'quote_expired',
      detail = json_build_object('field', 'p_route_quote_id')::text, hint = 'errors.quote_expired';
  end if;
  return v;
end;
$$;
revoke all on function private.check_edit_quote(uuid, public.trips, uuid, timestamptz, extensions.geography, timestamptz)
  from public, anon, authenticated, service_role;

-- A patch's instant: an ISO 8601 string with its offset (nothing depends on the session's time zone), else
-- invalid_input(field, timestamp).
create function private.patch_instant(p_value jsonb, p_field text) returns timestamptz
language plpgsql stable set search_path = ''
as $$
declare
  v timestamptz;
begin
  if jsonb_typeof(p_value) is distinct from 'string'
    or (p_value #>> '{}') !~ '^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}(:?\d{2})?)$' then
    perform private.invalid_input(p_field, 'timestamp');
  end if;
  begin
    v := (p_value #>> '{}')::timestamptz;
  exception
    when others then
      perform private.invalid_input(p_field, 'timestamp');
  end;
  return v;
end;
$$;
revoke all on function private.patch_instant(jsonb, text) from public, anon, authenticated, service_role;

-- 03 §3.8, one occurrence, as the trip's driver: validates the patch against the trip's state, applies it and
-- tells the members (§3.8 steps 1 to 5; trip.edited per recipient). Called by update_trip with the trip locked and
-- its edit_seq checked, and by B29's series edits (L15) per occurrence with p_operation, the bulk operation's key:
-- the inbox dedupes on it, so a series edit tells each member once (DL-17). Owner-only.
create or replace function private.update_trip_core(p_trip_id uuid, p_driver uuid, p_patch jsonb, p_quote_id uuid,
  p_ack_late_risk boolean, p_operation text, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_trip public.trips;
  v_quote private.route_quotes;
  v_key text;
  v_fields jsonb := '{}'::jsonb;
  v_seats numeric;
  v_notes text;
  v_seq integer;
  v_changed text;
  v_told uuid[] := '{}'::uuid[];
  v_uid uuid;
  v_ctx jsonb;
  v_quoted boolean;
  v_to boolean;
  v_dep timestamptz;
  v_latest timestamptz;
  v_lat double precision;
  v_lng double precision;
  v_pin extensions.geography;
  v_label text;
  v_area jsonb;
  v_km double precision;
  v_lead integer;
  v_start time;
  v_end time;
  v_local timestamp;
  v_latest_local timestamp;
  v_span_s integer;
  v_drive_s integer;
  v_arrival timestamptz;
  v_campus_eta timestamptz;
  v_window_end timestamptz;
  v_moved_m integer;
  v_threshold integer;
  v_shifted jsonb := '[]'::jsonb;
  v_stop jsonb;
  v_constraint text;
  v record;
begin
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb then
    perform private.invalid_input('patch', 'object');
  end if;
  for v_key in select k from jsonb_object_keys(p_patch) as k order by k loop
    if v_key not in ('departure_at', 'latest_arrival_at', 'pin', 'seats_total', 'notes', 'price_mode',
      'price_cap_minor', 'vehicle_id', 'instant_booking') then
      perform private.invalid_input('patch', 'unknown_key');
    end if;
  end loop;
  -- X1, X3 and X7 bring their keys, behind their flags.
  for v_key in select k from jsonb_object_keys(p_patch) as k order by k loop
    if v_key in ('price_mode', 'price_cap_minor', 'vehicle_id', 'instant_booking') then
      perform private.invalid_input(v_key, 'not_available');
    end if;
  end loop;
  v_quoted := p_patch ?| array['departure_at', 'latest_arrival_at', 'pin'];

  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id is distinct from p_driver then
    perform private.not_found('trip_id');
  end if;
  v_to := v_trip.direction = 'to_campus';

  if p_patch ? 'seats_total' then
    if jsonb_typeof(p_patch -> 'seats_total') <> 'number' then
      perform private.invalid_input('seats_total', 'seats_1_to_4');
    end if;
    v_seats := (p_patch ->> 'seats_total')::numeric;
    if v_seats <> trunc(v_seats) or v_seats not between 1 and 4 then
      perform private.invalid_input('seats_total', 'seats_1_to_4');
    end if;
    if v_trip.status = 'scheduled' then
      if v_seats < v_trip.seats_booked then
        perform private.invalid_input('seats_total', 'seats_below_booked');
      end if;
    elsif v_trip.status <> 'boarding' or v_seats < v_trip.seats_total then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('field', 'seats_total', 'state', v_trip.status)::text, hint = 'errors.invalid_state';
    end if;
    if v_seats <> v_trip.seats_total then
      v_fields := v_fields || jsonb_build_object('seats_total', jsonb_build_array(v_trip.seats_total, v_seats::integer));
    end if;
  end if;
  if p_patch ? 'notes' then
    if jsonb_typeof(p_patch -> 'notes') not in ('string', 'null') then
      perform private.invalid_input('notes', 'text');
    end if;
    if v_trip.status not in ('scheduled', 'boarding') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('field', 'notes', 'state', v_trip.status)::text, hint = 'errors.invalid_state';
    end if;
    v_notes := nullif(private.clean_text(p_patch ->> 'notes', true), '');
    if char_length(v_notes) > 300 then
      perform private.invalid_input('notes', 'max_length');
    end if;
    if v_notes is distinct from v_trip.notes then
      v_fields := v_fields || jsonb_build_object('notes', jsonb_build_array(v_trip.notes, v_notes));
    end if;
  end if;

  -- The quote-carrying fields (03 §3.8's table): scheduled only, the values as publish_trip checks them, before the
  -- quote is read; then the quote; then the promise, which needs the quote's drive.
  if v_quoted then
    if v_trip.status <> 'scheduled' then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('field', (select k from jsonb_object_keys(p_patch) as k
          where k in ('departure_at', 'latest_arrival_at', 'pin') order by k limit 1), 'state', v_trip.status)::text,
        hint = 'errors.invalid_state';
    end if;
    v_dep := v_trip.departure_at;
    v_latest := v_trip.latest_arrival_at;
    v_pin := v_trip.home_pin;
    v_label := v_trip.home_label;
    if p_patch ? 'departure_at' then
      v_dep := private.patch_instant(p_patch -> 'departure_at', 'departure_at');
    end if;
    if p_patch ? 'latest_arrival_at' then
      if not v_to then
        if jsonb_typeof(p_patch -> 'latest_arrival_at') is distinct from 'null' then
          perform private.invalid_input('latest_arrival_at', 'from_campus_has_no_promise');
        end if;
      elsif jsonb_typeof(p_patch -> 'latest_arrival_at') = 'null' then
        perform private.invalid_input('latest_arrival_at', 'required');
      else
        v_latest := private.patch_instant(p_patch -> 'latest_arrival_at', 'latest_arrival_at');
      end if;
    end if;
    if p_patch ? 'pin' then
      if jsonb_typeof(p_patch -> 'pin') is distinct from 'object'
        or jsonb_typeof(p_patch -> 'pin' -> 'lat') is distinct from 'number'
        or jsonb_typeof(p_patch -> 'pin' -> 'lng') is distinct from 'number'
        or not ((p_patch -> 'pin' ->> 'lat')::double precision between -90 and 90)
        or not ((p_patch -> 'pin' ->> 'lng')::double precision between -180 and 180) then
        perform private.invalid_input('pin', 'lat_lng');
      end if;
      if jsonb_typeof(p_patch -> 'pin' -> 'label') not in ('string', 'null') then
        perform private.invalid_input('pin_label', 'text');
      end if;
      -- 02 §1.2, 04 §1.1: rounded to 5 decimals (about 1 m) before the point is built.
      v_lat := round((p_patch -> 'pin' ->> 'lat')::numeric, 5)::double precision;
      v_lng := round((p_patch -> 'pin' ->> 'lng')::numeric, 5)::double precision;
      v_pin := extensions.st_setsrid(extensions.st_makepoint(v_lng, v_lat), 4326)::extensions.geography;
      if p_patch -> 'pin' ? 'label' then
        v_label := nullif(private.clean_text(p_patch -> 'pin' ->> 'label'), '');
        if char_length(v_label) > 80 then
          perform private.invalid_input('pin_label', 'max_length');
        end if;
      end if;
      -- 04 E11: inside Lebanon's box, and trip.pin_distance_km from the campus's point.
      if not (v_lng between 35.10 and 36.63 and v_lat between 33.05 and 34.70) then
        raise exception using errcode = 'PT400', message = 'pin_out_of_area',
          detail = json_build_object('field', 'pin', 'rule', 'outside_lebanon')::text, hint = 'errors.pin_out_of_area';
      end if;
      v_area := private.setting('trip.pin_distance_km');
      select extensions.st_distance(v_pin, c.location) / 1000 into v_km from public.campuses as c
      where c.id = v_trip.campus_id;
      if v_km is null or v_km < (v_area ->> 'min')::double precision or v_km > (v_area ->> 'max')::double precision then
        raise exception using errcode = 'PT400', message = 'pin_out_of_area',
          detail = json_build_object('field', 'pin',
            'rule', case when v_km > (v_area ->> 'max')::double precision then 'too_far' else 'too_close' end)::text,
          hint = 'errors.pin_out_of_area';
      end if;
    end if;

    -- 03 §3.8's table: a new departure meets the lead (trip.min_lead, not the publish lead), the horizon and the
    -- Beirut window as publish_trip's; a new departure or promise, the promise's span and window. A pin alone leaves
    -- the times as they were checked (review round 1).
    v_end := (private.setting('trip.local_time_window') ->> 'end')::time;
    v_local := v_dep at time zone 'Asia/Beirut';
    if p_patch ? 'departure_at' then
      v_lead := (private.setting('trip.min_lead') #>> '{}')::integer;
      if v_dep < p_now + make_interval(mins => v_lead) then
        raise exception using errcode = 'PT400', message = 'horizon_exceeded',
          detail = json_build_object('field', 'departure_at', 'rule', 'min_lead', 'minutes', v_lead,
            'earliest', p_now + make_interval(mins => v_lead))::text,
          hint = 'errors.horizon_exceeded';
      end if;
      if v_dep > private.publish_horizon_end(p_now) then
        raise exception using errcode = 'PT400', message = 'horizon_exceeded',
          detail = json_build_object('field', 'departure_at', 'rule', 'horizon',
            'days', (private.setting('trip.publish_horizon') #>> '{}')::integer,
            'latest', private.publish_horizon_end(p_now))::text,
          hint = 'errors.horizon_exceeded';
      end if;
      v_start := (private.setting('trip.local_time_window') ->> 'start')::time;
      if v_local::time < v_start or date_trunc('minute', v_local)::time > v_end then
        perform private.invalid_input('departure_at', 'local_time_window');
      end if;
    end if;
    if v_to and p_patch ?| array['departure_at', 'latest_arrival_at'] then
      v_span_s := least((private.setting('trip.max_promise_span') #>> '{}')::integer * 3600, 10800);
      if v_latest > v_dep + make_interval(secs => v_span_s) then
        perform private.invalid_input('latest_arrival_at', 'max_promise_span');
      end if;
      v_latest_local := v_latest at time zone 'Asia/Beirut';
      if v_latest_local::date <> v_local::date or date_trunc('minute', v_latest_local)::time > v_end then
        perform private.invalid_input('latest_arrival_at', 'local_time_window');
      end if;
    end if;

    -- 03 §3.7: the quote. One is needed (required) and only with these fields (unexpected, below).
    if p_quote_id is null then
      perform private.invalid_input('route_quote_id', 'required');
    end if;
    v_quote := private.check_edit_quote(p_quote_id, v_trip, p_driver, v_dep, v_pin, p_now);
    v_arrival := (v_quote.stops -> -1 ->> 'eta_at')::timestamptz;
    if v_to then
      -- publish_trip's floor: the promise at least the quote's drive after the departure.
      v_drive_s := greatest(v_quote.duration_s, 60);
      if v_latest < v_dep + make_interval(secs => v_drive_s) then
        raise exception using errcode = 'PT400', message = 'promise_impossible',
          detail = json_build_object('field', 'latest_arrival_at', 'minutes', ceil(v_drive_s / 60.0)::integer,
            'earliest', v_dep + make_interval(secs => v_drive_s))::text,
          hint = 'errors.promise_impossible';
      end if;
      -- §3.8 step 5, judged here against the patched promise (the quote's own flag was against the old one); a
      -- missing campus time is the last stop's, so the check fails closed.
      v_campus_eta := coalesce(v_quote.campus_eta_at, v_arrival);
      if (v_campus_eta is null or v_campus_eta > v_latest) and not coalesce(p_ack_late_risk, false) then
        raise exception using errcode = 'PT409', message = 'late_risk_not_acknowledged',
          detail = json_build_object('campus_eta_at', v_campus_eta, 'latest_arrival_at', v_latest,
            'late_by_s', greatest(0, extract(epoch from v_campus_eta - v_latest))::integer)::text,
          hint = 'errors.late_risk_not_acknowledged';
      end if;
    end if;

    -- DL-18: the driver's own other plans (another trip it drives, a seat it holds) meet the new window, under the
    -- driver's lock (03 §1.8 level 4, after the trip), as publish_trip and accept_ride_request take it.
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', p_driver));
    v_window_end := coalesce(v_latest, v_arrival, v_dep + interval '2 hours') + interval '30 minutes';
    if private.user_has_overlap(p_driver, v_dep, v_window_end, p_trip_id) then
      raise exception using errcode = 'PT409', message = 'booking_conflict',
        detail = json_build_object('field', 'departure_at')::text, hint = 'errors.booking_conflict';
    end if;

    if v_dep is distinct from v_trip.departure_at then
      v_fields := v_fields || jsonb_build_object('departure_at', jsonb_build_array(v_trip.departure_at, v_dep));
    end if;
    if v_latest is distinct from v_trip.latest_arrival_at then
      v_fields := v_fields || jsonb_build_object('latest_arrival_at', jsonb_build_array(v_trip.latest_arrival_at, v_latest));
    end if;
    if v_label is distinct from v_trip.home_label then
      v_fields := v_fields || jsonb_build_object('home_label', jsonb_build_array(v_trip.home_label, v_label));
    end if;
    -- 02 §6.3.5: a moved pin is a distance in metres, to the nearest 10, never a point.
    if not extensions.st_equals(v_pin::extensions.geometry, v_trip.home_pin::extensions.geometry) then
      v_moved_m := (round(extensions.st_distance(v_pin, v_trip.home_pin) / 10) * 10)::integer;
      v_fields := v_fields || jsonb_build_object('home_pin_moved_m', v_moved_m);
    end if;
  elsif p_quote_id is not null then
    perform private.invalid_input('route_quote_id', 'unexpected');
  end if;
  if v_fields = '{}'::jsonb then
    perform private.invalid_input('patch', 'no_change');
  end if;

  -- §3.8 step 1: edit_seq; a quoted edit takes the quote's route and the next route version.
  v_seq := v_trip.edit_seq + 1;
  select string_agg(k, ',' order by k) into v_changed from jsonb_object_keys(v_fields) as k;
  begin
    update public.trips as t
    set seats_total = case when v_fields ? 'seats_total' then v_seats::smallint else t.seats_total end,
      notes = case when v_fields ? 'notes' then v_notes else t.notes end,
      departure_at = case when v_quoted then v_dep else t.departure_at end,
      occurrence_date = case when v_quoted then (v_dep at time zone 'Asia/Beirut')::date else t.occurrence_date end,
      latest_arrival_at = case when v_quoted then v_latest else t.latest_arrival_at end,
      home_pin = case when v_quoted then v_pin else t.home_pin end,
      home_label = case when v_quoted then v_label else t.home_label end,
      route_line = case when v_quoted then v_quote.route_line else t.route_line end,
      route_distance_m = case when v_quoted then v_quote.distance_m else t.route_distance_m end,
      route_duration_s = case when v_quoted then v_quote.duration_s else t.route_duration_s end,
      planned_arrival_at = case when v_quoted then v_arrival else t.planned_arrival_at end,
      window_end_at = case when v_quoted then v_window_end else t.window_end_at end,
      route_status = case when not v_quoted then t.route_status
        when v_quote.estimated or v_quote.provider = 'fallback' then 'estimated'::public.route_status
        else 'ready'::public.route_status end,
      osrm_dataset_version = case when v_quoted then v_quote.osrm_dataset_version else t.osrm_dataset_version end,
      route_version = t.route_version + case when v_quoted then 1 else 0 end,
      edit_seq = v_seq, updated_at = p_now
    where t.id = p_trip_id
    returning * into v_trip;
  exception
    when exclusion_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'trips_no_overlap' then
        raise exception using errcode = 'PT409', message = 'booking_conflict',
          detail = json_build_object('field', 'departure_at')::text, hint = 'errors.booking_conflict';
      end if;
      raise;
    when check_violation then
      -- A CHECK the checks above did not foresee: its message would hold the row, so only the field goes out.
      perform private.invalid_input('patch', 'check');
  end;

  -- §3.8 steps 2 and 3, in 03 §1.8's order: the pending requests (5), the live seats (6), then the stops (7), each
  -- set locked in id order. A pending request's expiry follows the new departure (DL-11); one it puts in the past
  -- expires now and its passenger is told so, not of the edit. Each other member is told once: the fields' names,
  -- never their values. The seats keep their window copies (03 §3.8, as accept_ride_request notes).
  v_ctx := jsonb_build_object('trip_id', p_trip_id, 'campus_id', v_trip.campus_id, 'direction', v_trip.direction,
    'edit_seq', v_seq, 'changed', v_changed);
  for v in
    select r.id, r.passenger_id, r.created_at from public.ride_requests as r
    where r.trip_id = p_trip_id and r.status = 'pending' and r.expires_at > p_now
    order by r.id for update
  loop
    if v_quoted then
      update public.ride_requests as r set expires_at = least(
          v_trip.departure_at - make_interval(mins => (private.setting('request.expiry_before_departure') #>> '{}')::integer),
          v.created_at + make_interval(hours => (private.setting('request.ttl') #>> '{}')::integer))
      where r.id = v.id;
      if exists (select 1 from public.ride_requests as r where r.id = v.id and r.expires_at <= p_now) then
        perform private.expire_request(v.id, p_now);
        continue;
      end if;
    end if;
    if v.passenger_id is not null and not v.passenger_id = any (v_told) then
      v_told := v_told || v.passenger_id;
    end if;
  end loop;
  perform 1 from public.bookings as b
  where b.trip_id = p_trip_id and b.status in ('confirmed', 'boarded')
  order by b.id for update;
  for v_uid in
    update public.bookings as b set free_cancel_until = v_trip.departure_at, updated_at = p_now
    where b.trip_id = p_trip_id and b.status in ('confirmed', 'boarded') -- X6-DB adds awaiting_funds
    returning b.passenger_id
  loop
    if v_uid is not null and not v_uid = any (v_told) then
      v_told := v_told || v_uid;
    end if;
  end loop;
  -- §3.8 step 4 (03 §1.8 level 7): the pickups (drop-offs from the campus) of live seats that the quote moves past
  -- route.shift_notify_threshold_s, either way, recorded by booking (DL-3); then every live stop takes the quote's
  -- time and legs, every pickup is promised again at its new time, and the driver's end takes the pin and its label.
  -- The stops keep their order (the quote names them in it), so no seq moves.
  if v_quoted then
    v_threshold := (private.setting('route.shift_notify_threshold_s') #>> '{}')::integer;
    select coalesce(jsonb_agg(jsonb_build_object('booking_id', ts.booking_id, 'shift_s', d.shift_s) order by ts.seq),
        '[]'::jsonb)
      into v_shifted
    from public.trip_stops as ts
    join jsonb_array_elements(v_quote.stops) as q (x) on (q.x ->> 'stop_id')::uuid = ts.id
    join public.bookings as b on b.id = ts.booking_id and b.status in ('confirmed', 'boarded')
    cross join lateral (select extract(epoch from (q.x ->> 'eta_at')::timestamptz - ts.planned_eta_at)::integer
      as shift_s) as d
    where ts.trip_id = p_trip_id and ts.kind in ('pickup', 'dropoff') and abs(d.shift_s) > v_threshold;
    for v_stop in select q.x from jsonb_array_elements(v_quote.stops) as q (x) loop
      update public.trip_stops as ts
      set planned_eta_at = (v_stop ->> 'eta_at')::timestamptz,
        leg_distance_m = (v_stop ->> 'leg_distance_m')::integer, leg_duration_s = (v_stop ->> 'leg_duration_s')::integer,
        promised_at = case when ts.kind = 'pickup' then (v_stop ->> 'eta_at')::timestamptz else ts.promised_at end,
        point = case when ts.kind = (case when v_to then 'origin' else 'destination' end)::public.stop_kind
          then v_pin else ts.point end,
        label = case when ts.kind = (case when v_to then 'origin' else 'destination' end)::public.stop_kind
          then coalesce(v_label, ts.label) else ts.label end
      where ts.id = (v_stop ->> 'stop_id')::uuid and ts.trip_id = p_trip_id;
    end loop;
  end if;
  -- §3.8 step 1, the record: the wall clock, not p_now (a seat confirmed while this edit waited for the trip's lock
  -- is older than the change, so its passenger reads it; part 3a review round 2).
  insert into public.trip_changes (trip_id, edit_seq, changed_by, actor, fields, shifted_stops, created_at)
  values (p_trip_id, v_seq, p_driver, 'member', v_fields, v_shifted, clock_timestamp());
  perform private.audit(p_driver, 'trip.edit', 'trip', p_trip_id::text,
    jsonb_build_object('edit_seq', v_seq, 'changed', v_changed));

  foreach v_uid in array v_told loop
    perform private.emit('trip.edited', v_uid, v_ctx,
      'trip.edited:' || coalesce(p_operation, p_trip_id::text || ':' || v_seq::text) || ':' || v_uid::text);
  end loop;

  perform private.broadcast('trip:' || p_trip_id::text, 'trip.updated',
    jsonb_build_object('trip_id', p_trip_id, 'edit_seq', v_seq, 'route_version', v_trip.route_version));
  return jsonb_build_object('trip_id', p_trip_id, 'edit_seq', v_seq, 'notified', cardinality(v_told));
end;
$$;

-- 05 M32: the trip's last change, to the booking's passenger or the trip's driver (not across a block, DM-7), with
-- each field's old and new value (a moved pin is only its distance, as new) and whether the passenger has kept their
-- seat since, and the passenger's pickup (drop-off) time now; null when the trip has none. A passenger sees it only
-- while the seat is live and only for a change made after the seat was confirmed.
create or replace function public.get_last_trip_change(p_booking_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.bookings;
begin
  perform private.assert_not_deleted(v_uid);
  select * into v from public.bookings as b where b.id = p_booking_id;
  if not found or (v.passenger_id is distinct from v_uid and v.driver_id is distinct from v_uid)
    or private.is_blocked_between(v_uid, case when v.passenger_id = v_uid then v.driver_id else v.passenger_id end) then
    perform private.not_found('booking_id');
  end if;
  return (
    select jsonb_build_object('change_id', c.id, 'edit_seq', c.edit_seq, 'created_at', c.created_at,
      'acknowledged', v.edit_seq_seen >= c.edit_seq,
      'fields', (select jsonb_agg(jsonb_build_object('name', f.key,
          'old', case when jsonb_typeof(f.value) = 'array' then f.value -> 0 else 'null'::jsonb end,
          'new', case when jsonb_typeof(f.value) = 'array' then f.value -> 1 else f.value end)
        order by f.key) from jsonb_each(c.fields) as f),
      'new_pickup_eta_at', (select s.planned_eta_at from public.trip_stops as s
        where s.id = v.pickup_stop_id and v.passenger_id = v_uid and s.status <> 'removed'))
    from public.trip_changes as c where c.trip_id = v.trip_id
      and (v.driver_id = v_uid or (v.status in ('confirmed', 'boarded') and c.created_at > v.confirmed_at))
    order by c.edit_seq desc limit 1);
end;
$$;
revoke all on function public.get_last_trip_change(uuid) from public, anon, service_role;
grant execute on function public.get_last_trip_change(uuid) to authenticated;
comment on function public.get_last_trip_change(uuid) is
  'B36, 05 M32: the trip''s last change, to the booking''s passenger or the trip''s driver, with the passenger''s pickup time now; null when none.';

comment on function public.update_trip(uuid, integer, jsonb, text, uuid, boolean, uuid) is
  'B36, 03 §4.2: the driver edits one occurrence; the departure, the promise and the pin with an edit quote.';
