-- B38, the pickup code (03 DL-19, §1.8, §3.5 BK-5, BK-6, BK-7, BK-13, §4.7 get_pickup_code, submit_pickup_code,
-- mark_absent; 02 §6.4.5, §6.4.6; the student's decision of Wed 16 Dec 2026, decisions log). Each booking has a
-- 4-digit code made by the server and shown only to its passenger; at the pickup the driver types it, and only a
-- matching code boards the seat by code (bookings.pickup_code_at). Only a seat boarded by code earns its passenger
-- the Verified mark when it completes, and only a drive with such a seat earns its driver the mark: the completing
-- transitions (report_arrival, confirm_arrival, job_auto_close, job_complete_trips) all record the mark through
-- private.mark_verified_all, which now checks that proof. Five wrong codes close the code; the driver then has
-- « Absent » or « Picked up without code » (the driver's mark_boarded), which boards but never verifies. The
-- passenger's own « I'm on board » (their mark_boarded) stays: a driver's « Absent » after it opens a contest.
-- No coordinate is read or stored.

-- 02 §6.4.5: when the driver typed this seat's matching pickup code (BK-5 by code; DL-19's proof of the ride). The
-- whole row of bookings is granted to its passenger and its driver (02 §6.4.5 Grants); the time is not secret.
alter table public.bookings add column pickup_code_at timestamptz;

-- 02 §6.4.6: the code itself, the server's alone (RLS on, no policy, no grant): only its passenger reads it, through
-- get_pickup_code; the driver only ever sends a guess to submit_pickup_code. wrong_tries stops at five (03 §4.7);
-- last_client_event_id makes a retried wrong guess cost one try only.
create table private.pickup_codes (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  code text not null,
  wrong_tries smallint not null default 0,
  last_client_event_id uuid,
  created_at timestamptz not null default now(),
  constraint pickup_codes_code_chk check (code ~ '^[0-9]{4}$'),
  constraint pickup_codes_tries_chk check (wrong_tries between 0 and 5)
);
alter table private.pickup_codes enable row level security; -- no policy, no grant (02 §6.4.6)
revoke all on table private.pickup_codes from public, anon, authenticated, service_role;

-- A new code: four digits from 32 random bits of gen_random_uuid (pg_strong_random; bytes 0-3 of a v4 UUID carry
-- no version bits), so each value is as likely as the next to within 2^-18.
create function private.new_pickup_code() returns text
language sql volatile set search_path = ''
as $$
  select pg_catalog.lpad(((pg_catalog.get_byte(u.b, 0)::bigint * 16777216 + pg_catalog.get_byte(u.b, 1) * 65536
      + pg_catalog.get_byte(u.b, 2) * 256 + pg_catalog.get_byte(u.b, 3)) % 10000)::text, 4, '0')
  from (select pg_catalog.uuid_send(pg_catalog.gen_random_uuid()) as b) as u
$$;

-- The booking's code row, made on first use (by its passenger's read or its driver's first guess) and kept.
create function private.pickup_code_row(p_booking_id uuid) returns private.pickup_codes
language plpgsql volatile set search_path = ''
as $$
declare
  v private.pickup_codes;
begin
  insert into private.pickup_codes (booking_id, code) values (p_booking_id, private.new_pickup_code())
  on conflict (booking_id) do nothing;
  select * into v from private.pickup_codes as c where c.booking_id = p_booking_id;
  return v;
end;
$$;

-- Whether the driver boarded this seat without its code (« Picked up without code »): a boarded event of the driver's
-- with no matching code. Such a seat never verifies, and the code can no longer board it.
create function private.boarded_without_code(p_booking public.bookings) returns boolean
language sql stable set search_path = ''
as $$
  select p_booking.status = 'boarded' and p_booking.pickup_code_at is null and exists (
    select 1 from public.arrival_events as e
    where e.booking_id = p_booking.id and e.kind = 'boarded' and e.source = 'driver_tap')
$$;

-- 03 §4.7 get_pickup_code: the booking's passenger, while the seat is live (confirmed or boarded). Returns
-- {booking_id, code, code_state, tries_left}: code_state is open (the driver may still type it; the code is shown),
-- used (it boarded the seat) or locked (five wrong codes, or the driver boarded the seat without it); the code is
-- null unless open. Anyone else, the driver included, gets not_found.
create function public.get_pickup_code(p_booking_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.bookings;
  v_code private.pickup_codes;
  v_state text;
begin
  perform private.assert_active_member(v_uid);
  -- FOR SHARE (03 §1.8: the booking before its code row): a driver's submit holding the booking FOR UPDATE then
  -- never waits on this call's uncommitted code row while this call waits on the booking (review round 1, low 1).
  select * into v from public.bookings as b where b.id = p_booking_id for share;
  if not found or v.passenger_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'booking_id')::text, hint = 'errors.not_found';
  end if;
  if v.status not in ('confirmed', 'boarded') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed', 'boarded'])::text,
      hint = 'errors.invalid_state';
  end if;
  v_code := private.pickup_code_row(v.id);
  v_state := case when v.pickup_code_at is not null then 'used'
    when v_code.wrong_tries >= 5 or private.boarded_without_code(v) then 'locked' else 'open' end;
  return jsonb_build_object('booking_id', v.id, 'code', case when v_state = 'open' then v_code.code end,
    'code_state', v_state, 'tries_left', 5 - v_code.wrong_tries);
end;
$$;

-- 03 §4.7 submit_pickup_code (BK-5 by code): the trip's driver types the code the passenger shows, for a confirmed
-- seat or one the passenger marked on board, while the trip boards or runs, from the pickup − 15 min. A match sets
-- pickup_code_at (and, on a confirmed seat, BK-5's boarded_at and boarded event). A wrong code is returned, not
-- raised, so that its try is kept: {matched: false, tries_left}. After five, or once the driver boarded the seat
-- without code, the code is refused (invalid_state). A malformed code or a refused call costs no try; a repeat of a
-- client_event_id returns the state again and costs nothing.
create function public.submit_pickup_code(p_booking_id uuid, p_code text, p_client_event_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v public.bookings;
  v_trip public.trips;
  v_code private.pickup_codes;
  v_opens timestamptz;
begin
  perform private.assert_active_member(v_uid);
  v := private.trip_day_booking(p_booking_id, p_client_event_id, false, v_now);
  if p_code is null or p_code !~ '^[0-9]{4}$' then
    perform private.invalid_input('code', 'format');
  end if;
  if v.pickup_code_at is not null then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'matched', true,
      'tries_left', 5 - coalesce((select c.wrong_tries from private.pickup_codes as c where c.booking_id = v.id), 0),
      'pickup_code_at', v.pickup_code_at, 'boarded_at', v.boarded_at);
  end if;
  -- 03 §1.8: after the trip and the booking, the booking's code row.
  perform private.pickup_code_row(v.id);
  select * into v_code from private.pickup_codes as c where c.booking_id = v.id for update;
  if v_code.last_client_event_id = p_client_event_id then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'matched', false,
      'tries_left', 5 - v_code.wrong_tries, 'pickup_code_at', null, 'boarded_at', v.boarded_at);
  end if;
  if v.status not in ('confirmed', 'boarded') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed', 'boarded'])::text,
      hint = 'errors.invalid_state';
  end if;
  if private.boarded_without_code(v) then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'pickup_code', 'state', 'boarded_without_code',
        'allowed', array['open'])::text, hint = 'errors.invalid_state';
  end if;
  select * into v_trip from public.trips as t where t.id = v.trip_id;
  if v_trip.status not in ('boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['boarding', 'in_progress'])::text, hint = 'errors.invalid_state';
  end if;
  v_opens := private.pickup_at(v.id) - interval '15 minutes';
  if v_now < v_opens then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v_opens)::text, hint = 'errors.too_early';
  end if;
  if v_code.wrong_tries >= 5 then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'pickup_code', 'state', 'locked', 'allowed', array['open'])::text,
      hint = 'errors.invalid_state';
  end if;

  if p_code <> v_code.code then
    update private.pickup_codes as c set wrong_tries = c.wrong_tries + 1, last_client_event_id = p_client_event_id
    where c.booking_id = v.id
    returning * into v_code;
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'matched', false,
      'tries_left', 5 - v_code.wrong_tries, 'pickup_code_at', null, 'boarded_at', v.boarded_at);
  end if;

  update private.pickup_codes as c set last_client_event_id = p_client_event_id where c.booking_id = v.id;
  if v.status = 'confirmed' then
    insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
    values (v.trip_id, v.id, 'boarded', 'driver_tap', v_uid, p_client_event_id, v_now);
  end if;
  update public.bookings as b set status = 'boarded', boarded_at = coalesce(b.boarded_at, v_now),
    pickup_code_at = v_now
  where b.id = v.id
  returning * into v;
  perform private.broadcast('trip:' || v.trip_id::text, 'trip.updated',
    jsonb_build_object('trip_id', v.trip_id, 'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version));
  return jsonb_build_object('booking_id', v.id, 'status', v.status, 'matched', true,
    'tries_left', 5 - v_code.wrong_tries, 'pickup_code_at', v.pickup_code_at, 'boarded_at', v.boarded_at);
end;
$$;

-- DL-19, 03 §1.8 level 10: records the Verified milestone, at p_at, in ascending id, of each listed member who has
-- earned it (the student's decision of 16 Dec 2026): as a passenger, a completed seat boarded by code; as a driver, a
-- completed trip with a completed seat boarded by code. Called last in the transaction by the completing transitions
-- (report_arrival, confirm_arrival, job_auto_close: the seats' passengers; job_complete_trips: the trip's driver),
-- so a seat completed without its code, by any path, earns nothing.
create or replace function private.mark_verified_all(p_uids uuid[], p_at timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_uid uuid;
begin
  for v_uid in
    select distinct x.id from unnest(p_uids) as x (id)
    where x.id is not null and (
      exists (select 1 from public.bookings as b where b.passenger_id = x.id and b.status = 'completed'
        and b.pickup_code_at is not null)
      or exists (select 1 from public.trips as t join public.bookings as b on b.trip_id = t.id
        where t.driver_id = x.id and t.status = 'completed' and b.status = 'completed'
          and b.pickup_code_at is not null))
    order by x.id
  loop
    perform private.mark_verified(v_uid, p_at);
  end loop;
end;
$$;

-- 03 §4.7 mark_absent (BK-7, DL-1; BK-13 on a driver_no_show seat, and since 16 Dec 2026 on a seat its passenger
-- marked on board: « I'm on board » is the passenger's shield, so « Absent » after it opens a system dispute, with
-- the seat given back and a passenger no-show mark frozen for staff). A seat boarded by code, or by the driver
-- without code, cannot be marked absent. The trip's driver; client_event_id replays.
create or replace function public.mark_absent(p_booking_id uuid, p_client_event_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v public.bookings;
  v_trip public.trips;
  v_opens timestamptz;
  v_on_board boolean;
  v_mark bigint;
  v_dispute uuid;
begin
  perform private.assert_active_member(v_uid);
  v := private.trip_day_booking(p_booking_id, p_client_event_id, false, v_now);
  if private.trip_day_replay(v.trip_id, v.id, p_client_event_id) then
    return jsonb_build_object('booking_id', v.id, 'status', v.status, 'outcome', v.status);
  end if;
  -- The passenger's own « I'm on board », and nothing stronger: no code, no boarding by the driver.
  v_on_board := v.status = 'boarded' and v.pickup_code_at is null and not private.boarded_without_code(v)
    and exists (select 1 from public.arrival_events as e
      where e.booking_id = v.id and e.kind = 'boarded' and e.source = 'passenger_tap');
  if v.status not in ('confirmed', 'driver_no_show') and not v_on_board then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed'])::text, hint = 'errors.invalid_state';
  end if;
  v_opens := private.pickup_at(v.id)
    + pg_catalog.make_interval(mins => (private.setting('noshow.absent_after_pickup') #>> '{}')::integer);
  if v_now < v_opens then
    raise exception using errcode = 'PT409', message = 'too_early',
      detail = json_build_object('opens_at', v_opens)::text, hint = 'errors.too_early';
  end if;
  if v.status = 'driver_no_show' then
    return private.conflicting_claim(v.id, 'absent_marked', v_uid, p_client_event_id, v_now);
  end if;
  select * into v_trip from public.trips as t where t.id = v.trip_id;
  if v_trip.status not in ('boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'trip', 'state', v_trip.status,
        'allowed', array['boarding', 'in_progress'])::text, hint = 'errors.invalid_state';
  end if;

  perform private.release_booking(v.id);
  insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, client_event_id, received_at)
  values (v.trip_id, v.id, 'absent_marked', 'driver_tap', v_uid, p_client_event_id, v_now);
  if v_on_board then
    -- BK-13: the two claims conflict. The driver's claim is kept (its event, its time and a passenger no-show mark,
    -- frozen as disputed) and staff decide (BK-14).
    update public.bookings as b set absent_marked_at = v_now where b.id = v.id;
    insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, status, contest_until, created_at)
    values (v.passenger_id, 'passenger', 'no_show', v.trip_id, v.id, 'disputed',
      v_now + pg_catalog.make_interval(mins => (private.setting('contest.window') #>> '{}')::integer), v_now)
    returning id into v_mark;
    v_dispute := private.open_dispute(v.id, 'conflicting_no_show', null, 'system', null, null, null, v_mark, v_now);
    perform private.broadcast('trip:' || v.trip_id::text, 'trip.updated', jsonb_build_object('trip_id', v.trip_id,
      'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version + 1));
    return jsonb_build_object('booking_id', v.id, 'status', 'disputed', 'outcome', 'disputed',
      'dispute_id', v_dispute);
  end if;
  update public.bookings as b set status = 'no_show', absent_marked_at = v_now where b.id = v.id;
  insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, status, contest_until, created_at)
  values (v.passenger_id, 'passenger', 'no_show', v.trip_id, v.id, 'pending',
    v_now + pg_catalog.make_interval(mins => (private.setting('contest.window') #>> '{}')::integer), v_now);
  if v.passenger_id is not null then
    perform private.emit('noshow.marked', v.passenger_id, jsonb_build_object('trip_id', v.trip_id, 'booking_id', v.id),
      'noshow.marked:' || v.id::text);
  end if;
  perform private.broadcast('trip:' || v.trip_id::text, 'trip.updated', jsonb_build_object('trip_id', v.trip_id,
    'edit_seq', v_trip.edit_seq, 'route_version', v_trip.route_version + 1));
  return jsonb_build_object('booking_id', v.id, 'status', 'no_show', 'outcome', 'no_show');
end;
$$;

revoke all on function private.new_pickup_code() from public, anon, authenticated, service_role;
revoke all on function private.pickup_code_row(uuid) from public, anon, authenticated, service_role;
revoke all on function private.boarded_without_code(public.bookings) from public, anon, authenticated, service_role;
revoke all on function private.mark_verified_all(uuid[], timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.get_pickup_code(uuid) from public, anon, service_role;
revoke all on function public.submit_pickup_code(uuid, text, uuid) from public, anon, service_role;
revoke all on function public.mark_absent(uuid, uuid) from public, anon, service_role;
grant execute on function public.get_pickup_code(uuid) to authenticated;
grant execute on function public.submit_pickup_code(uuid, text, uuid) to authenticated;
grant execute on function public.mark_absent(uuid, uuid) to authenticated;

comment on table private.pickup_codes is
  'B38, 02 §6.4.6, 03 §4.7: each booking''s 4-digit pickup code; server only, read by its passenger via get_pickup_code.';
comment on column public.bookings.pickup_code_at is
  'B38, 03 BK-5, DL-19: when the driver typed the matching pickup code; only such a seat earns the Verified mark';
comment on function public.get_pickup_code(uuid) is
  'B38, 03 §4.7: the booking''s passenger reads their pickup code while the seat is live; nobody else.';
comment on function public.submit_pickup_code(uuid, text, uuid) is
  'B38, 03 §4.7 BK-5: the trip''s driver types the passenger''s code; a match boards by code; five wrong codes close it.';
comment on function public.mark_absent(uuid, uuid) is
  'B38, 03 §4.7 BK-7, BK-13: the driver''s « Absent »; after the passenger''s « I''m on board », a contest.';
