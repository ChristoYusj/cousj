-- B39 part 1, blocks (design 02 DM-7, §5.3, §6.5.1, §6.7.1; 03 §1.4, §1.8, §3.4 RQ-6, §3.5 BK-11, §3.17, §4.9, DL-9;
-- 05 M63, M63b; 08 §6.6, §14 limits.blocks_per_day): public.block_user (a shared history through
-- private.report_context, which ignores a block; the pair's threads read-only now with closed_reason 'blocked', the
-- pending requests between them cancelled, their shared future active bookings ended as cancelled_by_system with the
-- seat and the stop given back, no fee, no mark, a neutral notice to the other member and one audit row each, the
-- idempotency and the daily limit), public.unblock_user (restores nothing), public.list_blocked_users and
-- public.get_block_effects (exactly what block_user would cancel). Then the integration: after the block the blocked
-- member sees nothing of the blocker in search, the trip, the requests, the bookings or the chat, either way (BUILD-
-- STEPS B39 Done-when; pins come with B32, where its step adds the same check). Who may call each RPC is the generated
-- matrix (supabase/tests/rpc/<name>.test.sql). Fictitious people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(74);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- p_sql as a persona, then (as the owner) the probe query: {"ok": result, "probe": …} or {state, message, detail}.
-- Always rolled back unless p_keep.
create function pg_temp.call(p_code text, p_sql text, p_probe text default 'select null::jsonb',
  p_keep boolean default false) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_probe jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    perform pg_catalog.set_config('role', 'postgres', true);
    perform pg_catalog.set_config('request.jwt.claims', '', true);
    execute p_probe into v_probe;
    v := jsonb_build_object('ok', v, 'probe', v_probe);
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
    end if;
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

-- The outcome in one word: ok, or the error's code.
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else p ->> 'message' end
$$;

-- One read as a persona: its single jsonb value, or the error's code as a json string.
create function pg_temp.read(p_code text, p_sql text) returns jsonb
language sql as $$
  select case when r ? 'ok' then r -> 'ok' else to_jsonb(r ->> 'message') end
  from (select pg_temp.call(p_code, p_sql) as r) as x
$$;

create function pg_temp.blk(p_target text, p_key uuid default null) returns text
language sql immutable as $$
  select format('select public.block_user(%L::uuid, %L::uuid)', p_target, p_key)
$$;

-- The search of T2's corridor: to CSM in two days, arriving by 08:00 (21-search-trips' pin): is T2 found?
create function pg_temp.t2_found(p_code text) returns boolean
language sql as $$
  select coalesce((select bool_or(x ->> 'trip_id' = 'a2800000-0000-4000-8000-000000000002')
    from jsonb_array_elements(case when jsonb_typeof(r) = 'array' then r else '[]' end) as x), false)
  from (select pg_temp.read(p_code, format('select to_jsonb(public.search_trips(%L::text, %L::uuid, '
    || '33.92353::double precision, 35.59512::double precision, %L::date, %L::time))', 'to_campus',
    (select c.id from public.campuses as c where c.code = 'CSM'), (now() at time zone 'Asia/Beirut')::date + 2,
    '08:00')) as r) as s
$$;

