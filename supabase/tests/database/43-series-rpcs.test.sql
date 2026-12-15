-- B29 part 2a, the driver's series RPCs (design 03 §3.2 SE-2, SE-3, §4.10, §1.3, §1.4; 02 §6.3.1, §6.3.2, §7.1;
-- 05 M12, M30, M31): list_my_series, get_trip_series, pause_trip_series, resume_trip_series, skip_series_date,
-- restore_series_date, update_trip_series and get_my_recent_campuses' series branch. Who may call them is the
-- generated matrix; these are the rules. The fixture series: S1 (U-DRV to CST, Monday to Friday at 07:30, by 07:55,
-- active, a skip on Mon 5 Jul 2027) and S2 (U-DRV from CST, Saturdays at 13:00, paused). Dates are relative to
-- today (Beirut). Fictitious rows only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(79);
set local search_path = "$user", public, extensions;

-- The reference holidays could fall inside the weeks these tests use; each test names its own.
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
create function pg_temp.occ(p_series uuid) returns int
language sql stable as $$ select count(*)::int from public.trips as t where t.series_id = p_series $$;

-- The week the tests use: S1's dates inside the horizon are made now (T1 tomorrow and T2 in two days, both U-DRV's
-- 07:30 trips, block theirs as conflict_skip).
select lives_ok($$ select private.job_materialise_series(now()) $$, 'the job makes S1''s dates of this week');
create temporary table made on commit drop as select pg_temp.occ(pg_temp.s1()) as n;

-- 1. list_my_series (05 M12): the caller's active and paused series, with the next live date.
select is((select jsonb_array_length(pg_temp.drv('select public.list_my_series()') -> 'ok')), 2, 'U-DRV lists S1 and S2');
select is((select e - 'next_trip' from jsonb_array_elements(pg_temp.drv('select public.list_my_series()') -> 'ok') as e
    where e ->> 'series_id' = pg_temp.s1()::text),
  jsonb_build_object('series_id', pg_temp.s1(), 'campus_id', (select c.id from public.campuses as c where c.code = 'CST'),
    'direction', 'to_campus', 'home_label', 'Kaslik', 'weekdays', '[1, 2, 3, 4, 5]'::jsonb,
    'local_departure_time', '07:30', 'local_latest_arrival_time', '07:55', 'seats_total', 3, 'status', 'active',
    'paused_until', null, 'starts_on', '2026-11-30', 'ends_on', null, 'edit_seq', 1),
  'S1''s card: the rule, Beirut times as HH:MM, no pin');
select is((select (e -> 'next_trip' ->> 'trip_id')::uuid from jsonb_array_elements(pg_temp.drv('select public.list_my_series()') -> 'ok') as e
    where e ->> 'series_id' = pg_temp.s1()::text),
  (select t.id from public.trips as t where t.series_id = pg_temp.s1() and t.status = 'scheduled' order by t.departure_at limit 1),
  'and its next live date');
select is(pg_temp.call('U-ACC', 'select public.list_my_series()') -> 'ok', '[]'::jsonb, 'a member with no series lists none');
savepoint ended;
update public.trip_series set status = 'ended', ended_at = now(), paused_until = null where id = pg_temp.s2();
select is((select jsonb_array_length(pg_temp.drv('select public.list_my_series()') -> 'ok')), 1, 'an ended series is not listed');
rollback to savepoint ended;

-- 2. get_trip_series (05 M30, M31): the driver's view; anyone else not_found.
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.get_trip_series(%L)', pg_temp.s1()))), 'not_found series_id',
  'another member gets not_found');
select is(pg_temp.out(pg_temp.drv('select public.get_trip_series(gen_random_uuid())')), 'not_found series_id',
  'an unknown series is not_found');
create temporary table g on commit drop as select pg_temp.drv(format('select public.get_trip_series(%L)', pg_temp.s1())) -> 'ok' as o;
select is((select jsonb_array_length(o -> 'occurrences') from g), (select n from made),
  'the coming occurrences, one per date made');
