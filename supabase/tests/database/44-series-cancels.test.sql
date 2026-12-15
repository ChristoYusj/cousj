-- B29 part 2b, the series cancels (design 03 §3.2 SE-2, SE-4, §3.1 TR-5, §4.2 cancel_trip, §4.6 get_cancel_terms,
-- §4.10; B36's private.cancel_trip_core): end_trip_series, pause_trip_series and end_trip_series with
-- p_cancel_materialised, skip_series_date on a made date, and cancel_trip / get_cancel_terms with the
-- series_future scope. The fixture series S1 (U-DRV to CST, Monday to Friday at 07:30, active); U-ACC holds a seat on
-- its first made date. Dates are relative to today (Beirut). Fictitious rows only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(41);
set local search_path = "$user", public, extensions;
delete from public.holidays;

create function pg_temp.s1() returns uuid language sql immutable as $$ select 'a2900000-0000-4000-8000-000000000001'::uuid $$;
create function pg_temp.s2() returns uuid language sql immutable as $$ select 'a2900000-0000-4000-8000-000000000002'::uuid $$;
create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$ select p.user_id from tests.personas as p where p.code = p_code $$;
-- Today's Beirut date plus p_days.
create function pg_temp.d(p_days int) returns date
language sql stable as $$ select (now() at time zone 'Asia/Beirut')::date + p_days $$;
-- The first day from p_from to p_to days ahead whose ISO weekday is in p_dows.
create function pg_temp.first_day(p_from int, p_to int, p_dows int[]) returns date
language sql stable as $$
  select pg_temp.d(n) from generate_series(p_from, p_to) as n
  where extract(isodow from pg_temp.d(n))::int = any (p_dows) order by n limit 1
$$;

-- Runs a statement as a persona: {"ok": result}, or {state, message, detail, hint}; rolled back unless p_keep.
create function pg_temp.call(p_code text, p_sql text, p_keep boolean default false) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
  v_hint text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    v := jsonb_build_object('ok', v);
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
    end if;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail,
        v_hint = pg_exception_hint;
      v := jsonb_build_object('state', v_state, 'message', v_message,
        'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb else to_jsonb(nullif(v_detail, '')) end,
        'hint', nullif(v_hint, ''));
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else concat_ws(' ', p ->> 'message', p #>> '{detail,field}', p #>> '{detail,rule}') end
$$;
create function pg_temp.drv(p_sql text, p_keep boolean default false) returns jsonb
language sql as $$ select pg_temp.call('U-DRV', p_sql, p_keep) $$;
-- The n-th made live date of a series, by departure.
create function pg_temp.o(p_n int, p_series uuid default 'a2900000-0000-4000-8000-000000000001') returns uuid
language sql stable as $$
  select t.id from public.trips as t where t.series_id = p_series and t.status = 'scheduled'
  order by t.departure_at offset p_n - 1 limit 1
$$;
create function pg_temp.status_of(p_trip uuid) returns text
language sql stable as $$ select t.status::text from public.trips as t where t.id = p_trip $$;
create function pg_temp.live(p_series uuid default 'a2900000-0000-4000-8000-000000000001') returns int
language sql stable as $$
  select count(*)::int from public.trips as t where t.series_id = p_series and t.status = 'scheduled'
$$;

select lives_ok($$ select private.job_materialise_series(now()) $$, 'the job makes S1''s dates of this week');
select ok(pg_temp.live() >= 3, 'S1 has at least three made dates');
create temporary table first_two on commit drop as select pg_temp.o(1) as o1, pg_temp.o(2) as o2, pg_temp.live() as n;
create function pg_temp.o1() returns uuid language sql stable as $$ select o1 from first_two $$;
create function pg_temp.o2() returns uuid language sql stable as $$ select o2 from first_two $$;
insert into public.bookings (id, trip_id, passenger_id, driver_id, status, pickup_label, window_start_at, window_end_at,
  confirmed_at, edit_seq_seen)
select 'a2900000-0000-4000-8000-0000000000b1', t.id, pg_temp.uid('U-ACC'), t.driver_id, 'confirmed', 'Kaslik',
  t.departure_at, t.window_end_at, now() - interval '1 day', t.edit_seq
from public.trips as t where t.id = pg_temp.o1();
update public.trips set seats_booked = 1 where id = pg_temp.o1();

-- 1. end_trip_series (SE-4): the driver's own series only; made dates stay unless asked.
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.end_trip_series(%L)', pg_temp.s1()))),
  'not_found series_id', 'another member''s series is not found');
select is(pg_temp.drv(format('select public.end_trip_series(%L)', pg_temp.s1())) -> 'ok',
  jsonb_build_object('series_id', pg_temp.s1(), 'status', 'ended', 'cancelled_trip_ids', '[]'::jsonb, 'late', false,
    'refunded_bookings', 0), 'U-DRV ends S1; nothing cancelled');
savepoint ended;
select is(pg_temp.out(pg_temp.drv(format('select public.end_trip_series(%L)', pg_temp.s1()), true)), 'ok', 'kept');
select is((select s.status::text || ' ' || (s.ended_at is not null) from public.trip_series as s where s.id = pg_temp.s1()),
  'ended true', 'S1 is ended, with its time');
select is(pg_temp.live(), (select n from first_two), 'its made dates stay');
select is(pg_temp.out(pg_temp.drv(format('select public.end_trip_series(%L)', pg_temp.s1()))), 'invalid_state',
  'an ended series cannot end again');
select is(private.job_materialise_series(now() + interval '7 days'), 0, 'an ended series makes no more dates');
rollback to savepoint ended;

-- 2. end_trip_series with p_cancel_materialised: TR-5 on every made live date, normal late rules.
select is((pg_temp.drv(format('select public.end_trip_series(%L, p_cancel_materialised => true)', pg_temp.s1())) -> 'ok')
  - 'cancelled_trip_ids', jsonb_build_object('series_id', pg_temp.s1(), 'status', 'ended', 'late', false,
    'refunded_bookings', 1), 'the made dates are cancelled, one seat given back');
savepoint cancelled;
select is(pg_temp.out(pg_temp.drv(format('select public.end_trip_series(%L, p_cancel_materialised => true)', pg_temp.s1()),
  true)), 'ok', 'kept');
select is(pg_temp.live(), 0, 'no made date is live');
select is(pg_temp.status_of(pg_temp.o1()), 'cancelled', 'the first is cancelled');
select is((select b.status::text from public.bookings as b where b.id = 'a2900000-0000-4000-8000-0000000000b1'),
  'cancelled_by_driver', 'U-ACC''s seat is cancelled by the driver');
select ok(exists (select 1 from public.notifications as n where n.user_id = pg_temp.uid('U-ACC') and n.type = 'trip.cancelled'),
  'U-ACC is told');
rollback to savepoint cancelled;

-- 3. The late rule (03 §4.2): under the window with a live seat, the ack and a reason code.
savepoint late;
update public.app_settings set value = '10000' where key = 'cancel.driver_late_before';
select is(pg_temp.drv(format('select public.end_trip_series(%L, p_cancel_materialised => true)', pg_temp.s1())) ->> 'message',
  'late_fee_not_acknowledged', 'a late cancel needs the ack');
select is(pg_temp.out(pg_temp.drv(format('select public.end_trip_series(%L, p_cancel_materialised => true, p_ack_late => true)',
  pg_temp.s1()))), 'invalid_input reason_code required', 'and a reason code');
select is((pg_temp.drv(format('select public.end_trip_series(%L, p_cancel_materialised => true, p_reason_code => %L, p_ack_late => true)',
  pg_temp.s1(), 'car_problem'), true) -> 'ok') ->> 'late', 'true', 'with both it ends, late');
select is((select count(*)::int from public.reliability_events as r where r.user_id = pg_temp.uid('U-DRV')
  and r.kind = 'late_cancel' and r.trip_id = pg_temp.o1()), 1, 'one late mark, for the date with the seat');
rollback to savepoint late;

-- 4. pause_trip_series with p_cancel_materialised (SE-2): paused, the made dates cancelled; a late one is a
-- schedule change.
select is((pg_temp.drv(format('select public.pause_trip_series(%L, p_cancel_materialised => true)', pg_temp.s1())) -> 'ok')
  ->> 'status', 'paused', 'U-DRV pauses S1 and cancels its made dates');
savepoint paused;
update public.app_settings set value = '10000' where key = 'cancel.driver_late_before';
select is(pg_temp.drv(format('select public.pause_trip_series(%L, p_cancel_materialised => true)', pg_temp.s1())) ->> 'message',
  'late_fee_not_acknowledged', 'late, the pause needs the ack');
select is(pg_temp.out(pg_temp.drv(format('select public.pause_trip_series(%L, p_cancel_materialised => true, p_ack_late => true)',
  pg_temp.s1()), true)), 'ok', 'with the ack it pauses');
select is((select t.status::text || ' ' || t.cancel_reason_code::text || ' ' || t.late_cancel from public.trips as t
  where t.id = pg_temp.o1()), 'cancelled schedule_change true', 'a late pause cancels as a schedule change');
select is(pg_temp.live(), 0, 'and every made date');
rollback to savepoint paused;

-- 5. skip_series_date on a made date: cancel_trip's logic for that date (03 §4.10).
create temporary table skipped on commit drop as
  select pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(),
    (select t.occurrence_date from public.trips as t where t.id = pg_temp.o2())), true) as r;
