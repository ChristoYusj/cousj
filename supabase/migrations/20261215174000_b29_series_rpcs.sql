-- B29 part 2a (design 03 §3.2 SE-2, SE-3, §4.10 "Series management", §1.2, §1.3, §1.4, §1.8; 02 §6.3.1, §6.3.2,
-- §7.1; 05 M12, M30, M31; BUILD-STEPS B29): the driver's series RPCs that need no cancel or edit of a made date.
-- list_my_series and get_trip_series read the caller's own series; pause_trip_series and resume_trip_series move
-- a series between active and paused (SE-2, SE-3); skip_series_date and restore_series_date change one date not
-- yet made; update_trip_series changes the rule for the dates not yet made. Part 2b re-creates pause, skip and
-- update with B36's cancel and edit logic for the dates already made (p_cancel_materialised,
-- p_apply_to_materialised, a made date, a new pin), and adds end_trip_series and dst-reanchor. No audit row: 08
-- §13.4's catalogue names no series action. M33 is retired (S0-111): Edit and Cancel with the "Every Monday" scope
-- (B36) are the screens. Lock order, as private.materialise_series: the series row, then the driver's lock.

-- One series of the caller, locked, or not_found (another member's series is never revealed).
create function private.own_series(p_uid uuid, p_series_id uuid) returns public.trip_series
language plpgsql set search_path = ''
as $$
declare
  v public.trip_series;
begin
  select * into v from public.trip_series as s where s.id = p_series_id and s.driver_id = p_uid for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'series_id')::text, hint = 'errors.not_found';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', p_uid));
  return v;
end;
$$;
revoke all on function private.own_series(uuid, uuid) from public, anon, authenticated, service_role;

-- A date of the series that a driver may skip or restore: a whole "YYYY-MM-DD" day, one of the series' weekdays,
-- from today (Beirut) and inside [starts_on, ends_on]. invalid_input (local_date, <rule>) otherwise.
create function private.check_series_date(p_series public.trip_series, p_local_date date, p_now timestamptz)
returns void
language plpgsql stable set search_path = ''
as $$
begin
  if p_local_date is null then
    perform private.invalid_input('local_date', 'required');
  end if;
  if not isfinite(p_local_date) then
    perform private.invalid_input('local_date', 'outside_series'); -- review round 1: isodow of infinity is null
  end if;
  if not (extract(isodow from p_local_date)::smallint = any (p_series.weekdays)) then
    perform private.invalid_input('local_date', 'not_a_series_day');
  end if;
  if not isfinite(p_local_date) or p_local_date < (p_now at time zone p_series.tz)::date or p_local_date < p_series.starts_on
    or p_local_date > coalesce(p_series.ends_on, 'infinity'::date) then
    perform private.invalid_input('local_date', 'outside_series');
  end if;
end;
$$;
revoke all on function private.check_series_date(public.trip_series, date, timestamptz)
  from public, anon, authenticated, service_role;

-- invalid_state for a series not in one of p_allowed.
create function private.series_state(p_series public.trip_series, p_allowed text[]) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if not (p_series.status::text = any (p_allowed)) then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', p_series.status, 'allowed', p_allowed)::text,
      hint = 'errors.invalid_state';
  end if;
end;
$$;
revoke all on function private.series_state(public.trip_series, text[]) from public, anon, authenticated, service_role;

-- The card of one series for its driver (02 §7.1: only the fields a screen needs; the pin stays in get_trip).
create function private.series_card(p_series public.trip_series, p_now timestamptz) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object('series_id', p_series.id, 'campus_id', p_series.campus_id,
    'direction', p_series.direction, 'home_label', p_series.home_label, 'weekdays', to_jsonb(p_series.weekdays),
    'local_departure_time', to_char(p_series.local_departure_time, 'HH24:MI'),
    'local_latest_arrival_time', to_char(p_series.local_latest_arrival_time, 'HH24:MI'),
    'seats_total', p_series.seats_total, 'status', p_series.status, 'paused_until', p_series.paused_until,
    'starts_on', p_series.starts_on, 'ends_on', p_series.ends_on, 'edit_seq', p_series.edit_seq,
    'next_trip', (select jsonb_build_object('trip_id', t.id, 'local_date', t.occurrence_date,
        'departure_at', t.departure_at)
      from public.trips as t
      where t.series_id = p_series.id and t.status in ('scheduled', 'boarding') and t.departure_at > p_now
      order by t.departure_at limit 1))