select is((select o ->> 'notes' from g), null, 'the notes');
select ok((select (o -> 'skipped') @> jsonb_build_array(jsonb_build_object('local_date', '2027-07-05', 'kind', 'skip', 'holiday', null)) from g),
  'the driver''s skips from today');
select ok((select not (o ? 'home_pin') and not (o ? 'route_line') from g), 'no pin and no line (get_trip has the driver''s stops)');
savepoint holiday_name;
insert into public.holidays (local_date, campus_id, name, kind)
values (pg_temp.first_day(20, 26, '{1,2,3,4,5}'), null, 'Test holiday', 'public');
insert into public.trip_series_exceptions (series_id, local_date, kind)
values (pg_temp.s1(), pg_temp.first_day(20, 26, '{1,2,3,4,5}'), 'holiday_skip');
select ok((pg_temp.drv(format('select public.get_trip_series(%L)', pg_temp.s1())) #> '{ok,skipped}')
    @> jsonb_build_array(jsonb_build_object('kind', 'holiday_skip', 'holiday', 'Test holiday')),
  'a holiday skip names its holiday');
rollback to savepoint holiday_name;

-- 3. pause_trip_series (SE-2).
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.pause_trip_series(%L)', pg_temp.s1()))), 'not_found series_id',
  'another member''s pause is not_found');
select is(pg_temp.out(pg_temp.drv(format('select public.pause_trip_series(%L, %L)', pg_temp.s1(), pg_temp.d(0)))),
  'invalid_input until after_today', 'until must be after today');
select is(pg_temp.out(pg_temp.drv(format('select public.pause_trip_series(%L, p_cancel_materialised => true)', pg_temp.s1()))),
  'ok', 'pausing may cancel the made dates (part 2b: 44-series-cancels)');
select is(pg_temp.out(pg_temp.drv(format('select public.pause_trip_series(%L)', pg_temp.s2()))), 'invalid_state',
  'a paused series cannot be paused');
savepoint paused;
select is(pg_temp.drv(format('select public.pause_trip_series(%L, %L, p_client_request_id => %L)', pg_temp.s1(), pg_temp.d(10),
    'c2900000-0000-4000-8000-0000000000a1'), true) -> 'ok',
  jsonb_build_object('series_id', pg_temp.s1(), 'status', 'paused', 'paused_until', pg_temp.d(10), 'cancelled_trip_ids', '[]'::jsonb,
    'late', false, 'refunded_bookings', 0),
  'U-DRV pauses S1 for ten days');
select is((select s.status::text || ' ' || s.paused_until from public.trip_series as s where s.id = pg_temp.s1()),
  'paused ' || pg_temp.d(10), 'stored');
select is(pg_temp.occ(pg_temp.s1()), (select n from made), 'the dates already made stay');
select is(pg_temp.drv(format('select public.pause_trip_series(%L, %L, p_client_request_id => %L)', pg_temp.s1(), pg_temp.d(10),
    'c2900000-0000-4000-8000-0000000000a1')) -> 'ok' ->> 'status', 'paused', 'a replay answers the same (03 §1.4)');
select is(pg_temp.out(pg_temp.drv(format('select public.pause_trip_series(%L, %L, p_client_request_id => %L)', pg_temp.s1(), pg_temp.d(11),
    'c2900000-0000-4000-8000-0000000000a1'))), 'idempotency_key_reused', 'the same key with another date is refused');
delete from public.trips where series_id = pg_temp.s1();
select is(private.job_materialise_series(now()), 0, 'a paused series makes nothing');

-- 4. resume_trip_series (SE-3): active again, its dates made at once.
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.resume_trip_series(%L)', pg_temp.s1()))),
  'driver_attestation_required', 'a member who may not drive is refused first');