select is((select r -> 'ok' -> 'cancelled_trip_ids' from skipped), jsonb_build_array(pg_temp.o2()),
  'skipping a made date cancels its trip');
select is(pg_temp.status_of(pg_temp.o2()), 'cancelled', 'which is cancelled');
select is((select s.status::text from public.trip_series as s where s.id = pg_temp.s1()), 'active', 'the series goes on');
select is(private.job_materialise_series(now()), 0, 'the job makes that date no more');
select is(pg_temp.status_of(pg_temp.o1()), 'scheduled', 'the other dates stay');
savepoint skip_late;
update public.app_settings set value = '10000' where key = 'cancel.driver_late_before';
select is(pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(),
  (select t.occurrence_date from public.trips as t where t.id = pg_temp.o1()))) ->> 'message',
  'late_fee_not_acknowledged', 'a late skip of a date with a seat is refused: cancel_trip acknowledges it');
rollback to savepoint skip_late;

-- 6. cancel_trip's series_future scope: this date and every later one, then SE-4.
select is(pg_temp.out(pg_temp.drv(format('select public.cancel_trip(%L, %L)', 'a2800000-0000-4000-8000-000000000001',
  'series_future'))), 'invalid_input scope not_a_series', 'a one-off trip has no series future');
select is(pg_temp.out(pg_temp.drv(format('select public.cancel_trip(%L, %L)', pg_temp.o1(), 'weekly'))),
  'invalid_input scope not_available', 'weekly is the passenger''s scope, with B37');
