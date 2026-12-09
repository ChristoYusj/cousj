-- B15 part 3a (design 04 §3.4): the ETA model in SQL, the twin of supabase/functions/_shared/eta-model.ts; the
-- golden cases of 04 §3.8 (packages/test-fixtures/golden/eta.json) keep the two in step. Free-flow leg seconds
-- (OSRM's) are scaled by a time-of-day factor read in Asia/Beirut at the leg's start; a leg over three slices is cut
-- into slices, each factored at its own start; a pickup never comes before its promise; a pickup or a drop-off
-- adds the dwell. Owner only: trip-quote's stored rows, publish_trip, the series job and the tests call it.

-- The factor table (04 §3.4's seeds, which the calibration replaces): windows of [start, end) in Beirut time per
-- ISO day (1 Monday … 7 Sunday), and `otherwise` for every hour no window covers (Saturday outside 10:00-20:00,
-- Sundays, holidays, nights). Factors have two decimals, 1.00-3.00 (06 §9); the console validates the shape, and
-- the model refuses any other.
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
values
  ('eta.tod_factors', $json${"windows": [
      {"days": [1, 2, 3, 4, 5], "start": "05:00", "end": "06:30", "factor": 1.10},
      {"days": [1, 2, 3, 4, 5], "start": "06:30", "end": "07:00", "factor": 1.40},
      {"days": [1, 2, 3, 4, 5], "start": "07:00", "end": "08:30", "factor": 1.80},
      {"days": [1, 2, 3, 4, 5], "start": "08:30", "end": "09:30", "factor": 1.50},
      {"days": [1, 2, 3, 4, 5], "start": "09:30", "end": "15:00", "factor": 1.25},
      {"days": [1, 2, 3, 4, 5], "start": "15:00", "end": "16:00", "factor": 1.40},
      {"days": [1, 2, 3, 4, 5], "start": "16:00", "end": "18:30", "factor": 1.70},
      {"days": [1, 2, 3, 4, 5], "start": "18:30", "end": "20:00", "factor": 1.35},
      {"days": [1, 2, 3, 4, 5], "start": "20:00", "end": "23:00", "factor": 1.10},
      {"days": [6], "start": "10:00", "end": "20:00", "factor": 1.20}],
    "otherwise": 1.05}$json$::jsonb,
    '{"type":"object"}', 'staff', true, 'eta', 'Core', 'settings.eta.tod_factors.help'),
  ('eta.long_leg_slice_s', '900', '{"type":"integer","unit":"seconds","minimum":60}', 'staff', true, 'eta', 'Core',
    'settings.eta.long_leg_slice_s.help');

-- A number of a settings table read as JSON reads it: the nearest double, as the TypeScript twin gets it from
-- JSON.parse, so the two models give one answer on digits a double cannot hold (1.8000000000000001 is 1.8). Null
-- when it is not a number, or lies outside [p_min, p_max] (checked on the numeric first, so no cast overflows;
-- one that underflows is 0, as in JSON).
create function private.json_double(p_value jsonb, p_min numeric, p_max numeric) returns double precision
language plpgsql immutable set search_path = ''
as $$
declare
  v_d double precision;
begin
  if jsonb_typeof(p_value) is distinct from 'number' or (p_value #>> '{}')::numeric not between p_min - 1 and p_max + 1
  then
    return null;
  end if;
  begin
    v_d := (p_value #>> '{}')::double precision; -- the text read to the nearest double, as JSON.parse does
  exception when numeric_value_out_of_range then
    v_d := 0; -- the numeric check rules out an overflow, so this is an underflow: JSON.parse reads it as 0
  end;
  return case when v_d between p_min and p_max then v_d end;
end;
$$;

-- A factor (06 §9: 1.00-3.00, two decimals) in hundredths, or null: the double must be the double of h/100, which
-- is what the twin's test of the number's shortest decimal form accepts.
create function private.eta_factor_hundredths(p_value jsonb) returns integer
language plpgsql immutable set search_path = ''
as $$
declare
  v_f double precision := private.json_double(p_value, 1, 3);
  v_h integer;
begin
  if v_f is null then
    return null;
  end if;
  v_h := round(v_f::numeric * 100)::integer;
  return case when (v_h::numeric / 100)::double precision = v_f then v_h end;
end;
$$;

-- The factor at an instant. The day class is the Beirut date's ISO day, or Sunday on an all-campus public or USJ
-- holiday (04 §3.4: "Sunday, public and USJ holidays"); a closure, or one campus's holiday, leaves the roads as
-- they are. The whole table is read on every call, in the shape of 06 §9 (bounds "HH:MM", an end of "24:00",
-- start before end, days 1-7, every factor 1.00-3.00 with two decimals; numbers as JSON reads them), and the first
-- window that holds wins, as in the TypeScript twin; a table that is not in that shape fails closed
-- (invalid_state), never as free flow, so the two models never read one table two ways. Times are compared as
-- seconds of the day, never as text.
create function private.tod_factor(p_at timestamptz) returns numeric
language plpgsql stable set search_path = ''
as $$
declare
  v_table jsonb;
  v_local timestamp;
  v_day integer;
  v_second integer;
  v_window jsonb;
  v_start integer;
  v_end integer;
  v_factor integer;
  v_otherwise integer;
  v_hit integer;
  v_ok boolean;
begin
  if p_at is null then
    return null;
  end if;
  v_table := private.setting('eta.tod_factors');
  v_local := p_at at time zone 'Asia/Beirut';
  v_day := extract(isodow from v_local)::integer;
  if exists (
    select 1 from public.holidays as h
    where h.local_date = v_local::date and h.campus_id is null and h.kind in ('public', 'usj')
  ) then
    v_day := 7;
  end if;
  v_second := floor(extract(epoch from v_local::time))::integer;
  v_otherwise := private.eta_factor_hundredths(v_table -> 'otherwise');
  v_ok := jsonb_typeof(v_table -> 'windows') is not distinct from 'array' and v_otherwise is not null;
  if v_ok then
    for v_window in select w from jsonb_array_elements(v_table -> 'windows') as w loop
      v_factor := private.eta_factor_hundredths(v_window -> 'factor');
      if jsonb_typeof(v_window) is distinct from 'object' or jsonb_typeof(v_window -> 'days') is distinct from 'array'
          or jsonb_typeof(v_window -> 'start') is distinct from 'string'
          or jsonb_typeof(v_window -> 'end') is distinct from 'string'
          or v_factor is null
          or (v_window ->> 'start') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          or (v_window ->> 'end') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$'
          or exists (
            select 1 from jsonb_array_elements(v_window -> 'days') as d
            where private.json_double(d, 1, 7) is null
              or private.json_double(d, 1, 7) <> trunc(private.json_double(d, 1, 7))
          ) then
        v_ok := false;
        exit;
      end if;
      v_start := left(v_window ->> 'start', 2)::integer * 3600 + right(v_window ->> 'start', 2)::integer * 60;
      v_end := left(v_window ->> 'end', 2)::integer * 3600 + right(v_window ->> 'end', 2)::integer * 60;
      if v_start >= v_end then
        v_ok := false;
        exit;
      end if;
      if v_hit is null and v_second >= v_start and v_second < v_end and exists (
        select 1 from jsonb_array_elements(v_window -> 'days') as d where private.json_double(d, 1, 7) = v_day
      ) then
        v_hit := v_factor;
      end if;
    end loop;
  end if;
  if v_ok is not true then -- a null is no answer: fail closed
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object('setting', 'eta.tod_factors')::text,
      hint = 'errors.invalid_state';
  end if;
  return round(coalesce(v_hit, v_otherwise)::numeric / 100, 2);
end;
$$;

-- 04 §3.4 leg_end: the end of a leg of p_d free-flow seconds that starts at p_t, in whole seconds rounded up.
create function private.eta_leg_end(p_t timestamptz, p_d integer) returns timestamptz
language plpgsql stable set search_path = ''
as $$
declare
  v_slice integer := (private.setting('eta.long_leg_slice_s') #>> '{}')::integer;
  v_t timestamptz := p_t;
  v_d integer := p_d;
  v_part integer;
begin
  if v_slice is null or v_slice < 1 then -- the value_schema's minimum keeps it at 60 or more; never loop forever
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object('setting', 'eta.long_leg_slice_s')::text,
      hint = 'errors.invalid_state';
  end if;
  if p_d <= 3 * v_slice then
    return p_t + make_interval(secs => ceil(p_d * private.tod_factor(p_t))::double precision);
  end if;
  while v_d > 0 loop
    v_part := least(v_d, v_slice);
    v_t := v_t + make_interval(secs => ceil(v_part * private.tod_factor(v_t))::double precision);
    v_d := v_d - v_part;
  end loop;
  return v_t;
end;
$$;

-- 04 §3.4: the planned arrival at each stop after the origin. Leg i is the free-flow seconds that end at stop i;
-- kinds and promises (null where none) come one per leg. The last arrival is the trip's planned_arrival_at.
create function private.plan_stop_times(
  p_legs jsonb, p_departure_at timestamptz, p_kinds text[], p_promised timestamptz[]
) returns timestamptz[]
language plpgsql stable set search_path = ''
as $$
declare
  v_n integer;
  v_leg jsonb;
  v_dwell integer;
  v_t timestamptz := p_departure_at;
  v_at timestamptz;
  v_out timestamptz[] := array[]::timestamptz[];
begin
  if jsonb_typeof(p_legs) is distinct from 'array' or jsonb_array_length(p_legs) = 0 then
    perform private.invalid_input('legs', 'required');
  end if;
  v_n := jsonb_array_length(p_legs);
  -- one-dimensional and 1-based, as the loops index them: any other array would shift or drop a promise
  if coalesce(cardinality(p_kinds), 0) <> v_n or array_ndims(p_kinds) <> 1 or array_lower(p_kinds, 1) <> 1 then
    perform private.invalid_input('kinds', 'one_per_leg');
  end if;
  if coalesce(cardinality(p_promised), 0) <> v_n or array_ndims(p_promised) <> 1
      or array_lower(p_promised, 1) <> 1 then
    perform private.invalid_input('promised', 'one_per_leg');
  end if;
  if p_departure_at is null then
    perform private.invalid_input('departure_at', 'required');
  end if;
  for i in 1 .. v_n loop
    v_leg := p_legs -> (i - 1);
    -- whole seconds as JSON reads them (1200.0 and 1200.0000000000001 are 1,200 s, as in the twin)
    if private.json_double(v_leg, 0, 86400) is null
        or private.json_double(v_leg, 0, 86400) <> trunc(private.json_double(v_leg, 0, 86400)) then
      perform private.invalid_input('legs', 'seconds');
    end if;
    if p_kinds[i] is null or p_kinds[i] not in ('pickup', 'dropoff', 'destination') then
      perform private.invalid_input('kinds', 'stop_kind');
    end if;
    if p_promised[i] is not null and p_kinds[i] <> 'pickup' then
      perform private.invalid_input('promised', 'pickup_only');
    end if;
  end loop;
  v_dwell := (private.setting('trip.pickup_dwell_s') #>> '{}')::integer;
  for i in 1 .. v_n loop
    v_at := private.eta_leg_end(v_t, private.json_double(p_legs -> (i - 1), 0, 86400)::integer);
    if p_promised[i] is not null then
      v_at := greatest(v_at, p_promised[i]); -- the driver waits, never earlier (03 §3.7, DL-2)
    end if;
    v_out := v_out || v_at;
    v_t := v_at + make_interval(secs => (case when p_kinds[i] in ('pickup', 'dropoff') then v_dwell else 0 end));
  end loop;
  return v_out;
end;
$$;

revoke all on function private.json_double(jsonb, numeric, numeric) from public, anon, authenticated, service_role;
revoke all on function private.eta_factor_hundredths(jsonb) from public, anon, authenticated, service_role;
revoke all on function private.tod_factor(timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.eta_leg_end(timestamptz, integer) from public, anon, authenticated, service_role;
revoke all on function private.plan_stop_times(jsonb, timestamptz, text[], timestamptz[])
  from public, anon, authenticated, service_role;
