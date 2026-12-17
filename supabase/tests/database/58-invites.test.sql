-- B32 part 3a (design 03 §4.5 create_invite, §3.3 PR-3, §3.4 RQ-1, RQ-5, §3.7; 02 §6.4.1, §6.4.2, §6.4.3, §12.1 IV1,
-- §12.2; 08 V-3 as amended by S0-96, V-5, V-6, §9.1, §9.2, AC-04, PT-BIZ-05, PT-BIZ-06; T-CAMP-5): the driver of a
-- scheduled trip invites the owner of a matching open pin, on an invite quote it asked for. The invite holds no
-- exact point until it is accepted; the inviting driver reads the pin row without its point and label; a decline
-- keeps the pair apart for 7 days; the caps; the pin's removal cancels its invites; an invite's expiry tells the
-- driver. Fictitious people and public corners only; everything rolls back.
-- covers: public.create_invite
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(86);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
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

-- Runs a statement as a persona and keeps its effects: the result, or {state, message, detail}.
create function pg_temp.run(p_code text, p_sql text) returns jsonb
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
  exception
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

create temp table k (name text primary key, v uuid) on commit drop;
grant all on k to public;
insert into k values ('t1', 'a2800000-0000-4000-8000-000000000001'), ('t2', 'a2800000-0000-4000-8000-000000000002'),
  ('r1', 'a3200000-0000-4000-8000-000000000001'), ('r2', 'a3200000-0000-4000-8000-000000000002'),
  ('r3', 'a3200000-0000-4000-8000-000000000003'), ('iv1', 'a3100000-0000-4000-8000-000000000002'),
  ('q1', 'a1500000-0000-4000-8000-000000000002');
create function pg_temp.k(p text) returns uuid language sql stable as $$ select v from k where name = p $$;

-- An invite quote, as trip-quote's invite mode will store it (part 4): the trip's live stops with their ids, the
-- pin's new stop (no stop_id) before the campus, at p_point (the pin's own point by default). Written as the owner.
create function pg_temp.quote(p_trip uuid, p_pin uuid, p_asker text, p_point text default null,
  p_breaks boolean default false, p_detour_s integer default 120, p_version integer default null,
  p_valid interval default interval '10 minutes', p_mode text default 'invite', p_drop_first boolean default false) returns uuid
language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
  v_trip public.trips;
  v_pt extensions.geography;
begin
  select * into v_trip from public.trips as t where t.id = p_trip;
  v_pt := coalesce(p_point::extensions.geography, (select p.pin from public.passenger_requests as p where p.id = p_pin));
  insert into private.route_quotes (id, trip_id, route_version, mode, subject_passenger_request_id, requested_by,
    inputs_hash, stops, route_line, distance_m, duration_s, detour_m, detour_s, campus_eta_at, breaks_promise, late_by_s,
    provider, base_distance_m, base_duration_s, expires_at, created_at)
  select v_id, p_trip, coalesce(p_version, v_trip.route_version), p_mode, p_pin, pg_temp.uid(p_asker), repeat('2', 64),
    (select jsonb_agg(x.s order by x.o) from (
       select (row_number() over (order by s.seq))::int * 2 as o,
         jsonb_build_object('seq', s.seq, 'kind', s.kind, 'stop_id', s.id,
           'point', jsonb_build_array(st_x(s.point::geometry), st_y(s.point::geometry)), 'label', s.label,
           'eta_at', s.planned_eta_at) as s
       from public.trip_stops as s where s.trip_id = p_trip and s.status <> 'removed'
         and not (p_drop_first and s.seq = (select min(m.seq) from public.trip_stops as m where m.trip_id = p_trip and m.status <> 'removed'))
       union all
       select (select count(*) from public.trip_stops as s where s.trip_id = p_trip and s.status <> 'removed')::int * 2 - 1,
         jsonb_build_object('kind', case when v_trip.direction = 'to_campus' then 'pickup' else 'dropoff' end,
           'point', jsonb_build_array(st_x(v_pt::geometry), st_y(v_pt::geometry)), 'label', 'new stop',
           'eta_at', v_trip.departure_at + interval '9 minutes')) as x),
    v_trip.route_line, 20900, 1320 + p_detour_s, 600, p_detour_s,
    v_trip.latest_arrival_at + case when p_breaks then interval '4 minutes' else interval '-3 minutes' end,
    p_breaks, case when p_breaks then 240 end, 'osrm', 20300, 1320, now() + p_valid, now() - interval '1 hour';
  return v_id;
