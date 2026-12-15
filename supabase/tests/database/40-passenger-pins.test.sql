-- B32 part 1 (design 03 §3.3 PR-1, PR-3, PR-4, §4.4's create/cancel row, DL-11, DL-18; 02 §6.4.1, §7.1; 08 §9.1,
-- §14.2): a passenger posts a request pin for one campus, one direction and one needed time, reads its own pins and
-- removes one; the minute tick expires a pin 15 min before its time. Drivers see pins only through
-- search_passenger_requests (part 2), so here only the owner reads a pin. Fictitious people and public corners only;
-- everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(62);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

create function pg_temp.campus(p_code text) returns uuid
language sql stable as $$
  select c.id from public.campuses as c where c.code = p_code
$$;

-- The Beirut date p_days from today (03 §1.5).
create function pg_temp.day(p_days int) returns date
language sql stable as $$
  select (now() at time zone 'Asia/Beirut')::date + p_days
$$;

-- Runs a statement as a persona: {"ok": result}, or {state, message, detail}. Always rolled back.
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
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
      v := jsonb_build_object('state', v_state, 'message', v_message,
        'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb else to_jsonb(nullif(v_detail, '')) end);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- Runs a statement as a persona and keeps what it did (no rollback); the session goes back to postgres.
create function pg_temp.run(p_code text, p_sql text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
begin
  perform tests.authenticate_as(p_code);
  execute p_sql into v;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- 'ok', or the error's message, then its field or limit or rule when it names one.
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok'
    else concat_ws(' ', p ->> 'message', p #>> '{detail,field}', p #>> '{detail,rule}', p #>> '{detail,limit}') end
$$;

-- The call of create_passenger_request with every argument named; a null leaves the default.
create function pg_temp.post_sql(p_direction text default 'to_campus', p_campus text default 'CST',
  p_lat double precision default 33.9235, p_lng double precision default 35.5951,
  p_label text default 'Jal el Dib roundabout', p_days int default 2, p_time text default '08:00',
  p_note text default null, p_key uuid default null) returns text
language sql stable as $$
  select format($s$select public.create_passenger_request(p_direction => %L, p_campus_id => %L, p_pin_lat => %s,
    p_pin_lng => %s, p_pin_label => %L, p_local_date => %L::date, p_local_time => %L::time, p_note => %L,
    p_client_request_id => %L::uuid)$s$,
    p_direction, coalesce(pg_temp.campus(p_campus), '00000000-0000-4000-8000-000000000000'::uuid),
    coalesce(p_lat::text, 'null'), coalesce(p_lng::text, 'null'), p_label, pg_temp.day(p_days), p_time, p_note, p_key)
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- The schema: the table, its enums, RLS on, the owner's policy, no client write.
select has_table('public', 'passenger_requests', 'passenger_requests exists (02 §6.4.1)');
select enum_has_labels('public', 'passenger_request_status', array['open', 'matched', 'cancelled', 'expired'],
  'passenger_request_status has 03 §3.3''s four states');
select enum_has_labels('public', 'time_kind', array['arrive_by', 'depart_at'], 'time_kind has its two labels');
select is((select relrowsecurity from pg_class where oid = 'public.passenger_requests'::regclass), true,
  'RLS is on (02 DM-1)');
select is((select count(*)::int from information_schema.role_table_grants
           where table_schema = 'public' and table_name = 'passenger_requests' and grantee in ('authenticated', 'anon')
             and privilege_type in ('INSERT', 'UPDATE', 'DELETE')), 0, 'no client writes a pin directly');

-- ---------------------------------------------------------------------------------------------------------------
-- create_passenger_request: the happy path. U-PIN posts a pin to CST, arrive by 08:00 in two days.
create temp table posted on commit drop as
  select pg_temp.run('U-PIN', pg_temp.post_sql(p_note => '  Near the  bakery ', p_key => 'b3200000-0000-4000-8000-0000000000a1')) as r;
grant select on posted to public;
select ok((select r ? 'passenger_request_id' and r ? 'expires_at' from posted), 'it returns the pin''s id and expiry');
select is((select p.status::text from public.passenger_requests as p
           where p.id = (select (r ->> 'passenger_request_id')::uuid from posted)), 'open', 'the pin is open (PR-1)');
select is((select (p.campus_id = pg_temp.campus('CST') and p.direction = 'to_campus' and p.time_kind = 'arrive_by'
                   and p.passenger_id = pg_temp.uid('U-PIN'))
           from public.passenger_requests as p where p.id = (select (r ->> 'passenger_request_id')::uuid from posted)),
  true, 'one campus, one direction, arrive_by to a campus, the caller its owner (DL-18)');
select is((select p.needed_at from public.passenger_requests as p
           where p.id = (select (r ->> 'passenger_request_id')::uuid from posted)),
  (pg_temp.day(2) + time '08:00') at time zone 'Asia/Beirut', 'needed_at is the Beirut wall clock (03 §1.5)');
select is((select p.expires_at from public.passenger_requests as p
           where p.id = (select (r ->> 'passenger_request_id')::uuid from posted)),
  (pg_temp.day(2) + time '07:45') at time zone 'Asia/Beirut', 'it expires 15 min before its time (DL-11)');
select is((select p.note from public.passenger_requests as p
           where p.id = (select (r ->> 'passenger_request_id')::uuid from posted)),
  'Near the  bakery', 'the note is trimmed as a multi-line text (08 §15.2)');
select is((select st_astext(p.pin::geometry) from public.passenger_requests as p
           where p.id = (select (r ->> 'passenger_request_id')::uuid from posted)),
  'POINT(35.5951 33.9235)', 'the pin is kept as given, rounded to 5 decimals');
select is(pg_temp.run('U-PIN', pg_temp.post_sql(p_note => '  Near the  bakery ', p_key => 'b3200000-0000-4000-8000-0000000000a1')),
  (select r from posted), 'the same client request id returns the same answer (idempotent)');
select is((select count(*)::int from public.passenger_requests where passenger_id = pg_temp.uid('U-PIN')), 2,
  'and makes no second pin (R2, its fixture pin, and this one)');

-- From a campus: depart_at.
select is((pg_temp.call('U-PIN', pg_temp.post_sql(p_direction => 'from_campus', p_time => '17:30')) #>> '{ok,passenger_request_id}') is not null,
  true, 'a from-campus pin is accepted');

-- ---------------------------------------------------------------------------------------------------------------
-- create_passenger_request: the refusals, in order (the first failure wins).
select is(pg_temp.out(pg_temp.call('U-NEW', pg_temp.post_sql())), 'account_inactive', 'not onboarded: account_inactive');
select is(pg_temp.out(pg_temp.call('U-SUS', pg_temp.post_sql())), 'account_inactive', 'suspended: account_inactive');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_campus => 'NOPE'))), 'not_found campus_id',
  'a missing campus is not_found (campus)');
