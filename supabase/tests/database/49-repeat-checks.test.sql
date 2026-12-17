-- B29 part P3a, the weekly repeat's input checks (design 03 §4.2 step 7, DL-6; 02 §6.3.1): private.repeat_date and
-- private.check_repeat, the checks publish_trip's repeat path will call (P3b). The cases are the invalid_input and
-- promise_impossible rows of the 15 Dec lane's 42-publish-repeat, asked of the helper directly, each at a fixed
-- instant so Beirut's date is not the UTC date. No private data: the repeat is a plain JSON object. Everything
-- rolls back.
begin;
select plan(93);

-- The instant of the calls: 23:30 UTC on Thu 10 Jun 2027 is 02:30 on Fri 11 Jun in Beirut (UTC+3), so "today"
-- (Beirut) is 2027-06-11 and the UTC date is a day earlier.
create function pg_temp.now() returns timestamptz
language sql immutable as $$ select timestamptz '2027-06-10 23:30:00+00' $$;

-- A call of check_repeat: {"ok": the row} or {message, detail}, so each case reads the same way.
create function pg_temp.try(p_rep jsonb, p_to boolean default true, p_drive_s integer default 1320,
  p_at timestamptz default pg_temp.now()) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_detail text;
begin
  select to_jsonb(r) into v from private.check_repeat(p_rep, p_to, p_drive_s, p_at) as r;
  return jsonb_build_object('ok', v);