end;
$$;

-- create_invite as p_code, rolled back (call) or kept (run).
create function pg_temp.invite(p_code text, p_trip uuid, p_pin uuid, p_quote uuid, p_ack boolean default false,
  p_note text default null, p_key uuid default null, p_keep boolean default false) returns jsonb
language sql as $$
  select case when p_keep then pg_temp.run(p_code, q) else pg_temp.call(p_code, q) end
  from (select format('select public.create_invite(%L, %L, %L, %L, %L, %L)', p_trip, p_pin, p_note, p_quote, p_ack,
    p_key) as q) as x
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 02 §12.1: IV1, U-DRV's pending invite to U-INV on T1, from R1.
select ok(exists (select 1 from public.ride_requests as r where r.id = pg_temp.k('iv1') and r.kind = 'invite'
    and r.status = 'pending' and r.passenger_request_id = pg_temp.k('r1') and r.driver_id = pg_temp.uid('U-DRV')
    and r.passenger_id = pg_temp.uid('U-INV') and r.pickup_point is null),
  'IV1 is U-DRV''s pending invite to U-INV on T1, from R1, with no point');

-- ---------------------------------------------------------------------------------------------------------------
-- The invite: U-DRV invites U-PIN (R2) to T1 on its invite quote.
insert into k select 'qa', pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', p_detour_s => 150);
insert into k values ('key', gen_random_uuid());
create temp table res (v jsonb) on commit drop;
insert into res select pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qa'), false,
  e'  Room for one,\u0007 see you  ', pg_temp.k('key'), true);
insert into k select 'ia', (v ->> 'request_id')::uuid from res;
select is((select array_agg(x order by x) from res, jsonb_object_keys(res.v) as x),
  array['expires_at', 'price_seen_minor', 'request_id'], 'create_invite returns {request_id, expires_at, price_seen_minor}');
select ok((select r.kind = 'invite' and r.status = 'pending' and r.trip_id = pg_temp.k('t1')
    and r.passenger_id = pg_temp.uid('U-PIN') and r.driver_id = pg_temp.uid('U-DRV') and r.scope = 'occurrence'
    and r.passenger_request_id = pg_temp.k('r2') and r.invite_quote_id = pg_temp.k('qa')
  from public.ride_requests as r where r.id = pg_temp.k('ia')), 'the row: a pending invite from R2, on its quote');
select is((select note from public.ride_requests where id = pg_temp.k('ia')), 'Room for one, see you',
  'the note is cleaned (08 §15.2)');
select ok((select r.pickup_point is null from public.ride_requests as r where r.id = pg_temp.k('ia')),
  'the invite holds no point before it is accepted (S0-96)');
select is((select r.pickup_label from public.ride_requests as r where r.id = pg_temp.k('ia')),
  (select coalesce(private.point_area(p.pin) ->> 'locality', '—') from public.passenger_requests as p where p.id = pg_temp.k('r2')),
  'its label is the pin''s area locality, never the passenger''s own label');
select is((select (r.expires_at, r.detour_s, r.detour_m, r.breaks_promise, r.latest_quote_id)::text
           from public.ride_requests as r where r.id = pg_temp.k('ia')),
  (select (least(t.departure_at - interval '15 minutes', now() + interval '12 hours', p.expires_at), 150, 600, false,
     pg_temp.k('qa'))::text
   from public.trips as t, public.passenger_requests as p where t.id = pg_temp.k('t1') and p.id = pg_temp.k('r2')),
  'expires at least(departure − 15 min, now + 12 h, the pin''s expiry) (DL-11); the quote''s numbers are kept');