update public.campuses set active = false where code = 'CLN';
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_campus => 'CLN', p_lat => 34.30, p_lng => 35.80))),
  'not_found campus_id', 'an inactive campus is refused (02 §6.1 active rule)');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_direction => 'sideways'))), 'invalid_input direction one_of',
  'a direction outside the two');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_lat => null))), 'invalid_input pin lat_lng',
  'a pin without numbers');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_lat => 33.8660, p_lng => 35.5640))),
  'pin_out_of_area pin too_close', 'a pin under 1 km from the campus (04 E11)');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_lat => 48.85, p_lng => 2.35))),
  'pin_out_of_area pin outside_lebanon', 'a pin outside Lebanon');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_label => '   '))), 'invalid_input pin_label required',
  'a blank label');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_label => repeat('a', 81)))),
  'invalid_input pin_label max_length', 'a label over 80');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_note => repeat('n', 201)))),
  'invalid_input note max_length', 'a note over 200');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_time => '04:30'))),
  'invalid_input local_time local_time_window', 'a time outside the local window (DL-6)');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_days => -2))), 'horizon_exceeded local_date past',
  'a day in the past');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_days => 60))), 'horizon_exceeded local_date horizon',
  'a day past the publish horizon');
-- A needed time 10 minutes ahead would be born expired (its expiry is 15 min before it): too_late. Only when that
-- minute is today and inside the local window; at night the case cannot be built, and is skipped, not passed.
select case when ((now() + interval '10 minutes') at time zone 'Asia/Beirut')::time between '05:00' and '22:59'
         and ((now() + interval '10 minutes') at time zone 'Asia/Beirut')::date = (now() at time zone 'Asia/Beirut')::date
  then is(pg_temp.call('U-UNR', format($s$select public.create_passenger_request(p_direction => 'to_campus',
      p_campus_id => %L, p_pin_lat => 33.9235, p_pin_lng => 35.5951, p_pin_label => 'Jal el Dib roundabout',
      p_local_date => %L::date, p_local_time => %L::time)$s$, pg_temp.campus('CST'),
      ((now() + interval '10 minutes') at time zone 'Asia/Beirut')::date,
      to_char((now() + interval '10 minutes') at time zone 'Asia/Beirut', 'HH24:MI'))) ->> 'message',
    'too_late', 'a pin needed within 15 minutes is too_late (DL-11)')
  else skip('no minute 10 min ahead is inside today''s local window', 1) end;
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_time => '22:59:59.9'))), 'ok',
  'the minute counts, not the seconds: 22:59:59.9 is 22:59');