$$;
revoke all on function private.series_card(public.trip_series, timestamptz) from public, anon, authenticated, service_role;

-- 05 M12 (list_my_series): the caller's live series (active or paused), oldest first; the standing passengers'
-- series_bookings join with B37. 03 §1.2: an active member, as get_trip.
create function public.list_my_series() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  return coalesce((select jsonb_agg(private.series_card(s, now()) order by s.created_at, s.id)
    from public.trip_series as s where s.driver_id = v_uid and s.status in ('active', 'paused')), '[]'::jsonb);
end;
$$;
revoke all on function public.list_my_series() from public, anon, service_role;
grant execute on function public.list_my_series() to authenticated;
comment on function public.list_my_series() is
  'B29, 05 M12: the caller''s active and paused weekly series, each with its next live occurrence.';

-- 05 M30, M31 (get_trip_series): the rule of one series of the caller, its live occurrences still to come and its
-- skipped dates from today (each with its kind, and the holiday's name for a holiday_skip); not_found otherwise.
create function public.get_trip_series(p_series_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.trip_series;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.trip_series as s where s.id = p_series_id and s.driver_id = v_uid;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'series_id')::text, hint = 'errors.not_found';
  end if;
  return private.series_card(v, now()) || jsonb_build_object('notes', v.notes, 'skip_holidays', v.skip_holidays,
    'occurrences', coalesce((select jsonb_agg(jsonb_build_object('trip_id', t.id, 'local_date', t.occurrence_date,
        'departure_at', t.departure_at, 'status', t.status, 'seats_booked', t.seats_booked, 'detached', t.detached)
        order by t.departure_at)
      from public.trips as t
      where t.series_id = v.id and t.status in ('scheduled', 'boarding') and t.departure_at > now()), '[]'::jsonb),
    'skipped', coalesce((select jsonb_agg(jsonb_build_object('local_date', x.local_date, 'kind', x.kind,
        'holiday', case when x.kind = 'holiday_skip' then (select h.name from public.holidays as h
          where h.local_date = x.local_date and (h.campus_id = v.campus_id or h.campus_id is null)
          order by h.campus_id nulls last limit 1) end)
        order by x.local_date, x.kind)
      from public.trip_series_exceptions as x
      where x.series_id = v.id and x.kind in ('skip', 'holiday_skip', 'conflict_skip')
        and x.local_date >= (now() at time zone v.tz)::date
        -- Review round 1: only the dates of the current rule (a weekday it still has; a holiday skip while it skips
        -- holidays).
        and extract(isodow from x.local_date)::smallint = any (v.weekdays)
        and (x.kind <> 'holiday_skip' or v.skip_holidays)
        and not exists (select 1 from public.trips as t where t.series_id = v.id and t.occurrence_date = x.local_date
          and t.status in ('scheduled', 'boarding', 'in_progress', 'arrived', 'completed'))), '[]'::jsonb));
end;
$$;
revoke all on function public.get_trip_series(uuid) from public, anon, service_role;
grant execute on function public.get_trip_series(uuid) to authenticated;
comment on function public.get_trip_series(uuid) is
  'B29, 05 M30, M31: one weekly series of the caller with its coming occurrences and skipped dates; not_found otherwise.';

-- 03 SE-2 (pause_trip_series): an active series stops making dates until p_until (a Beirut date after today) or a
-- resume; the dates already made stay. p_cancel_materialised (TR-5 on each made date) comes with part 2b and
-- B36's cancel; p_reason_text and p_ack_late are its inputs. 03 §1.2: assert_not_deleted, as cancel_trip (stopping
-- is never refused to a suspended driver). Returns {series_id, status, paused_until, cancelled_trip_ids}.
create function public.pause_trip_series(p_series_id uuid, p_until date default null,
  p_cancel_materialised boolean default false, p_reason_text text default null, p_ack_late boolean default false,
  p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.trip_series;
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
  if coalesce(p_cancel_materialised, false) then
    perform private.invalid_input('cancel_materialised', 'not_available'); -- part 2b, with B36's cancel
  end if;
  if p_until is not null and not isfinite(p_until) then
    perform private.invalid_input('until', 'date'); -- review round 1
  end if;
  if p_until is not null and p_until <= (v_now at time zone v.tz)::date then
    perform private.invalid_input('until', 'after_today');
  end if;
  update public.trip_series as s set status = 'paused', paused_until = p_until where s.id = v.id;
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v.id, 'status', 'paused',
    'paused_until', p_until, 'cancelled_trip_ids', '[]'::jsonb));
