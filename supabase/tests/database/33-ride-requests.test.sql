-- B31 part 1a, the ride requests table and the links it makes (design 02 §4, §5.3, §6.3.4, §6.4.3, §9, §12.1,
-- §12.2; 03 §3.4; 08 §6.3, §6.4, DM-5, DM-7): public.ride_requests with its CHECKs, keys and status edges; the
-- requester's link to the trip (private.rls_trip_requester, the block excluded), no stop row read directly (the
-- ends come through get_trip in part 1c; round 2), and branch (1) of the ride context, which opens the two members' profiles and cards. Who
-- reads which row is the generated matrix (supabase/tests/rls/); this file proves the rules and how the links
-- end. Fictitious people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(58);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement in a subtransaction: 'ok', or the SQLSTATE and the message when it raises.
create function pg_temp.state(p_sql text) returns text
language plpgsql as $$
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

-- One read as a persona, its single value as text (or the SQLSTATE when refused); rolled back.
create function pg_temp.read_as(p_code text, p_sql text) returns text
language plpgsql as $$
declare
  v text;
  v_state text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    raise exception using errcode = 'P0099', message = coalesce(v, '<null>');
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v = message_text;
    when others then
      get stacked diagnostics v_state = returned_sqlstate;
      v := v_state;
  end;
  return v;
end;
$$;

-- An insert into ride_requests as the owner: U-UNR's pending request on T2, with columns replaced.
create function pg_temp.rq_sql(p_over jsonb default '{}') returns text
language sql stable as $$
  select format(
    'insert into public.ride_requests (kind, trip_id, passenger_id, driver_id, pickup_point, pickup_label, note, status, '
    || 'expires_at) values (%s, %s, %s, %s, %s, %s, %s, %s, %s)',
    coalesce(p_over ->> 'kind', '''request'''),
    coalesce(p_over ->> 'trip_id', '''a2800000-0000-4000-8000-000000000002'''),
    coalesce(p_over ->> 'passenger_id', quote_literal(pg_temp.uid('U-UNR'))),
    coalesce(p_over ->> 'driver_id', quote_literal(pg_temp.uid('U-DRV'))),
    coalesce(p_over ->> 'pickup_point', '''SRID=4326;POINT(35.6176 33.9708)'''),
    coalesce(p_over ->> 'pickup_label', '''Jounieh highway exit'''),
    coalesce(p_over ->> 'note', 'null'),
    coalesce(p_over ->> 'status', '''pending'''),
    coalesce(p_over ->> 'expires_at', 'now() + interval ''12 hours'''))
$$;

-- 1. The table (02 §4, §6.4.3).
select enum_has_labels('public', 'ride_request_kind', array['request', 'invite'], 'ride_request_kind (02 §4)');
select enum_has_labels('public', 'request_scope', array['occurrence', 'weekly'], 'request_scope (02 §4)');
select enum_has_labels('public', 'ride_request_status',
  array['pending', 'accepted', 'declined', 'withdrawn', 'expired', 'cancelled'], 'ride_request_status (02 §4)');
select col_type_is('public', 'ride_requests', 'pickup_point', 'geography(Point,4326)', 'the pickup is a geography point');
select is((select row(r.kind, r.scope, r.status, r.passenger_id = pg_temp.uid('U-REQ'), r.driver_id = pg_temp.uid('U-DRV'))::text
  from public.ride_requests as r where r.id = 'a3100000-0000-4000-8000-000000000001'), '(request,occurrence,pending,t,t)',
  'RQ1: U-REQ''s pending request on T1, the driver copied');
select is(pg_temp.state(pg_temp.rq_sql()), 'ok', 'a pending request of U-UNR on T2 is accepted');
select matches(pg_temp.state(pg_temp.rq_sql(jsonb_build_object('passenger_id', quote_literal(pg_temp.uid('U-DRV'))))),
  '^23514 ', 'a driver cannot request its own trip (passenger_id <> driver_id)');
select matches(pg_temp.state(pg_temp.rq_sql('{"passenger_id": "null"}')), '^23514 ', 'a pending request has its passenger');
select is(pg_temp.state(pg_temp.rq_sql('{"passenger_id": "null", "status": "''withdrawn''"}')), 'ok',
  'a closed one may lose it (the passenger''s account deleted)');
