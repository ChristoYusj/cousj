-- B28 part 1, the trip tables (design 02 §4, §5.3, §6.3.3, §6.3.4, §9, §12.3 T-TRANS-*; 03 §3.1, §3.7, DL-6):
-- trips and trip_stops with their CHECKs, the driver's overlap exclusion, the status transitions and the trip
-- link helpers. Who reads which row and column is the generated matrix (supabase/tests/rls/); this file proves
-- the constraints and the helpers' binding to the caller. Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(79);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement in a subtransaction: 'ok', or the SQLSTATE and the message when it raises.
create function pg_temp.state(p_sql text) returns text
language plpgsql
as $$
declare
  v_state text;
  v_message text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
  return v_state || ' ' || v_message;
end;
$$;

-- Runs one read as a persona and returns its boolean; the caller is the owner again afterwards.
create function pg_temp.bool_as(p_code text, p_sql text) returns boolean
language plpgsql
as $$
declare
  v boolean;
begin
  perform tests.authenticate_as(p_code);
  execute p_sql into v;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- The instant of a Beirut wall-clock time p_days from today (03 §1.5).
create function pg_temp.at(p_days int, p_time time) returns timestamptz
language sql stable as $$
  select ((now() at time zone 'Asia/Beirut')::date + p_days + p_time) at time zone 'Asia/Beirut'
$$;

-- An insert into trips as the owner: U-UNR's to-campus trip to CST at 10:00 on day 10 with a 10:40 promise,
-- with the named columns replaced by the given SQL expressions.
create function pg_temp.trip_sql(p_over jsonb default '{}') returns text
language sql stable as $$
  select format(
    'insert into public.trips (occurrence_date, driver_id, campus_id, direction, home_pin, home_label, '
    || 'departure_at, latest_arrival_at, window_end_at, seats_total, seats_booked, notes, status, cancelled_at) values '
    || '(%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)',
    coalesce(p_over ->> 'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 10'),
    coalesce(p_over ->> 'driver_id', quote_literal(pg_temp.uid('U-UNR'))),
    coalesce(p_over ->> 'campus_id', '(select id from public.campuses where code = ''CST'')'),
    coalesce(p_over ->> 'direction', '''to_campus'''),
    coalesce(p_over ->> 'home_pin', '''SRID=4326;POINT(35.6267 33.9817)'''),
    coalesce(p_over ->> 'home_label', '''Kaslik'''),
    coalesce(p_over ->> 'departure_at', 'pg_temp.at(10, ''10:00'')'),
    coalesce(p_over ->> 'latest_arrival_at', 'pg_temp.at(10, ''10:40'')'),
    coalesce(p_over ->> 'window_end_at', 'pg_temp.at(10, ''11:10'')'),
    coalesce(p_over ->> 'seats_total', '3'),
    coalesce(p_over ->> 'seats_booked', '0'),
    coalesce(p_over ->> 'notes', 'null'),
    coalesce(p_over ->> 'status', '''scheduled'''),
    -- B36 (02 §6.3.3 trips_cancelled_chk): a cancelled trip carries its cancelled_at.
    case when p_over ->> 'status' = '''cancelled''' then 'now()' else 'null' end
  )
$$;

-- A trip of U-UNR in the given state on its own day (so no two overlap), for the transition checks.
create function pg_temp.trip_in(p_status text, p_day int) returns uuid
language plpgsql
as $$
declare
  v uuid;
begin
  execute pg_temp.trip_sql(jsonb_build_object(
    'occurrence_date', format('(now() at time zone ''Asia/Beirut'')::date + %s', p_day),
    'departure_at', format('pg_temp.at(%s, ''10:00'')', p_day),
    'latest_arrival_at', format('pg_temp.at(%s, ''10:40'')', p_day),
    'window_end_at', format('pg_temp.at(%s, ''11:10'')', p_day),
    'status', quote_literal(p_status))) || ' returning id' into v;
  return v;
end;
$$;

create function pg_temp.move(p_status text, p_day int, p_to text) returns text
language sql as $$
  select pg_temp.state(format('update public.trips set status = %L, cancelled_at = case when %L = ''cancelled'' then now() end where id = %L',
    p_to, p_to, pg_temp.trip_in(p_status, p_day)))
$$;

-- Structure (02 §4, §6.3.3, §6.3.4).
select has_table('public', 'trips', 'public.trips exists (02 §6.3.3)');
select has_table('public', 'trip_stops', 'public.trip_stops exists (02 §6.3.4)');
select enum_has_labels('public', 'trip_direction', array['to_campus', 'from_campus'], 'trip_direction (02 §4)');
select enum_has_labels('public', 'trip_status',
  array['scheduled', 'boarding', 'in_progress', 'arrived', 'completed', 'cancelled', 'lapsed'], 'trip_status (02 §4)');