-- The test trips, written as the owner as accept would leave them (02 §12.1's shape), to CST: U-DRV drives TA in 3 h
-- (BA, U-ACC, confirmed), TB started 10 min ago (BB, U-ACC, boarded), TC whose departure passed 2 h ago and has not
-- lapsed yet (BC, U-ACC, confirmed) and TE in 5 h (BE, U-PAST, and U-ACC's pending request RQE); U-INV drives TF in
-- 4 h (BF, U-ACC); U-ACC drives TG in 6 h (BG, U-DRV). The windows meet neither each other nor T1 (tomorrow 07:30,
-- at least 7 h 30 min away) for any driver or passenger.
insert into public.trips (id, occurrence_date, driver_id, campus_id, direction, home_pin, home_label, departure_at,
  latest_arrival_at, planned_arrival_at, window_end_at, seats_total, route_distance_m, route_duration_s, route_version,
  status)
select v.id::uuid, (now() at time zone 'Asia/Beirut')::date, p.user_id, c.id, 'to_campus',
  'SRID=4326;POINT(35.6267 33.9817)', 'Kaslik', now() + v.lead, now() + v.lead + interval '25 minutes',
  now() + v.lead + interval '22 minutes', now() + v.lead + interval '55 minutes', 3, 20300, 1320, 1,
  v.status::public.trip_status
from (values ('a3900000-0000-4000-8000-0000000000a1', 'U-DRV', interval '3 hours', 'scheduled'),
             ('a3900000-0000-4000-8000-0000000000a2', 'U-DRV', interval '-10 minutes', 'in_progress'),
             ('a3900000-0000-4000-8000-0000000000a3', 'U-DRV', interval '-2 hours', 'scheduled'),
             ('a3900000-0000-4000-8000-0000000000a4', 'U-DRV', interval '5 hours', 'scheduled'),
             ('a3900000-0000-4000-8000-0000000000a5', 'U-INV', interval '4 hours', 'scheduled'),
             ('a3900000-0000-4000-8000-0000000000a6', 'U-ACC', interval '6 hours', 'scheduled')) as v (id, code, lead, status)
join public.campuses as c on c.code = 'CST'
join tests.personas as p on p.code = v.code;
insert into public.trip_stops (trip_id, seq, kind, owner_id, point, label, planned_eta_at)
select t.id, 0, 'origin'::public.stop_kind, t.driver_id, t.home_pin, t.home_label, t.departure_at
from public.trips as t where t.id::text like 'a3900000-%'
union all
select t.id, 2, 'destination', null, c.location, c.short_name, t.planned_arrival_at
from public.trips as t join public.campuses as c on c.id = t.campus_id where t.id::text like 'a3900000-%';
insert into public.bookings (id, trip_id, passenger_id, driver_id, status, pickup_label, pickup_offset_s,
  window_start_at, window_end_at, confirmed_at, edit_seq_seen, leg_duration_s, rules_snapshot)
select v.id::uuid, t.id, p.user_id, t.driver_id, v.status::public.booking_status, 'Zouk Mosbeh roundabout', 660,
  t.departure_at, t.window_end_at, now() - interval '1 day', t.edit_seq, 660, private.rules_snapshot()
from (values ('a3900000-0000-4000-8000-0000000000b1', 'a3900000-0000-4000-8000-0000000000a1', 'U-ACC', 'confirmed'),
             ('a3900000-0000-4000-8000-0000000000b2', 'a3900000-0000-4000-8000-0000000000a2', 'U-ACC', 'boarded'),
             ('a3900000-0000-4000-8000-0000000000b3', 'a3900000-0000-4000-8000-0000000000a3', 'U-ACC', 'confirmed'),
             ('a3900000-0000-4000-8000-0000000000b4', 'a3900000-0000-4000-8000-0000000000a4', 'U-PAST', 'confirmed'),
             ('a3900000-0000-4000-8000-0000000000b5', 'a3900000-0000-4000-8000-0000000000a5', 'U-ACC', 'confirmed'),
             ('a3900000-0000-4000-8000-0000000000b6', 'a3900000-0000-4000-8000-0000000000a6', 'U-DRV', 'confirmed'))
  as v (id, trip, code, status)
join public.trips as t on t.id = v.trip::uuid
join tests.personas as p on p.code = v.code;
insert into public.trip_stops (trip_id, seq, kind, owner_id, booking_id, point, label, planned_eta_at, promised_at,
  leg_distance_m, leg_duration_s)
select b.trip_id, 1, 'pickup', b.passenger_id, b.id, 'SRID=4326;POINT(35.6106 33.9532)', b.pickup_label,
  t.departure_at + interval '11 minutes', t.departure_at + interval '11 minutes', 7200, 660
from public.bookings as b join public.trips as t on t.id = b.trip_id where b.id::text like 'a3900000-%';
update public.bookings as b set pickup_stop_id = s.id
from public.trip_stops as s where s.booking_id = b.id and b.id::text like 'a3900000-%';
update public.trips as t set seats_booked = 1, route_version = 2 where t.id::text like 'a3900000-%';
insert into public.ride_requests (id, kind, trip_id, passenger_id, driver_id, scope, pickup_point, pickup_label,
  status, expires_at)
select 'a3900000-0000-4000-8000-0000000000c4', 'request', t.id, p.user_id, t.driver_id, 'occurrence',
  'SRID=4326;POINT(35.6176 33.9708)', 'Jounieh highway exit', 'pending', t.departure_at - interval '15 minutes'
from public.trips as t join tests.personas as p on p.code = 'U-ACC'
where t.id = 'a3900000-0000-4000-8000-0000000000a4';

-- 1. The helpers' grants, the setting and the neutral event (03 §1.1, §3.20; 08 §14).
select ok(not has_function_privilege('authenticated',
    'private.block_shared_bookings(uuid, uuid, timestamptz)', 'execute'),
  'private.block_shared_bookings is owner only');
select is((select jsonb_build_object('value', s.value, 'visibility', s.visibility, 'editable', s.editable,
    'phase', s.phase) from public.app_settings as s where s.key = 'limits.blocks_per_day'),
  '{"value": 50, "visibility": "staff", "editable": true, "phase": "Core"}'::jsonb,
  'limits.blocks_per_day is 50 a day, staff, editable (08 §14)');
select is(private.push_catalogue('booking.cancelled_by_system'),
  '{"push": true, "generic_key": "push.trip_update", "priority": "high"}'::jsonb,
  'booking.cancelled_by_system pushes the generic trip update (BK-11: in-app and push, a neutral text)');

-- 2. The inputs and who may block (03 §4.9; 08 §6.6: no directory).
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.blk(pg_temp.uid('U-DRV')::text))), 'invalid_input',
  'not oneself');
