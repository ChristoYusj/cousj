-- B29 part 1a, the weekly series (design 02 §6.3.1, §6.3.2, §6.3.3, §5.3, §9; 03 §3.2, DL-6): the shape of
-- public.trip_series and public.trip_series_exceptions, their checks and keys, the series link on trips, the
-- series' status edges, no client write and private.rls_series_member. Who reads which row is the generated
-- matrix (supabase/tests/rls/public.trip_series*.test.sql). Fictitious rows only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(74);
set local search_path = "$user", public, extensions;

-- name type [not null] [default …], in column order (09-member-places' helper).
create function pg_temp.columns_of(p_table regclass) returns text[]
language sql stable as $$
  select array_agg(
    a.attname || ' ' || pg_catalog.format_type(a.atttypid, a.atttypmod)
      || case when a.attnotnull then ' not null' else '' end
      || coalesce(' default ' || pg_catalog.pg_get_expr(d.adbin, d.adrelid), '')
    order by a.attnum)
  from pg_catalog.pg_attribute as a
  left join pg_catalog.pg_attrdef as d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where a.attrelid = p_table and a.attnum > 0 and not a.attisdropped
$$;
create function pg_temp.fk_of(p_table regclass, p_column text) returns text
language sql stable as $$
  select c.confrelid::regclass::text || ' ' || c.confdeltype::text
  from pg_catalog.pg_constraint as c
  join pg_catalog.pg_attribute as a on a.attrelid = c.conrelid and a.attname = p_column
  where c.conrelid = p_table and c.contype = 'f' and c.conkey = array[a.attnum]
$$;
-- The SQLSTATE of a statement, or 'ok'; it always rolls back.
create function pg_temp.state_of(p_sql text) returns text
language plpgsql as $$
declare
  v_state text;
begin
  begin
    execute p_sql;
    raise exception using errcode = 'P0099', message = 'rollback';
  exception
    when sqlstate 'P0099' then return 'ok';
    when others then get stacked diagnostics v_state = returned_sqlstate; return v_state;
  end;
end;
$$;
-- A series like S1 (a copy of its row), with the columns the caller names: the SQLSTATE of its insert, or 'ok'.
create function pg_temp.series_of(p_cols text) returns text
language sql as $$
  select pg_temp.state_of(format($q$
    insert into public.trip_series (driver_id, campus_id, direction, home_pin, home_label, weekdays,
      local_departure_time, local_latest_arrival_time, seats_total, starts_on, status, ended_at)
    select %s from public.trip_series as s0 where s0.id = 'a2900000-0000-4000-8000-000000000001'
  $q$, p_cols))
$$;
create function pg_temp.s1_with(p_dir text, p_dep text, p_lat text) returns text
language sql as $$
  select pg_temp.series_of(format('s0.driver_id, s0.campus_id, %L::public.trip_direction, s0.home_pin, s0.home_label,
    s0.weekdays, %L::time, %s, s0.seats_total, s0.starts_on, s0.status, s0.ended_at',
    p_dir, p_dep, coalesce(quote_literal(p_lat) || '::time', 'null::time')))
$$;
create function pg_temp.s1_set(p_col text, p_expr text) returns text
language sql as $$
  select pg_temp.series_of(array_to_string(array(
    select case when u.c = p_col then p_expr else 's0.' || u.c end
    from unnest(array['driver_id', 'campus_id', 'direction', 'home_pin', 'home_label', 'weekdays',
      'local_departure_time', 'local_latest_arrival_time', 'seats_total', 'starts_on', 'status', 'ended_at'])
      with ordinality as u (c, n)
    order by u.n), ', '))
$$;
-- Runs a statement as a persona: {"ok": result} or {state, message}. The call is rolled back.
create function pg_temp.call(p_code text, p_sql text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    raise exception using errcode = 'P0099', message = 'rollback', detail = jsonb_build_object('ok', v)::text;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
      v := jsonb_build_object('state', v_state, 'message', v_message);
  end;
  return v;
end;
$$;

-- 1. The tables as 02 §6.3.1 and §6.3.2 name them, without the extras' columns (X1 vehicle_id, X3 price_mode
-- and price_cap_minor, X7 instant_booking, which come with their extras).
select is(pg_temp.columns_of('public.trip_series'), array[
  'id uuid not null default gen_random_uuid()', 'driver_id uuid not null', 'campus_id uuid not null',
  'direction trip_direction not null', 'home_pin geography(Point,4326)', 'home_label text not null',
  'weekdays smallint[] not null', 'local_departure_time time without time zone not null',
  'local_latest_arrival_time time without time zone', 'tz text not null default ''Asia/Beirut''::text',
  'seats_total smallint not null', 'notes text', 'starts_on date not null', 'ends_on date',
  'skip_holidays boolean not null default true', 'status series_status not null default ''active''::series_status',
  'paused_until date', 'materialised_through date', 'route_line geography(LineString,4326)',
  'route_distance_m integer', 'route_duration_s integer', 'edit_seq integer not null default 1',
  'created_at timestamp with time zone not null default now()',
  'updated_at timestamp with time zone not null default now()', 'ended_at timestamp with time zone'],
  'trip_series has the Core columns of 02 §6.3.1');
select is(pg_temp.columns_of('public.trip_series_exceptions'), array[
  'id uuid not null default gen_random_uuid()', 'series_id uuid not null', 'local_date date not null',
  'kind series_exception_kind not null', 'created_by uuid',
  'created_at timestamp with time zone not null default now()'],
  'trip_series_exceptions has the columns of 02 §6.3.2');
select is(enum_range(null::public.series_status)::text[], array['active', 'paused', 'ended'],
  'series_status is active, paused, ended (02 §4)');
select is(enum_range(null::public.series_exception_kind)::text[],
  array['skip', 'holiday_skip', 'holiday_override', 'conflict_skip'],
  'series_exception_kind is skip, holiday_skip, holiday_override, conflict_skip (02 §4)');
select is(pg_temp.fk_of('public.trip_series', 'driver_id'), 'profiles c', 'trip_series.driver_id → profiles, cascade');
select is(pg_temp.fk_of('public.trip_series', 'campus_id'), 'campuses r', 'trip_series.campus_id → campuses, restrict');
select is(pg_temp.fk_of('public.trip_series_exceptions', 'series_id'), 'trip_series c',
  'trip_series_exceptions.series_id → trip_series, cascade');
select is(pg_temp.fk_of('public.trip_series_exceptions', 'created_by'), 'profiles n',
  'trip_series_exceptions.created_by → profiles, set null (null = the system)');
select ok(exists (select 1 from pg_catalog.pg_indexes as i where i.schemaname = 'public' and i.tablename = 'trip_series'
  and i.indexdef like '%(driver_id, status)'), 'trip_series has its (driver_id, status) index');
select ok(exists (select 1 from pg_catalog.pg_indexes as i where i.schemaname = 'public' and i.tablename = 'trip_series'
  and i.indexdef like '%(status, materialised_through) WHERE (status = ANY (ARRAY[''active''::series_status, ''paused''::series_status]))'),
  'trip_series has the generator''s partial index (02 §6.3.1)');

-- 2. The checks of 02 §6.3.1 (03 DL-6: no local time in the 23:00–00:59 band).
select is(pg_temp.s1_set('weekdays', '''{1,2,3,4,5}''::smallint[]'), 'ok', 'a copy of S1 is accepted (the control)');
select is(pg_temp.s1_set('weekdays', '''{}''::smallint[]'), '23514', 'no weekday is refused (weekdays_ok)');
select is(pg_temp.s1_set('weekdays', '''{1,8}''::smallint[]'), '23514', 'a weekday outside 1–7 is refused');
select is(pg_temp.s1_set('weekdays', '''{2,2}''::smallint[]'), '23514', 'a repeated weekday is refused');
select is(pg_temp.s1_with('to_campus', '04:59', '05:30'), '23514', 'a departure before 05:00 is refused');
select is(pg_temp.s1_with('to_campus', '05:00', '05:30'), 'ok', 'a departure at 05:00 is accepted');
select is(pg_temp.s1_with('from_campus', '22:59', null), 'ok', 'a departure at 22:59 is accepted');
select is(pg_temp.s1_with('from_campus', '23:00', null), '23514', 'a departure at 23:00 is refused');
select is(pg_temp.s1_with('to_campus', '07:30', null), '23514', 'a trip to a campus needs its latest arrival');
select is(pg_temp.s1_with('from_campus', '17:30', '18:00'), '23514', 'a trip from a campus has no latest arrival');
select is(pg_temp.s1_with('to_campus', '07:30', '07:30'), '23514', 'the latest arrival is after the departure');
select is(pg_temp.s1_with('to_campus', '22:00', '23:00'), '23514', 'a latest arrival after 22:59 is refused');
select is(pg_temp.s1_with('to_campus', '22:00', '22:59'), 'ok', 'a latest arrival at 22:59 is accepted');
select is(pg_temp.s1_with('to_campus', '07:00', '10:01'), '23514', 'a latest arrival over 3 hours on is refused');
-- Review (second model): the span is at least a minute, as trips_promise_span_chk's 60 s, or every occurrence fails.
select is(pg_temp.s1_with('to_campus', '07:00', '07:00:30'), '23514', 'a latest arrival under a minute on is refused');
select is(pg_temp.s1_with('to_campus', '07:00', '07:01'), 'ok', 'a latest arrival a minute on is accepted');
select is(pg_temp.s1_with('to_campus', '07:00', '10:00'), 'ok', 'a latest arrival 3 hours on is accepted');
select is(pg_temp.s1_set('seats_total', '0::smallint'), '23514', 'no seat is refused');
select is(pg_temp.s1_set('seats_total', '5::smallint'), '23514', 'five seats are refused');
select is(pg_temp.s1_set('home_label', format('%L', repeat('a', 121))), '23514', 'a home label over 120 characters is refused');
select is(pg_temp.s1_set('home_label', 'E''Kas\u0007lik'''), '23514', 'a home label with a control character is refused');
select is(pg_temp.s1_set('home_pin', 'null::extensions.geography'), '23514', 'a live series keeps its pin');
select is(pg_temp.series_of('s0.driver_id, s0.campus_id, s0.direction, null, s0.home_label, s0.weekdays,
  s0.local_departure_time, s0.local_latest_arrival_time, s0.seats_total, s0.starts_on, ''ended'', now()'),
  'ok', 'an ended series may lose its pin (the retention job, 02 §6.3.1)');
select is(pg_temp.s1_set('ended_at', 'now()'), '23514', 'only an ended series has ended_at');
select is(pg_temp.s1_set('status', '''ended''::public.series_status'), '23514', 'an ended series has ended_at');
select is(pg_temp.state_of($$update public.trip_series set tz = 'Europe/Paris'
  where id = 'a2900000-0000-4000-8000-000000000001'$$), '23514', 'the time zone is Asia/Beirut in v1');
select is(pg_temp.state_of($$update public.trip_series set ends_on = starts_on - 1
  where id = 'a2900000-0000-4000-8000-000000000001'$$), '23514', 'a series cannot end before it starts');
select is(pg_temp.state_of($$update public.trip_series set ends_on = starts_on
  where id = 'a2900000-0000-4000-8000-000000000001'$$), 'ok', 'a series may end the day it starts');
select is(pg_temp.state_of($$update public.trip_series set paused_until = starts_on + 7
  where id = 'a2900000-0000-4000-8000-000000000001'$$), '23514', 'only a paused series has paused_until');
select is(pg_temp.state_of(format($$update public.trip_series set notes = %L
  where id = 'a2900000-0000-4000-8000-000000000001'$$, repeat('a', 301))), '23514', 'notes over 300 characters are refused');

-- 3. The status edges of 02 §9: active ⇄ paused, active or paused → ended, nothing out of ended.
select is(pg_temp.state_of($$update public.trip_series set status = 'paused', paused_until = starts_on + 7
  where id = 'a2900000-0000-4000-8000-000000000001'$$), 'ok', 'active → paused');
select is(pg_temp.state_of($$update public.trip_series set status = 'ended', ended_at = now()
  where id = 'a2900000-0000-4000-8000-000000000001'$$), 'ok', 'active → ended');
select is(pg_temp.state_of($$
  update public.trip_series set status = 'paused', paused_until = starts_on + 7 where id = 'a2900000-0000-4000-8000-000000000001';
  update public.trip_series set status = 'active', paused_until = null where id = 'a2900000-0000-4000-8000-000000000001'$$),
  'ok', 'paused → active');
select is(pg_temp.state_of($$
  update public.trip_series set status = 'paused' where id = 'a2900000-0000-4000-8000-000000000001';
  update public.trip_series set status = 'ended', ended_at = now() where id = 'a2900000-0000-4000-8000-000000000001'$$),
  'ok', 'paused → ended');
select is(pg_temp.state_of($$
  update public.trip_series set status = 'ended', ended_at = now() where id = 'a2900000-0000-4000-8000-000000000001';
  update public.trip_series set status = 'active', ended_at = null where id = 'a2900000-0000-4000-8000-000000000001'$$),
  'PT409', 'ended → active is refused (invalid_state)');
select is(pg_temp.state_of($$
  update public.trip_series set status = 'ended', ended_at = now() where id = 'a2900000-0000-4000-8000-000000000001';
  update public.trip_series set status = 'paused', ended_at = null where id = 'a2900000-0000-4000-8000-000000000001'$$),
  'PT409', 'ended → paused is refused');
select is(pg_temp.state_of($$select private.check_transition('trips', 'scheduled', 'boarding')$$), 'ok',
  'the trips edges are kept (check_transition is re-created whole)');
select is(pg_temp.state_of($$select private.check_transition('trip_stops', 'done', 'pending')$$), 'PT409',
  'and so are the trip_stops ones');
-- Review: every from-state's allowed list, read from the refusal's detail, so a re-typed edge fails.
create function pg_temp.allowed(p_table text, p_from text) returns text
language plpgsql as $$
declare
  v_detail text;
begin
  perform private.check_transition(p_table, p_from, 'none');
  return 'no refusal';
exception when sqlstate 'PT409' then
  get stacked diagnostics v_detail = pg_exception_detail;
  return p_table || '.' || p_from || ' ' || (v_detail::jsonb -> 'allowed')::text;
end;
$$;
select is(array[pg_temp.allowed('trips', 'scheduled'), pg_temp.allowed('trips', 'boarding'),
  pg_temp.allowed('trips', 'in_progress'), pg_temp.allowed('trips', 'arrived'), pg_temp.allowed('trips', 'completed'),
  pg_temp.allowed('trip_stops', 'pending'), pg_temp.allowed('trip_stops', 'done'),
  pg_temp.allowed('trip_series', 'active'), pg_temp.allowed('trip_series', 'paused'),
  pg_temp.allowed('trip_series', 'ended')], array[
  'trips.scheduled ["boarding", "in_progress", "lapsed", "cancelled"]',
  'trips.boarding ["in_progress", "lapsed", "cancelled"]', 'trips.in_progress ["arrived", "cancelled"]',
  'trips.arrived ["completed"]', 'trips.completed []', 'trip_stops.pending ["done", "removed"]', 'trip_stops.done []',
  'trip_series.active ["paused", "ended"]', 'trip_series.paused ["active", "ended"]', 'trip_series.ended []'],
  'every edge of 02 §9 for the three tables, B28''s unchanged');
update public.trip_series set updated_at = '2020-01-01', seats_total = 2 where id = 'a2900000-0000-4000-8000-000000000001';
select is((select s.updated_at from public.trip_series as s where s.id = 'a2900000-0000-4000-8000-000000000001'), now(),
  'an update sets updated_at to the time of the change (trip_series_touch)');

-- 4. The exceptions' key (02 §6.3.2): one row a date and kind.
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000001', '2027-07-05', 'skip')$$), '23505', 'one skip a date');
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000001', '2027-07-05', 'conflict_skip')$$), 'ok',
  'another kind on the same date is its own row');

-- 5. The series link on trips (02 §6.3.3): series_id (set null) and detached; one occurrence a series a date,
-- so the materialiser is idempotent and a cancelled occurrence is not recreated.
select is((select array[pg_catalog.format_type(a.atttypid, a.atttypmod), a.attnotnull::text]
  from pg_catalog.pg_attribute as a where a.attrelid = 'public.trips'::regclass and a.attname = 'series_id'),
  array['uuid', 'false'], 'trips.series_id is a nullable uuid');
select is((select pg_catalog.format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull::text || ' '
    || pg_catalog.pg_get_expr(d.adbin, d.adrelid)
  from pg_catalog.pg_attribute as a join pg_catalog.pg_attrdef as d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where a.attrelid = 'public.trips'::regclass and a.attname = 'detached'), 'boolean true false',
  'trips.detached is boolean, not null, false by default');
select is(pg_temp.fk_of('public.trips', 'series_id'), 'trip_series n', 'trips.series_id → trip_series, set null');
update public.trips set series_id = 'a2900000-0000-4000-8000-000000000001' where id = 'a2800000-0000-4000-8000-000000000001';
select is(pg_temp.state_of($$insert into public.trips (occurrence_date, driver_id, campus_id, direction, home_pin,
    home_label, departure_at, latest_arrival_at, window_end_at, seats_total, status, cancelled_at, series_id)
  select occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at, latest_arrival_at,
    window_end_at, seats_total, 'cancelled', now(), series_id from public.trips where id = 'a2800000-0000-4000-8000-000000000001'$$),
  '23505', 'a second occurrence of the series on that date is refused, even a cancelled one');
select is(pg_temp.state_of($$insert into public.trips (occurrence_date, driver_id, campus_id, direction, home_pin,
    home_label, departure_at, latest_arrival_at, window_end_at, seats_total, status, cancelled_at)
  select occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at, latest_arrival_at,
    window_end_at, seats_total, 'cancelled', now() from public.trips where id = 'a2800000-0000-4000-8000-000000000001'$$),
  'ok', 'one-off trips are outside the key');
select ok(exists (select 1 from pg_catalog.pg_indexes as i where i.schemaname = 'public' and i.tablename = 'trips'
  and i.indexdef like '%(series_id)'), 'trips has its (series_id) index (02 §6.3.3)');
delete from public.trip_series where id = 'a2900000-0000-4000-8000-000000000001';
select is((select t.series_id from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'), null::uuid,
  'deleting a series keeps its trips, unlinked (the retention job, 02 §6.3.1)');
select is((select count(*)::int from public.trip_series_exceptions
  where series_id = 'a2900000-0000-4000-8000-000000000001'), 0, 'and takes its exceptions with it');
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000001', '2027-07-05', 'skip')$$), '23503',
  'an exception names a series that exists');

-- 6. No client write (02 DM-1): the RPCs and the job write. Members select through the policies.
select ok(has_table_privilege('authenticated', 'public.trip_series', 'select'), 'authenticated may select trip_series');
select ok(not has_table_privilege('authenticated', 'public.trip_series', 'insert')
  and not has_table_privilege('authenticated', 'public.trip_series', 'update')
  and not has_table_privilege('authenticated', 'public.trip_series', 'delete'), 'and may not write it');
select ok(has_table_privilege('authenticated', 'public.trip_series_exceptions', 'select'),
  'authenticated may select trip_series_exceptions');
select ok(not has_table_privilege('authenticated', 'public.trip_series_exceptions', 'insert')
  and not has_table_privilege('authenticated', 'public.trip_series_exceptions', 'update')
  and not has_table_privilege('authenticated', 'public.trip_series_exceptions', 'delete'), 'and may not write them');
select ok(not has_table_privilege('anon', 'public.trip_series', 'select')
  and not has_table_privilege('anon', 'public.trip_series_exceptions', 'select'), 'anon selects neither');
select is((select array_agg(p.polname::text order by p.polname) from pg_catalog.pg_policy as p
  where p.polrelid in ('public.trip_series'::regclass, 'public.trip_series_exceptions'::regclass)),
  array['trip_series_exceptions_select', 'trip_series_select'], 'one select policy each');
select is((select p.polcmd::text from pg_catalog.pg_policy as p where p.polname = 'trip_series_select'), 'r',
  'trip_series_select is a select policy');

-- 7. private.rls_series_member (02 §5.3): the series' driver; B37 adds the standing passengers.
select is(pg_temp.call('U-DRV', $$select to_jsonb(private.rls_series_member('a2900000-0000-4000-8000-0000000000ff'))$$),
  '{"ok": false}', 'an unknown series has no member');
insert into public.trip_series (id, driver_id, campus_id, direction, home_pin, home_label, weekdays,
  local_departure_time, local_latest_arrival_time, seats_total, starts_on)
select 'a2900000-0000-4000-8000-000000000003', p.user_id, c.id, 'to_campus', 'SRID=4326;POINT(35.6267 33.9817)',
  'Kaslik', '{3}', '07:30', '07:55', 2, '2027-07-07'
from tests.personas as p join public.campuses as c on c.code = 'CST' where p.code = 'U-DRV';
select is(pg_temp.call('U-DRV', $$select to_jsonb(private.rls_series_member('a2900000-0000-4000-8000-000000000003'))$$),
  '{"ok": true}', 'the driver is a member of the series');
select is(pg_temp.call('U-ACC', $$select to_jsonb(private.rls_series_member('a2900000-0000-4000-8000-000000000003'))$$),
  '{"ok": false}', 'nobody else is, until B37''s standing bookings');
select is(pg_temp.call('U-DRV', $$select to_jsonb(private.rls_series_member(null))$$), '{"ok": false}',
  'a null series has no member (never null)');
insert into public.trip_series_exceptions (series_id, local_date, kind)
values ('a2900000-0000-4000-8000-000000000003', '2027-07-14', 'holiday_override');
select is(pg_temp.call('U-DRV', $$select count(*)::int from public.trip_series_exceptions$$), '{"ok": 1}',
  'the exceptions'' policy reads through the helper: the driver sees the exception of the series left');
select is(pg_temp.call('U-ACC', $$select count(*)::int from public.trip_series_exceptions$$), '{"ok": 0}',
  'and another member sees none of it (review: the count alone would pass with a policy of true)');

select * from finish();
rollback;