select enum_has_labels('public', 'route_status', array['ready', 'estimated', 'stale'], 'route_status (02 §4)');
select enum_has_labels('public', 'stop_kind', array['origin', 'pickup', 'dropoff', 'destination'], 'stop_kind (02 §4)');
select enum_has_labels('public', 'stop_status', array['pending', 'done', 'removed'], 'stop_status (02 §4)');
select col_type_is('public', 'trips', 'home_pin', 'geography(Point,4326)', 'the departure pin is a geography point');
select col_type_is('public', 'trips', 'route_line', 'geography(LineString,4326)', 'the route is a geography line');
select col_type_is('public', 'trip_stops', 'point', 'geography(Point,4326)', 'a stop is a geography point');
select is((select a.attgenerated::text from pg_catalog.pg_attribute as a
  where a.attrelid = 'public.trips'::regclass and a.attname = 'is_full'), 's', 'is_full is a stored generated column');
select is((select row(t.status::text, t.edit_seq, t.route_status::text, t.seats_booked, t.route_version)::text
  from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000002'), '(scheduled,2,ready,0,1)',
  'a trip starts scheduled, with its route ready and no seat booked (T2 is at edit_seq 2 since B36''s TC1)');
select is((select pg_catalog.pg_get_expr(d.adbin, d.adrelid) from pg_catalog.pg_attrdef as d
    join pg_catalog.pg_attribute as a on a.attrelid = d.adrelid and a.attnum = d.adnum
    where d.adrelid = 'public.trips'::regclass and a.attname = 'edit_seq'), '1', 'a trip starts at edit_seq 1');

-- The trip CHECKs (02 §6.3.3; 03 DL-6).
select is(pg_temp.state(pg_temp.trip_sql()), 'ok', 'a to-campus trip with a promise 40 min after departure is accepted');
select is(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('direction', '''from_campus''', 'latest_arrival_at', 'null',
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 11', 'departure_at', 'pg_temp.at(11, ''10:00'')',
  'window_end_at', 'pg_temp.at(11, ''12:30'')'))), 'ok', 'a from-campus trip has no promise and is accepted');
select matches(pg_temp.state(pg_temp.trip_sql('{"seats_total": "0"}')), '^23514 ', 'seats_total 0 is refused');
select matches(pg_temp.state(pg_temp.trip_sql('{"seats_total": "5"}')), '^23514 ', 'seats_total 5 is refused (1 to 4)');
select matches(pg_temp.state(pg_temp.trip_sql('{"seats_booked": "4"}')), '^23514 ', 'more seats booked than offered is refused');
select matches(pg_temp.state(pg_temp.trip_sql('{"seats_booked": "-1"}')), '^23514 ', 'a negative seats_booked is refused');
select matches(pg_temp.state(pg_temp.trip_sql('{"latest_arrival_at": "null"}')), '^23514 ', 'a to-campus trip needs its promise');
select matches(pg_temp.state(pg_temp.trip_sql('{"direction": "''from_campus''"}')), '^23514 ', 'a from-campus trip has no promise');
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('latest_arrival_at', 'pg_temp.at(10, ''10:00'') + interval ''59 seconds'''))),
  '^23514 ', 'a promise under a minute after departure is refused');
select is(pg_temp.state(pg_temp.trip_sql(jsonb_build_object(
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 12', 'departure_at', 'pg_temp.at(12, ''10:00'')',
  'latest_arrival_at', 'pg_temp.at(12, ''13:00'')', 'window_end_at', 'pg_temp.at(12, ''13:30'')'))), 'ok',
  'a promise exactly 3 h after departure is accepted');
select is(pg_temp.state(pg_temp.trip_sql(jsonb_build_object(
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 14', 'departure_at', 'pg_temp.at(14, ''10:00'')',
  'latest_arrival_at', 'pg_temp.at(14, ''10:01'')', 'window_end_at', 'pg_temp.at(14, ''10:31'')'))), 'ok',
  'a promise exactly 60 s after departure is accepted');
-- A bare insert keeps every default (02 §6.3.3): route_version 0 until a writer applies a route, no payment.
insert into public.trips (id, occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at,
  window_end_at, seats_total)
values ('a2800000-0000-4000-8000-0000000000f1', (now() at time zone 'Asia/Beirut')::date + 15, pg_temp.uid('U-UNR'),
  (select id from public.campuses where code = 'CST'), 'from_campus', 'SRID=4326;POINT(35.6267 33.9817)', 'Kaslik',
  pg_temp.at(15, '10:00'), pg_temp.at(15, '12:30'), 2);