select is(pg_temp.out(pg_temp.call('U-DRV', 'select public.block_user(null)')), 'invalid_input', 'a null target');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.blk(pg_temp.uid('U-UNR')::text))), 'not_found',
  'a member the caller never met is not_found');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.blk('5b000000-0000-4000-8000-0000000000ff'))), 'not_found',
  'an unknown id is not_found, the same answer');
select is(pg_temp.out(pg_temp.call('U-SUS', pg_temp.blk(pg_temp.uid('U-DRV')::text))), 'account_inactive',
  'a suspended member cannot block (an active member, 03 §4.9)');
select is(pg_temp.out(pg_temp.call('U-BLK', pg_temp.blk(pg_temp.uid('U-DRV')::text),
    format('select to_jsonb(count(*)) from public.blocks where blocker_id = %L and blocked_id = %L',
      pg_temp.uid('U-BLK'), pg_temp.uid('U-DRV')))), 'ok',
  'U-BLK, whom U-DRV blocked, may still block U-DRV: the history ignores a block (private.report_context)');

-- 3. get_block_effects (05 M63): exactly the shared future active bookings, either direction, by departure.
create temp table fx as select pg_temp.read('U-DRV',
  format('select public.get_block_effects(%L)', pg_temp.uid('U-ACC'))) as r;
select is((select array_agg(x ->> 'trip_id' order by o) from fx, jsonb_array_elements(r -> 'bookings') with ordinality
    as e (x, o)),
  array['a3900000-0000-4000-8000-0000000000a1', 'a3900000-0000-4000-8000-0000000000a6',
    'a2800000-0000-4000-8000-000000000001'],
  'TA, TG (U-DRV the passenger) and T1, by departure: never the boarded, past or other pairs'' bookings');
select is((select array_agg(k order by k) from fx, jsonb_array_elements(r -> 'bookings') as e (x),
    jsonb_object_keys(x) as k where x ->> 'trip_id' = 'a3900000-0000-4000-8000-0000000000a1'),
  array['campus_short_name', 'departure_at', 'direction', 'trip_id'],
  'each entry is {trip_id, departure_at, direction, campus_short_name} only');
select is((select r - 'bookings' from fx), '{}'::jsonb, 'nothing but bookings');
select is((select jsonb_array_length(r -> 'bookings') from (select pg_temp.read('U-ACC',
    format('select public.get_block_effects(%L)', pg_temp.uid('U-DRV'))) as r) as x), 3,
  'the same three seen from the other side');