select matches(pg_temp.state(pg_temp.rq_sql(jsonb_build_object('passenger_id', quote_literal(pg_temp.uid('U-PIN')),
  'note', quote_literal(repeat('n', 201))))), '^23514 ', 'a note over 200 characters is refused');
select is(pg_temp.state(pg_temp.rq_sql(jsonb_build_object('passenger_id', quote_literal(pg_temp.uid('U-PIN')),
  'note', quote_literal(repeat('n', 200))))), 'ok', 'a 200-character note is accepted');
select matches(pg_temp.state(pg_temp.rq_sql(jsonb_build_object('passenger_id', quote_literal(pg_temp.uid('U-PAST')),
  'pickup_label', quote_literal(repeat('l', 121))))), '^23514 ', 'a pickup label over 120 characters is refused');
select matches(pg_temp.state(pg_temp.rq_sql(jsonb_build_object('passenger_id', quote_literal(pg_temp.uid('U-PAST')),
  'pickup_label', ''''''))), '^23514 ', 'an empty pickup label is refused');
select matches(pg_temp.state(pg_temp.rq_sql('{"trip_id": "''a2800000-0000-4000-8000-000000000001''", "passenger_id": "''5b000000-0000-4000-8000-000000000003''"}')),
  '^23505 ', 'one pending link per passenger and trip (duplicate_request''s key)');
select matches(pg_temp.state(pg_temp.rq_sql('{"trip_id": "gen_random_uuid()"}')), '^23503 ', 'a request names a trip that exists');

-- 2. The status edges (02 §9; 03 §3.4): pending → every closed state; a closed one never reopens.
create function pg_temp.moved(p_to text) returns text
language plpgsql as $$
declare
  v uuid;
  v_booking uuid;
begin
  execute pg_temp.rq_sql(jsonb_build_object('passenger_id', quote_literal(pg_temp.uid('U-CXL')))) || ' returning id' into v;
  -- Since B33 an accepted request names its booking (ride_requests_booking_chk): a cancelled one of U-CXL on T2.
  if p_to = 'accepted' then
    insert into public.bookings (trip_id, passenger_id, driver_id, status, pickup_label, window_start_at, window_end_at,
      edit_seq_seen, cancelled_at)
    select t.id, pg_temp.uid('U-CXL'), t.driver_id, 'cancelled_by_passenger', 'Jounieh', t.departure_at, t.window_end_at, 1, now()
    from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000002'
    returning id into v_booking;
  end if;
  return pg_temp.state(format('update public.ride_requests set status = %L, booking_id = %L where id = %L', p_to, v_booking, v))
    || ' ' || pg_temp.state(format('update public.ride_requests set status = ''pending'' where id = %L', v))
    || pg_temp.state(format('delete from public.ride_requests where id = %L', v));
end;
$$;
select is(pg_temp.moved('accepted'), 'ok PT409 invalid_stateok', 'pending → accepted, never back');
select is(pg_temp.moved('declined'), 'ok PT409 invalid_stateok', 'pending → declined, never back');
select is(pg_temp.moved('withdrawn'), 'ok PT409 invalid_stateok', 'pending → withdrawn, never back');
select is(pg_temp.moved('expired'), 'ok PT409 invalid_stateok', 'pending → expired, never back');
select is(pg_temp.moved('cancelled'), 'ok PT409 invalid_stateok', 'pending → cancelled, never back');
select is((select pg_temp.state(format('update public.ride_requests set status = ''accepted'' where id = %L', r.id))
  from public.ride_requests as r where r.passenger_id is null and r.status = 'withdrawn'),
  'PT409 invalid_state', 'withdrawn → accepted is refused');