select is((select (v ->> 'expires_at')::timestamptz from res),
  (select expires_at from public.ride_requests where id = pg_temp.k('ia')), 'the answer names that expiry');
select ok((select count(*) = 1 from public.notifications as n where n.user_id = pg_temp.uid('U-PIN')
    and n.type = 'invite.created' and n.dedupe_key = 'invite.created:' || pg_temp.k('ia')::text
    and n.ctx = jsonb_build_object('request_id', pg_temp.k('ia'), 'trip_id', pg_temp.k('t1'),
      'campus_id', (select campus_id from public.trips where id = pg_temp.k('t1')), 'direction', 'to_campus')),
  'invite.created to the passenger, with the trip, campus and direction (03 §3.20)');
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-DRV')
    and n.type like 'invite.%'), 0, 'nothing to the driver');
-- Idempotency: the same key and arguments replay the answer; other arguments are refused.
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qa'), false,
  e'  Room for one,\u0007 see you  ', pg_temp.k('key')) -> 'ok', (select v from res), 'a replay returns the same answer');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qa'), true,
  null, pg_temp.k('key')) ->> 'message', 'idempotency_key_reused', 'the same key with other arguments is refused');

-- ---------------------------------------------------------------------------------------------------------------
-- What the driver now reads (02 §6.4.1, S0-96): the pin row, without its point and label, and no coordinate anywhere.
select is(pg_temp.call('U-DRV', format($q$select jsonb_agg(to_jsonb(x)) from (select id, status, needed_at, note
    from public.passenger_requests where id = %L) as x$q$, pg_temp.k('r2'))) #>> '{ok,0,id}', pg_temp.k('r2')::text,
  'the inviting driver reads the pin it invited from');
select is(pg_temp.call('U-DRV', format('select to_jsonb(p.pin) from public.passenger_requests as p where p.id = %L',
  pg_temp.k('r2'))) ->> 'state', '42501', 'but not its point');
select is(pg_temp.call('U-DRV', format('select to_jsonb(p.pin_label) from public.passenger_requests as p where p.id = %L',
  pg_temp.k('r2'))) ->> 'state', '42501', 'nor its label');
select ok(position('35.5951' in pg_temp.call('U-DRV', format($q$select jsonb_agg(to_jsonb(x)) from (select id, kind,
    trip_id, passenger_id, driver_id, scope, pickup_point, pickup_label, note, status, closed_reason, expires_at,
    decided_at, created_at, updated_at, booking_id, passenger_request_id from public.ride_requests where id = %L) as x$q$,
    pg_temp.k('ia')))::text) = 0
  and position('Jal el Dib' in pg_temp.call('U-DRV', format($q$select jsonb_agg(to_jsonb(r)) from (select pickup_label,
    note from public.ride_requests where id = %L) as r$q$, pg_temp.k('ia')))::text) = 0
  and position('35.5951' in (select v::text from res)) = 0,
  'neither the invite row the driver reads nor the answer holds the pin''s coordinate or label (B32 card, S0-96)');
select is(pg_temp.call('U-PIN', format('select to_jsonb(p.passenger_request_id) from public.ride_requests as p where p.id = %L',
  pg_temp.k('ia'))) -> 'ok', to_jsonb(pg_temp.k('r2')::text), 'the passenger reads which pin it was invited from');
select is(pg_temp.call('U-UNR', format('select count(*)::int from public.passenger_requests where id = %L',
  pg_temp.k('r2'))) -> 'ok', '0'::jsonb, 'a member who did not invite reads no pin');
-- The invite's note is the driver's own: a report the driver files about the invited member never shows it as the
-- member's request note (audits/review-reports, 17 Dec; create_report reads requests only).
update public.ride_requests set note = 'Driver invite note' where id = pg_temp.k('iv1');
create temp table rep as select pg_temp.run('U-DRV', format($q$select public.create_report('member', %L, 'other',
  'profile', null, false, null)$q$, pg_temp.uid('U-INV')::text)) as v;