end;
$$;
revoke all on function public.pause_trip_series(uuid, date, boolean, text, boolean, uuid) from public, anon, service_role;
grant execute on function public.pause_trip_series(uuid, date, boolean, text, boolean, uuid) to authenticated;
comment on function public.pause_trip_series(uuid, date, boolean, text, boolean, uuid) is
  'B29, 03 SE-2: the driver pauses an active weekly series until a date or a resume; made dates stay.';

-- 03 SE-3 (resume_trip_series): a paused series is active again and its dates inside the horizon are made now.
-- As a publish (03 §4.2 steps 1, 2, 11): assert_driver, the series' campus still open (else not_found, DL-18) and
-- the current live-location consent. Returns {series_id, status, trip_ids}.
create function public.resume_trip_series(p_series_id uuid, p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.trip_series;
  v_made uuid[];
begin
  perform private.assert_driver(v_uid);
  v_response := private.idem_begin(v_uid, 'resume_trip_series', p_client_request_id,
    jsonb_build_object('series_id', p_series_id));
  if v_response is not null then
    return v_response;
  end if;
  v := private.own_series(v_uid, p_series_id);
  perform private.series_state(v, array['paused']);
  if not exists (select 1 from public.campuses as c where c.id = v.campus_id and c.active) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'campus_id')::text, hint = 'errors.not_found';
  end if;
  if not private.has_consent(v_uid, 'live_location', private.consent_version('live_location')) then
    raise exception using errcode = 'PT409', message = 'live_consent_required',
      detail = json_build_object('purpose', 'live_location')::text, hint = 'errors.live_consent_required';
  end if;
  update public.trip_series as s set status = 'active', paused_until = null where s.id = v.id;
  v_made := private.materialise_series(v.id, v_now);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v.id, 'status', 'active',
    'trip_ids', to_jsonb(v_made)));
end;
$$;
revoke all on function public.resume_trip_series(uuid, uuid) from public, anon, service_role;
grant execute on function public.resume_trip_series(uuid, uuid) to authenticated;
comment on function public.resume_trip_series(uuid, uuid) is
  'B29, 03 SE-3: the driver resumes a paused weekly series; its dates inside the horizon are made at once.';

-- 03 §4.10 (skip_series_date): one date of an active or paused series not yet made becomes a 'skip' (the
-- materialiser never makes it). A date already made, live, is part 2b's (B36's cancel_trip logic): invalid_state
-- with detail.trip_id until then. A made date no longer live (cancelled, lapsed) is skipped as well. As
-- pause_trip_series, assert_not_deleted. Returns {series_id, local_date, cancelled_trip_ids}.
create function public.skip_series_date(p_series_id uuid, p_local_date date, p_client_request_id uuid default null)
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
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'local_date', 'state', 'materialised', 'trip_id', v_trip)::text,
      hint = 'errors.invalid_state';
  end if;
  insert into public.trip_series_exceptions (series_id, local_date, kind, created_by)
  values (v.id, p_local_date, 'skip', v_uid)
  on conflict on constraint trip_series_exceptions_key do nothing;
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v.id,
    'local_date', p_local_date, 'cancelled_trip_ids', '[]'::jsonb));
end;
$$;
revoke all on function public.skip_series_date(uuid, date, uuid) from public, anon, service_role;
grant execute on function public.skip_series_date(uuid, date, uuid) to authenticated;
comment on function public.skip_series_date(uuid, date, uuid) is
  'B29, 03 §4.10: the driver skips one date of a weekly series not yet made.';

