-- B29 part 1b, the series' exceptions and the trips' series link (design 02 §4, §6.3.2, §6.3.3, §5.3; 03 §3.2):
-- the shape of public.trip_series_exceptions, its key and policy, no client write, and trips.series_id and
-- trips.detached (nullable link, one occurrence a series a date, granted by column). Who reads which exception
-- is the generated matrix (supabase/tests/rls/public.trip_series_exceptions.test.sql). Fictitious rows only;
-- everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(31);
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
-- Runs a query as a persona: {"ok": result} or {state, message}. The call is rolled back.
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

-- 1. The table as 02 §6.3.2 names it, and its enum (02 §4).
select is(pg_temp.columns_of('public.trip_series_exceptions'), array[
  'id uuid not null default gen_random_uuid()', 'series_id uuid not null', 'local_date date not null',
  'kind series_exception_kind not null', 'created_by uuid',
  'created_at timestamp with time zone not null default now()'],
  'trip_series_exceptions has the columns of 02 §6.3.2');
select is(enum_range(null::public.series_exception_kind)::text[],
  array['skip', 'holiday_skip', 'holiday_override', 'conflict_skip'],
  'series_exception_kind is skip, holiday_skip, holiday_override, conflict_skip (02 §4)');
select is(pg_temp.fk_of('public.trip_series_exceptions', 'series_id'), 'trip_series c',
  'trip_series_exceptions.series_id → trip_series, cascade');
select is(pg_temp.fk_of('public.trip_series_exceptions', 'created_by'), 'profiles n',
  'trip_series_exceptions.created_by → profiles, set null (null = the system)');
select ok((select c.relrowsecurity from pg_catalog.pg_class as c where c.oid = 'public.trip_series_exceptions'::regclass),
  'RLS is enabled on trip_series_exceptions');

-- 2. The exceptions' key (02 §6.3.2): one row a date and kind, so recording one twice is idempotent by key.
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000001', '2027-07-05', 'skip')$$), '23505', 'one skip a date (S1 has one)');
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000001', '2027-07-05', 'conflict_skip')$$), 'ok',
  'another kind on the same date is its own row');
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000001', '2027-07-06', 'skip')$$), 'ok', 'another date is its own row');
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000001', null, 'skip')$$), '23502', 'an exception has a date');
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000001', '2027-07-06', 'other')$$), '22P02', 'and one of the four kinds');
select is(pg_temp.state_of($$insert into public.trip_series_exceptions (series_id, local_date, kind)
  values ('a2900000-0000-4000-8000-000000000009', '2027-07-05', 'skip')$$), '23503',
  'an exception names a series that exists');

-- 3. The series link on trips (02 §6.3.3): series_id (set null) and detached.
select is((select array[pg_catalog.format_type(a.atttypid, a.atttypmod), a.attnotnull::text]
  from pg_catalog.pg_attribute as a where a.attrelid = 'public.trips'::regclass and a.attname = 'series_id'),
  array['uuid', 'false'], 'trips.series_id is a nullable uuid');
select is((select pg_catalog.format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull::text || ' '
    || pg_catalog.pg_get_expr(d.adbin, d.adrelid)
  from pg_catalog.pg_attribute as a join pg_catalog.pg_attrdef as d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where a.attrelid = 'public.trips'::regclass and a.attname = 'detached'), 'boolean true false',
  'trips.detached is boolean, not null, false by default');
select is(pg_temp.fk_of('public.trips', 'series_id'), 'trip_series n', 'trips.series_id → trip_series, set null');
select ok(exists (select 1 from pg_catalog.pg_indexes as i where i.schemaname = 'public' and i.tablename = 'trips'
  and i.indexdef like '%(series_id)'), 'trips has its (series_id) index (02 §6.3.3)');