grant all on rep to public;
select ok((select exists (select 1 from public.reports as x where x.id = (rep.v ->> 'report_id')::uuid
    and x.evidence ? 'request_note') from rep), 'the driver''s report about the invited member is filed with a request_note key');
select is((select x.evidence -> 'request_note' from rep join public.reports as x on x.id = (rep.v ->> 'report_id')::uuid),
  'null'::jsonb, 'and the key is null: the driver''s invite note is not the member''s request note');
-- Round 1 (Opus): an invite the passenger received is not one of its own pending requests, so it never counts toward
-- request.max_pending_per_passenger (05 §4.4 "Withdraw one first": an invite cannot be withdrawn by its passenger).
update public.app_settings set value = '1' where key = 'request.max_pending_per_passenger';
select is(pg_temp.call('U-INV', format($q$select public.create_ride_request(%L, 33.9708, 35.6176, 'Jounieh highway exit',
  null)$q$, pg_temp.k('t2'))) #>> '{detail,limit}', null,
  'U-INV holding IV1 (a received invite) and no request of its own: not refused by the pending-request cap');
update public.app_settings set value = '5' where key = 'request.max_pending_per_passenger';
-- The search now lists R2 as invited (M28's "Invited" row).
select is((select jsonb_object_agg(e ->> 'passenger_request_id', e -> 'invited')
           from jsonb_array_elements(pg_temp.call('U-DRV', format('select public.search_passenger_requests(%L)',
             pg_temp.k('t1'))) -> 'ok') as e),
  jsonb_build_object(pg_temp.k('r1'), true, pg_temp.k('r2'), true), 'the search lists both invited pins, flagged (M28)');
-- A block either way hides the pin from the inviting driver again (V-5); a closed invite ends its view.
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-PIN'), pg_temp.uid('U-DRV'));
select is(pg_temp.call('U-DRV', format('select count(*)::int from public.passenger_requests where id = %L',
  pg_temp.k('r2'))) -> 'ok', '0'::jsonb, 'a block by the passenger hides the pin from the inviting driver');
delete from public.blocks where blocker_id = pg_temp.uid('U-PIN');
update public.ride_requests set status = 'declined', decided_at = now() where id = pg_temp.k('ia');
select is(pg_temp.call('U-DRV', format('select count(*)::int from public.passenger_requests where id = %L',
  pg_temp.k('r2'))) -> 'ok', '0'::jsonb, 'a declined invite no longer shows the pin');
-- The cool-down (08 §9.2, AC-04, PT-BIZ-05): after a decline, no new invite between the two for 7 days.
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV')) #>> '{detail,limit}',
  'request.decline_cooldown_days', 'a new invite right after a decline: rate_limited (the cool-down)');
select ok((pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV')) #>> '{detail,retry_after_s}')::int
    between 7 * 86400 - 60 and 7 * 86400,
  'retry_after_s counts to the end of the 7 days');
update public.ride_requests set decided_at = now() - interval '6 days 23 hours' where id = pg_temp.k('ia');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV')) ->> 'message', 'rate_limited', 'still within 7 days');
update public.ride_requests set decided_at = now() - interval '7 days 1 minute' where id = pg_temp.k('ia');
select ok(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV')) ? 'ok', 'and allowed once the 7 days are over');
-- Either member's decline counts, whichever kind: the driver declining the passenger's request on T2.
-- The invite just sent is withdrawn, and the old decline is out of reach (a closed row cannot reopen: 02 §9).
update public.ride_requests set status = 'withdrawn' where kind = 'invite' and status = 'pending' and passenger_id = pg_temp.uid('U-PIN');
insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, scope, pickup_point, pickup_label, status,
  expires_at, decided_at)
select 'request', t.id, pg_temp.uid('U-PIN'), t.driver_id, 'occurrence', 'SRID=4326;POINT(35.5951 33.9235)',
  'Jal el Dib roundabout', 'declined', t.departure_at - interval '15 minutes', now() - interval '1 day'
from public.trips as t where t.id = pg_temp.k('t2');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV')) #>> '{detail,limit}', 'request.decline_cooldown_days',
  'the driver''s decline of the passenger''s request on another trip counts too');