select is(pg_temp.read('U-DRV', format('select public.get_block_effects(%L)', pg_temp.uid('U-UNR'))),
  '"not_found"'::jsonb, 'get_block_effects is not_found without a shared history');
select is(pg_temp.read('U-DRV', format('select public.get_block_effects(%L)', pg_temp.uid('U-DRV'))),
  '"invalid_input"'::jsonb, 'nor for oneself');
select is((select count(*)::int from public.bookings where status = 'cancelled_by_system'), 0,
  'get_block_effects writes nothing');

-- 4. Before the block: what U-ACC and U-DRV see of each other.
select is(pg_temp.t2_found('U-ACC'), true, 'before: U-ACC finds U-DRV''s T2 in search');
select is(pg_temp.read('U-ACC', $s$select public.get_trip('a3900000-0000-4000-8000-0000000000a4') -> 'relation'$s$),
  '"requester"'::jsonb, 'before: U-ACC reads TE as its requester');
select is(pg_temp.read('U-ACC', $s$select to_jsonb(count(*)) from public.messages
    where conversation_id = 'a3500000-0000-4000-8000-000000000001'$s$), '3'::jsonb,
  'before: U-ACC reads C1''s three messages');

-- 5. U-DRV blocks U-ACC (kept): the effects of DL-9 in one call.
create temp table b1 as select pg_temp.call('U-DRV',
  pg_temp.blk(pg_temp.uid('U-ACC')::text, 'b1000000-0000-4000-8000-000000000001'), 'select null::jsonb', true) as r;
select is((select r -> 'ok' from b1), '{"blocked": true, "cancelled_bookings": 3, "cancelled_requests": 1}'::jsonb,
  'block_user returns {blocked, cancelled_bookings, cancelled_requests}');
select is((select count(*)::int from public.blocks where blocker_id = pg_temp.uid('U-DRV')
    and blocked_id = pg_temp.uid('U-ACC')), 1, 'the blocks row');
select is((select jsonb_agg(jsonb_build_object('id', b.id, 'status', b.status, 'reason', b.cancel_reason_code,
    'late', b.late_cancel, 'text', b.cancel_reason_text) order by b.id)
  from public.bookings as b where b.id in ('a3300000-0000-4000-8000-000000000001',
    'a3900000-0000-4000-8000-0000000000b1', 'a3900000-0000-4000-8000-0000000000b6')),
  (select jsonb_agg(jsonb_build_object('id', x, 'status', 'cancelled_by_system', 'reason', null,
    'late', false, 'text', null) order by x) from unnest(array['a3300000-0000-4000-8000-000000000001',
    'a3900000-0000-4000-8000-0000000000b1', 'a3900000-0000-4000-8000-0000000000b6']::uuid[]) as x),
  'B1, BA and BG are cancelled_by_system, no reason shown (M1), never late (DL-9, BK-11)');
select is((select array_agg(s.status::text order by s.booking_id) from public.trip_stops as s
    where s.booking_id in ('a3300000-0000-4000-8000-000000000001', 'a3900000-0000-4000-8000-0000000000b1',
      'a3900000-0000-4000-8000-0000000000b6')), array['removed', 'removed', 'removed'],
  'their pickups are removed (private.release_booking)');
select is((select array_agg(t.seats_booked order by t.id) from public.trips as t
    where t.id in ('a2800000-0000-4000-8000-000000000001', 'a3900000-0000-4000-8000-0000000000a1',
      'a3900000-0000-4000-8000-0000000000a6')), array[0, 0, 0]::smallint[], 'and their seats are given back');
select is((select array_agg(t.status::text order by t.id) from public.trips as t
    where t.id in ('a2800000-0000-4000-8000-000000000001', 'a3900000-0000-4000-8000-0000000000a1',
      'a3900000-0000-4000-8000-0000000000a6')), array['scheduled', 'scheduled', 'scheduled'],
  'the trips themselves still run');
select is((select count(*)::int from public.reliability_events where booking_id in (
    'a3300000-0000-4000-8000-000000000001', 'a3900000-0000-4000-8000-0000000000b1',
    'a3900000-0000-4000-8000-0000000000b6') or (user_id in (pg_temp.uid('U-DRV'), pg_temp.uid('U-ACC'))
    and created_at = now())), 0, 'no reliability mark on either member (no fee, no mark)');