savepoint no_consent;
insert into public.consents (user_id, purpose, action, text_version)
values (pg_temp.uid('U-DRV'), 'live_location', 'withdraw', 'live_location@v2');
select is(pg_temp.out(pg_temp.drv(format('select public.resume_trip_series(%L)', pg_temp.s1()))), 'live_consent_required',
  'resuming needs the live-location consent, as a publish');
rollback to savepoint no_consent;
savepoint closed;
update public.campuses set active = false where code = 'CST';
select is(pg_temp.out(pg_temp.drv(format('select public.resume_trip_series(%L)', pg_temp.s1()))), 'not_found campus_id',
  'or an open campus (DL-18)');
rollback to savepoint closed;
create temporary table r on commit drop as select pg_temp.drv(format('select public.resume_trip_series(%L)', pg_temp.s1()), true) -> 'ok' as o;
select is((select o ->> 'status' from r), 'active', 'U-DRV resumes S1');
select is((select s.status::text || ' ' || coalesce(s.paused_until::text, '-') from public.trip_series as s where s.id = pg_temp.s1()),
  'active -', 'stored, with no pause date');
select is((select jsonb_array_length(o -> 'trip_ids') from r), (select n from made), 'and this week''s dates are made again');
select is(pg_temp.out(pg_temp.drv(format('select public.resume_trip_series(%L)', pg_temp.s1()))), 'invalid_state',
  'an active series cannot be resumed');
rollback to savepoint paused;

-- 5. skip_series_date: a date not made becomes a skip; a made live date is part 2b's.
select is(pg_temp.out(pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(14, 20, '{6,7}')))),
  'invalid_input local_date not_a_series_day', 'a weekend day is not S1''s');
select is(pg_temp.out(pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(-7, -1, '{1,2,3,4,5}')))),
  'invalid_input local_date outside_series', 'nor a past day');
savepoint ends_on;
update public.trip_series set ends_on = pg_temp.d(13) where id = pg_temp.s1();
select is(pg_temp.out(pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(14, 20, '{1,2,3,4,5}')))),
  'invalid_input local_date outside_series', 'nor a day past ends_on');
rollback to savepoint ends_on;
select is((pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(),
    (select t.occurrence_date from public.trips as t where t.series_id = pg_temp.s1() and t.status = 'scheduled' limit 1)))) #>> '{ok,cancelled_trip_ids,0}' is not null,
  true, 'a made live date is cancelled (part 2b: 44-series-cancels)');
select is(pg_temp.out(pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(14, 20, '{1,2,3,4,5}')), true)),
  'ok', 'U-DRV skips a weekday two weeks on');
select is((select x.kind::text || ' ' || (x.created_by = pg_temp.uid('U-DRV')) from public.trip_series_exceptions as x
    where x.series_id = pg_temp.s1() and x.local_date = pg_temp.first_day(14, 20, '{1,2,3,4,5}')), 'skip true', 'as the driver''s skip');
select is(pg_temp.out(pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(14, 20, '{1,2,3,4,5}')))),
  'ok', 'skipping it again changes nothing');
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.skip_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(14, 20, '{1,2,3,4,5}')))),
  'not_found series_id', 'another member''s skip is not_found');
savepoint ended_skip;
update public.trip_series set status = 'ended', ended_at = now() where id = pg_temp.s1();
select is(pg_temp.out(pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(14, 20, '{1,2,3,4,5}')))),
  'invalid_state', 'an ended series takes no skip');
rollback to savepoint ended_skip;

-- Review round 1 (part 2a): a date or a pause end that is not a real day is refused.
select is(pg_temp.out(pg_temp.drv(format('select public.skip_series_date(%L, %L)', pg_temp.s1(), 'infinity'))),
  'invalid_input local_date outside_series', 'an infinite date is no series date');
select is(pg_temp.out(pg_temp.drv(format('select public.pause_trip_series(%L, %L)', pg_temp.s1(), 'infinity'))),
  'invalid_input until date', 'nor an infinite pause end');