update public.ride_requests set decided_at = now() - interval '30 days' where passenger_id = pg_temp.uid('U-PIN') and trip_id = pg_temp.k('t2');
select ok(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV')) ? 'ok', 'a decline older than 7 days does not');
-- create_ride_request keeps the same cool-down (part 3b re-creates it): not tested here.

-- ---------------------------------------------------------------------------------------------------------------
-- Who may invite (03 §4.5 Auth): the trip's driver, an active member with a valid driver attestation.
insert into k select 'qb', pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV');
select is(pg_temp.invite('U-SUS', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message', 'account_inactive',
  'a suspended member: account_inactive');
select is(pg_temp.invite('U-REQ', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message',
  'driver_attestation_required', 'a member without the driver attestation: driver_attestation_required');
select is(pg_temp.invite('U-DRV', gen_random_uuid(), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'detail',
  '{"field": "trip_id"}', 'an unknown trip: not_found (trip_id)');
insert into public.attestations (user_id, kind, text_version, valid_until)
values (pg_temp.uid('U-ACC'), 'driver_licence_insurance', 'driver_licence_insurance@v1', now() + interval '1 year');
select is(pg_temp.invite('U-ACC', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'detail',
  '{"field": "trip_id"}', 'another driver''s trip: not_found (trip_id), as an unknown one');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb'), false, repeat('x', 201)) -> 'detail',
  '{"field": "note", "rule": "max_length"}', 'a note over 200 characters: invalid_input');

-- The pin must be visible to an invite: unknown, the driver's own, across a block either way, an inactive or
-- uninvitable passenger, or a closed pin are all not_found (08 §9.2: no arbitrary member id).
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), gen_random_uuid(), pg_temp.k('qb')) ->> 'detail',
  '{"field": "passenger_request_id"}', 'an unknown pin: not_found (passenger_request_id)');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r3'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r3'), 'U-DRV')) ->> 'detail',
  '{"field": "passenger_request_id"}', 'R3, across U-DRV''s block of U-BLK: not_found');
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-PIN'), pg_temp.uid('U-DRV'));
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message', 'not_found',
  'a block by the passenger: not_found (V-5)');
delete from public.blocks where blocker_id = pg_temp.uid('U-PIN');
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '3 days'
where user_id = pg_temp.uid('U-PIN');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message', 'not_found',
  'a suspended passenger: not_found (V-6)');
update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid('U-PIN');
update public.profile_private set accept_invites = false where user_id = pg_temp.uid('U-PIN');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message', 'not_found',
  '"Drivers may invite me" off: not_found (08 §9.1)');
update public.profile_private set accept_invites = true where user_id = pg_temp.uid('U-PIN');
update public.passenger_requests set status = 'cancelled' where id = pg_temp.k('r2');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message', 'not_found',
  'a cancelled pin: not_found');
update public.passenger_requests set status = 'open' where id = pg_temp.k('r2');
insert into public.passenger_requests (id, passenger_id, campus_id, direction, pin, pin_label, time_kind, local_date,
  local_time, needed_at, expires_at)
select 'a3200000-0000-4000-8000-0000000000d1', pg_temp.uid('U-DRV'), p.campus_id, p.direction, p.pin, 'Jal el Dib roundabout',
  p.time_kind, p.local_date, p.local_time, p.needed_at, p.expires_at
from public.passenger_requests as p where p.id = pg_temp.k('r2');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), 'a3200000-0000-4000-8000-0000000000d1',
    pg_temp.quote(pg_temp.k('t1'), 'a3200000-0000-4000-8000-0000000000d1', 'U-DRV')) ->> 'message', 'not_found',
  'the driver''s own pin: not_found');
delete from public.passenger_requests where id = 'a3200000-0000-4000-8000-0000000000d1';

