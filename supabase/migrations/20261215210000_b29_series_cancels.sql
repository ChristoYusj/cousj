-- B29 part 2b, the series cancels (design 03 §3.2 SE-2, SE-4, §3.1 TR-5, §4.2 cancel_trip, §4.6 get_cancel_terms,
-- §4.10; 02 §6.3.1): end_trip_series, and the cancel of a series' made dates through B36's private.cancel_trip_core
-- (pause and end with p_cancel_materialised, skip_series_date on a made date, cancel_trip's series_future). The
-- functions B29 part 2a and B36 made are re-created whole with their signatures (forward-only); B36's occurrence
-- scope is unchanged, word for word. Draft version after B36's; renumbered at landing. Not here: the standing
-- bookings (B37: SB-*), DL-17's one push per recipient per bulk call (private.emit's operation key comes with B36's
-- edit part; until then each date notifies on its own).

-- The series' made live dates (scheduled or boarding) leaving at or after p_from, each cancelled by
-- private.cancel_trip_core (TR-5, normal late rules: one late date without p_ack_late refuses the whole call), in
-- ascending trip id (03 §1.8). The caller has checked p_driver owns the series and holds its row (level 2). Returns
-- {cancelled_trip_ids, late (any date), refunded_bookings (all of them)}.
create function private.cancel_series_dates(p_series_id uuid, p_driver uuid, p_from timestamptz,
  p_reason_code public.cancel_reason, p_reason_text text, p_ack_late boolean, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_id uuid;
  v_core jsonb;
  v_ids uuid[] := '{}';
  v_late boolean := false;
  v_refunded integer := 0;
begin
  for v_id in
    select t.id from public.trips as t
    where t.series_id = p_series_id and t.driver_id = p_driver and t.status in ('scheduled', 'boarding')
      and t.departure_at >= p_from
    order by t.id
  loop
    v_core := private.cancel_trip_core(v_id, p_driver, p_reason_code, p_reason_text, p_ack_late, p_now);
    v_ids := v_ids || v_id;
    v_late := v_late or (v_core ->> 'late')::boolean;
    v_refunded := v_refunded + (v_core ->> 'refunded_bookings')::integer;
  end loop;
  return jsonb_build_object('cancelled_trip_ids', to_jsonb(v_ids), 'late', v_late, 'refunded_bookings', v_refunded);
end;
$$;
revoke all on function private.cancel_series_dates(uuid, uuid, timestamptz, public.cancel_reason, text, boolean,
  timestamptz) from public, anon, authenticated, service_role;

-- 03 SE-4 (end_trip_series): the driver ends an active or paused series; its made dates stay unless
-- p_cancel_materialised (then TR-5 on each, normal late rules: a late one needs p_ack_late and p_reason_code).
-- assert_not_deleted, as pause: a driver who may no longer drive can still stop. Returns {series_id, status,
-- cancelled_trip_ids, late, refunded_bookings}.
create function public.end_trip_series(p_series_id uuid, p_cancel_materialised boolean default false,
  p_reason_code public.cancel_reason default null, p_reason_text text default null, p_ack_late boolean default false,
  p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.trip_series;
  v_cancel jsonb;
begin
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'end_trip_series', p_client_request_id,
    jsonb_build_object('series_id', p_series_id, 'cancel_materialised', coalesce(p_cancel_materialised, false),
      'reason_code', p_reason_code, 'reason_text', p_reason_text, 'ack_late', coalesce(p_ack_late, false)));
  if v_response is not null then
    return v_response;
  end if;
  v := private.own_series(v_uid, p_series_id);
  perform private.series_state(v, array['active', 'paused']);
  update public.trip_series as s set status = 'ended', paused_until = null, ended_at = v_now where s.id = v.id;
  v_cancel := case when coalesce(p_cancel_materialised, false)
    then private.cancel_series_dates(v.id, v_uid, v_now, p_reason_code, p_reason_text, p_ack_late, v_now)
    else jsonb_build_object('cancelled_trip_ids', '[]'::jsonb, 'late', false, 'refunded_bookings', 0) end;
  return private.idem_finish(v_uid, p_client_request_id,
    jsonb_build_object('series_id', v.id, 'status', 'ended') || v_cancel);
end;
$$;
revoke all on function public.end_trip_series(uuid, boolean, public.cancel_reason, text, boolean, uuid)
  from public, anon, service_role;
grant execute on function public.end_trip_series(uuid, boolean, public.cancel_reason, text, boolean, uuid)
  to authenticated;
comment on function public.end_trip_series(uuid, boolean, public.cancel_reason, text, boolean, uuid) is
  'B29, 03 SE-4: the driver ends a weekly series; its made dates stay unless asked, then cancelled as cancel_trip.';

-- 03 SE-2: B29 part 2a's pause, now with p_cancel_materialised. Returns {series_id, status, paused_until,
-- cancelled_trip_ids, late, refunded_bookings}.
create or replace function public.pause_trip_series(p_series_id uuid, p_until date default null,
  p_cancel_materialised boolean default false, p_reason_text text default null, p_ack_late boolean default false,
  p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.trip_series;
  v_cancel jsonb;
begin
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'pause_trip_series', p_client_request_id,
    jsonb_build_object('series_id', p_series_id, 'until', p_until,
      'cancel_materialised', coalesce(p_cancel_materialised, false), 'reason_text', p_reason_text,
      'ack_late', coalesce(p_ack_late, false)));
  if v_response is not null then
    return v_response;
  end if;
  v := private.own_series(v_uid, p_series_id);
  perform private.series_state(v, array['active']);
  if p_until is not null and not isfinite(p_until) then
    perform private.invalid_input('until', 'date'); -- review round 1
  end if;
  if p_until is not null and p_until <= (v_now at time zone v.tz)::date then
    perform private.invalid_input('until', 'after_today');
  end if;
  update public.trip_series as s set status = 'paused', paused_until = p_until where s.id = v.id;
  -- Part 2b: TR-5 on each made live date when asked (SE-2), normal late rules; a pause names no reason code, so a
  -- late one is a schedule change.
  v_cancel := case when coalesce(p_cancel_materialised, false)
    then private.cancel_series_dates(v.id, v_uid, v_now, 'schedule_change', p_reason_text, p_ack_late, v_now)
    else jsonb_build_object('cancelled_trip_ids', '[]'::jsonb, 'late', false, 'refunded_bookings', 0) end;
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v.id, 'status', 'paused',
    'paused_until', p_until) || v_cancel);
