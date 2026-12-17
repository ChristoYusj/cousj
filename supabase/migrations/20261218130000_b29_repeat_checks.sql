-- B29 part P3a (design 03 §3.2 SE-1, §4.2 step 7, DL-6; 02 §6.3.1): the weekly repeat's input checks, as two private
-- helpers publish_trip's repeat path calls in the next part (P3b). Nothing calls them yet and publish_trip is
-- unchanged. The checks are the 15 Dec lane's (its step 7), carried unchanged except that they now stand alone:
-- they return the checked values instead of filling publish_trip's variables.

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
  return null; -- not reached: invalid_input always raises
end;
$$;
revoke all on function private.repeat_date(jsonb, text) from public, anon, authenticated, service_role;

-- 03 §4.2 step 7 (DL-6): checks a weekly repeat and returns its values as the series stores them. An object of the
-- known keys only; the weekdays a non-empty list of distinct whole numbers 1 (Monday) to 7, returned in order;
-- the local times "HH:MM" inside trip.local_time_window (05:00-22:59); to the campus (p_to) a latest arrival at
-- least p_drive_s after the departure (a quote's drive, at least a minute) and at most trip.max_promise_span (3 h
-- at most) after it, from the campus none; starts_on a "YYYY-MM-DD" date from today (Beirut, at p_now); ends_on
-- none or from starts_on; skip_holidays a boolean, true when left out. A field is named repeat.<key>. The first
-- refusal wins, in that order. It reads only the settings and writes nothing.
create function private.check_repeat(p_repeat jsonb, p_to boolean, p_drive_s integer, p_now timestamptz,
  out o_weekdays smallint[], out o_departure_time time, out o_latest_arrival_time time, out o_starts_on date,
  out o_ends_on date, out o_skip_holidays boolean)
language plpgsql stable set search_path = ''
as $$
declare
  c_keys constant text[] := array['weekdays', 'local_departure_time', 'local_latest_arrival_time', 'starts_on',
    'ends_on', 'skip_holidays'];
  v_start time := (private.setting('trip.local_time_window') ->> 'start')::time;
  v_end time := (private.setting('trip.local_time_window') ->> 'end')::time;
  v_span_s integer := least((private.setting('trip.max_promise_span') #>> '{}')::integer * 3600, 10800);
  -- The table's bounds hold whatever the quote or the setting says: the promise is at least a minute.
  v_drive_s integer := greatest(coalesce(p_drive_s, 0), 60);
  v_key text;
  v_val jsonb;
  v_gap_s integer;
begin
  -- Fail closed: the caller passes its direction and the clock, so a null is its own fault, never accepted as a
  -- from-campus repeat or a date that is never "before today".
  if p_to is null or p_now is null then
    perform private.invalid_input('repeat', 'context');
  end if;
  if p_repeat is null or jsonb_typeof(p_repeat) <> 'object' then
    perform private.invalid_input('repeat', 'object');
  end if;
  select k into v_key from jsonb_object_keys(p_repeat) as k where k <> all (c_keys) order by k limit 1;
  if v_key is not null then
    perform private.invalid_input('repeat.' || left(v_key, 40), 'unknown_key'); -- never the whole key
  end if;

  v_val := p_repeat -> 'weekdays';
  if coalesce(jsonb_typeof(v_val), 'null') = 'null' then
    perform private.invalid_input('repeat.weekdays', 'required');
  end if;
  if (case when jsonb_typeof(v_val) <> 'array' then true
    else jsonb_array_length(v_val) = 0 or jsonb_array_length(v_val) > 7
      or exists (select 1 from jsonb_array_elements(v_val) as e where e::text !~ '^[1-7]$')
      or (select count(distinct e::text) from jsonb_array_elements(v_val) as e) <> jsonb_array_length(v_val) end) then
    perform private.invalid_input('repeat.weekdays', 'weekdays');
  end if;
  o_weekdays := array(select e::text::smallint from jsonb_array_elements(v_val) as e order by 1);

  v_val := p_repeat -> 'local_departure_time';
  if coalesce(jsonb_typeof(v_val), 'null') = 'null' then
    perform private.invalid_input('repeat.local_departure_time', 'required');
  end if;
  if jsonb_typeof(v_val) <> 'string' or (v_val #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    perform private.invalid_input('repeat.local_departure_time', 'hh_mm');
  end if;
  o_departure_time := (v_val #>> '{}')::time;
  if o_departure_time < v_start or o_departure_time > v_end then
    perform private.invalid_input('repeat.local_departure_time', 'local_time_window');
  end if;

  v_val := p_repeat -> 'local_latest_arrival_time';
  if p_to then
    if coalesce(jsonb_typeof(v_val), 'null') = 'null' then
      perform private.invalid_input('repeat.local_latest_arrival_time', 'required');
    end if;
    if jsonb_typeof(v_val) <> 'string' or (v_val #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      perform private.invalid_input('repeat.local_latest_arrival_time', 'hh_mm');
    end if;
    o_latest_arrival_time := (v_val #>> '{}')::time;
    -- Whole seconds of the same day: the times are in 05:00-23:59, so nothing wraps at midnight.
    v_gap_s := extract(epoch from o_latest_arrival_time - o_departure_time)::integer;
    if v_gap_s < v_drive_s then
      raise exception using errcode = 'PT400', message = 'promise_impossible',
        detail = json_build_object('field', 'repeat.local_latest_arrival_time',
          'minutes', ceil(v_drive_s / 60.0)::integer,
          -- Past the window's end, or past trip.max_promise_span, no promise is possible, so no earliest is named.
          'earliest', case when extract(epoch from o_departure_time) + ceil(v_drive_s / 60.0) * 60
              <= extract(epoch from v_end) and ceil(v_drive_s / 60.0) * 60 <= v_span_s
            then to_char(make_interval(secs => (extract(epoch from o_departure_time)
              + ceil(v_drive_s / 60.0) * 60)::double precision), 'HH24:MI') end)::text,
        hint = 'errors.promise_impossible';
    end if;
    if v_gap_s > v_span_s then
      perform private.invalid_input('repeat.local_latest_arrival_time', 'max_promise_span');
    end if;
    if o_latest_arrival_time > v_end then
      perform private.invalid_input('repeat.local_latest_arrival_time', 'local_time_window');
    end if;
  elsif coalesce(jsonb_typeof(v_val), 'null') <> 'null' then
    perform private.invalid_input('repeat.local_latest_arrival_time', 'from_campus_has_no_promise');
  end if;

  o_starts_on := private.repeat_date(p_repeat -> 'starts_on', 'repeat.starts_on');
  if o_starts_on is null then
    perform private.invalid_input('repeat.starts_on', 'required');
  end if;
  if o_starts_on < (p_now at time zone 'Asia/Beirut')::date then
    perform private.invalid_input('repeat.starts_on', 'not_before_today');
  end if;
  o_ends_on := private.repeat_date(p_repeat -> 'ends_on', 'repeat.ends_on');
  if o_ends_on < o_starts_on then
    perform private.invalid_input('repeat.ends_on', 'before_starts_on');
  end if;

  v_val := p_repeat -> 'skip_holidays';
  if coalesce(jsonb_typeof(v_val), 'null') not in ('null', 'boolean') then
    perform private.invalid_input('repeat.skip_holidays', 'boolean');
  end if;
  o_skip_holidays := coalesce((v_val #>> '{}')::boolean, true);
end;
$$;
revoke all on function private.check_repeat(jsonb, boolean, integer, timestamptz)
  from public, anon, authenticated, service_role;