-- The pin must match the trip (08 §9.2: direction, time, detour; T-CAMP-5): invalid_input, no_match.
select is(pg_temp.invite('U-DRV', pg_temp.k('t2'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t2'), pg_temp.k('r2'), 'U-DRV')) -> 'detail',
  '{"field": "passenger_request_id", "rule": "no_match"}', 'a CST pin invited to the CSM trip T2: no_match (T-CAMP-5)');
select is((select count(*)::int from public.ride_requests where trip_id = pg_temp.k('t2') and kind = 'invite'), 0,
  'and no invite is made');
update public.passenger_requests set direction = 'from_campus', time_kind = 'depart_at' where id = pg_temp.k('r2');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) #>> '{detail,rule}', 'no_match',
  'another direction: no_match');
update public.passenger_requests set direction = 'to_campus', time_kind = 'arrive_by' where id = pg_temp.k('r2');
update public.passenger_requests set local_date = local_date + 1, needed_at = needed_at + interval '1 day',
  expires_at = expires_at + interval '1 day' where id = pg_temp.k('r2');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) #>> '{detail,rule}', 'no_match',
  'another day: no_match');
update public.passenger_requests set local_date = local_date - 1, needed_at = needed_at - interval '1 day',
  expires_at = expires_at - interval '1 day' where id = pg_temp.k('r2');
-- T1 promises 07:55: 08:25 is in (inclusive), 08:26 out.
update public.passenger_requests set local_time = '08:25', needed_at = needed_at + interval '25 minutes',
  expires_at = expires_at + interval '25 minutes' where id = pg_temp.k('r2');
select ok(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ? 'ok',
  'a pin needed exactly 30 min after the promise matches');
update public.passenger_requests set local_time = '08:26', needed_at = needed_at + interval '1 minute',
  expires_at = expires_at + interval '1 minute' where id = pg_temp.k('r2');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) #>> '{detail,rule}', 'no_match',
  'one needed 31 min after it does not');
update public.passenger_requests set local_time = '08:00', needed_at = needed_at - interval '26 minutes',
  expires_at = expires_at - interval '26 minutes' where id = pg_temp.k('r2');
-- The corridor: 3 km from T1's line (Broummana, inland), with a quote at that point.
update public.passenger_requests set pin = 'SRID=4326;POINT(35.6400 33.8850)' where id = pg_temp.k('r2');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV')) #>> '{detail,rule}', 'no_match',
  'a pin outside the 3 km corridor: no_match');
update public.passenger_requests set pin = 'SRID=4326;POINT(35.5951 33.9235)' where id = pg_temp.k('r2');
-- The detour: over match.max_detour_s (1,200 s) on the quote.
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', p_detour_s => 1201)) #>> '{detail,rule}', 'no_match',
  'a detour over match.max_detour_s: no_match');
select ok(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', p_detour_s => 1200)) ? 'ok',
  'and one of exactly 1,200 s is in');

-- DL-11: the invite would expire at once: the pin's own expiry has passed (before the tick).
update public.passenger_requests set expires_at = now() - interval '1 second' where id = pg_temp.k('r2');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message', 'too_late',
  'a pin past its own expiry: too_late');
select is((pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) #>> '{detail,closed_at}')::timestamptz,
  now() - interval '1 second', 'closed_at is the pin''s expiry');
update public.passenger_requests set expires_at = needed_at - interval '15 minutes' where id = pg_temp.k('r2');

-- A free seat.
update public.trips set seats_total = 1 where id = pg_temp.k('t1');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message', 'trip_full',
  'a full trip: trip_full');
update public.trips set seats_total = 3 where id = pg_temp.k('t1');

-- One pending or accepted link per passenger and trip.
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r1'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r1'), 'U-DRV')) ->> 'message', 'duplicate_request',
  'R1 again while IV1 is pending: duplicate_request');
insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, scope, pickup_point, pickup_label, status, expires_at)
select 'request', t.id, pg_temp.uid('U-PIN'), t.driver_id, 'occurrence', 'SRID=4326;POINT(35.5951 33.9235)',
  'Jal el Dib roundabout', 'pending', least(t.departure_at - interval '15 minutes', now() + interval '12 hours')