end;
$$;

-- 03 §4.10: B29 part 2a's skip; a made live date is now cancelled (cancel_trip's logic).
create or replace function public.skip_series_date(p_series_id uuid, p_local_date date, p_client_request_id uuid default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.trip_series;
  v_trip uuid;
begin
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'skip_series_date', p_client_request_id,
    jsonb_build_object('series_id', p_series_id, 'local_date', p_local_date));
  if v_response is not null then
    return v_response;
  end if;
  v := private.own_series(v_uid, p_series_id);
  perform private.series_state(v, array['active', 'paused']);
  perform private.check_series_date(v, p_local_date, v_now);
  select t.id into v_trip from public.trips as t
  where t.series_id = v.id and t.occurrence_date = p_local_date and t.status in ('scheduled', 'boarding', 'in_progress');
  if found then
    -- Part 2b (03 §4.10): a made date is cancel_trip's logic for that trip, normal late rules. skip names no reason
    -- and no ack, so a late one is refused (late_fee_not_acknowledged): cancel_trip acknowledges it. A running
    -- trip is cancel_trip_core's invalid_state.
    perform private.cancel_trip_core(v_trip, v_uid, 'schedule_change', null, false, v_now);
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v.id,
      'local_date', p_local_date, 'cancelled_trip_ids', jsonb_build_array(v_trip)));
  end if;
  insert into public.trip_series_exceptions (series_id, local_date, kind, created_by)
  values (v.id, p_local_date, 'skip', v_uid)
  on conflict on constraint trip_series_exceptions_key do nothing;
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v.id,
    'local_date', p_local_date, 'cancelled_trip_ids', '[]'::jsonb));
end;
$$;