select is((select t.route_version from public.trips as t where t.id = 'a2800000-0000-4000-8000-0000000000f1'), 0,
  'route_version defaults to 0 (02 §6.3.3)');
select is((select t.payment_mode::text from public.trips as t where t.id = 'a2800000-0000-4000-8000-0000000000f1'),
  'none', 'payment_mode defaults to none (02 §6.3.3: none until X6)');
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('latest_arrival_at', 'pg_temp.at(10, ''13:00'') + interval ''1 second''',
  'window_end_at', 'pg_temp.at(10, ''14:00'')'))), '^23514 ', 'a promise more than 3 h after departure is refused');
select matches(pg_temp.state(pg_temp.trip_sql('{"home_label": "''''"}')), '^23514 ', 'an empty home label is refused');
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('home_label', quote_literal(repeat('a', 121))))), '^23514 ',
  'a home label over 120 characters is refused');
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('home_label', 'E''Kaslik\u0007'''))), '^23514 ',
  'a home label with a control character is refused');
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('notes', quote_literal(repeat('n', 301))))), '^23514 ',
  'notes over 300 characters are refused');
select matches(pg_temp.state(pg_temp.trip_sql('{"home_pin": "null"}')), '^23514 ', 'a scheduled trip needs its pin');
select matches(pg_temp.state(pg_temp.trip_sql('{"driver_id": "null"}')), '^23514 ', 'a scheduled trip needs its driver');
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('window_end_at', 'pg_temp.at(10, ''10:00'')'))), '^23514 ',
  'a window that ends at departure is refused');
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('campus_id', quote_literal(gen_random_uuid()),
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 13', 'departure_at', 'pg_temp.at(13, ''10:00'')',
  'latest_arrival_at', 'pg_temp.at(13, ''10:40'')', 'window_end_at', 'pg_temp.at(13, ''11:10'')'))), '^23503 ',
  'a trip to a campus that does not exist is refused');
select is(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('status', '''completed''', 'home_pin', 'null',
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date - 40', 'departure_at', 'pg_temp.at(-40, ''10:00'')',
  'latest_arrival_at', 'pg_temp.at(-40, ''10:40'')', 'window_end_at', 'pg_temp.at(-40, ''11:10'')'))), 'ok',
  'a past trip whose pin the retention job nulled is accepted (02 §6.3.3)');
select is((select t.is_full from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'), false,
  'T1 with no seat booked is not full');
update public.trips set seats_booked = 3 where id = 'a2800000-0000-4000-8000-000000000001';
select is((select t.is_full from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'), true,
  'T1 is full once its 3 seats are booked');
select matches(pg_temp.state('delete from public.campuses where code = ''CST'''), '^23503 ',
  'a campus with trips cannot be deleted (restrict)');

-- The driver's overlap exclusion (02 §6.3.3; 03 §1.3: the RPCs map 23P01 to booking_conflict).
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('driver_id', quote_literal(pg_temp.uid('U-DRV')),
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 1', 'departure_at', 'pg_temp.at(1, ''08:00'')',
  'latest_arrival_at', 'pg_temp.at(1, ''08:30'')', 'window_end_at', 'pg_temp.at(1, ''09:00'')'))), '^23P01 ',
  'a second trip of U-DRV inside T1''s window is refused');
select is(pg_temp.state(pg_temp.trip_sql(jsonb_build_object(
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 1', 'departure_at', 'pg_temp.at(1, ''08:00'')',
  'latest_arrival_at', 'pg_temp.at(1, ''08:30'')', 'window_end_at', 'pg_temp.at(1, ''09:00'')'))), 'ok',
  'another driver may drive at the same time');
select is(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('driver_id', quote_literal(pg_temp.uid('U-DRV')),
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 1', 'departure_at', 'pg_temp.at(1, ''08:25'')',
  'latest_arrival_at', 'pg_temp.at(1, ''08:55'')', 'window_end_at', 'pg_temp.at(1, ''09:25'')'))), 'ok',
  'a trip of U-DRV that starts when T1''s window ends is accepted (half-open range)');
update public.trips set status = 'lapsed' where id = 'a2800000-0000-4000-8000-000000000002';
select is(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('driver_id', quote_literal(pg_temp.uid('U-DRV')),
  'campus_id', '(select id from public.campuses where code = ''CSM'')',
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 2', 'departure_at', 'pg_temp.at(2, ''07:40'')',
  'latest_arrival_at', 'pg_temp.at(2, ''08:10'')', 'window_end_at', 'pg_temp.at(2, ''08:40'')'))), 'ok',
  'a lapsed trip no longer holds its window');