from public.trips as t where t.id = pg_temp.k('t1');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) ->> 'message', 'duplicate_request',
  'the passenger''s own pending request on the trip: duplicate_request');
delete from public.ride_requests where passenger_id = pg_temp.uid('U-PIN') and trip_id = pg_temp.k('t1')
  and kind = 'request';

-- The caps (08 §9.2): invite.max_pending_per_trip pending invites on the trip (IV1 is one), then
-- invite.max_created_per_day a day.
update public.app_settings set value = '1' where key = 'invite.max_pending_per_trip';
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb')) -> 'detail',
  '{"limit": "invite.max_pending_per_trip", "max": 1}', 'the trip''s pending invites at the cap: rate_limited');
update public.app_settings set value = '8' where key = 'invite.max_pending_per_trip';
delete from private.rate_limit_counters where subject = pg_temp.uid('U-DRV')::text; -- the earlier calls of this file counted
update public.app_settings set value = '1' where key = 'invite.max_created_per_day';
select ok(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qb'), p_keep => true) ? 'request_id',
  'the day''s first invite goes');
update public.ride_requests set status = 'withdrawn' where passenger_id = pg_temp.uid('U-PIN') and kind = 'invite'
  and status = 'pending';
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'),
    'U-DRV')) -> 'detail' ->> 'limit', '1', 'the second, past invite.max_created_per_day (1): rate_limited');
update public.app_settings set value = '20' where key = 'invite.max_created_per_day';
delete from private.rate_limit_counters where subject = pg_temp.uid('U-DRV')::text;

-- The quote (03 §3.7 step 3): an invite quote the driver asked for, for this trip and pin, at the trip's route
-- version, its new stop at the pin, not expired.
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), null) -> 'detail',
  '{"field": "p_route_quote_id", "rule": "quote_unknown"}', 'no quote: quote_unknown');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('q1')) #>> '{detail,rule}', 'quote_unknown',
  'an insert quote (Q1, for RQ1): quote_unknown');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r1'), 'U-DRV')) #>> '{detail,rule}', 'quote_unknown',
  'a quote for another pin: quote_unknown');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-PIN')) #>> '{detail,rule}', 'quote_unknown',
  'a quote the passenger asked for: quote_unknown');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t2'), pg_temp.k('r2'), 'U-DRV')) #>> '{detail,rule}', 'quote_unknown',
  'a quote for another trip: quote_unknown');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', p_mode => 'insert')) #>> '{detail,rule}', 'quote_unknown',
  'an insert-mode quote naming the pin: quote_unknown');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', p_version => 1)) ->> 'message', 'route_changed',
  'a quote at an older route version: route_changed');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', 'SRID=4326;POINT(35.5960 33.9235)')) #>> '{detail,rule}',
  'quote_mismatch', 'a new stop 80 m off the pin: quote_mismatch');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'),
    pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', p_valid => interval '-1 second')) ->> 'message',
  'quote_expired', 'an expired quote: quote_expired');
-- A stop list that misses a live stop.
insert into k select 'qc', pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', p_drop_first => true);
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qc')) #>> '{detail,rule}',
  'quote_mismatch', 'a quote that drops a live stop: quote_mismatch');
-- A to-campus stop that breaks the promise needs the driver's acknowledgement (S0-104's "Invite anyway?").
insert into k select 'ql', pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV', p_breaks => true);
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('ql')) -> 'detail',
  (select jsonb_build_object('campus_eta_at', q.campus_eta_at, 'latest_arrival_at', t.latest_arrival_at, 'late_by_s', 240)
   from private.route_quotes as q, public.trips as t where q.id = pg_temp.k('ql') and t.id = pg_temp.k('t1')),
  'a late stop without ack: late_risk_not_acknowledged, with the numbers');
select ok((pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('ql'), true) #>> '{ok,request_id}') is not null,
  'with ack_late_risk the invite goes');

-- ---------------------------------------------------------------------------------------------------------------
-- 03 PR-3: removing the pin cancels its pending invites; the closed ones stay as they are.
select is(pg_temp.run('U-INV', format('select public.cancel_passenger_request(%L)', pg_temp.k('r1'))) ->> 'status',
  'cancelled', 'U-INV removes R1');
