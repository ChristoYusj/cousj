-- B32 part 1b, B (design 03 §3.3 PR-1, §4.4's create row, DL-11, DL-18; 08 §9.1, §14.2): a passenger posts a request
-- pin (the table is part 1a's; the owner's reads and its removal are part 1b, A). Not here: PR-4's expiry in the
-- minute tick and get_my_recent_campuses' pin branch (part 1c), the drivers' area search (part 2) and the invites
-- (part 3).

-- 08 §9.1, §14.2: the new daily cap on pins (pin.max_open_per_passenger is B11b's).
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
select r.key, r.value::jsonb, r.value_schema::jsonb, 'staff'::public.setting_visibility, true, split_part(r.key, '.', 1),
  'Core', 'settings.' || r.key || '.help'
from (values
  ('pin.max_created_per_day', '10', '{"type":"integer","minimum":1}')
) as r (key, value, value_schema);

-- 03 PR-1: posts a pin. Returns {passenger_request_id, expires_at}; idempotent by p_client_request_id. The checks run
-- in search_trips' order for the shared ones (the campus, the direction, the pin, the day and time), then the
-- expiry, the person's live seats (DL-18) and the caps; the first failure wins. No error detail echoes a coordinate.
create function public.create_passenger_request(
  p_direction text,
  p_campus_id uuid,
  p_pin_lat double precision,
  p_pin_lng double precision,
  p_pin_label text,
  p_local_date date,
  p_local_time time,
  p_note text default null,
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
  v_to boolean;
  v_lat double precision;
  v_lng double precision;
  v_pin extensions.geography;
  v_label text;
  v_note text;
  v_start time;
  v_end time;
  v_latest timestamptz;
  v_needed timestamptz;
  v_expires timestamptz;
  v_window_s integer;
  v_conflict record;
  v_max integer;
  v_id uuid;
begin
  -- 1. An active member (03 §1.2).
  perform private.assert_active_member(v_uid);
  v_response := private.idem_begin(v_uid, 'create_passenger_request', p_client_request_id, jsonb_build_object(
    'direction', p_direction, 'campus_id', p_campus_id, 'pin_lat', p_pin_lat, 'pin_lng', p_pin_lng,
    'pin_label', p_pin_label, 'local_date', p_local_date, 'local_time', p_local_time, 'note', p_note));
  if v_response is not null then
    return v_response;
  end if;

  -- 2. An active campus: a closed or missing one is not_found (02 §6.1's active rule; DL-18).
  select * into v_campus from public.campuses as c where c.id = p_campus_id and c.active;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'campus_id')::text, hint = 'errors.not_found';
  end if;
  -- 3. A direction.
  if p_direction is null or p_direction not in ('to_campus', 'from_campus') then
    perform private.invalid_input('direction', 'one_of');
  end if;
  v_direction := p_direction::public.trip_direction;
  v_to := v_direction = 'to_campus';
  -- 4. The pin's numbers, rounded to 5 decimals (02 §1.2), then E11: inside Lebanon and 1–100 km from the campus.
  if p_pin_lat is null or p_pin_lng is null or not (p_pin_lat between -90 and 90)
    or not (p_pin_lng between -180 and 180) then
    perform private.invalid_input('pin', 'lat_lng');
  end if;
  v_lat := round(p_pin_lat::numeric, 5)::double precision;
  v_lng := round(p_pin_lng::numeric, 5)::double precision;
  v_pin := extensions.st_setsrid(extensions.st_makepoint(v_lng, v_lat), 4326)::extensions.geography;
  perform private.check_pin_area(v_pin, v_campus.location);
  -- 5. The label (≤ 80, required) and the note (≤ 200), normalised (08 §15.2).
  v_label := private.clean_text(p_pin_label);
  if v_label is null then
    perform private.invalid_input('pin_label', 'required');
  end if;
  if char_length(v_label) > 80 then
    perform private.invalid_input('pin_label', 'max_length');
  end if;
  v_note := private.clean_text(p_note, true);
  if char_length(v_note) > least((private.setting('request.note_max_chars') #>> '{}')::integer, 200) then
    perform private.invalid_input('note', 'max_length');
  end if;
  -- 6. The day and the time, the time inside the local window (DL-6).
  if p_local_date is null then
    perform private.invalid_input('local_date', 'required');
  end if;
  if p_local_time is null then
    perform private.invalid_input('local_time', 'required');
  end if;
  v_start := (private.setting('trip.local_time_window') ->> 'start')::time;
  v_end := (private.setting('trip.local_time_window') ->> 'end')::time;
  -- The minute is what counts (seconds are dropped below), against the setting and the column's own bounds.
  if p_local_time < v_start or date_trunc('minute', p_local_time::interval)::time > v_end
    or not (date_trunc('minute', p_local_time::interval)::time between '05:00' and '22:59') then
    perform private.invalid_input('local_time', 'local_time_window');
  end if;
  -- 7. Inside [now, the publish horizon], on the day first so no date outside the timestamp range is built.
  v_latest := private.publish_horizon_end(v_now);
  if p_local_date < (v_now at time zone 'Asia/Beirut')::date - 1 then
    raise exception using errcode = 'PT400', message = 'horizon_exceeded',
      detail = json_build_object('field', 'local_date', 'rule', 'past')::text, hint = 'errors.horizon_exceeded';
  end if;
  if p_local_date > (v_latest at time zone 'Asia/Beirut')::date + 1 then
    raise exception using errcode = 'PT400', message = 'horizon_exceeded',
      detail = json_build_object('field', 'local_date', 'rule', 'horizon',
        'days', (private.setting('trip.publish_horizon') #>> '{}')::integer, 'latest', v_latest)::text,
      hint = 'errors.horizon_exceeded';
  end if;
  v_needed := (p_local_date + date_trunc('minute', p_local_time::interval)::time) at time zone 'Asia/Beirut';
  if v_needed < v_now then
    raise exception using errcode = 'PT400', message = 'horizon_exceeded',
      detail = json_build_object('field', 'local_date', 'rule', 'past')::text, hint = 'errors.horizon_exceeded';
  end if;
  if v_needed > v_latest then
    raise exception using errcode = 'PT400', message = 'horizon_exceeded',
      detail = json_build_object('field', 'local_date', 'rule', 'horizon',
        'days', (private.setting('trip.publish_horizon') #>> '{}')::integer, 'latest', v_latest)::text,
      hint = 'errors.horizon_exceeded';
  end if;
  -- 8. The invite cut-off (DL-11): a pin whose expiry is not ahead could never be invited.
  v_expires := v_needed - make_interval(mins => (private.setting('request.expiry_before_departure') #>> '{}')::integer);
  if v_expires <= v_now then
    raise exception using errcode = 'PT409', message = 'too_late',
      detail = json_build_object('closed_at', v_expires)::text, hint = 'errors.too_late';
  end if;

  -- 9. The caller's lock (03 §1.8: the per-user lock), then DL-18: no live seat of the caller for the same need, the
  -- same direction on the same Beirut date with the seat's time (its promise to a campus, its departure from one)
  -- within match.time_window_min of the needed time, at any campus. It names the seat's trip, the caller's own.
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  v_window_s := 60 * (private.setting('match.time_window_min') #>> '{}')::integer;
  select t.id, t.departure_at into v_conflict
  from public.bookings as b join public.trips as t on t.id = b.trip_id
  where b.passenger_id = v_uid and b.status in ('confirmed', 'boarded')
    and t.status in ('scheduled', 'boarding', 'in_progress') and t.direction = v_direction
    and (t.departure_at at time zone 'Asia/Beirut')::date = p_local_date
    and abs(extract(epoch from (case when v_to then coalesce(t.latest_arrival_at, t.planned_arrival_at)
      else t.departure_at end) - v_needed)) <= v_window_s
  order by t.departure_at, t.id
  limit 1;
  if found then
    raise exception using errcode = 'PT409', message = 'booking_conflict',
      detail = json_build_object('trip_id', v_conflict.id, 'departure_at', v_conflict.departure_at)::text,
      hint = 'errors.booking_conflict';
  end if;

  -- 10. The caps: pin.max_open_per_passenger open (naming the setting, as 05 §4.4 does for requests), then
  -- pin.max_created_per_day a day (08 §14.2).
  v_max := (private.setting('pin.max_open_per_passenger') #>> '{}')::integer;
  if (select count(*) from public.passenger_requests as p where p.passenger_id = v_uid and p.status = 'open') >= v_max then
    raise exception using errcode = 'PT429', message = 'rate_limited',
      detail = json_build_object('limit', 'pin.max_open_per_passenger', 'max', v_max)::text, hint = 'errors.rate_limited';
  end if;
  perform private.rl_hit('create_passenger_request', v_uid::text,
    (private.setting('pin.max_created_per_day') #>> '{}')::integer, interval '1 day');

  -- PR-1: the open pin. No one is told: drivers find it through search_passenger_requests.
  begin
    insert into public.passenger_requests (passenger_id, campus_id, direction, pin, pin_label, time_kind, local_date,
      local_time, needed_at, note, expires_at)
    values (v_uid, v_campus.id, v_direction, v_pin, v_label,
      case when v_to then 'arrive_by' else 'depart_at' end::public.time_kind, p_local_date,
      date_trunc('minute', p_local_time::interval)::time, v_needed, v_note, v_expires)
    returning id into v_id;
  exception
    when check_violation then
      -- A table CHECK the steps above did not foresee: its message would hold the row, so only the rule goes out.
      perform private.invalid_input('passenger_request', 'check');
  end;
  return private.idem_finish(v_uid, p_client_request_id,
    jsonb_build_object('passenger_request_id', v_id, 'expires_at', v_expires));
end;
$$;
revoke all on function public.create_passenger_request(text, uuid, double precision, double precision, text, date, time, text, uuid)
  from public, anon, service_role;
grant execute on function public.create_passenger_request(text, uuid, double precision, double precision, text, date, time, text, uuid)
  to authenticated;
comment on function public.create_passenger_request(text, uuid, double precision, double precision, text, date, time, text, uuid) is
  'B32, 03 PR-1: posts a request pin for one campus, direction and needed time, which matching drivers see as an area.';