-- 03 §4.2: B36's cancel_trip with B29's series_future scope (this date, every later one, then SE-4); 'occurrence' is
-- B36's, unchanged; 'weekly' stays not_available until B37. Returns {cancelled_trip_ids, late, refunded_bookings}.
create or replace function public.cancel_trip(p_trip_id uuid, p_scope text default 'occurrence',
  p_reason_code public.cancel_reason default null, p_reason_text text default null, p_ack_late boolean default false,
  p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_response jsonb;
  v_core jsonb;
  v_series_id uuid;
  v_series public.trip_series;
  v_from timestamptz;
  v_status public.trip_status;
begin
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'cancel_trip', p_client_request_id,
    jsonb_build_object('trip_id', p_trip_id, 'scope', p_scope, 'reason_code', p_reason_code,
      'reason_text', p_reason_text, 'ack_late', coalesce(p_ack_late, false)));
  if v_response is not null then
    return v_response;
  end if;
  if p_scope = 'series_future' then
    -- B29: this date and every later live date of its series, then SE-4 (03 §4.2). The series row first (03
    -- §1.8 level 2), then each trip in private.cancel_trip_core.
    select t.series_id, t.departure_at, t.status into v_series_id, v_from, v_status from public.trips as t
    where t.id = p_trip_id and t.driver_id = v_uid;
    if not found then
      perform private.not_found('trip_id');
    end if;
    if v_series_id is null then
      perform private.invalid_input('scope', 'not_a_series');
    end if;
    v_series := private.own_series(v_uid, v_series_id);
    if v_status not in ('scheduled', 'boarding') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v_status, 'allowed', array['scheduled', 'boarding'])::text,
        hint = 'errors.invalid_state';
    end if;
    if v_series.status <> 'ended' then
      update public.trip_series as s set status = 'ended', paused_until = null, ended_at = now()
      where s.id = v_series.id;
    end if;
    v_core := private.cancel_series_dates(v_series.id, v_uid, v_from, p_reason_code, p_reason_text, p_ack_late, now());
    return private.idem_finish(v_uid, p_client_request_id, v_core);
  end if;
  perform private.check_cancel_scope(p_scope);
  if not exists (select 1 from public.trips as t where t.id = p_trip_id and t.driver_id = v_uid) then
    perform private.not_found('trip_id');
  end if;
  v_core := private.cancel_trip_core(p_trip_id, v_uid, p_reason_code, p_reason_text, p_ack_late, now());
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('cancelled_trip_ids',
    jsonb_build_array(p_trip_id)) || v_core);
end;
$$;

-- 03 §4.6: B36's get_cancel_terms with B29's series_future scope for the trip's driver.
create or replace function public.get_cancel_terms(p_booking_id uuid default null, p_trip_id uuid default null,
  p_scope text default 'occurrence') returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v public.bookings;
  v_trip public.trips;
  v_reason text;
  v_driver boolean;
  v_live integer;
  v_any_late boolean;