select is((select (status, closed_reason)::text from public.ride_requests where id = pg_temp.k('iv1')),
  '(cancelled,pin_cancelled)', 'IV1 is cancelled with it (pin_cancelled)');
select ok((select decided_at is not null from public.ride_requests where id = pg_temp.k('iv1')),
  'and decided');
select is(pg_temp.call('U-DRV', format('select count(*)::int from public.passenger_requests where id = %L',
  pg_temp.k('r1'))) -> 'ok', '0'::jsonb, 'the driver no longer reads R1');

-- 03 RQ-5: an invite past its expiry expires, and the driver is told (invite.expired), not the passenger.
insert into k select 'qd', pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'), 'U-DRV');
insert into res select pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.k('qd'), p_keep => true);
insert into k select 'id', (r.id) from public.ride_requests as r where r.passenger_id = pg_temp.uid('U-PIN')
  and r.kind = 'invite' and r.status = 'pending';
select ok(private.job_expire_requests((select expires_at from public.ride_requests where id = pg_temp.k('id'))) >= 1,
  'the tick at the invite''s expiry closes it');
select is((select status::text from public.ride_requests where id = pg_temp.k('id')), 'expired', 'expired');
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-DRV')
    and n.type = 'invite.expired' and n.dedupe_key = 'invite.expired:' || pg_temp.k('id')::text), 1,
  'invite.expired to the driver');
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-PIN')
    and n.type in ('invite.expired', 'request.expired')), 0, 'nothing to the passenger');
-- A request still tells its passenger (B31): RQ1.
select is((select count(*)::int from public.notifications as n where n.user_id = pg_temp.uid('U-REQ')
    and n.type = 'request.expired'), 1, 'RQ1, expired by the same tick, still tells its passenger');

-- ---------------------------------------------------------------------------------------------------------------
-- The table: an invite comes from a pin while it is pending (02 §6.4.3); its quote never reaches a member.
select throws_ok($$insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, pickup_label, expires_at)
    values ('invite', 'a2800000-0000-4000-8000-000000000001', (select user_id from tests.personas where code = 'U-UNR'),
      (select user_id from tests.personas where code = 'U-DRV'), 'x', now() + interval '1 hour')$$,
  '23514', null, 'a pending invite without a pin is refused (CHECK)');
select lives_ok($$update public.ride_requests set passenger_request_id = null
    where id = 'a3100000-0000-4000-8000-000000000002'$$, 'a closed invite (IV1, cancelled) may lose its pin (the pin''s 7-day deletion)');
select is(pg_temp.call('U-DRV', format('select to_jsonb(r.invite_quote_id) from public.ride_requests as r where r.id = %L',
  pg_temp.k('ia'))) ->> 'state', '42501', 'invite_quote_id is not granted');
select is((select count(*)::int from private.route_quotes where subject_passenger_request_id = pg_temp.k('r2')) > 0,
  true, 'an invite quote names its pin');

-- ---------------------------------------------------------------------------------------------------------------
-- The trip leaves scheduled (kept last: a trip never goes back): invalid_state.
update public.trips set status = 'boarding' where id = pg_temp.k('t1');
select is(pg_temp.invite('U-DRV', pg_temp.k('t1'), pg_temp.k('r2'), pg_temp.quote(pg_temp.k('t1'), pg_temp.k('r2'),
    'U-DRV')) -> 'detail', '{"status": "boarding"}', 'a boarding trip: invalid_state');

-- The function's privileges (T-FN-2).
select ok(has_function_privilege('authenticated', 'public.create_invite(uuid, uuid, text, uuid, boolean, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.create_invite(uuid, uuid, text, uuid, boolean, uuid)', 'execute')
  and not has_function_privilege('service_role', 'public.create_invite(uuid, uuid, text, uuid, boolean, uuid)', 'execute'),
  'create_invite: authenticated only');

select * from finish();
rollback;