select is((select jsonb_object_agg(b.id, b.status) from public.bookings as b where b.id in (
    'a3900000-0000-4000-8000-0000000000b2', 'a3900000-0000-4000-8000-0000000000b3',
    'a3900000-0000-4000-8000-0000000000b4', 'a3900000-0000-4000-8000-0000000000b5')),
  jsonb_build_object('a3900000-0000-4000-8000-0000000000b2', 'boarded', 'a3900000-0000-4000-8000-0000000000b3',
    'confirmed', 'a3900000-0000-4000-8000-0000000000b4', 'confirmed', 'a3900000-0000-4000-8000-0000000000b5',
    'confirmed'), 'the boarded, the past and the other pairs'' bookings are untouched');
select is((select jsonb_object_agg(r.id, jsonb_build_object('status', r.status, 'reason', r.closed_reason))
    from public.ride_requests as r where r.id in ('a3900000-0000-4000-8000-0000000000c4',
      'a3100000-0000-4000-8000-000000000001')),
  '{"a3900000-0000-4000-8000-0000000000c4": {"status": "cancelled", "reason": "party_inactive"},
    "a3100000-0000-4000-8000-000000000001": {"status": "pending", "reason": null}}'::jsonb,
  'the pair''s pending request is cancelled with the neutral closed_reason party_inactive (RQ-6, round 1 M1); U-REQ''s RQ1 stays pending');
select is((select count(*)::int from public.conversations as c
    where ((c.driver_id = pg_temp.uid('U-DRV') and c.passenger_id = pg_temp.uid('U-ACC'))
      or (c.driver_id = pg_temp.uid('U-ACC') and c.passenger_id = pg_temp.uid('U-DRV')))
      and not (c.closed_reason = 'blocked' and c.read_only_at <= now())), 0,
  'every thread of the pair is read-only now with closed_reason blocked, the cancel trigger''s reason kept out');
select is((select count(*)::int from public.conversations as c
    where ((c.driver_id = pg_temp.uid('U-DRV') and c.passenger_id = pg_temp.uid('U-ACC'))
      or (c.driver_id = pg_temp.uid('U-ACC') and c.passenger_id = pg_temp.uid('U-DRV')))), 4,
  'four threads: C1, BA''s, BC''s and BG''s');
select is((select concat_ws(' ', c.closed_reason, (c.read_only_at > now())::text) from public.conversations as c
    where c.booking_id = 'a3900000-0000-4000-8000-0000000000b4'), 'true',
  'U-PAST''s thread with U-DRV stays open');

-- 6. The notices (BK-11, 08 §6.6): the blocked member hears of the cancellations only, in neutral words.
select is((select jsonb_agg(n.ctx ->> 'booking_id' order by n.ctx ->> 'booking_id') from public.notifications as n
    where n.user_id = pg_temp.uid('U-ACC') and n.type = 'booking.cancelled_by_system'),
  '["a3300000-0000-4000-8000-000000000001", "a3900000-0000-4000-8000-0000000000b1",
    "a3900000-0000-4000-8000-0000000000b6"]'::jsonb,
  'U-ACC gets booking.cancelled_by_system for each of the three, as passenger and as driver');
select is((select array_agg(distinct k order by k) from public.notifications as n, jsonb_object_keys(n.ctx) as k
    where n.user_id = pg_temp.uid('U-ACC') and n.type = 'booking.cancelled_by_system'),
  array['booking_id', 'campus_id', 'departure_at', 'direction', 'trip_id'],
  'its ctx names the booking and the trip only: no reason, no member');
select is((select jsonb_agg(n.ctx ->> 'request_id') from public.notifications as n
    where n.user_id = pg_temp.uid('U-ACC') and n.type = 'request.cancelled'),
  '["a3900000-0000-4000-8000-0000000000c4"]'::jsonb, 'and request.cancelled for RQE (RQ-6, in-app)');