-- DL-18: a live seat for the same need (same direction, same Beirut date, time within ±30 min, any campus).
-- U-ACC holds a confirmed seat on T1, to CST tomorrow, promised 07:55.
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_days => 1, p_time => '08:20'))), 'booking_conflict',
  'a seat to a campus that day within 30 min of the need is a conflict');
select is(pg_temp.call('U-ACC', pg_temp.post_sql(p_days => 1, p_time => '08:20')) #>> '{detail,trip_id}',
  'a2800000-0000-4000-8000-000000000001', 'and names the seat''s trip, the caller''s own');
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_campus => 'CSM', p_lat => 33.9235, p_lng => 35.5951,
    p_days => 1, p_time => '07:30'))), 'booking_conflict', 'at any campus (DL-18)');
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_days => 1, p_time => '08:26'))), 'ok',
  'more than 30 min after the promise is another need');
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_direction => 'from_campus', p_days => 1, p_time => '08:00'))),
  'ok', 'the other direction is another need');
select is(pg_temp.out(pg_temp.call('U-CXL', pg_temp.post_sql(p_days => 1, p_time => '08:00'))), 'ok',
  'a cancelled seat holds nothing');
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_days => 1, p_time => '08:25'))), 'booking_conflict',
  'exactly 30 min after the promise is still the same need (the bound is inclusive)');
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_days => 2, p_time => '07:55'))), 'ok',
  'the same time on another Beirut date is another need');
-- From a campus the seat's departure counts: U-ACC also holds a seat on U-DRV's trip leaving CST tomorrow at 17:30.
insert into public.trips (occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at,
  planned_arrival_at, window_end_at, seats_total)
values (pg_temp.day(1), pg_temp.uid('U-DRV'), pg_temp.campus('CST'), 'from_campus', 'SRID=4326;POINT(35.6267 33.9817)',
  'Kaslik', (pg_temp.day(1) + time '17:30') at time zone 'Asia/Beirut', (pg_temp.day(1) + time '17:55') at time zone 'Asia/Beirut',
  (pg_temp.day(1) + time '18:30') at time zone 'Asia/Beirut', 3);
insert into public.bookings (trip_id, passenger_id, driver_id, status, pickup_label, window_start_at, window_end_at,
  edit_seq_seen)
