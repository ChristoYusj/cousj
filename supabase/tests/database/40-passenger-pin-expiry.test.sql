-- B32 part 1c (design 03 §3.3 PR-4, §6 trip-tick, DL-11; 02 §6.4.1, §7.1): the minute tick expires an open request
-- pin at its expires_at, and no one is told (03 §3.20 has no pin event); get_my_recent_campuses counts the campus of
-- each pin the caller posted, in any status. Everything is driven by p_now. Fictitious people and public corners
-- only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(22);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- The Beirut wall clock p_day days from today at p_time, as an instant (03 §1.5).
create function pg_temp.at(p_day int, p_time time) returns timestamptz
language sql stable as $$
  select ((now() at time zone 'Asia/Beirut')::date + p_day + p_time) at time zone 'Asia/Beirut'
$$;

-- A pin of p_code to p_campus, arrive by p_time on day p_day, open until 15 min before (DL-11), inserted as the
-- table owner with its status and creation. A matched pin is B1's (U-ACC's seat on T1). Returns its id.
create function pg_temp.pin(p_code text, p_campus text, p_day int, p_time time, p_status text default 'open',
  p_created timestamptz default now()) returns uuid
language sql as $$
  insert into public.passenger_requests (passenger_id, campus_id, direction, pin, pin_label, time_kind, local_date,
    local_time, needed_at, expires_at, status, matched_booking_id, created_at)
  select pg_temp.uid(p_code), c.id, 'to_campus', 'SRID=4326;POINT(35.5951 33.9235)', 'Jal el Dib roundabout',
    'arrive_by', (now() at time zone 'Asia/Beirut')::date + p_day, p_time, pg_temp.at(p_day, p_time),
    pg_temp.at(p_day, p_time) - interval '15 minutes', p_status::public.passenger_request_status,
    case when p_status = 'matched' then 'a3300000-0000-4000-8000-000000000001'::uuid end, p_created
  from public.campuses as c where c.code = p_campus
  returning id
$$;

create function pg_temp.st(p_id uuid) returns text
language sql stable as $$
  select p.status::text from public.passenger_requests as p where p.id = p_id
$$;