-- The exclusion holds a boarding and an in_progress trip's window too (02 §6.3.3).
update public.trips set status = 'boarding' where id = 'a2800000-0000-4000-8000-000000000001';
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('driver_id', quote_literal(pg_temp.uid('U-DRV')),
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 1', 'departure_at', 'pg_temp.at(1, ''07:35'')',
  'latest_arrival_at', 'pg_temp.at(1, ''07:40'')', 'window_end_at', 'pg_temp.at(1, ''07:50'')'))), '^23P01 ',
  'a trip of U-DRV overlapping a boarding trip is refused');
update public.trips set status = 'in_progress' where id = 'a2800000-0000-4000-8000-000000000001';
select matches(pg_temp.state(pg_temp.trip_sql(jsonb_build_object('driver_id', quote_literal(pg_temp.uid('U-DRV')),
  'occurrence_date', '(now() at time zone ''Asia/Beirut'')::date + 1', 'departure_at', 'pg_temp.at(1, ''07:35'')',
  'latest_arrival_at', 'pg_temp.at(1, ''07:40'')', 'window_end_at', 'pg_temp.at(1, ''07:50'')'))), '^23P01 ',
  'a trip of U-DRV overlapping an in_progress trip is refused');

-- The status transitions of 02 §9 (03 §3.1): every listed edge, then a sample of the others (T-TRANS-*).
select is(pg_temp.move('scheduled', 20, 'boarding'), 'ok', 'scheduled → boarding');
select is(pg_temp.move('scheduled', 21, 'in_progress'), 'ok', 'scheduled → in_progress');
select is(pg_temp.move('scheduled', 22, 'lapsed'), 'ok', 'scheduled → lapsed');
select is(pg_temp.move('scheduled', 23, 'cancelled'), 'ok', 'scheduled → cancelled');
select is(pg_temp.move('boarding', 24, 'in_progress'), 'ok', 'boarding → in_progress');
select is(pg_temp.move('boarding', 25, 'lapsed'), 'ok', 'boarding → lapsed');
select is(pg_temp.move('boarding', 26, 'cancelled'), 'ok', 'boarding → cancelled');
select is(pg_temp.move('in_progress', 27, 'arrived'), 'ok', 'in_progress → arrived');
select is(pg_temp.move('in_progress', 28, 'cancelled'), 'ok', 'in_progress → cancelled');
select is(pg_temp.move('arrived', 29, 'completed'), 'ok', 'arrived → completed');
select is(pg_temp.move('scheduled', 30, 'arrived'), 'PT409 invalid_state', 'scheduled → arrived is refused');
select is(pg_temp.move('scheduled', 31, 'completed'), 'PT409 invalid_state', 'scheduled → completed is refused');
select is(pg_temp.move('completed', 32, 'scheduled'), 'PT409 invalid_state', 'completed is terminal');
select is(pg_temp.move('cancelled', 33, 'scheduled'), 'PT409 invalid_state', 'cancelled is terminal');
select is(pg_temp.move('lapsed', 34, 'scheduled'), 'PT409 invalid_state', 'lapsed is terminal');
select is(pg_temp.move('arrived', 35, 'in_progress'), 'PT409 invalid_state', 'arrived → in_progress is refused');

-- The stop CHECKs and keys (02 §6.3.4). Since B33 a pickup or drop-off names its booking: each case below gets
-- a fresh (cancelled) booking of U-UNR on T2, so it still fails for the reason it names.
create function pg_temp.bk() returns uuid
language sql as $$
  insert into public.bookings (trip_id, passenger_id, driver_id, status, pickup_label, window_start_at, window_end_at,
    edit_seq_seen, cancelled_at)
  select t.id, pg_temp.uid('U-UNR'), t.driver_id, 'cancelled_by_passenger', 'Jounieh', t.departure_at, t.window_end_at, 1, now()
  from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000002'
  returning id
$$;
select matches(pg_temp.state(format('insert into public.trip_stops (trip_id, seq, kind, label, booking_id) values '
  || '(''a2800000-0000-4000-8000-000000000001'', 6, ''pickup'', ''Jounieh'', %L)', pg_temp.bk())), '^23514 .*trip_stops_seq_chk',
  'a stop seq above 5 is refused');
select matches(pg_temp.state(format('insert into public.trip_stops (trip_id, seq, kind, label, booking_id) values '
  || '(''a2800000-0000-4000-8000-000000000001'', -1, ''pickup'', ''Jounieh'', %L)', pg_temp.bk())), '^23514 .*trip_stops_seq_chk',
  'a negative stop seq is refused');
