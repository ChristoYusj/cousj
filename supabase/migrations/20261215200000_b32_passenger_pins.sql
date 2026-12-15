-- B32 part 1 (design 03 §3.3 PR-1, PR-3, PR-4, §4.4's create and cancel rows, §1.5, §1.8, DL-11, DL-18; 02 §6.4.1,
-- §7.1; 08 §9.1, §14.2, §15.2; 05 M13 Sent, M24): a passenger posts a request pin (one campus, one direction, one
-- needed time), reads its own pins and removes one; the minute tick expires a pin 15 min before its time. Drivers
-- see pins only through search_passenger_requests (part 2), as areas (08 V-3 as amended by S0-96). Not here: the
-- search and the invites (parts 2 and 3: the inviting driver's policy branch comes with ride_requests'
-- passenger_request_id), the pin becoming matched on an accepted invite (part 3), the system cancel on a
-- suspension, ban, deletion or block (with the account and block steps), and the 7-day deletion (the privacy
-- retention job, B43).

-- 02 §4: the two enums of the pin.
create type public.passenger_request_status as enum ('open', 'matched', 'cancelled', 'expired');
create type public.time_kind as enum ('arrive_by', 'depart_at');

-- 02 §6.4.1: the pin. needed_at is the Beirut wall clock (03 §1.5); expires_at the invite cut-off before it (DL-11).
create table public.passenger_requests (
  id uuid primary key default gen_random_uuid(),
  passenger_id uuid not null references public.profiles (id) on delete cascade,
  campus_id uuid not null references public.campuses (id) on delete restrict,
  direction public.trip_direction not null,
  pin extensions.geography(point, 4326) not null,
  pin_label text not null constraint passenger_requests_pin_label_chk check (private.is_clean_text(pin_label, 120)),
  time_kind public.time_kind not null,
  local_date date not null,
  local_time time not null constraint passenger_requests_local_time_chk check (local_time between '05:00' and '22:59'),
  needed_at timestamptz not null,
  note text constraint passenger_requests_note_chk check (note is null or private.is_clean_text(note, 200)),
  status public.passenger_request_status not null default 'open',
  matched_booking_id uuid references public.bookings (id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint passenger_requests_time_kind_chk check (
    (direction = 'to_campus' and time_kind = 'arrive_by') or (direction = 'from_campus' and time_kind = 'depart_at')),
  constraint passenger_requests_matched_chk check (status <> 'matched' or matched_booking_id is not null),
  constraint passenger_requests_needed_chk check (needed_at = (local_date + local_time) at time zone 'Asia/Beirut'),
  constraint passenger_requests_expiry_chk check (expires_at < needed_at)
);
comment on table public.passenger_requests is
  'B32, 02 §6.4.1: a passenger''s request pin for one campus, direction and needed time; drivers see it only as an area through search_passenger_requests.';

-- 02 §6.4.1's keys: the owner's open pins (the cap), the pin and the match prefilter, the expiry job.
create index passenger_requests_open_owner_idx on public.passenger_requests (passenger_id) where status = 'open';
create index passenger_requests_open_pin_idx on public.passenger_requests using gist (pin) where status = 'open';
create index passenger_requests_open_match_idx on public.passenger_requests (campus_id, direction, needed_at)
  where status = 'open';
create index passenger_requests_open_expiry_idx on public.passenger_requests (expires_at) where status = 'open';
create index passenger_requests_owner_created_idx on public.passenger_requests (passenger_id, created_at desc);

create trigger passenger_requests_touch before update on public.passenger_requests
  for each row execute function private.touch_updated_at();

-- 02 §6.4.1 RLS: the owner. The inviting driver's branch joins with part 3, with ride_requests.passenger_request_id,
-- and then without the point (S0-96: the exact point only once the invite is accepted). No DML: the RPCs below.
alter table public.passenger_requests enable row level security;
create policy passenger_requests_select on public.passenger_requests for select to authenticated using (
  passenger_id = (select auth.uid()));
revoke all on public.passenger_requests from public, anon, authenticated, service_role;
grant select on public.passenger_requests to authenticated;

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

-- The owner's view of a pin, for the Sent card (05 M13) and get_passenger_request: everything it typed, the campus
-- by id, code and short name, and the point. Only for rows the caller owns (the callers check).
create function private.passenger_request_json(p public.passenger_requests) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'status', p.status, 'direction', p.direction, 'time_kind', p.time_kind,
    'campus', (select jsonb_build_object('id', c.id, 'code', c.code, 'short_name', c.short_name)
               from public.campuses as c where c.id = p.campus_id),
    'pin', jsonb_build_object('lat', extensions.st_y(p.pin::extensions.geometry),
      'lng', extensions.st_x(p.pin::extensions.geometry)),
    'pin_label', p.pin_label, 'local_date', p.local_date, 'local_time', to_char(p.local_time, 'HH24:MI'),
    'needed_at', p.needed_at, 'note', p.note, 'expires_at', p.expires_at, 'created_at', p.created_at)