-- What a persona's get_my_recent_campuses returns (the call rolled back), as campus codes in order.
create function pg_temp.recent(p_code text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_message text;
begin
  begin
    perform tests.authenticate_as(p_code);
    v := public.get_my_recent_campuses();
    raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_message = pg_exception_detail;
      v := v_message::jsonb;
    when others then
      get stacked diagnostics v_message = message_text;
      v := to_jsonb(v_message);
  end;
  return v;
end;
$$;
create function pg_temp.codes(p_code text) returns text
language sql as $$
  select coalesce(string_agg(c.code, ',' order by r.ord), '')
  from jsonb_array_elements(pg_temp.recent(p_code)) with ordinality as r (x, ord)
  join public.campuses as c on c.id = (r.x ->> 'campus_id')::uuid
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 1. get_my_recent_campuses' pin branch (02 §7.1: "my passenger_requests"). The fixtures' R2 is U-PIN's pin to CST.
select is(pg_temp.codes('U-PIN'), 'CST', 'U-PIN: CST, the campus of its pin R2');
select is((select (r.x ->> 'last_chosen_at')::timestamptz from jsonb_array_elements(pg_temp.recent('U-PIN')) as r (x)),
  (select p.created_at from public.passenger_requests as p where p.id = 'a3200000-0000-4000-8000-000000000002'),
  'the date last chosen is the pin''s creation');
select pg_temp.pin('U-PIN', 'CSM', 4, '08:00', 'open', now() + interval '5 seconds');
select is(pg_temp.codes('U-PIN'), 'CSM,CST', 'a newer pin comes first');
select pg_temp.pin('U-PIN', 'CLN', 4, '09:00', 'cancelled', now() + interval '6 seconds');
select pg_temp.pin('U-PIN', 'CSH', -1, '09:00', 'expired', now() + interval '7 seconds');
select is(pg_temp.codes('U-PIN'), 'CSH,CLN,CSM', 'a pin in any status counts, cancelled or expired too; at most three');
select pg_temp.pin('U-PIN', 'FXTC', 4, '10:00', 'open', now() + interval '8 seconds');
select is(pg_temp.codes('U-PIN'), 'CSH,CLN,CSM', 'a pin to a closed campus (FXTC) is left out');
select is(pg_temp.codes('U-UNR'), '', 'another member''s pins are never the caller''s choices');
select pg_temp.pin('U-REQ', 'CST', 4, '08:00', 'open', now() + interval '9 seconds');
select is(pg_temp.codes('U-REQ'), 'CST', 'a campus counts once, with a request and a pin');
select is((select (r.x ->> 'last_chosen_at')::timestamptz from jsonb_array_elements(pg_temp.recent('U-REQ')) as r (x)),
  now() + interval '9 seconds', 'at its latest choice, the pin''s');

-- ---------------------------------------------------------------------------------------------------------------
-- 2. PR-4: open → expired at expires_at, by p_now. A1 is U-PIN's pin to CST yesterday at 08:00, so its expiry
-- (07:45) is in the real past; nothing in the fixtures is due as early.
create temp table a as select pg_temp.pin('U-PIN', 'CST', -1, '08:00') as id;
create temp table told as select
  (select count(*) from public.notifications as n where n.user_id = pg_temp.uid('U-PIN')) as notes,
  (select count(*) from private.notification_outbox as o where o.recipient_id = pg_temp.uid('U-PIN')) as pushes;
select is(private.job_expire_requests(pg_temp.at(-1, '07:44')), 0, 'a run a minute before A1''s expiry expires nothing');
select is(pg_temp.st((select id from a)), 'open', 'A1 is still open: the job reads p_now, not now()');
select is(private.job_expire_requests(pg_temp.at(-1, '07:45')), 1, 'a run at A1''s expires_at expires it (expires_at <= p_now)');
select is(pg_temp.st((select id from a)), 'expired', 'A1 is expired (PR-4)');
select is((select p.matched_booking_id is null and p.needed_at = pg_temp.at(-1, '08:00') from public.passenger_requests as p
  where p.id = (select id from a)), true, 'only its status changes');
select is(
  (select count(*) from public.notifications as n where n.user_id = pg_temp.uid('U-PIN')) - (select notes from told)
  + (select count(*) from private.notification_outbox as o where o.recipient_id = pg_temp.uid('U-PIN')) - (select pushes from told),
  0::bigint, 'and no one is told: no inbox row, no push (03 §3.20 has no pin event)');
select is(private.job_expire_requests(pg_temp.at(-1, '07:45')), 0, 'a second run at the same instant expires nothing');

-- 3. Only open pins: a cancelled and a matched pin past their expiry stay as they are; A1 stays expired.
create temp table closed_ as select pg_temp.pin('U-PIN', 'CST', -1, '08:30', 'cancelled') as cxl,
  pg_temp.pin('U-INV', 'CST', -1, '08:30', 'matched') as matched;
select is(private.job_expire_requests(pg_temp.at(-1, '09:00')), 0, 'a run past closed pins'' expiry expires nothing');
select is(pg_temp.st((select cxl from closed_)) || ' ' || pg_temp.st((select matched from closed_)) || ' '
  || pg_temp.st((select id from a)), 'cancelled matched expired', 'cancelled, matched and expired pins are untouched');

-- 4. One run expires both kinds: a pending request (RQ-5) and an open pin (PR-4) due at the same instant.
create temp table both_ as select pg_temp.pin('U-BLK', 'CST', -1, '10:15') as pin;
insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, pickup_label, status, expires_at)
values ('request', 'a2800000-0000-4000-8000-000000000002', pg_temp.uid('U-UNR'), pg_temp.uid('U-DRV'),
  'Jounieh highway exit', 'pending', pg_temp.at(-1, '10:00'));
select is(private.job_expire_requests(pg_temp.at(-1, '10:00')), 2, 'one run expires the request and the pin, counting both');
select is(pg_temp.st((select pin from both_)) || ' ' || (select r.status::text from public.ride_requests as r
  where r.passenger_id = pg_temp.uid('U-UNR') and r.expires_at = pg_temp.at(-1, '10:00')), 'expired expired',
  'both are expired');

-- 5. The minute tick runs it (03 §6 trip-tick): R1, R2 and R3 expire at tomorrow's 07:45, not before.
select private.job_trip_tick(pg_temp.at(1, '07:44'));
select is((select count(*)::int from public.passenger_requests as p where p.id in ('a3200000-0000-4000-8000-000000000001',
  'a3200000-0000-4000-8000-000000000002', 'a3200000-0000-4000-8000-000000000003') and p.status = 'open'), 3,
  'R1, R2 and R3 are open a minute before their expiry');
select private.job_trip_tick(pg_temp.at(1, '07:45'));
select is((select count(*)::int from public.passenger_requests as p where p.id in ('a3200000-0000-4000-8000-000000000001',
  'a3200000-0000-4000-8000-000000000002', 'a3200000-0000-4000-8000-000000000003') and p.status = 'expired'), 3,
  'the tick at 07:45 expires R1, R2 and R3 (DL-11: 15 min before 08:00)');
select is(pg_temp.codes('U-INV'), 'CST', 'an expired pin still counts as a campus chosen');

select * from finish();
rollback;