select t.id, pg_temp.uid('U-ACC'), t.driver_id, 'confirmed', 'Jal el Dib roundabout', t.departure_at, t.window_end_at, 1
from public.trips as t where t.direction = 'from_campus' and t.occurrence_date = pg_temp.day(1)
  and t.driver_id = pg_temp.uid('U-DRV');
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_direction => 'from_campus', p_days => 1, p_time => '17:55'))),
  'booking_conflict', 'from a campus, a seat leaving within 30 min of the need is a conflict (its departure, not its arrival)');
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_direction => 'from_campus', p_days => 1, p_time => '18:05'))),
  'ok', 'and 35 min after its departure is another need, though the seat''s drive ends at 17:55');

-- The caps: 5 open (pin.max_open_per_passenger), then 10 created a day (pin.max_created_per_day).
do $$
begin
  for i in 1..4 loop
    perform pg_temp.run('U-UNR', pg_temp.post_sql(p_days => 1 + i));
  end loop;
end;
$$;
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_days => 6))), 'ok', 'the fifth open pin is allowed');
select pg_temp.run('U-UNR', pg_temp.post_sql(p_days => 6));
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_days => 6, p_time => '09:00'))), 'rate_limited pin.max_open_per_passenger',
  'the sixth open pin is refused, naming the setting (08 §9.1)');
select pg_temp.run('U-UNR', format('select public.cancel_passenger_request(%L)',
  (select id from public.passenger_requests where passenger_id = pg_temp.uid('U-UNR') and status = 'open'
   order by created_at limit 1)));
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.post_sql(p_days => 6, p_time => '09:00'))), 'ok',
  'a removed pin frees its slot: only open pins count');
update public.app_settings set value = '3' where key = 'pin.max_created_per_day';
select is(pg_temp.out(pg_temp.call('U-PAST', pg_temp.post_sql(p_days => 2))), 'ok', 'the daily cap counts creations');
select pg_temp.run('U-PAST', pg_temp.post_sql(p_days => 2));
select pg_temp.run('U-PAST', pg_temp.post_sql(p_days => 3));
select pg_temp.run('U-PAST', format('select public.cancel_passenger_request(%L)',
  (select id from public.passenger_requests where passenger_id = pg_temp.uid('U-PAST') order by created_at limit 1)));
select pg_temp.run('U-PAST', pg_temp.post_sql(p_days => 4));
select is(pg_temp.call('U-PAST', pg_temp.post_sql(p_days => 5)) ->> 'message', 'rate_limited',
  'past pin.max_created_per_day a Beirut day, even with pins removed (08 §14.2)');

-- ---------------------------------------------------------------------------------------------------------------
-- Reads: only the owner reads its pins, directly or through the two RPCs.
select pg_temp.run('U-PIN', pg_temp.post_sql(p_days => 3, p_time => '08:30'));
select is((pg_temp.call('U-PIN', 'select to_jsonb(count(*)) from public.passenger_requests') ->> 'ok')::int, 3,
  'the owner reads its own pins (02 §6.4.1)');
select is((pg_temp.call('U-DRV', 'select to_jsonb(count(*)) from public.passenger_requests') ->> 'ok')::int, 0,
  'a driver reads no pin directly (08 V-3: only through search_passenger_requests)');
select is(jsonb_array_length(pg_temp.call('U-PIN', 'select public.list_my_passenger_requests()') -> 'ok'), 3,
  'list_my_passenger_requests lists the owner''s open pins');
select ok((pg_temp.call('U-PIN', 'select public.list_my_passenger_requests()') #> '{ok,0}') ?& array['id', 'campus', 'direction',
  'pin', 'pin_label', 'local_date', 'local_time', 'time_kind', 'needed_at', 'note', 'status', 'expires_at'],
  'each with the fields the Sent card needs (05 M13)');
select is(pg_temp.out(pg_temp.call('U-DRV', format('select public.get_passenger_request(%L)',
    (select (r ->> 'passenger_request_id')::uuid from posted)))), 'not_found passenger_request_id',
  'get_passenger_request is not_found to anyone but the owner (never reveals the pin)');

-- ---------------------------------------------------------------------------------------------------------------
-- cancel_passenger_request (PR-3) and the expiry (PR-4).
select is(pg_temp.out(pg_temp.call('U-DRV', format('select public.cancel_passenger_request(%L)',
    (select (r ->> 'passenger_request_id')::uuid from posted)))), 'not_found passenger_request_id',
  'only the owner removes a pin');