$$;
revoke all on function private.passenger_request_json(public.passenger_requests) from public, anon, authenticated, service_role;

-- 05 M13 Sent, M12: the caller's open pins that have not expired, the soonest first (at most pin.max_open_per_passenger).
create function public.list_my_passenger_requests() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  return coalesce((
    select jsonb_agg(private.passenger_request_json(p) order by p.needed_at, p.id)
    from public.passenger_requests as p
    where p.passenger_id = v_uid and p.status = 'open' and p.expires_at > now()), '[]');
end;
$$;
revoke all on function public.list_my_passenger_requests() from public, anon, service_role;
grant execute on function public.list_my_passenger_requests() to authenticated;
comment on function public.list_my_passenger_requests() is
  'B32, 05 M13: the caller''s open request pins, the soonest first.';

-- 05 M13 (S0-99): one of the caller's pins, in any state. Anyone else gets not_found. The invites received for it
-- join with part 3.
create function public.get_passenger_request(p_passenger_request_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.passenger_requests;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.passenger_requests as p where p.id = p_passenger_request_id and p.passenger_id = v_uid;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'passenger_request_id')::text, hint = 'errors.not_found';
  end if;
  return private.passenger_request_json(v);
end;
$$;
revoke all on function public.get_passenger_request(uuid) from public, anon, service_role;
grant execute on function public.get_passenger_request(uuid) to authenticated;
comment on function public.get_passenger_request(uuid) is
  'B32, 05 M13: one of the caller''s request pins.';

-- 03 PR-3: the owner removes an open pin (Remove my request, 05 M13). Not the owner's: not_found; closed:
-- invalid_state with its status. Its pending invites are cancelled with part 3.
create function public.cancel_passenger_request(p_passenger_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.passenger_requests;
begin
  perform private.assert_active_member(v_uid);
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select * into v from public.passenger_requests as p
  where p.id = p_passenger_request_id and p.passenger_id = v_uid
  for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'passenger_request_id')::text, hint = 'errors.not_found';
  end if;
  if v.status <> 'open' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('status', v.status)::text, hint = 'errors.invalid_state';
  end if;
  update public.passenger_requests as p set status = 'cancelled' where p.id = v.id;
  return jsonb_build_object('passenger_request_id', v.id, 'status', 'cancelled');
end;
$$;
revoke all on function public.cancel_passenger_request(uuid) from public, anon, service_role;
grant execute on function public.cancel_passenger_request(uuid) to authenticated;
comment on function public.cancel_passenger_request(uuid) is
  'B32, 03 PR-3: the owner removes an open request pin.';

-- 03 RQ-5 and PR-4: B31's job re-created with the pins. A pending request past its expiry becomes expired and its
-- passenger is told; an open pin past its expiry becomes expired, and no one is told (03 §3.20 has no pin event).
create or replace function private.job_expire_requests(p_now timestamptz) returns integer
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
  -- PR-4: the pins, the same way.
  for v_id in
    select p.id from public.passenger_requests as p
    where p.status = 'open' and p.expires_at <= p_now
    order by p.expires_at, p.id
    for update skip locked
  loop
    update public.passenger_requests as p set status = 'expired'
    where p.id = v_id and p.status = 'open' and p.expires_at <= p_now;
    if found then
      v_rows := v_rows + 1;
    end if;
  end loop;
  return v_rows;
end;
$$;
revoke all on function private.job_expire_requests(timestamptz) from public, anon, authenticated, service_role;

-- 02 §7.1 (S0-31): B31's function re-created with the pin branch: the campus of each pin the caller posted.
create or replace function public.get_my_recent_campuses() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('campus_id', r.id, 'last_chosen_at', r.last_chosen_at)
      order by r.last_chosen_at desc, r.sort, r.id)
    from (
      select c.id, c.sort, max(o.chosen_at) as last_chosen_at
      from (
        select t.campus_id, t.created_at as chosen_at
        from public.trips as t
        where t.driver_id = v_uid
        union all
        select t.campus_id, rr.created_at
        from public.ride_requests as rr
        join public.trips as t on t.id = rr.trip_id
        where rr.passenger_id = v_uid and rr.kind = 'request'
        union all
        select p.campus_id, p.created_at
        from public.passenger_requests as p
        where p.passenger_id = v_uid) as o
      join public.campuses as c on c.id = o.campus_id and c.active
      group by c.id, c.sort
      order by max(o.chosen_at) desc, c.sort, c.id
      limit 3) as r), '[]');
end;
$$;
revoke all on function public.get_my_recent_campuses() from public, anon, service_role;
grant execute on function public.get_my_recent_campuses() to authenticated;
comment on function public.get_my_recent_campuses() is
  'B30, B31, B32, 02 §7.1: up to 3 active campuses the caller chose (its trips, requests and pins), newest first.';