-- 3. The requester's link (02 §5.3; DM-7), as the caller only.
select ok((select p.prosecdef and p.proconfig = array['search_path=""'] from pg_catalog.pg_proc as p
  where p.oid = 'private.rls_trip_requester(uuid)'::regprocedure), 'rls_trip_requester is security definer with search_path = ''''');
select ok(has_function_privilege('authenticated', 'private.rls_trip_requester(uuid)', 'execute')
  and not has_function_privilege('anon', 'private.rls_trip_requester(uuid)', 'execute'),
  'authenticated may execute it, anon may not (T-FN-2)');
select is(pg_temp.read_as('U-REQ', 'select private.rls_trip_requester(''a2800000-0000-4000-8000-000000000001'')::text'), 'true',
  'U-REQ, with RQ1 pending, is a requester of T1');
select is(pg_temp.read_as('U-REQ', 'select private.rls_trip_linked(''a2800000-0000-4000-8000-000000000001'')::text'), 'true',
  'and so linked to it');
select is(pg_temp.read_as('U-REQ', 'select private.rls_trip_participant(''a2800000-0000-4000-8000-000000000001'')::text'), 'false',
  'but no participant (no booking): the trip: topic stays the car''s');
select is(pg_temp.read_as('U-UNR', 'select private.rls_trip_requester(''a2800000-0000-4000-8000-000000000001'')::text'), 'false',
  'U-UNR is not');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trips where id = ''a2800000-0000-4000-8000-000000000001'''), '1',
  'U-REQ reads T1');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trip_stops '
  || 'where trip_id = ''a2800000-0000-4000-8000-000000000001'''), '0',
  'but no stop row of T1, not even its ends: a stop''s leg and seq would place a pickup (round 2, fail closed; get_trip, 1c)');
-- A live pickup too (round 1): since B33 the fixtures give T1 one, B1's at seq 1 (the campus end at seq 2).
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trip_stops '
  || 'where trip_id = ''a2800000-0000-4000-8000-000000000001'''), '0',
  'nor a live pickup (round 1), nor the ends beside it (round 2)');
select is(pg_temp.read_as('U-DRV', 'select count(*)::text from public.trip_stops where trip_id = ''a2800000-0000-4000-8000-000000000001'' '
  || 'and kind = ''pickup'' and status = ''pending'''), '1', 'while the driver reads it');
select is(pg_temp.read_as('U-REQ', 'select count(owner_id)::text from public.trip_stops'), '42501', 'never a stop''s owner');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trips where id = ''a2800000-0000-4000-8000-000000000002'''), '0',
  'nor T2, which it has not requested');

-- 4. Branch (1) of the ride context (02 §5.3): the pending request links the two members both ways.
select ok(private.in_ride_context(pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV'))
  and private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-REQ')), 'U-REQ and U-DRV are in each other''s ride context');
select ok(not private.in_ride_context(pg_temp.uid('U-PAST'), pg_temp.uid('U-DRV')) and not private.in_ride_context(null, pg_temp.uid('U-DRV')),
  'U-PAST, with no pending request, is not, nor a null viewer');
select ok(private.in_ride_context(pg_temp.uid('U-UNR'), pg_temp.uid('U-DRV')) and private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-UNR')),
  'U-UNR''s pending request on T2 (section 1) links it and U-DRV both ways (round 1)');
select is(pg_temp.read_as('U-REQ', format('select first_name from public.profiles where id = %L', pg_temp.uid('U-DRV'))), 'Karim',
  'U-REQ reads U-DRV''s profile');
select is(pg_temp.read_as('U-DRV', format('select first_name from public.profiles where id = %L', pg_temp.uid('U-REQ'))), 'Jad',
  'and U-DRV reads U-REQ''s');
select is(pg_temp.read_as('U-DRV', format('select public.get_person_card(%L) ->> ''verified''', pg_temp.uid('U-REQ'))), 'false',
  'U-DRV gets U-REQ''s card, verified false (02 §12.3)');
select is(pg_temp.read_as('U-UNR', format('select public.get_person_card(%L)::text', pg_temp.uid('U-REQ'))), 'PT404',
  'U-UNR gets not_found on U-REQ: two requesters of the same driver are not linked');
update public.profile_private set account_status = 'banned' where user_id = pg_temp.uid('U-REQ');
select ok(not private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-REQ')), 'a banned subject is outside every context');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trips where id = ''a2800000-0000-4000-8000-000000000001''')
  || ' ' || pg_temp.read_as('U-REQ', 'select count(*)::text from public.trip_stops where trip_id = ''a2800000-0000-4000-8000-000000000001'''), '0 0',
  'a banned requester reads neither T1 nor its stops while RQ1 is pending (DM-8; round 1)');