-- Review round 1: another driver (attested) never learns of S1.
savepoint second_driver;
insert into public.attestations (user_id, kind, text_version, valid_until)
select pg_temp.uid('U-ACC'), 'driver_licence_insurance', 'driver_licence_insurance@v1', now() + interval '1 year';
insert into public.consents (user_id, purpose, action, text_version)
select pg_temp.uid('U-ACC'), 'live_location', 'grant', 'live_location@v2';
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.resume_trip_series(%L)', pg_temp.s2()))), 'not_found series_id',
  'another driver''s resume is not_found');
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.restore_series_date(%L, %L)', pg_temp.s1(), '2027-07-05'))),
  'not_found series_id', 'and its restore');
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.update_trip_series(%L, 1, %L)', pg_temp.s1(), '{"seats_total": 2}'))),
  'not_found series_id', 'and its update');
rollback to savepoint second_driver;

-- 6. restore_series_date: the skip goes; a holiday the series skips becomes the driver's again.
select is(pg_temp.drv(format('select public.restore_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(14, 20, '{1,2,3,4,5}')), true) -> 'ok',
  jsonb_build_object('series_id', pg_temp.s1(), 'local_date', pg_temp.first_day(14, 20, '{1,2,3,4,5}'), 'trip_ids', '[]'::jsonb),
  'U-DRV restores the skipped day (past the horizon: nothing made yet)');
select is((select count(*)::int from public.trip_series_exceptions as x
    where x.series_id = pg_temp.s1() and x.local_date = pg_temp.first_day(14, 20, '{1,2,3,4,5}')), 0, 'the skip is gone');
select is(pg_temp.out(pg_temp.drv(format('select public.restore_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(14, 20, '{1,2,3,4,5}')))),
  'invalid_input local_date nothing_to_restore', 'nothing left to restore');
savepoint holiday;
-- A holiday on a weekday inside the horizon that T1 and T2 do not block (three to six days on).
insert into public.holidays (local_date, campus_id, name, kind) values (pg_temp.first_day(3, 6, '{1,2,3,4,5}'), null, 'Test holiday', 'public');
delete from public.trips where series_id = pg_temp.s1() and occurrence_date = pg_temp.first_day(3, 6, '{1,2,3,4,5}');
select is(private.job_materialise_series(now()), 0, 'the job skips the holiday');
create temporary table h on commit drop as
  select pg_temp.drv(format('select public.restore_series_date(%L, %L)', pg_temp.s1(), pg_temp.first_day(3, 6, '{1,2,3,4,5}')), true) -> 'ok' as o;
select is((select jsonb_array_length(o -> 'trip_ids') from h), 1, 'restoring the holiday makes that date now');
select is((select array_agg(x.kind::text order by x.kind) from public.trip_series_exceptions as x
    where x.series_id = pg_temp.s1() and x.local_date = pg_temp.first_day(3, 6, '{1,2,3,4,5}')), array['holiday_override'],
  'as a holiday_override in place of the holiday_skip');
select is((select t.occurrence_date from public.trips as t where t.id = (select (o -> 'trip_ids' ->> 0)::uuid from h)),
  pg_temp.first_day(3, 6, '{1,2,3,4,5}'), 'on that date');
rollback to savepoint holiday;
-- Review round 1: a holiday the driver had also skipped: restoring it drives on the holiday.
savepoint skip_and_holiday;
insert into public.holidays (local_date, campus_id, name, kind) values (pg_temp.first_day(3, 6, '{1,2,3,4,5}'), null, 'Test holiday', 'public');
delete from public.trips where series_id = pg_temp.s1() and occurrence_date = pg_temp.first_day(3, 6, '{1,2,3,4,5}');
insert into public.trip_series_exceptions (series_id, local_date, kind, created_by)
values (pg_temp.s1(), pg_temp.first_day(3, 6, '{1,2,3,4,5}'), 'skip', pg_temp.uid('U-DRV'));
select is(jsonb_array_length(pg_temp.drv(format('select public.restore_series_date(%L, %L)', pg_temp.s1(),
    pg_temp.first_day(3, 6, '{1,2,3,4,5}')), true) #> '{ok,trip_ids}'), 1, 'a skipped holiday restored is made');
select is((select array_agg(x.kind::text order by x.kind) from public.trip_series_exceptions as x
    where x.series_id = pg_temp.s1() and x.local_date = pg_temp.first_day(3, 6, '{1,2,3,4,5}')), array['holiday_override'],
  'with its holiday_override');
rollback to savepoint skip_and_holiday;
-- Review round 1: get_trip_series shows only the skips of the current rule.
savepoint stale_skips;
insert into public.trip_series_exceptions (series_id, local_date, kind)
values (pg_temp.s1(), pg_temp.first_day(20, 26, '{6}'), 'conflict_skip'),
       (pg_temp.s1(), pg_temp.first_day(20, 26, '{1,2,3,4,5}'), 'holiday_skip');
update public.trip_series set skip_holidays = false where id = pg_temp.s1();
select is((select count(*)::int from jsonb_array_elements(pg_temp.drv(format('select public.get_trip_series(%L)',
    pg_temp.s1())) #> '{ok,skipped}') as e
    where (e ->> 'local_date')::date in (pg_temp.first_day(20, 26, '{6}'), pg_temp.first_day(20, 26, '{1,2,3,4,5}'))), 0,
  'a skip on a day no longer in the rule, or a holiday skip the series no longer makes, is not shown');
rollback to savepoint stale_skips;
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.restore_series_date(%L, %L)', pg_temp.s1(), '2027-07-05'))),
  'driver_attestation_required', 'a member who may not drive is refused first');

-- 7. update_trip_series: the rule for the dates not yet made.
create function pg_temp.upd(p_patch text, p_seq int default 1, p_more text default '') returns text
language sql as $$
  select pg_temp.out(pg_temp.drv(format('select public.update_trip_series(%L, %s, %L%s)', pg_temp.s1(), p_seq, p_patch, p_more)))
$$;
select is(pg_temp.drv(format('select public.update_trip_series(%L, 7, %L)', pg_temp.s1(), '{"seats_total": 2}')) -> 'detail',
  '{"edit_seq": 1}'::jsonb, 'a stale edit_seq is version_conflict, naming the stored one (03 §1.3)');
select is(pg_temp.out(pg_temp.drv(format('select public.update_trip_series(%L, null, %L)', pg_temp.s1(), '{"seats_total": 2}'))),
  'version_conflict', 'a missing one too');
select is(pg_temp.upd('{"campus_id": "x"}'), 'invalid_input campus_id not_editable', 'the campus never changes (T-CAMP-10)');
select is(pg_temp.upd('{"direction": "from_campus"}'), 'invalid_input direction not_editable', 'nor the direction');
select is(pg_temp.upd('{"pin": {}}'), 'invalid_input pin not_available', 'a new pin comes with part 2b');
select is(pg_temp.upd('{"price_mode": "x"}'), 'invalid_input price_mode not_available', 'a price with X3');
select is(pg_temp.upd('{"every": 2}'), 'invalid_input patch unknown_key', 'an unknown key, never echoed');
select is(pg_temp.upd('{}'), 'invalid_input patch empty', 'an empty patch');
select is(pg_temp.upd('[1]'), 'invalid_input patch object', 'a patch that is not an object');
select is(pg_temp.upd('{"seats_total": 2}', 1, ', p_apply_to_materialised => true'),
  'invalid_input apply_to_materialised not_available', 'applying to the made dates comes with part 2b');
select is(pg_temp.upd('{"weekdays": [8]}'), 'invalid_input weekdays weekdays', 'weekdays 1 to 7');
select is(pg_temp.upd('{"seats_total": 5}'), 'invalid_input seats_total seats', 'seats 1 to 4');
select is(pg_temp.upd('{"local_latest_arrival_time": "07:45"}'), 'promise_impossible local_latest_arrival_time',
  'a promise shorter than the base drive (22 min)');
select is(pg_temp.upd('{"local_departure_time": "04:30"}'), 'invalid_input local_departure_time local_time_window',
  'the departure in the local window');
select is(pg_temp.upd(format('{"ends_on": "%s"}', pg_temp.d(-1))), 'invalid_input ends_on before_today', 'ends_on from today');
savepoint updated;
create temporary table u on commit drop as select pg_temp.drv(format('select public.update_trip_series(%L, 1, %L)', pg_temp.s1(),
  '{"local_departure_time": "07:40", "local_latest_arrival_time": "08:10", "seats_total": 2, "notes": " Back seat ", "weekdays": [1, 2, 3, 4, 5, 6]}'),
  true) -> 'ok' as o;
select is((select o ->> 'edit_seq' from u), '2', 'U-DRV changes S1: edit_seq 2');
select is((select concat_ws(' ', s.weekdays::text, s.local_departure_time, s.local_latest_arrival_time, s.seats_total, s.notes)
  from public.trip_series as s where s.id = pg_temp.s1()), '{1,2,3,4,5,6} 07:40:00 08:10:00 2 Back seat', 'stored, the notes cleaned');
select is((select coalesce(array_agg(extract(isodow from t.occurrence_date)::int order by t.occurrence_date), '{}')
    from public.trips as t where t.id in (select (jsonb_array_elements_text(o -> 'trip_ids'))::uuid from u)),
  (select coalesce(array_agg(6), '{}') from public.trips as t where t.series_id = pg_temp.s1()
    and extract(isodow from t.occurrence_date) = 6), 'only the new weekday is made now, at most one Saturday');
select is((select count(*)::int from public.trips as t where t.series_id = pg_temp.s1()
    and extract(isodow from t.occurrence_date) between 1 and 5 and to_char(t.departure_at at time zone 'Asia/Beirut', 'HH24:MI') = '07:30'),
  (select n from made), 'the dates already made keep their times (part 2b applies a change to them)');
select is(pg_temp.upd('{"seats_total": 3}', 1), 'version_conflict', 'the old edit_seq is stale now');
rollback to savepoint updated;
savepoint ends_null;
update public.trip_series set ends_on = pg_temp.d(30) where id = pg_temp.s1();
select is(pg_temp.upd('{"ends_on": null}'), 'ok', 'ends_on can be cleared');
rollback to savepoint ends_null;
savepoint paused_update;
update public.trip_series set status = 'paused' where id = pg_temp.s1();
select is(pg_temp.drv(format('select public.update_trip_series(%L, 1, %L)', pg_temp.s1(), '{"weekdays": [1, 2, 3, 4, 5, 6]}')) #> '{ok,trip_ids}',
  '[]'::jsonb, 'a paused series makes nothing on an update');
rollback to savepoint paused_update;

-- 8. get_my_recent_campuses (02 §7.1): a series counts when the driver chose its campus.
savepoint recent;
update public.trips set created_at = now() - interval '3 days' where driver_id = pg_temp.uid('U-DRV') and series_id is null;
update public.trip_series set created_at = now() - interval '1 day' where id in (pg_temp.s1(), pg_temp.s2());
select is((pg_temp.drv('select public.get_my_recent_campuses()') -> 'ok' -> 0 ->> 'campus_id')::uuid,
  (select c.id from public.campuses as c where c.code = 'CST'), 'the series'' campus is the most recent, not its dates made today');
select is((pg_temp.drv('select public.get_my_recent_campuses()') -> 'ok' -> 0 ->> 'last_chosen_at')::timestamptz,
  now() - interval '1 day', 'chosen when the series was made');
rollback to savepoint recent;

select * from finish();
rollback;
