-- B34 part 1, the trip reminders (design 03 §3.20 "Reminders are scanned, not pre-scheduled", §6 trip-tick; BUILD-STEPS
-- B34 Done when (1)): private.job_enqueue_reminders(p_now), run by the minute tick private.job_trip_tick, emits
-- reminder.t60 and reminder.t15 to each confirmed passenger (at their pickup − 60 and − 15 min) and to the driver of a
-- trip with a confirmed booking (at departure − 60 and − 15 min), when that instant is in (p_now − 10 min, p_now].
-- Everything is driven by p_now. Fictitious people only (the .test personas); everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(39);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- The reminders a member has, by type (t60 before t15).
create function pg_temp.reminders(p_code text) returns text
language sql stable as $$
  select coalesce(string_agg(n.type, ',' order by n.type desc), '')
  from public.notifications as n where n.user_id = pg_temp.uid(p_code) and n.type like 'reminder.%'
$$;

create function pg_temp.epoch(p_at timestamptz) returns text
language sql immutable as $$
  select floor(extract(epoch from p_at))::bigint::text
$$;

-- T1 (U-DRV to CST tomorrow at 07:30 Beirut) and B1 (U-ACC's confirmed seat, picked up at its promised time).
create temp table k as
select t.departure_at as dep, s.promised_at as pk, t2.departure_at as dep2
from public.trips as t
join public.trip_stops as s on s.booking_id = 'a3300000-0000-4000-8000-000000000001'
cross join public.trips as t2
where t.id = 'a2800000-0000-4000-8000-000000000001' and t2.id = 'a2800000-0000-4000-8000-000000000002';

insert into public.push_tokens (user_id, token, platform, app_version)
values (pg_temp.uid('U-ACC'), 'ExponentPushToken[b34-u-acc]', 'android', '1.0.0'),
       (pg_temp.uid('U-DRV'), 'ExponentPushToken[b34-u-drv]', 'ios', '1.0.0');

-- 1. Jobs run as the owner, never from a client (03 §1.1).
select ok(not has_function_privilege('authenticated', 'private.job_enqueue_reminders(timestamp with time zone)', 'execute')
  and not has_function_privilege('anon', 'private.job_enqueue_reminders(timestamp with time zone)', 'execute')
  and not has_function_privilege('service_role', 'private.job_enqueue_reminders(timestamp with time zone)', 'execute'),
  'job_enqueue_reminders is executable by no client role');
select ok((select k.pk > k.dep from k), 'the fixture: B1''s pickup is after T1''s departure (to campus)');

-- 2. Nothing before its time: a tick one minute before the passenger's T−60.
select is(private.job_enqueue_reminders((select pk from k) - interval '61 minutes'), 0, 'a tick at pickup − 61 min emits nothing');

-- 3. The passenger's T−60, at pickup − 60 min. The driver's T−60 (departure − 60) passed 11 minutes earlier: too late, skipped.
select is(private.job_enqueue_reminders((select pk from k) - interval '60 minutes'), 1, 'at pickup − 60 min: one reminder');
select is(pg_temp.reminders('U-ACC'), 'reminder.t60', 'the passenger has reminder.t60');
select is((select n.dedupe_key from public.notifications as n where n.user_id = pg_temp.uid('U-ACC') and n.type = 'reminder.t60'),
  'reminder.t60:a3300000-0000-4000-8000-000000000001:' || pg_temp.epoch((select pk from k) - interval '60 minutes'),
  'keyed by the booking and the instant it was due (03 §3.20)');
select is((select row(n.ctx ->> 'trip_id', n.ctx ->> 'booking_id', n.ctx ->> 'campus_id' = (select c.id::text from public.campuses as c where c.code = 'CST'),
    n.ctx ->> 'direction', (n.ctx ->> 'pickup_at')::timestamptz = (select pk from k), (n.ctx ->> 'departure_at')::timestamptz = (select dep from k),
    n.ctx ->> 'driver_name', n.ctx ->> 'role')::text
  from public.notifications as n where n.user_id = pg_temp.uid('U-ACC') and n.type = 'reminder.t60'),
  '(a2800000-0000-4000-8000-000000000001,a3300000-0000-4000-8000-000000000001,t,to_campus,t,t,"Karim Haddad",passenger)',
  'its ctx: the trip, the booking, the campus and direction, the pickup and departure instants, the driver''s name, the role (03 §3.20 as built)');
select ok((select n.ctx ->> 'pickup_at' ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$' and n.ctx ->> 'departure_at' ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$'
  from public.notifications as n where n.user_id = pg_temp.uid('U-ACC') and n.type = 'reminder.t60'),
  'the instants are ISO strings in UTC, whatever the session''s time zone');
select is(pg_temp.reminders('U-DRV'), '', 'the driver''s T−60 passed more than 10 min ago: skipped, no late "in 60 min" push');
select is((select row(o.generic_key, o.priority, o.not_before = (select pk from k) - interval '60 minutes')::text
  from private.notification_outbox as o where o.recipient_id = pg_temp.uid('U-ACC') and o.event_type = 'reminder.t60'),
  '(push.reminder_60,high,t)', 'pushed with the generic key, high priority, due at the tick''s p_now');

-- 4. The same tick again changes nothing.
select is(private.job_enqueue_reminders((select pk from k) - interval '60 minutes'), 0, 'a second tick at the same instant emits nothing');
select is(pg_temp.reminders('U-ACC'), 'reminder.t60', 'and the passenger still has one');

-- 5. The driver's T−60, at departure − 60 min, for a trip with a confirmed booking; a tick 5 min later sends it no second time.
select is(private.job_enqueue_reminders((select dep from k) - interval '60 minutes'), 1, 'at departure − 60 min: the driver''s reminder');
select is((select row(n.dedupe_key, n.ctx ->> 'role', n.ctx ? 'booking_id', n.ctx ? 'driver_name')::text
  from public.notifications as n where n.user_id = pg_temp.uid('U-DRV') and n.type = 'reminder.t60'),
  '(reminder.t60:a2800000-0000-4000-8000-000000000001:' || pg_temp.epoch((select dep from k) - interval '60 minutes') || ',driver,f,f)',
  'keyed by the trip; its role is driver, with no booking and no name');
select is(private.job_enqueue_reminders((select dep from k) - interval '55 minutes'), 0, 'a tick 5 min later: nothing new');

-- 6. T−15: the driver's at departure − 15, the passenger's at pickup − 15 (the driver's then 11 min late, skipped).
select is(private.job_enqueue_reminders((select dep from k) - interval '15 minutes'), 1, 'at departure − 15 min: the driver''s T−15');
select is(private.job_enqueue_reminders((select pk from k) - interval '15 minutes'), 1, 'at pickup − 15 min: the passenger''s T−15');
select is(pg_temp.reminders('U-ACC') || ' / ' || pg_temp.reminders('U-DRV'), 'reminder.t60,reminder.t15 / reminder.t60,reminder.t15',
  'each has both reminders');
select is((select o.generic_key from private.notification_outbox as o where o.recipient_id = pg_temp.uid('U-ACC') and o.event_type = 'reminder.t15'),
  'push.reminder_15', 'T−15 pushes with its own generic key');

-- 7. An edited pickup time gives a new key, so the reminder follows the edit (03 §3.20).
update public.trip_stops set promised_at = promised_at + interval '5 minutes' where booking_id = 'a3300000-0000-4000-8000-000000000001';
select is(private.job_enqueue_reminders((select pk from k) + interval '5 minutes' - interval '15 minutes'), 1,
  'after the pickup moved 5 min later, its new T−15 is sent');
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-ACC') and n.type = 'reminder.t15'), 2,
  'the passenger has the reminder of each time');

-- 8. From the campus, the pickup is the trip's departure (03 BK rules: everyone boards at the campus).
create temp table promise as select t.latest_arrival_at from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001';
update public.trips set direction = 'from_campus', latest_arrival_at = null where id = 'a2800000-0000-4000-8000-000000000001';
select is(private.job_enqueue_reminders((select dep from k) - interval '60 minutes'), 1,
  'from the campus, the passenger''s T−60 is at departure − 60 min (the driver''s was sent already)');
select is((select row(n.ctx ->> 'direction', (n.ctx ->> 'pickup_at')::timestamptz = (select dep from k))::text from public.notifications as n
  where n.dedupe_key = 'reminder.t60:a3300000-0000-4000-8000-000000000001:' || pg_temp.epoch((select dep from k) - interval '60 minutes')),
  '(from_campus,t)', 'its pickup instant is the departure');
update public.trips set direction = 'to_campus', latest_arrival_at = (select p.latest_arrival_at from promise as p)
where id = 'a2800000-0000-4000-8000-000000000001';

-- 9. A cancelled seat, and a trip with no confirmed booking, get nothing.
select is(pg_temp.reminders('U-CXL'), '', 'U-CXL''s cancelled seat on T1 got no reminder');
select is(private.job_enqueue_reminders((select dep2 from k) - interval '60 minutes'), 0,
  'T2, whose one booking the driver cancelled: no reminder for its driver');

-- 9b. The window's lower edge, a missing pickup stop, and the trip's states (round 1 of the lane review).
-- The pickup moves 1 min later (P = pk + 6 min), so its T−15 is due at P − 15.
update public.trip_stops set promised_at = promised_at + interval '1 minute' where booking_id = 'a3300000-0000-4000-8000-000000000001';
select is(private.job_enqueue_reminders((select pk from k) + interval '6 minutes' - interval '15 minutes' - interval '1 second'), 0,
  'one second before its T−15: nothing');
select is(private.job_enqueue_reminders((select pk from k) + interval '6 minutes' - interval '15 minutes' + interval '10 minutes'), 0,
  'exactly 10 min after it was due: too late, skipped (the window is open at its lower edge)');
select is(private.job_enqueue_reminders((select pk from k) + interval '6 minutes' - interval '15 minutes' + interval '9 minutes 59 seconds'), 1,
  '9 min 59 s after it was due: sent');
-- A booking to the campus whose pickup stop is gone has no pickup time: no reminder, rather than one at the departure.
create temp table stop as select b.pickup_stop_id as id from public.bookings as b where b.id = 'a3300000-0000-4000-8000-000000000001';
update public.bookings set pickup_stop_id = null where id = 'a3300000-0000-4000-8000-000000000001';
select is(private.job_enqueue_reminders((select dep from k) - interval '15 minutes'), 0,
  'to the campus with no pickup stop: no reminder keyed to the departure');
update public.bookings set pickup_stop_id = (select s.id from stop as s) where id = 'a3300000-0000-4000-8000-000000000001';
-- Boarding: the driver is still reminded (their sent T−15 is removed to send it again).
update public.trips set status = 'boarding' where id = 'a2800000-0000-4000-8000-000000000001';
delete from public.notifications where user_id = pg_temp.uid('U-DRV') and type = 'reminder.t15';
select is(private.job_enqueue_reminders((select dep from k) - interval '15 minutes'), 1, 'a boarding trip: the driver''s T−15 is sent');
-- In progress: a passenger still waiting is reminded, the driver (already driving) is not.
update public.trips set status = 'in_progress' where id = 'a2800000-0000-4000-8000-000000000001';
delete from public.notifications where type = 'reminder.t15'
  and user_id in (pg_temp.uid('U-DRV'), pg_temp.uid('U-ACC'));
select is(private.job_enqueue_reminders((select dep from k) - interval '15 minutes'), 0, 'a trip in progress: no driver reminder');
select is(private.job_enqueue_reminders((select pk from k) + interval '6 minutes' - interval '15 minutes'), 1,
  'a trip in progress: the waiting passenger''s T−15 is sent');
update public.trip_stops set promised_at = promised_at - interval '1 minute' where booking_id = 'a3300000-0000-4000-8000-000000000001';

-- 10. The minute tick runs it (03 §6): one job_runs row, its rows counted, no error. The pickup moves 30 min later.
update public.trip_stops set promised_at = promised_at + interval '30 minutes' where booking_id = 'a3300000-0000-4000-8000-000000000001';
lock table private.job_runs in share mode;
create temporary table runs_before on commit drop as select coalesce(max(r.id), 0) as id from private.job_runs as r;
-- (RQ1, U-REQ's request on T1, expires by departure − 15 min, so this tick may expire it too: its rows are not pinned.)
select ok(private.job_trip_tick((select pk from k) + interval '35 minutes' - interval '60 minutes') >= 1,
  'job_trip_tick at the moved pickup''s T−60 runs the reminders');
select is((select count(*)::int from public.notifications as n where n.dedupe_key = 'reminder.t60:a3300000-0000-4000-8000-000000000001:'
  || pg_temp.epoch((select pk from k) + interval '35 minutes' - interval '60 minutes')), 1, 'and the passenger has that reminder');
select is((select row(j.rows >= 1, j.error)::text from private.job_runs as j where j.job = 'trip-tick' and j.id > (select b.id from runs_before as b)),
  '(t,)', 'one job_runs row, its rows counted, no error');

-- 11. A cancelled seat gets no reminder: B1 cancelled, then its pickup moved again, nothing is due for it.
update public.bookings set status = 'cancelled_by_passenger', cancelled_at = now()
where id = 'a3300000-0000-4000-8000-000000000001';
update public.trip_stops set promised_at = promised_at + interval '30 minutes' where booking_id = 'a3300000-0000-4000-8000-000000000001';
select is(private.job_enqueue_reminders((select pk from k) + interval '65 minutes' - interval '60 minutes'), 0,
  'once B1 is cancelled, its new pickup time brings no reminder');

-- 12a. The tick keeps B38's sub-steps around the reminders, in 03 §6's order (rebuilt on B38's body, not B31's).
select ok(pg_catalog.pg_get_functiondef('private.job_trip_tick(timestamptz)'::regprocedure)
  ~ 'job_advance_trips.*job_expire_requests.*job_enqueue_reminders.*job_close_contest_windows.*job_complete_trips',
  'the tick runs advance, expire, reminders, contest windows and completion, in that order');

-- 12. A failing reminder step is recorded by name and does not stop the tick (each sub-step in its own block).
create or replace function private.job_enqueue_reminders(p_now timestamptz) returns integer
language plpgsql as $$
begin
  raise exception using errcode = 'XX001', message = 'planted failure';
end;
$$;
select ok(private.job_trip_tick((select pk from k)) is not null, 'the tick still ends');
select is((select j.error from private.job_runs as j where j.job = 'trip-tick' and j.id > (select b.id from runs_before as b)
  order by j.id desc limit 1), 'enqueue_reminders: XX001', 'its error names the sub-step and the SQLSTATE only');

select * from finish();
rollback;