select is((select count(*)::int from private.notification_outbox as o
    where o.event_type = 'request.cancelled' and o.recipient_id = pg_temp.uid('U-ACC')), 0,
  'request.cancelled for a block is in-app only (RQ-6)');
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-ACC')
    and (n.type || n.ctx::text || coalesce(n.deep_link, '')) ~* 'block|safety'), 0,
  'no row of U-ACC''s inbox says block (08 §6.6: no notification about the other member)');
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-DRV')
    and n.type in ('booking.cancelled_by_system', 'request.cancelled')), 0,
  'the blocker, who acted, gets no notice of its own block');

-- 7. The trail (DL-9: logged for moderators; 03 §1.7).
select is((select jsonb_agg(jsonb_build_object('entity', a.entity, 'id', a.entity_id, 'diff', a.diff)
    order by a.entity_id) from private.audit_log as a where a.action = 'block.system_cancel'),
  (select jsonb_agg(jsonb_build_object('entity', 'booking', 'id', b.id, 'diff',
      jsonb_build_object('trip_id', b.trip_id, 'booking_id', b.id)) order by b.id::text)
    from public.bookings as b where b.id in ('a3300000-0000-4000-8000-000000000001',
      'a3900000-0000-4000-8000-0000000000b1', 'a3900000-0000-4000-8000-0000000000b6')),
  'one block.system_cancel row (08 §13.4) per cancelled booking, {trip_id, booking_id} only');
select is((select count(*)::int from private.audit_log as a
    where a.actor_id = pg_temp.uid('U-DRV') and a.entity_id = pg_temp.uid('U-ACC')::text), 0,
  'no audit row names the blocked member: the pair lives only in public.blocks, until the unblock (data inventory)');
select ok(private.audit_catalogue() ?& array['role.grant', 'role.revoke', 'role.bootstrap', 'consent.grant',
    'consent.withdraw', 'trip.publish', 'trip.edit', 'booking.create', 'report.create', 'block.system_cancel'],
  'the re-created audit catalogue keeps every earlier action (B36 trip.edit, B39 part 2 report.create)');
select ok(not (private.audit_catalogue() ?| array['block.create', 'booking.block_cancel']),
  'no audit code outside 08 §13.4 for a block');

-- 8. Idempotency (03 §1.4): a replay returns the stored response; a new call on an existing block does nothing.
select is((select r -> 'ok' from (select pg_temp.call('U-DRV',
    pg_temp.blk(pg_temp.uid('U-ACC')::text, 'b1000000-0000-4000-8000-000000000001')) as r) as x),
  '{"blocked": true, "cancelled_bookings": 3, "cancelled_requests": 1}'::jsonb, 'the same key returns the stored answer');
select is(pg_temp.out(pg_temp.call('U-DRV',
    pg_temp.blk(pg_temp.uid('U-REQ')::text, 'b1000000-0000-4000-8000-000000000001'))), 'idempotency_key_reused',
  'the same key with another member is idempotency_key_reused (the matrix rule)');
select is((select r from (select pg_temp.call('U-DRV', pg_temp.blk(pg_temp.uid('U-ACC')::text),
    $p$select jsonb_build_object('audit', (select count(*) from private.audit_log
      where action like 'block.%'), 'blocks', (select count(*) from public.blocks))$p$)
    as r) as x),
  jsonb_build_object('ok', '{"blocked": true, "cancelled_bookings": 0, "cancelled_requests": 0}'::jsonb,
    'probe', jsonb_build_object('audit', 3, 'blocks', 2)),
  'a second block of the same member succeeds with no second effect, no second audit row');

-- 9. The integration (BUILD-STEPS B39 Done-when; 02 DM-7): the blocked member sees nothing of the blocker, and the
-- blocker nothing of the blocked member, in search, the trip, the requests, the bookings or the chat.
select is(pg_temp.t2_found('U-ACC'), false, 'after: U-ACC never finds U-DRV''s T2 in search');
select is(pg_temp.t2_found('U-UNR'), true, 'while a stranger still does');
select is(pg_temp.read('U-ACC', $s$select public.get_trip('a3900000-0000-4000-8000-0000000000a4')$s$),
  '"not_found"'::jsonb, 'get_trip(TE), where its request was, is not_found for U-ACC (the passenger view comes later)');