savepoint future;
create temporary table third on commit drop as select pg_temp.o(2) as o3;
select is((pg_temp.drv(format('select public.cancel_trip(%L, %L)', (select o3 from third), 'series_future'), true)
  -> 'ok' -> 'cancelled_trip_ids') @> jsonb_build_array((select o3 from third)), true,
  'series_future cancels the date asked');
select is(pg_temp.status_of(pg_temp.o1()), 'scheduled', 'not an earlier one');
select is((select count(*)::int from public.trips as t where t.series_id = pg_temp.s1() and t.status = 'scheduled'
  and t.departure_at > (select t3.departure_at from public.trips as t3 where t3.id = (select o3 from third))), 0,
  'and every later one');
select is((select s.status::text from public.trip_series as s where s.id = pg_temp.s1()), 'ended', 'the series ends');
rollback to savepoint future;
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.cancel_trip(%L, %L)', pg_temp.o1(), 'series_future'))),
  'not_found trip_id', 'another member''s trip is not found');

-- 7. get_cancel_terms' series_future scope: the same rule over this date and the later ones.
select is(pg_temp.drv(format('select public.get_cancel_terms(p_trip_id => %L, p_scope => %L)', pg_temp.o1(), 'series_future'))
  -> 'ok', jsonb_build_object('free', true, 'reason', 'window', 'counts_as_late', false, 'fee_pct', null, 'fee_minor', null,
    'reason_required', false, 'passengers_affected', 1), 'the terms over the series'' future');
savepoint terms_late;
update public.app_settings set value = '10000' where key = 'cancel.driver_late_before';
select is((pg_temp.drv(format('select public.get_cancel_terms(p_trip_id => %L, p_scope => %L)', pg_temp.o1(), 'series_future'))
  -> 'ok') ->> 'reason_required', 'true', 'late, a reason is needed');
rollback to savepoint terms_late;
select is(pg_temp.out(pg_temp.drv(format('select public.get_cancel_terms(p_trip_id => %L, p_scope => %L)',
  'a2800000-0000-4000-8000-000000000001', 'series_future'))), 'invalid_input scope not_a_series',
  'a one-off trip has no series future');

-- 8. Idempotency (03 §1.4): the same key returns the same answer.
select is(pg_temp.drv(format('select public.end_trip_series(%L, p_client_request_id => %L)', pg_temp.s1(),
  'a2900000-0000-4000-8000-0000000000c1'), true) -> 'ok',
  pg_temp.drv(format('select public.end_trip_series(%L, p_client_request_id => %L)', pg_temp.s1(),
  'a2900000-0000-4000-8000-0000000000c1')) -> 'ok', 'a replay returns the first answer');

select * from finish();
rollback;