exception when others then
  get stacked diagnostics v_detail = pg_exception_detail;
  return jsonb_build_object('state', sqlstate, 'message', sqlerrm,
    'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb end);
end;
$$;

-- "message rule" of a refusal, or "ok".
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else concat_ws(' ', p ->> 'message', p #>> '{detail,rule}') end
$$;

-- The repeat: every day at 12:00, at the campus by 12:45, from tomorrow (12 Jun) to 16 Jun; p_over replaces keys,
-- p_drop removes them.
create function pg_temp.rep(p_over jsonb default '{}', p_drop text[] default '{}') returns jsonb
language sql immutable as $$
  select (jsonb_build_object('weekdays', '[1, 2, 3, 4, 5, 6, 7]'::jsonb, 'local_departure_time', '12:00',
    'local_latest_arrival_time', '12:45', 'starts_on', '2027-06-12', 'ends_on', '2027-06-16') || p_over) - p_drop
$$;

create function pg_temp.t(p_over jsonb default '{}', p_drop text[] default '{}', p_to boolean default true,
  p_drive_s integer default 1320) returns text
language sql as $$
  select pg_temp.out(pg_temp.try(pg_temp.rep(p_over, p_drop), p_to, p_drive_s))
$$;

create function pg_temp.field(p_over jsonb default '{}', p_drop text[] default '{}') returns text
language sql as $$
  select pg_temp.try(pg_temp.rep(p_over, p_drop)) #>> '{detail,field}'
$$;

create function pg_temp.set(p_key text, p_value jsonb) returns void
language sql as $$
  update public.app_settings set value = p_value where key = p_key
$$;

-- 0. The helpers exist for the owner only (the generated private-helpers test holds the grants of every helper).
select has_function('private', 'repeat_date', array['jsonb', 'text'], 'private.repeat_date exists');
select has_function('private', 'check_repeat', array['jsonb', 'boolean', 'integer', 'timestamp with time zone'],
  'private.check_repeat exists');

-- 0b. A missing direction or clock fails closed.
-- A good repeat, so only the null can be the reason for the refusal.
select is((select pg_temp.try(pg_temp.rep(), null) -> 'detail'), '{"field": "repeat", "rule": "context"}'::jsonb,
  'a null direction is refused, not read as a repeat from the campus');
select is((select pg_temp.try(pg_temp.rep(), true, 1320, null) -> 'detail'), '{"field": "repeat", "rule": "context"}'::jsonb,
  'a null clock is refused, not read as a date that is never before today');

-- 1. repeat_date: a "YYYY-MM-DD" and a real day, else invalid_input (p_field, date); a JSON null or a missing key is null.
select is(private.repeat_date('"2027-06-12"'::jsonb, 'repeat.starts_on'), date '2027-06-12', 'a real date');
select is(private.repeat_date(null, 'repeat.ends_on'), null, 'a missing key is null');
select is(private.repeat_date('null'::jsonb, 'repeat.ends_on'), null, 'a JSON null is null');
select is(private.repeat_date('"2028-02-29"'::jsonb, 'f'), date '2028-02-29', 'a leap day');
select throws_ok($$select private.repeat_date('"2027-02-29"'::jsonb, 'repeat.starts_on')$$, 'PT400', 'invalid_input',
  'a leap day in a year without one');
select throws_ok($$select private.repeat_date('"12/06/2027"'::jsonb, 'repeat.starts_on')$$, 'PT400', 'invalid_input',
  'a date in another form');
select throws_ok($$select private.repeat_date('20270612'::jsonb, 'repeat.starts_on')$$, 'PT400', 'invalid_input',
  'a number');
select throws_ok($$select private.repeat_date('["2027-06-12"]'::jsonb, 'repeat.starts_on')$$, 'PT400', 'invalid_input',
  'a list');
select is((select pg_temp.try(pg_temp.rep('{"starts_on": "tomorrow"}')) #>> '{detail,field}'), 'repeat.starts_on',
  'the field is the one named by the caller (check_repeat names repeat.starts_on)');
set local datestyle = 'SQL, DMY';
select is(private.repeat_date('"2027-06-12"'::jsonb, 'f'), date '2027-06-12', 'read as ISO whatever the DateStyle');
reset datestyle;

-- 2. What a good repeat returns: the checked values, in the form publish_trip stores.
select is(pg_temp.try(pg_temp.rep()) -> 'ok', jsonb_build_object('o_weekdays', '[1,2,3,4,5,6,7]'::jsonb,
  'o_departure_time', '12:00:00', 'o_latest_arrival_time', '12:45:00', 'o_starts_on', '2027-06-12',
  'o_ends_on', '2027-06-16', 'o_skip_holidays', true), 'the happy repeat, with the holidays skipped by default');
select is(pg_temp.try(pg_temp.rep('{"weekdays": [7, 1, 3]}')) #>> '{ok,o_weekdays}', '[1, 3, 7]', 'the weekdays come back in order');
select is(pg_temp.try(pg_temp.rep(), p_to => false) #>> '{ok,o_latest_arrival_time}', null,
  'a repeat from the campus has no latest arrival');

-- 3. The shape (03 §4.2 step 7).
select is(pg_temp.out(pg_temp.try('[1]')), 'invalid_input object', 'a repeat that is not an object');
select is(pg_temp.out(pg_temp.try('null')), 'invalid_input object', 'a JSON null repeat is not an object either');
select is(pg_temp.out(pg_temp.try('"weekly"')), 'invalid_input object', 'a text repeat is not an object');
select is(pg_temp.t('{"every": 2}'), 'invalid_input unknown_key', 'a key the repeat does not know');
select is(pg_temp.field('{"every": 2}'), 'repeat.every', 'the unknown key is named');
select is(pg_temp.field(jsonb_build_object(repeat('k', 500), 1)), 'repeat.' || repeat('k', 40),
  'an unknown key is named by its first 40 characters only');

-- 4. The weekdays.
select is(pg_temp.t('{}', '{weekdays}'), 'invalid_input required', 'no weekdays');
select is(pg_temp.t('{"weekdays": null}'), 'invalid_input required', 'null weekdays');
select is(pg_temp.t('{"weekdays": []}'), 'invalid_input weekdays', 'no weekday at all');
select is(pg_temp.t('{"weekdays": [0]}'), 'invalid_input weekdays', 'weekday 0');
select is(pg_temp.t('{"weekdays": [8]}'), 'invalid_input weekdays', 'weekday 8');
select is(pg_temp.t('{"weekdays": [1, 1]}'), 'invalid_input weekdays', 'a weekday twice');
select is(pg_temp.t('{"weekdays": [[1, 2]]}'), 'invalid_input weekdays', 'a nested list');
select is(pg_temp.t('{"weekdays": ["1"]}'), 'invalid_input weekdays', 'a weekday as text');
select is(pg_temp.t('{"weekdays": [1.5]}'), 'invalid_input weekdays', 'a fractional weekday');
select is(pg_temp.t('{"weekdays": 1}'), 'invalid_input weekdays', 'weekdays that are not a list');
select is(pg_temp.field('{"weekdays": [8]}'), 'repeat.weekdays', 'the weekdays field is named');
select is(pg_temp.t('{"weekdays": [1]}'), 'ok', 'one weekday');
select is(pg_temp.t('{"weekdays": [1, 2, 3, 4, 5, 6, 7, 1]}'), 'invalid_input weekdays', 'eight entries cannot be distinct');
select is(pg_temp.t(jsonb_build_object('weekdays', (select jsonb_agg(n) from generate_series(1, 1000) as n))),
  'invalid_input weekdays', 'a long list is refused');

-- 5. The departure time (DL-6: 05:00-22:59).
select is(pg_temp.t('{}', '{local_departure_time}'), 'invalid_input required', 'no departure time');
select is(pg_temp.t('{"local_departure_time": "7:30"}'), 'invalid_input hh_mm', 'a departure time without its zero');
select is(pg_temp.t('{"local_departure_time": "24:00"}'), 'invalid_input hh_mm', 'hour 24');
select is(pg_temp.t('{"local_departure_time": "12:00:00"}'), 'invalid_input hh_mm', 'seconds');
select is(pg_temp.t('{"local_departure_time": 12}'), 'invalid_input hh_mm', 'a number');
select is(pg_temp.t('{"local_departure_time": "04:59", "local_latest_arrival_time": "05:45"}'),
  'invalid_input local_time_window', 'a departure before 05:00');
select is(pg_temp.t('{"local_departure_time": "05:00", "local_latest_arrival_time": "05:45"}'), 'ok', 'a departure at 05:00');
select is(pg_temp.t('{"local_departure_time": "23:00", "local_latest_arrival_time": "23:30"}'),
  'invalid_input local_time_window', 'a departure at 23:00');
select is(pg_temp.field('{"local_departure_time": "23:00"}'), 'repeat.local_departure_time', 'the departure field is named');
select is(pg_temp.t('{"local_departure_time": "22:59"}', '{local_latest_arrival_time}', false), 'ok',
  'a departure at 22:59 from the campus');
-- The window is the setting's, not a constant.
select pg_temp.set('trip.local_time_window', '{"start": "06:00", "end": "21:00"}');
select is(pg_temp.t('{"local_departure_time": "05:30", "local_latest_arrival_time": "06:30"}'), 'invalid_input local_time_window',
  'a departure before the setting''s start');
select is(pg_temp.t('{"local_departure_time": "21:30", "local_latest_arrival_time": "21:59"}'), 'invalid_input local_time_window',
  'a departure after the setting''s end');
select is(pg_temp.t('{"local_departure_time": "20:30", "local_latest_arrival_time": "21:15"}'), 'invalid_input local_time_window',
  'a latest arrival after the setting''s end');
select is(pg_temp.t('{"local_departure_time": "06:00", "local_latest_arrival_time": "06:45"}'), 'ok', 'the setting''s start');
select pg_temp.set('trip.local_time_window', '{"start": "05:00", "end": "22:59"}');

-- 6. The latest arrival (to the campus: at least the drive, at most trip.max_promise_span, by 22:59; from it: none).
select is(pg_temp.t('{}', '{local_latest_arrival_time}'), 'invalid_input required', 'to the campus a latest arrival is required');
select is(pg_temp.t('{"local_latest_arrival_time": null}'), 'invalid_input required', 'and not null');
select is(pg_temp.t('{"local_latest_arrival_time": "12:5"}'), 'invalid_input hh_mm', 'a latest arrival in another form');
select is(pg_temp.t('{"local_latest_arrival_time": "12:21"}'), 'promise_impossible', 'a promise shorter than the 22 min drive');
select is(pg_temp.try(pg_temp.rep('{"local_latest_arrival_time": "12:10"}')) -> 'detail',
  '{"field": "repeat.local_latest_arrival_time", "minutes": 22, "earliest": "12:22"}'::jsonb,
  'promise_impossible names the drive and the earliest local time');
select is(pg_temp.t('{"local_latest_arrival_time": "12:22"}'), 'ok', 'the drive exactly');
select is(pg_temp.t('{"local_latest_arrival_time": "11:59"}'), 'promise_impossible', 'a promise before the departure');
select is(pg_temp.try(pg_temp.rep('{"local_departure_time": "22:00", "local_latest_arrival_time": "22:59"}'), true, 5400) -> 'detail',
  '{"field": "repeat.local_latest_arrival_time", "minutes": 90, "earliest": null}'::jsonb,
  'no earliest when the drive ends past 22:59: no promise is possible');
select is(pg_temp.try(pg_temp.rep('{"local_departure_time": "21:00", "local_latest_arrival_time": "21:30"}'), true, 5400) -> 'detail',
  '{"field": "repeat.local_latest_arrival_time", "minutes": 90, "earliest": "22:30"}'::jsonb,
  'and an earliest of 22:30 is named');
select pg_temp.set('trip.max_promise_span', '1');
select is(pg_temp.try(pg_temp.rep('{"local_departure_time": "12:00", "local_latest_arrival_time": "12:30"}'), true, 5400) -> 'detail',
  '{"field": "repeat.local_latest_arrival_time", "minutes": 90, "earliest": null}'::jsonb,
  'no earliest when the drive is longer than trip.max_promise_span (1 h here)');
select pg_temp.set('trip.max_promise_span', '3');
select is(pg_temp.t('{"local_latest_arrival_time": "15:00"}'), 'ok', 'a 3 h promise');
select is(pg_temp.t('{"local_latest_arrival_time": "15:01"}'), 'invalid_input max_promise_span', 'over 3 h');
select pg_temp.set('trip.max_promise_span', '9');
select is(pg_temp.t('{"local_latest_arrival_time": "16:00"}'), 'invalid_input max_promise_span',
  'a setting above 3 h still caps the promise at 3 h');
select pg_temp.set('trip.max_promise_span', '3');
select is(pg_temp.t('{"local_departure_time": "22:30", "local_latest_arrival_time": "22:59"}'), 'ok', 'a promise at 22:59');
select is(pg_temp.t('{"local_departure_time": "22:30", "local_latest_arrival_time": "23:00"}'),
  'invalid_input local_time_window', 'a promise at 23:00');
select is(pg_temp.t('{"local_latest_arrival_time": "12:45"}', '{}', false), 'invalid_input from_campus_has_no_promise',
  'from the campus, no latest arrival');
select is(pg_temp.t('{"local_latest_arrival_time": null}', '{}', false), 'ok', 'a null latest arrival from the campus is none');
select is(pg_temp.t('{}', '{local_latest_arrival_time}', false), 'ok', 'and a missing one');
select is(pg_temp.t('{"local_latest_arrival_time": "12:01"}', '{}', true, 0), 'ok',
  'a drive of 0 s is a minute: the promise is at least a minute after the departure');
select is(pg_temp.t('{"local_latest_arrival_time": "12:00"}', '{}', true, 0), 'promise_impossible',
  'and none at the departure itself');

-- 7. The dates (03 §4.2 step 7): today is Fri 11 Jun 2027 in Beirut, though it is still Thu 10 Jun in UTC.
select is(pg_temp.t('{}', '{starts_on}'), 'invalid_input required', 'no starts_on');
select is(pg_temp.t('{"starts_on": null}'), 'invalid_input required', 'a null starts_on');
select is(pg_temp.t('{"starts_on": "tomorrow"}'), 'invalid_input date', 'a starts_on that is not a date');
select is(pg_temp.t('{"starts_on": "2027-02-30"}'), 'invalid_input date', 'a day the month does not have');
select is(pg_temp.t('{"starts_on": 20270101}'), 'invalid_input date', 'a number');
select is(pg_temp.t('{"starts_on": "2027-1-04"}'), 'invalid_input date', 'a date in another form');
select is(pg_temp.t('{"starts_on": "2027-06-10", "ends_on": null}'), 'invalid_input not_before_today',
  'a series starting on the UTC date, yesterday in Beirut');
select is(pg_temp.t('{"starts_on": "2027-06-11", "ends_on": null}'), 'ok', 'a series starting today (Beirut)');
select is(pg_temp.field('{"starts_on": "2027-06-10"}'), 'repeat.starts_on', 'the starts_on field is named');
select is(pg_temp.t('{"ends_on": "2027-06-11"}'), 'invalid_input before_starts_on', 'an ends_on before starts_on');
select is(pg_temp.t('{"ends_on": "2027-06-12"}'), 'ok', 'an ends_on on starts_on');
select is(pg_temp.field('{"ends_on": "2027-06-11"}'), 'repeat.ends_on', 'the ends_on field is named');
select is(pg_temp.t('{"ends_on": "soon"}'), 'invalid_input date', 'an ends_on that is not a date');
select is(pg_temp.field('{"ends_on": "soon"}'), 'repeat.ends_on', 'and it is named');
select is(pg_temp.try(pg_temp.rep('{"ends_on": null}')) #>> '{ok,o_ends_on}', null, 'no ends_on: open-ended');
select is(pg_temp.t('{}', '{ends_on}'), 'ok', 'ends_on left out: open-ended');

-- 8. skip_holidays: a boolean, true when left out or null.
select is(pg_temp.t('{"skip_holidays": "yes"}'), 'invalid_input boolean', 'skip_holidays as text');
select is(pg_temp.t('{"skip_holidays": 1}'), 'invalid_input boolean', 'skip_holidays as a number');
select is(pg_temp.try(pg_temp.rep('{"skip_holidays": null}')) #>> '{ok,o_skip_holidays}', 'true', 'a null skip_holidays is the default');
select is(pg_temp.try(pg_temp.rep('{"skip_holidays": false}')) #>> '{ok,o_skip_holidays}', 'false', 'false is kept');

-- 9. The first refusal wins, in step 7's order: the shape, the weekdays, the departure, the latest arrival, the dates.
select is(pg_temp.t('{"weekdays": [9], "local_departure_time": "99:99", "starts_on": "x"}'), 'invalid_input weekdays',
  'the weekdays come before the times');
select is(pg_temp.t('{"local_departure_time": "99:99", "starts_on": "x"}'), 'invalid_input hh_mm',
  'the times before the dates');

select * from finish();
rollback;