select matches(pg_temp.state('insert into public.trip_stops (trip_id, seq, kind, label) values '
  || '(''a2800000-0000-4000-8000-000000000001'', 3, ''origin'', ''Again'')'), '^23505 .*trip_stops_ends_key',
  'a trip has one origin (at a free seq since B33 moved T1''s campus to seq 2)');
select matches(pg_temp.state('insert into public.trip_stops (trip_id, seq, kind, label) values '
  || '(''a2800000-0000-4000-8000-000000000001'', 4, ''destination'', ''Again'')'), '^23505 .*trip_stops_ends_key',
  'a trip has one destination');
select matches(pg_temp.state(format('insert into public.trip_stops (trip_id, seq, kind, label, booking_id) values '
  || '(''a2800000-0000-4000-8000-000000000001'', 1, ''pickup'', ''Jounieh'', %L)', pg_temp.bk())), '^23505 ',
  'two pending stops cannot share a seq (B1''s pickup holds seq 1 since B33)');
select matches(pg_temp.state(format('insert into public.trip_stops (trip_id, seq, kind, label, promised_at, booking_id) values '
  || '(''a2800000-0000-4000-8000-000000000002'', 2, ''dropoff'', ''Jounieh'', now(), %L)', pg_temp.bk())), '^23514 .*trip_stops_promised_chk',
  'only a pickup carries a promised time');
select matches(pg_temp.state(format('insert into public.trip_stops (trip_id, seq, kind, label, booking_id) values '
  || '(''a2800000-0000-4000-8000-000000000002'', 2, ''dropoff'', '''', %L)', pg_temp.bk())), '^23514 .*trip_stops_label_chk',
  'an empty stop label is refused');
select is(pg_temp.state('update public.trip_stops set status = ''done'' where trip_id = '
  || '''a2800000-0000-4000-8000-000000000001'' and kind = ''origin'''), 'ok', 'a stop: pending → done');
select is(pg_temp.state('update public.trip_stops set status = ''pending'' where trip_id = '
  || '''a2800000-0000-4000-8000-000000000001'' and kind = ''origin'''), 'PT409 invalid_state', 'a done stop is terminal');
select is(pg_temp.state('update public.trip_stops set status = ''removed'' where trip_id = '
  || '''a2800000-0000-4000-8000-000000000002'' and kind = ''destination'''), 'ok', 'a stop: pending → removed');
select is(pg_temp.state(format('insert into public.trip_stops (trip_id, seq, kind, label, booking_id) values '
  || '(''a2800000-0000-4000-8000-000000000002'', 1, ''pickup'', ''Jounieh'', %L)', pg_temp.bk())), 'ok',
  'a removed stop frees its seq for the renumbered list');
select is(pg_temp.state('update public.trip_stops set status = ''pending'' where trip_id = '
  || '''a2800000-0000-4000-8000-000000000002'' and kind = ''destination'''), 'PT409 invalid_state',
  'a removed stop is terminal');

-- The trip link helpers answer only about their caller (02 §5.1, §5.3; the driver alone until B31 and B33).
select is(pg_temp.bool_as('U-DRV', 'select private.rls_trip_driver(''a2800000-0000-4000-8000-000000000001'')'), true,
  'rls_trip_driver: U-DRV drives T1');
select ok(pg_temp.bool_as('U-DRV', 'select count(s.point) + count(s.label) + count(s.planned_eta_at) = 6 '
  || 'from public.trip_stops as s where s.trip_id = ''a2800000-0000-4000-8000-000000000001'' '
  || 'and s.kind in (''origin'', ''destination'')'),
  'U-DRV selects point, label and planned_eta_at of T1''s two stops (the column grant, 02 §6.3.4)');
select is(pg_temp.bool_as('U-ACC', 'select private.rls_trip_driver(''a2800000-0000-4000-8000-000000000001'')'), false,
  'rls_trip_driver: U-ACC does not');
select is(pg_temp.bool_as('U-DRV', 'select private.rls_trip_participant(''a2800000-0000-4000-8000-000000000002'')'), true,
  'rls_trip_participant: the driver is a participant of T2');
select is(pg_temp.bool_as('U-UNR', 'select private.rls_trip_linked(''a2800000-0000-4000-8000-000000000001'')'), false,
  'rls_trip_linked: U-UNR has no link to T1');
select is(pg_temp.bool_as('U-DRV', 'select private.rls_trip_linked(gen_random_uuid())'), false,
  'rls_trip_linked: an unknown trip links no one');

select * from finish();
rollback;