-- 03 §4.10 (restore_series_date): removes the driver's 'skip' of the date, or, on a holiday of the series' campus
-- that the series skips, adds 'holiday_override' (the holiday_skip row goes, since the date is the driver's again);
-- invalid_input (local_date, nothing_to_restore) otherwise. An active series makes the date now when it is inside
-- the horizon (a date already made, in any status, is never made again: 02 §6.3.3's key). assert_driver, as a
-- publish. Returns {series_id, local_date, trip_ids}.
create function public.restore_series_date(p_series_id uuid, p_local_date date, p_client_request_id uuid default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.trip_series;
  v_made uuid[] := '{}';
  v_restored boolean;
begin
  perform private.assert_driver(v_uid);
  v_response := private.idem_begin(v_uid, 'restore_series_date', p_client_request_id,
    jsonb_build_object('series_id', p_series_id, 'local_date', p_local_date));
  if v_response is not null then
    return v_response;
  end if;
  v := private.own_series(v_uid, p_series_id);
  perform private.series_state(v, array['active', 'paused']);
  perform private.check_series_date(v, p_local_date, v_now);
  delete from public.trip_series_exceptions as x
  where x.series_id = v.id and x.local_date = p_local_date and x.kind = 'skip';
  v_restored := found;
  -- Review round 1: a holiday the driver had also skipped is the driver's again too.
  if v.skip_holidays and private.is_holiday(p_local_date, v.campus_id)
    and not exists (select 1 from public.trip_series_exceptions as x
      where x.series_id = v.id and x.local_date = p_local_date and x.kind = 'holiday_override') then
    insert into public.trip_series_exceptions (series_id, local_date, kind, created_by)
    values (v.id, p_local_date, 'holiday_override', v_uid);
    delete from public.trip_series_exceptions as x
    where x.series_id = v.id and x.local_date = p_local_date and x.kind = 'holiday_skip';
    v_restored := true;
  end if;
  if not v_restored then
    perform private.invalid_input('local_date', 'nothing_to_restore');
  end if;
  if v.status = 'active' then
    v_made := private.materialise_series(v.id, v_now);
  end if;
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v.id,
    'local_date', p_local_date, 'trip_ids', to_jsonb(v_made)));
end;
$$;
revoke all on function public.restore_series_date(uuid, date, uuid) from public, anon, service_role;
grant execute on function public.restore_series_date(uuid, date, uuid) to authenticated;
comment on function public.restore_series_date(uuid, date, uuid) is
  'B29, 03 §4.10: the driver restores a skipped date, or drives on a holiday, of a weekly series.';

-- 03 §4.10, §3.8 (update_trip_series): the rule for the dates not yet made. p_expected_edit_seq is the edit_seq
-- the app showed (version_conflict otherwise, 03 §1.3). p_patch holds only weekdays, local_departure_time,
-- local_latest_arrival_time (to a campus), seats_total, notes, ends_on and skip_holidays, with publish_trip step
-- 7's rules, the promise against the series' base drive; the series' campus and direction never change (DL-18,
-- T-CAMP-10: invalid_input). The pin (a new quote) and p_apply_to_materialised (B36's update_trip on each made
-- date) are part 2b: invalid_input (<field>, not_available) until then, as are price_mode, price_cap_minor (X3),
-- vehicle_id (X1) and instant_booking (X7) until their extras. edit_seq + 1; an active series makes any new date
-- inside the horizon at once (a new weekday). Dates already made keep the old rule until part 2b applies a change
-- to them (a removed weekday, an earlier ends_on, new times). Removing a weekday ends its standing bookings with
-- B37 (SB-4). limits.trip_edits_per_day comes with B36's update_trip, which adds the setting.
-- Returns {series_id, edit_seq, trip_ids}.
create function public.update_trip_series(p_series_id uuid, p_expected_edit_seq integer, p_patch jsonb,
  p_apply_to_materialised boolean default false, p_route_quote_id uuid default null,
  p_ack_late_risk boolean default false, p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  c_keys constant text[] := array['weekdays', 'local_departure_time', 'local_latest_arrival_time', 'seats_total',
    'notes', 'ends_on', 'skip_holidays'];
  c_later constant text[] := array['pin', 'price_mode', 'price_cap_minor', 'vehicle_id', 'instant_booking'];
  c_hhmm constant text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.trip_series;
  v_key text;
  v_val jsonb;
  v_weekdays smallint[];
  v_dep time;
  v_latest time;
  v_seats smallint;
  v_notes text;
  v_ends date;
  v_skip boolean;
  v_start time;
  v_end time;
  v_drive_s integer;
  v_span_s integer;
  v_gap_s integer;
  v_made uuid[] := '{}';
begin
  perform private.assert_driver(v_uid);
  v_response := private.idem_begin(v_uid, 'update_trip_series', p_client_request_id,
    jsonb_build_object('series_id', p_series_id, 'expected_edit_seq', p_expected_edit_seq, 'patch', p_patch,
      'apply_to_materialised', coalesce(p_apply_to_materialised, false), 'route_quote_id', p_route_quote_id,
      'ack_late_risk', coalesce(p_ack_late_risk, false)));
  if v_response is not null then
    return v_response;
  end if;
  v := private.own_series(v_uid, p_series_id);
  perform private.series_state(v, array['active', 'paused']);
  if p_expected_edit_seq is distinct from v.edit_seq then
    raise exception using errcode = 'PT409', message = 'version_conflict',
      detail = json_build_object('edit_seq', v.edit_seq)::text, hint = 'errors.version_conflict'; -- 03 §1.3
  end if;

  -- The patch: an object of the known keys, at least one.
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    perform private.invalid_input('patch', 'object');
  end if;
  if p_patch = '{}'::jsonb then
    perform private.invalid_input('patch', 'empty');
  end if;
  select k into v_key from jsonb_object_keys(p_patch) as k where k = any (array['campus_id', 'direction']) order by k
  limit 1;
  if v_key is not null then
    perform private.invalid_input(v_key, 'not_editable'); -- DL-18, T-CAMP-10
  end if;
  select k into v_key from jsonb_object_keys(p_patch) as k where k = any (c_later) order by k limit 1;
  if v_key is not null then
    perform private.invalid_input(v_key, 'not_available');
  end if;
  select k into v_key from jsonb_object_keys(p_patch) as k where k <> all (c_keys) order by k limit 1;
  if v_key is not null then
    perform private.invalid_input('patch', 'unknown_key'); -- never the client's key
  end if;
  if coalesce(p_apply_to_materialised, false) then
    perform private.invalid_input('apply_to_materialised', 'not_available'); -- part 2b, with B36's update_trip
  end if;
  if p_route_quote_id is not null then
    perform private.invalid_input('route_quote_id', 'not_available'); -- part 2b: a new pin's quote
  end if;

  v_weekdays := v.weekdays;
  v_dep := v.local_departure_time;
  v_latest := v.local_latest_arrival_time;
  v_seats := v.seats_total;
  v_notes := v.notes;
  v_ends := v.ends_on;
  v_skip := v.skip_holidays;

  if p_patch ? 'weekdays' then
    v_val := p_patch -> 'weekdays';
    if (case when jsonb_typeof(v_val) <> 'array' then true
      else jsonb_array_length(v_val) = 0
        or exists (select 1 from jsonb_array_elements(v_val) as e where e::text !~ '^[1-7]$')
        or (select count(distinct e::text) from jsonb_array_elements(v_val) as e) <> jsonb_array_length(v_val) end) then
      perform private.invalid_input('weekdays', 'weekdays');
    end if;
    v_weekdays := array(select e::text::smallint from jsonb_array_elements(v_val) as e order by 1);
  end if;
  v_start := (private.setting('trip.local_time_window') ->> 'start')::time;
  v_end := (private.setting('trip.local_time_window') ->> 'end')::time;
  if p_patch ? 'local_departure_time' then
    v_val := p_patch -> 'local_departure_time';
    if jsonb_typeof(v_val) <> 'string' or (v_val #>> '{}') !~ c_hhmm then
      perform private.invalid_input('local_departure_time', 'hh_mm');
    end if;
    v_dep := (v_val #>> '{}')::time;
    if v_dep < v_start or v_dep > v_end then
      perform private.invalid_input('local_departure_time', 'local_time_window');
    end if;
  end if;
  if p_patch ? 'local_latest_arrival_time' then
    v_val := p_patch -> 'local_latest_arrival_time';
    if v.direction <> 'to_campus' then
      perform private.invalid_input('local_latest_arrival_time', 'from_campus_has_no_promise');
    end if;
    if jsonb_typeof(v_val) <> 'string' or (v_val #>> '{}') !~ c_hhmm then
      perform private.invalid_input('local_latest_arrival_time', 'hh_mm');
    end if;
    v_latest := (v_val #>> '{}')::time;
  end if;
  if v.direction = 'to_campus' and (p_patch ? 'local_departure_time' or p_patch ? 'local_latest_arrival_time') then
    -- publish_trip step 7's promise, against the series' base drive (at least a minute).
    v_drive_s := greatest(coalesce(v.route_duration_s, 0), 60);
    v_span_s := least((private.setting('trip.max_promise_span') #>> '{}')::integer * 3600, 10800);
    v_gap_s := extract(epoch from v_latest - v_dep)::integer;
    if v_gap_s < v_drive_s then
      raise exception using errcode = 'PT400', message = 'promise_impossible',
        detail = json_build_object('field', 'local_latest_arrival_time', 'minutes', ceil(v_drive_s / 60.0)::integer)::text,
        hint = 'errors.promise_impossible';
    end if;
    if v_gap_s > v_span_s then
      perform private.invalid_input('local_latest_arrival_time', 'max_promise_span');
    end if;
    if v_latest > v_end then
      perform private.invalid_input('local_latest_arrival_time', 'local_time_window');
    end if;
  end if;
  if p_patch ? 'seats_total' then
    v_val := p_patch -> 'seats_total';
    if jsonb_typeof(v_val) <> 'number' or (v_val #>> '{}') !~ '^[1-4]$' then
      perform private.invalid_input('seats_total', 'seats');
    end if;
    v_seats := (v_val #>> '{}')::smallint;
  end if;
  if p_patch ? 'notes' then
    v_val := p_patch -> 'notes';
    if jsonb_typeof(v_val) not in ('string', 'null') then
      perform private.invalid_input('notes', 'string');
    end if;
    v_notes := nullif(private.clean_text(v_val #>> '{}', true), '');
    if char_length(v_notes) > 300 then
      perform private.invalid_input('notes', 'max_length');
    end if;
  end if;
  if p_patch ? 'ends_on' then
    v_ends := private.repeat_date(p_patch -> 'ends_on', 'ends_on');
    if v_ends < greatest(v.starts_on, (v_now at time zone v.tz)::date) then
      perform private.invalid_input('ends_on', 'before_today');
    end if;
  end if;
  if p_patch ? 'skip_holidays' then
    v_val := p_patch -> 'skip_holidays';
    if jsonb_typeof(v_val) <> 'boolean' then
      perform private.invalid_input('skip_holidays', 'boolean');
    end if;
    v_skip := (v_val #>> '{}')::boolean;
  end if;

  begin
    update public.trip_series as s
    set weekdays = v_weekdays, local_departure_time = v_dep, local_latest_arrival_time = v_latest,
      seats_total = v_seats, notes = v_notes, ends_on = v_ends, skip_holidays = v_skip, edit_seq = s.edit_seq + 1
    where s.id = v.id;
  exception when check_violation then
    perform private.invalid_input('trip_series', 'check'); -- the row's bounds; no value goes out
  end;
  if v.status = 'active' then
    v_made := private.materialise_series(v.id, v_now);
  end if;
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('series_id', v.id,
    'edit_seq', v.edit_seq + 1, 'trip_ids', to_jsonb(v_made)));
end;
$$;
revoke all on function public.update_trip_series(uuid, integer, jsonb, boolean, uuid, boolean, uuid)
  from public, anon, service_role;
grant execute on function public.update_trip_series(uuid, integer, jsonb, boolean, uuid, boolean, uuid) to authenticated;
comment on function public.update_trip_series(uuid, integer, jsonb, boolean, uuid, boolean, uuid) is
  'B29, 03 §4.10: the driver changes a weekly series'' rule for the dates not yet made.';

-- 02 §7.1 (get_my_recent_campuses, BUILD-STEPS §0: "B29 its trip_series"): a series counts once, when the driver
-- chose its campus (the series' created_at), not at each date the job makes; a one-off trip as before. B31's
-- request branch unchanged.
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
        where t.driver_id = v_uid and t.series_id is null
        union all
        select s.campus_id, s.created_at
        from public.trip_series as s
        where s.driver_id = v_uid
        union all
        select t.campus_id, rr.created_at
        from public.ride_requests as rr
        join public.trips as t on t.id = rr.trip_id
        where rr.passenger_id = v_uid and rr.kind = 'request') as o
      join public.campuses as c on c.id = o.campus_id and c.active
      group by c.id, c.sort
      order by max(o.chosen_at) desc, c.sort, c.id
      limit 3) as r), '[]');
end;
$$;
revoke all on function public.get_my_recent_campuses() from public, anon, service_role;
grant execute on function public.get_my_recent_campuses() to authenticated;
comment on function public.get_my_recent_campuses() is
  'B30, B31, B29, 02 §7.1: up to three active campuses the caller chose last (its one-off trips as driver, its series, its requests).';