select is((select t.detached from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'), false,
  'an existing trip is not detached');
select is((select t.series_id from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'), null::uuid,
  'and has no series');

-- 4. One occurrence a series a date, whatever its status, so the materialiser is idempotent and a cancelled
-- occurrence is not recreated; one-off trips are outside the key.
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
select is(pg_temp.state_of($$insert into public.trips (occurrence_date, driver_id, campus_id, direction, home_pin,
    home_label, departure_at, latest_arrival_at, window_end_at, seats_total, status, series_id)
  select occurrence_date + 7, driver_id, campus_id, direction, home_pin, home_label, departure_at + interval '7 days',
    latest_arrival_at + interval '7 days', window_end_at + interval '7 days', seats_total, 'scheduled', series_id
  from public.trips where id = 'a2800000-0000-4000-8000-000000000001'$$),
  'ok', 'another date of the series is its own occurrence');
delete from public.trip_series where id = 'a2900000-0000-4000-8000-000000000001';
select is((select t.series_id from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'), null::uuid,
  'deleting a series keeps its trips, unlinked (the retention job, 02 §6.3.1)');
select is((select count(*)::int from public.trip_series_exceptions
  where series_id = 'a2900000-0000-4000-8000-000000000001'), 0, 'and takes its exceptions with it');

-- 5. No client write (02 DM-1): the RPCs and the job write; members select through the policy. The trips link is
-- granted by column (B33 made the trips grant per column): the two new columns, not the route line.
select ok(has_table_privilege('authenticated', 'public.trip_series_exceptions', 'select'),
  'authenticated may select trip_series_exceptions');
select ok(not has_table_privilege('authenticated', 'public.trip_series_exceptions', 'insert')
  and not has_table_privilege('authenticated', 'public.trip_series_exceptions', 'update')
  and not has_table_privilege('authenticated', 'public.trip_series_exceptions', 'delete'), 'and may not write them');
select ok(not has_table_privilege('anon', 'public.trip_series_exceptions', 'select'), 'anon may not select them');
select is((select array_agg(p.polname::text || ' ' || p.polcmd::text order by p.polname) from pg_catalog.pg_policy as p
  where p.polrelid = 'public.trip_series_exceptions'::regclass), array['trip_series_exceptions_select r'],
  'one select policy');
select ok(has_column_privilege('authenticated', 'public.trips', 'series_id', 'select')
  and has_column_privilege('authenticated', 'public.trips', 'detached', 'select'),
  'authenticated may select trips.series_id and trips.detached');
select ok(not has_column_privilege('authenticated', 'public.trips', 'series_id', 'update')
  and not has_column_privilege('authenticated', 'public.trips', 'detached', 'update')
  and not has_column_privilege('anon', 'public.trips', 'series_id', 'select')
  and not has_column_privilege('anon', 'public.trips', 'detached', 'select'),
  'but not write them, and anon reads neither');
select ok(not has_column_privilege('authenticated', 'public.trips', 'route_line', 'select'),
  'the route line stays ungranted');

-- 6. The policy reads through private.rls_series_member (02 §5.3): the series' driver; B37 adds the passengers.
-- The fixture's S1 is deleted above, so a new series stands for the driver.
insert into public.trip_series (id, driver_id, campus_id, direction, home_pin, home_label, weekdays,
  local_departure_time, local_latest_arrival_time, seats_total, starts_on)
select 'a2900000-0000-4000-8000-000000000003', p.user_id, c.id, 'to_campus', 'SRID=4326;POINT(35.6267 33.9817)',
  'Kaslik', '{3}', '07:30', '07:55', 2, '2027-07-07'
from tests.personas as p join public.campuses as c on c.code = 'CST' where p.code = 'U-DRV';
insert into public.trip_series_exceptions (series_id, local_date, kind)
values ('a2900000-0000-4000-8000-000000000003', '2027-07-14', 'holiday_override');
select is(pg_temp.call('U-DRV', $$select count(*)::int from public.trip_series_exceptions$$), '{"ok": 1}',
  'the driver sees the exception of their series');
select is(pg_temp.call('U-ACC', $$select count(*)::int from public.trip_series_exceptions$$), '{"ok": 0}',
  'and another member sees none (the count alone would pass with a policy of true: see the matrix)');

select * from finish();
rollback;