update public.profile_private set account_status = 'deleting' where user_id = pg_temp.uid('U-REQ');
select ok(not private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-REQ')), 'a deleting subject is outside every context (round 1)');
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '1 day'
where user_id = pg_temp.uid('U-REQ');
select ok(not private.in_ride_context(pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV')), 'a suspended viewer has none');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trips where id = ''a2800000-0000-4000-8000-000000000001''')
  || ' ' || pg_temp.read_as('U-REQ', 'select count(*)::text from public.trip_stops where trip_id = ''a2800000-0000-4000-8000-000000000001'''), '0 0',
  'nor does a suspended requester read T1 or its stops (DM-8; round 1)');
update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid('U-REQ');

-- 5. A block ends the links at once (DM-7), both ways, and the request row leaves both members' direct reads
-- (03 §3.17, 08 V-5: the driver must not keep the blocker's exact pickup and note; round 2).
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV'));
select is(pg_temp.read_as('U-REQ', 'select private.rls_trip_requester(''a2800000-0000-4000-8000-000000000001'')::text'), 'false',
  'once U-REQ blocks the driver, it is no requester of T1');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trip_stops where trip_id = ''a2800000-0000-4000-8000-000000000001'''), '0',
  'and reads none of its stops');
select ok(not private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-REQ')), 'nor is there a ride context');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.ride_requests where id = ''a3100000-0000-4000-8000-000000000001''')
  || ' ' || pg_temp.read_as('U-DRV', 'select count(*)::text from public.ride_requests where id = ''a3100000-0000-4000-8000-000000000001'''), '0 0',
  'neither member reads RQ1 directly while U-REQ blocks the driver (round 2)');
delete from public.blocks where blocker_id = pg_temp.uid('U-REQ');
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-DRV'), pg_temp.uid('U-REQ'));
select is(pg_temp.read_as('U-REQ', 'select private.rls_trip_requester(''a2800000-0000-4000-8000-000000000001'')::text'), 'false',
  'once the driver blocks U-REQ, it is no requester of T1 either (round 1)');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trip_stops where trip_id = ''a2800000-0000-4000-8000-000000000001'''), '0',
  'and reads none of its stops');
select ok(not private.in_ride_context(pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV')), 'nor is there a ride context this way');
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.ride_requests where id = ''a3100000-0000-4000-8000-000000000001''')
  || ' ' || pg_temp.read_as('U-DRV', 'select count(*)::text from public.ride_requests where id = ''a3100000-0000-4000-8000-000000000001'''), '0 0',
  'nor while the driver blocks U-REQ (round 2)');
delete from public.blocks where blocker_id = pg_temp.uid('U-DRV') and blocked_id = pg_temp.uid('U-REQ');

-- 6. A closed request ends the links (03 §3.4: only a pending request links).
update public.ride_requests set status = 'withdrawn', decided_at = now() where id = 'a3100000-0000-4000-8000-000000000001';
select is(pg_temp.read_as('U-REQ', 'select count(*)::text from public.trips where id = ''a2800000-0000-4000-8000-000000000001'''), '0',
  'after a withdrawal U-REQ reads T1 no more');
select is(pg_temp.read_as('U-REQ', format('select count(*)::text from public.profiles where id = %L', pg_temp.uid('U-DRV'))), '0',
  'nor U-DRV''s profile');
select is(pg_temp.read_as('U-DRV', 'select count(*)::text from public.ride_requests where id = ''a3100000-0000-4000-8000-000000000001'''), '1',
  'the driver still reads the closed request (02 §6.4.3: the two members)');
select is(pg_temp.state(pg_temp.rq_sql(jsonb_build_object('trip_id', quote_literal('a2800000-0000-4000-8000-000000000001'),
  'passenger_id', quote_literal(pg_temp.uid('U-REQ'))))), 'ok',
  'after the withdrawal U-REQ may request T1 again: the key holds pending rows only (round 1)');
select matches(pg_temp.state(pg_temp.rq_sql(jsonb_build_object('trip_id', quote_literal('a2800000-0000-4000-8000-000000000001'),
  'passenger_id', quote_literal(pg_temp.uid('U-REQ'))))), '^23505 ', 'but not twice while pending');

select * from finish();
rollback;