select is(pg_temp.read('U-ACC', format($s$select to_jsonb(count(*)) from public.bookings
    where driver_id = %L or passenger_id = %L$s$, pg_temp.uid('U-DRV'), pg_temp.uid('U-DRV'))), '0'::jsonb,
  'U-ACC reads none of the pair''s bookings');
select is(pg_temp.read('U-DRV', format($s$select to_jsonb(count(*)) from public.bookings
    where driver_id = %L or passenger_id = %L$s$, pg_temp.uid('U-ACC'), pg_temp.uid('U-ACC'))), '0'::jsonb,
  'nor does U-DRV');
select is(pg_temp.read('U-ACC', format($s$select to_jsonb(count(*)) from public.ride_requests
    where driver_id = %L$s$, pg_temp.uid('U-DRV'))), '0'::jsonb, 'U-ACC reads none of its requests to U-DRV');
select is(pg_temp.read('U-DRV', format($s$select to_jsonb(count(*)) from public.ride_requests
    where passenger_id = %L$s$, pg_temp.uid('U-ACC'))), '0'::jsonb, 'nor does U-DRV');
select is(pg_temp.read('U-ACC', format($s$select to_jsonb(count(*)) from public.conversations
    where driver_id = %L or passenger_id = %L$s$, pg_temp.uid('U-DRV'), pg_temp.uid('U-DRV'))), '0'::jsonb,
  'U-ACC reads none of the pair''s threads');
select is(pg_temp.read('U-DRV', format($s$select to_jsonb(count(*)) from public.conversations
    where driver_id = %L or passenger_id = %L$s$, pg_temp.uid('U-ACC'), pg_temp.uid('U-ACC'))), '0'::jsonb,
  'nor does U-DRV');
select is(pg_temp.read('U-ACC', $s$select to_jsonb(count(*)) from public.messages
    where conversation_id = 'a3500000-0000-4000-8000-000000000001'$s$), '0'::jsonb,
  'U-ACC reads none of C1''s messages');
select is(pg_temp.read('U-DRV', $s$select to_jsonb(count(*)) from public.messages
    where conversation_id = 'a3500000-0000-4000-8000-000000000001'$s$), '0'::jsonb, 'nor does U-DRV');
select is(pg_temp.read('U-ACC', 'select to_jsonb(count(*)) from public.blocks'), '0'::jsonb,
  'U-ACC never reads the block (02 §6.7.1)');

-- 10. list_blocked_users (05 M63b): the caller's own, newest first, full name only.
select is((select array_agg(x ->> 'user_id' order by x ->> 'user_id') from jsonb_array_elements(
    pg_temp.read('U-DRV', 'select public.list_blocked_users()')) as x),
  array[pg_temp.uid('U-ACC')::text, pg_temp.uid('U-BLK')::text], 'U-DRV lists U-ACC and U-BLK');
select is((select x from jsonb_array_elements(pg_temp.read('U-DRV', 'select public.list_blocked_users()')) as x
    where x ->> 'user_id' = pg_temp.uid('U-ACC')::text) - 'blocked_at',
  jsonb_build_object('user_id', pg_temp.uid('U-ACC'), 'display_name', 'Maya Khoury'),
  '{user_id, display_name (the full name), blocked_at}: no mark, role, faculty or photo');
select ok((select (x ->> 'blocked_at')::timestamptz = now() from jsonb_array_elements(
    pg_temp.read('U-DRV', 'select public.list_blocked_users()')) as x where x ->> 'user_id' = pg_temp.uid('U-ACC')::text),
  'blocked_at is the block''s time');
select is(pg_temp.read('U-ACC', 'select public.list_blocked_users()'), '[]'::jsonb,
  'the blocked member lists nothing');
select is(pg_temp.read('U-SUS', 'select public.list_blocked_users()'), '[]'::jsonb,
  'a suspended member may read its list (not deleted)');

-- 11. The daily limit (08 §14 limits.blocks_per_day), set to 1 here: U-DRV blocked once today.
update public.app_settings set value = '1' where key = 'limits.blocks_per_day';
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.blk(pg_temp.uid('U-CXL')::text))), 'rate_limited',
  'the second block of the day is rate_limited');