begin
  perform private.assert_not_deleted(v_uid);
  if (p_booking_id is null) = (p_trip_id is null) then
    perform private.invalid_input('booking_id', 'booking_or_trip');
  end if;
  if p_scope = 'series_future' then
    -- B29: the driver's terms over this date and every later live date of its series (03 §4.2): late when one
    -- of them is; every live seat of them counted.
    if p_trip_id is null then
      perform private.invalid_input('scope', 'not_a_series');
    end if;
    select * into v_trip from public.trips as t where t.id = p_trip_id;
    if not found or v_trip.driver_id is distinct from v_uid then
      perform private.not_found('trip_id');
    end if;
    if v_trip.series_id is null then
      perform private.invalid_input('scope', 'not_a_series');
    end if;
    if v_trip.status not in ('scheduled', 'boarding') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v_trip.status, 'allowed', array['scheduled', 'boarding'])::text,
        hint = 'errors.invalid_state';
    end if;
    select coalesce(sum(x.live), 0)::integer, coalesce(bool_or(x.live > 0 and private.driver_cancel_is_late(x.departure_at,
        (private.setting('cancel.driver_late_before') #>> '{}')::integer, v_now)), false)
      into v_live, v_any_late
    from (select t.departure_at, (select count(*) from public.bookings as b
            where b.trip_id = t.id and b.status in ('confirmed', 'boarded')) as live
          from public.trips as t
          where t.series_id = v_trip.series_id and t.driver_id = v_uid and t.status in ('scheduled', 'boarding')
            and t.departure_at >= v_trip.departure_at) as x;
    v_reason := case when v_any_late then 'late' else 'window' end;
    return jsonb_build_object('free', v_reason <> 'late', 'reason', v_reason, 'counts_as_late', v_reason = 'late',
      'fee_pct', null, 'fee_minor', null, 'reason_required', v_reason = 'late', 'passengers_affected', v_live);
  end if;
  perform private.check_cancel_scope(p_scope);

  if p_booking_id is not null then
    select * into v from public.bookings as b where b.id = p_booking_id;
    if found then
      select * into v_trip from public.trips as t where t.id = v.trip_id;
    end if;
    -- coalesce: a deleted passenger (null) or a missing trip must never fall through to the terms.
    v_driver := coalesce(v_trip.driver_id = v_uid and not private.is_blocked_between(v_uid, v.passenger_id), false);
    if v.id is null or not (coalesce(v.passenger_id = v_uid, false) or v_driver) then
      perform private.not_found('booking_id');
    end if;
    -- Terms only for what the cancel would accept (review round 1): a live seat on a running trip.
    if v.status <> 'confirmed' or v_trip.status not in ('scheduled', 'boarding', 'in_progress') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v.status, 'trip_state', v_trip.status)::text, hint = 'errors.invalid_state';
    end if;
    if v_driver then
      v_reason := case when private.driver_cancel_is_late(v_trip.departure_at,
        private.booking_rule(v, 'cancel.driver_late_before'), v_now) then 'late' else 'window' end;
      v_live := 1;
    else
      v_reason := private.passenger_cancel_terms(v, v_trip, v_now);
    end if;
  else
    select * into v_trip from public.trips as t where t.id = p_trip_id;
    if not found or v_trip.driver_id is distinct from v_uid then
      perform private.not_found('trip_id');
    end if;
    if v_trip.status not in ('scheduled', 'boarding') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v_trip.status, 'allowed', array['scheduled', 'boarding'])::text,
        hint = 'errors.invalid_state';
    end if;
    v_driver := true;
    select count(*) into v_live from public.bookings as b
    where b.trip_id = v_trip.id and b.status in ('confirmed', 'boarded');
    v_reason := case when v_live > 0 and private.driver_cancel_is_late(v_trip.departure_at,
      (private.setting('cancel.driver_late_before') #>> '{}')::integer, v_now) then 'late' else 'window' end;
  end if;

  return jsonb_build_object('free', v_reason <> 'late', 'reason', v_reason, 'counts_as_late', v_reason = 'late',
    'fee_pct', null, 'fee_minor', null, 'reason_required', v_driver and v_reason = 'late',
    'passengers_affected', case when v_driver then v_live end);
end;
$$;
revoke all on function public.pause_trip_series(uuid, date, boolean, text, boolean, uuid) from public, anon, service_role;
grant execute on function public.pause_trip_series(uuid, date, boolean, text, boolean, uuid) to authenticated;
comment on function public.pause_trip_series(uuid, date, boolean, text, boolean, uuid) is
  'B29, 03 SE-2: the driver pauses an active weekly series until a date or a resume; made dates stay unless asked.';
revoke all on function public.skip_series_date(uuid, date, uuid) from public, anon, service_role;
grant execute on function public.skip_series_date(uuid, date, uuid) to authenticated;
comment on function public.skip_series_date(uuid, date, uuid) is
  'B29, 03 §4.10: the driver skips one date of a weekly series; a made date is cancelled as cancel_trip.';
revoke all on function public.cancel_trip(uuid, text, public.cancel_reason, text, boolean, uuid)
  from public, anon, service_role;
grant execute on function public.cancel_trip(uuid, text, public.cancel_reason, text, boolean, uuid) to authenticated;
comment on function public.cancel_trip(uuid, text, public.cancel_reason, text, boolean, uuid) is
  'B36, B29, 03 §4.2 TR-5: the driver cancels a trip not yet started, or (series_future) it and its series'' later dates.';
revoke all on function public.get_cancel_terms(uuid, uuid, text) from public, anon, service_role;
grant execute on function public.get_cancel_terms(uuid, uuid, text) to authenticated;
comment on function public.get_cancel_terms(uuid, uuid, text) is
  'B36, B29, 03 §4.6: the cancel terms (free, why, late, the reason needed) for the passenger or the driver; read only.';