select pg_temp.run('U-PIN', format('select public.cancel_passenger_request(%L)',
  (select (r ->> 'passenger_request_id')::uuid from posted)));
select is((select p.status::text from public.passenger_requests as p
           where p.id = (select (r ->> 'passenger_request_id')::uuid from posted)), 'cancelled', 'Remove my request cancels it');
select is(pg_temp.out(pg_temp.call('U-PIN', format('select public.cancel_passenger_request(%L)',
    (select (r ->> 'passenger_request_id')::uuid from posted)))), 'invalid_state', 'a closed pin cannot be removed again');

-- An open pin whose expiry has passed but that the tick has not reached yet is no longer listed.
select is((select count(*)::int from jsonb_array_elements(pg_temp.call('U-INV', 'select public.list_my_passenger_requests()') -> 'ok')),
  1, 'R1 is listed while open and ahead of its expiry');
update public.passenger_requests set expires_at = now() - interval '1 minute', needed_at = needed_at
where id = 'a3200000-0000-4000-8000-000000000001';
select is((select count(*)::int from jsonb_array_elements(pg_temp.call('U-INV', 'select public.list_my_passenger_requests()') -> 'ok')),
  0, 'and not once its expiry has passed, before the tick');
select private.job_expire_requests((pg_temp.day(3) + time '08:14') at time zone 'Asia/Beirut');
select is((select count(*)::int from public.passenger_requests
           where passenger_id = pg_temp.uid('U-PIN') and local_date = pg_temp.day(3) and status = 'expired'), 0,
  'not a minute before its expiry');
select private.job_expire_requests((pg_temp.day(3) + time '08:15') at time zone 'Asia/Beirut');
select is((select count(*)::int from public.passenger_requests
           where passenger_id = pg_temp.uid('U-PIN') and local_date = pg_temp.day(3) and status = 'expired'), 1,
  'the minute tick expires an open pin at its expires_at (PR-4)');
select is((select count(*)::int from public.passenger_requests
           where passenger_id = pg_temp.uid('U-PIN') and status = 'cancelled'), 1, 'a cancelled pin stays cancelled');
-- Closed pins past their expiry stay as they are: a cancelled one, and a matched one (its booking B1's).
select pg_temp.run('U-PIN', pg_temp.post_sql(p_days => 3, p_time => '09:30'));
select pg_temp.run('U-PIN', format('select public.cancel_passenger_request(%L)',
  (select id from public.passenger_requests where passenger_id = pg_temp.uid('U-PIN') and local_time = '09:30')));
update public.passenger_requests set status = 'matched', matched_booking_id = 'a3300000-0000-4000-8000-000000000001'
where id = 'a3200000-0000-4000-8000-000000000002';
select private.job_expire_requests((pg_temp.day(3) + time '09:20') at time zone 'Asia/Beirut');
select is((select status::text from public.passenger_requests
           where passenger_id = pg_temp.uid('U-PIN') and local_time = '09:30'), 'cancelled',
  'the job leaves a cancelled pin past its expiry cancelled (PR-4 is open → expired only)');
select is((select status::text from public.passenger_requests where id = 'a3200000-0000-4000-8000-000000000002'),
  'matched', 'and a matched one matched');
update public.passenger_requests set status = 'open', matched_booking_id = null
where id = 'a3200000-0000-4000-8000-000000000002';

-- Last, since a trip never goes back to scheduled: T1 boards and U-ACC's seat with it.
update public.trips set status = 'boarding' where id = 'a2800000-0000-4000-8000-000000000001';
update public.bookings set status = 'boarded' where id = 'a3300000-0000-4000-8000-000000000001';
select is(pg_temp.out(pg_temp.call('U-ACC', pg_temp.post_sql(p_days => 1, p_time => '08:00'))), 'booking_conflict',
  'a boarded seat on a boarding trip still holds the need');

select * from finish();
rollback;