select is((select r -> 'ok' from (select pg_temp.call('U-DRV', pg_temp.blk(pg_temp.uid('U-ACC')::text)) as r) as x),
  '{"blocked": true, "cancelled_bookings": 0, "cancelled_requests": 0}'::jsonb,
  'an existing block is still a success, not counted');
update public.app_settings set value = '50' where key = 'limits.blocks_per_day';

-- 12. unblock_user (03 §4.9): the blocker's row goes, nothing comes back; idempotent.
select is(pg_temp.out(pg_temp.call('U-ACC', format('select public.unblock_user(%L)', pg_temp.uid('U-DRV')),
    'select null::jsonb', true)), 'ok', 'the blocked member''s unblock is a no-op');
select is((select count(*)::int from public.blocks where blocker_id = pg_temp.uid('U-DRV')
    and blocked_id = pg_temp.uid('U-ACC')), 1, 'and leaves U-DRV''s block in place');
select is(pg_temp.read('U-DRV', format('select public.unblock_user(%L)', pg_temp.uid('U-ACC'))),
  '{"unblocked": true}'::jsonb, 'unblock_user returns {unblocked: true}');
create temp table u1 as select pg_temp.call('U-DRV', format('select public.unblock_user(%L)', pg_temp.uid('U-ACC')),
  $p$select jsonb_build_object('blocks', (select count(*) from public.blocks where blocker_id = '5b000000-0000-4000-8000-000000000001'
      and blocked_id = '5b000000-0000-4000-8000-000000000002'),
    'b1', (select status from public.bookings where id = 'a3300000-0000-4000-8000-000000000001'),
    'rqe', (select status from public.ride_requests where id = 'a3900000-0000-4000-8000-0000000000c4'),
    'c1', (select closed_reason || ' ' || (read_only_at <= now()) from public.conversations
      where id = 'a3500000-0000-4000-8000-000000000001'))$p$, true) as r;
select is((select r -> 'probe' from u1), '{"blocks": 0, "b1": "cancelled_by_system", "rqe": "cancelled",
    "c1": "blocked true"}'::jsonb, 'the row is gone; the booking, the request and the thread stay as the block left them');
select is(pg_temp.out(pg_temp.call('U-DRV', format('select public.unblock_user(%L)', pg_temp.uid('U-ACC')))), 'ok',
  'a second unblock is no error');
-- Round 1 (M1, 08 AZ-9): once unblocked, the blocked member reads its own rows and finds no trace of a block.
select is(pg_temp.read('U-ACC', $p$select jsonb_build_object(
    'booking_reason', (select cancel_reason_code from public.bookings where id = 'a3300000-0000-4000-8000-000000000001'),
    'request_reason', (select closed_reason from public.ride_requests where id = 'a3900000-0000-4000-8000-0000000000c4'))$p$),
  '{"booking_reason": null, "request_reason": "party_inactive"}'::jsonb,
  'after an unblock the blocked member''s booking and request carry no safety_block or blocked reason');
select is(pg_temp.out(pg_temp.call('U-SUS', format('select public.unblock_user(%L)', pg_temp.uid('U-DRV')))), 'ok',
  'a suspended member may unblock (not deleted)');
select is(pg_temp.out(pg_temp.call('U-DRV', 'select public.unblock_user(null)')), 'invalid_input',
  'a null target');
select is(pg_temp.t2_found('U-ACC'), true, 'after the unblock, U-ACC finds T2 again (visibility only)');

-- Round 2 (M2): a request-only pair. U-DRV blocks U-REQ, which cancels RQ1, the pair's only history; the block row
-- itself is the proof of history, so U-REQ may block back (and report: 39-reports).
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.blk(pg_temp.uid('U-REQ')::text),
    'select to_jsonb(count(*)) from public.ride_requests where id = ''a3100000-0000-4000-8000-000000000001'' and status = ''cancelled''',
    true)), 'ok', 'U-DRV blocks U-REQ: RQ1 is cancelled');
select is(pg_temp.out(pg_temp.call('U-REQ', pg_temp.blk(pg_temp.uid('U-DRV')::text), 'select null::jsonb', false)), 'ok',
  'a request-only pair: U-REQ may block back after RQ1 was cancelled (the block row is the history)');

select * from finish();
rollback;
