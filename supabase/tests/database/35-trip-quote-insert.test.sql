-- B15 part 5a, the database side of the trip-quote Edge Function's insert mode (03 §3.7, §4.3; 04 §3.3.2): the
-- driver's quote for accepting one pending request on its trip. public.begin_insert_quote is the member's own call,
-- made by the function with the member's token (the trip's driver only, the request pending, the trip open with a
-- free seat, the 30-a-minute limit shared with publish quotes); svc.insert_quote_context is the function's read with
-- the service key (the trip's live stops, the request's pin and label, the campus end, the settings and the
-- holidays). Who may execute what is the generated matrix (supabase/tests/rpc/). Fictitious rows only; everything
-- rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(32);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$ select p.user_id from tests.personas as p where p.code = p_code $$;
create function pg_temp.set(p_key text, p_value jsonb) returns void
language sql as $$ update public.app_settings set value = p_value where key = p_key $$;

-- A call as a persona: {ok: answer} or {message, detail, hint}; rolled back unless p_keep.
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
  select case when p ? 'ok' then 'ok'
    else concat_ws(' ', p ->> 'message', p #>> '{detail,field}', p #>> '{detail,rule}', p #>> '{detail,state}') end
$$;
-- p_sql as p_code after p_setup (an owner statement), all rolled back: a state the transition rules never undo.
create function pg_temp.after(p_setup text, p_code text, p_sql text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_detail text;
begin
  begin
    execute p_setup;
    v := pg_temp.call(p_code, p_sql);
    raise exception using errcode = 'P0098', message = 'rollback', detail = v::text;
  exception when sqlstate 'P0098' then
    get stacked diagnostics v_detail = pg_exception_detail;
    v := v_detail::jsonb;
  end;
  return v;
end;
$$;
-- begin_insert_quote's call text; RQ1 by default (U-REQ's pending request on U-DRV's T1).
create function pg_temp.b(p_request uuid default 'a3100000-0000-4000-8000-000000000001') returns text
language sql immutable as $$ select format('select public.begin_insert_quote(%L::uuid)', p_request) $$;
create function pg_temp.ctx(p_request uuid default 'a3100000-0000-4000-8000-000000000001') returns jsonb
language sql as $$
  select pg_temp.call('svc', format('select svc.insert_quote_context(%L::uuid)', p_request))
$$;

-- 1. begin_insert_quote: the function.
select is_definer('public', 'begin_insert_quote', array['uuid'], 'begin_insert_quote is SECURITY DEFINER');
select volatility_is('public', 'begin_insert_quote', array['uuid'], 'volatile',
  'begin_insert_quote is VOLATILE (it counts the limit)');
select is((select p.proconfig from pg_proc as p where p.oid = 'public.begin_insert_quote(uuid)'::regprocedure),
  array['search_path=""'], 'begin_insert_quote pins an empty search_path');

-- 2. The answer: the driver's own id and the request's trip, nothing else.
select is(pg_temp.call('U-DRV', pg_temp.b()),
  jsonb_build_object('ok', jsonb_build_object('requested_by', pg_temp.uid('U-DRV'),
    'trip_id', 'a2800000-0000-4000-8000-000000000001'::uuid)),
  'the trip''s driver gets its own id as requested_by, and the trip');

-- 3. Only the trip's driver (#216: an insert quote's requester is the driver), and never a block's other side.
select is(pg_temp.out(pg_temp.call('U-REQ', pg_temp.b())), 'not_found request_id',
  'the requester is not_found: an insert quote is the driver''s (#216)');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.b())), 'not_found request_id', 'an unrelated member is not_found');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b('00000000-0000-4000-8000-000000000000'))),
  'not_found request_id', 'a missing request is not_found');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(null))), 'not_found request_id', 'a null request is not_found');
select is(pg_temp.out(pg_temp.call('U-NEW', pg_temp.b())), 'account_inactive', 'the caller is checked first');
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV'));
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b())), 'not_found request_id',
  'a block either way is not_found, as every read of the request answers (03 §1.3)');
delete from public.blocks where blocker_id = pg_temp.uid('U-REQ');

-- 4. The request pending, the trip open with a free seat.
select is(pg_temp.out(pg_temp.after('update public.ride_requests set status = ''declined'' '
    || 'where id = ''a3100000-0000-4000-8000-000000000001''', 'U-DRV', pg_temp.b())), 'invalid_state declined',
  'a request no longer pending is invalid_state');
select is(pg_temp.out(pg_temp.after('update public.trips set status = ''cancelled'', cancelled_at = now() '
    || 'where id = ''a2800000-0000-4000-8000-000000000001''', 'U-DRV', pg_temp.b())), 'invalid_state trip cancelled',
  'a trip no longer scheduled is invalid_state, as accept answers');
create temp table full_trip as select pg_temp.after('update public.trips set seats_total = 1 '
  || 'where id = ''a2800000-0000-4000-8000-000000000001''', 'U-DRV', pg_temp.b()) as r;
select is((select pg_temp.out(r) from full_trip), 'seat_unavailable', 'a full trip has no room to quote, as accept answers');
select is((select r ->> 'state' from full_trip), 'PT409', 'seat_unavailable is a 409');

-- 5. The limit: the same 30 a minute as publish quotes, one counter (03 §4.3).
select pg_temp.set('limits.quotes_per_min', '1');
delete from private.rate_limit_counters where subject = pg_temp.uid('U-DRV')::text;
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(), true)), 'ok', 'the first quote of the minute');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b())), 'rate_limited', 'the second is rate_limited');
select is(pg_temp.out(pg_temp.call('U-DRV', format('select public.begin_trip_quote(''publish'', %L::uuid, '
  || '''to_campus'', 33.92353, 35.59512)', (select c.id from public.campuses as c where c.code = 'CST')))),
  'rate_limited', 'and a publish quote shares the counter');
select pg_temp.set('limits.quotes_per_min', '30');
delete from private.rate_limit_counters where subject = pg_temp.uid('U-DRV')::text;

-- 6. svc.insert_quote_context: the function.
select is_definer('svc', 'insert_quote_context', array['uuid'], 'insert_quote_context is SECURITY DEFINER');
select volatility_is('svc', 'insert_quote_context', array['uuid'], 'stable', 'insert_quote_context is STABLE');
select is((select p.proconfig from pg_proc as p where p.oid = 'svc.insert_quote_context(uuid)'::regprocedure),
  array['search_path=""'], 'insert_quote_context pins an empty search_path');

-- 7. The answer: the trip, its live stops in order (the removed pickup left out), the request's own pin and label.
create temp table c as select (pg_temp.ctx()) -> 'ok' as v;
select is((select jsonb_build_object('trip_id', v -> 'trip_id', 'route_version', v -> 'route_version',
    'direction', v -> 'direction', 'route_distance_m', v -> 'route_distance_m', 'route_duration_s', v -> 'route_duration_s')
  from c),
  '{"trip_id": "a2800000-0000-4000-8000-000000000001", "route_version": 2, "direction": "to_campus",
    "route_distance_m": 20300, "route_duration_s": 1320}'::jsonb,
  'the trip''s id, route version, direction and current route');
select is((select (v ->> 'departure_at')::timestamptz = t.departure_at
    and (v ->> 'latest_arrival_at')::timestamptz = t.latest_arrival_at
  from c, public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'), true,
  'its departure and its promise');
select is((select string_agg(concat_ws(':', s ->> 'seq', s ->> 'kind', s ->> 'label',
    (s ->> 'promised_at') is not null), ' ' order by (s ->> 'seq')::int) from c, jsonb_array_elements(v -> 'stops') as s),
  '0:origin:Kaslik:f 1:pickup:Zouk Mosbeh roundabout:t 2:destination:CST Mar Roukoz:f',
  'the live stops in order, with the pickup''s promise; the removed pickup is left out');
select is((select bool_and(s.id::text = e ->> 'id' and (e ->> 'planned_eta_at')::timestamptz = s.planned_eta_at
    and (e -> 'leg_duration_s') = coalesce(to_jsonb(s.leg_duration_s), 'null'::jsonb))
  from c, jsonb_array_elements(v -> 'stops') as e join public.trip_stops as s on s.id = (e ->> 'id')::uuid),
  true, 'each stop with its id, its planned time and its stored leg');
select is((select v -> 'stops' -> 1 -> 'point' from c), '[35.6106, 33.9532]'::jsonb,
  'a stop''s point as [lng, lat]');
select is((select v -> 'request' from c),
  '{"id": "a3100000-0000-4000-8000-000000000001", "point": [35.6176, 33.9708], "label": "Jounieh highway exit"}'::jsonb,
  'the request''s own pin and label, as the store compares them (1 m)');
select is((select jsonb_build_object('campus', v -> 'campus' -> 'label', 'snap', v -> 'settings' -> 'max_snap_m',
    'holidays', jsonb_typeof(v -> 'holidays'), 'home', v ? 'home_label') from c),
  '{"campus": "CST Mar Roukoz", "snap": 500, "holidays": "array", "home": false}'::jsonb,
  'the campus end, the settings and the holidays of svc.quote_context, without its home label');

-- 8. The same request rules as begin_insert_quote, for the service.
select is(pg_temp.out(pg_temp.ctx('00000000-0000-4000-8000-000000000000')), 'not_found request_id',
  'a missing request is not_found');
select is(pg_temp.out(pg_temp.after('update public.ride_requests set status = ''withdrawn'' '
    || 'where id = ''a3100000-0000-4000-8000-000000000001''', 'svc',
    'select svc.insert_quote_context(''a3100000-0000-4000-8000-000000000001'')')), 'invalid_state withdrawn',
  'a request no longer pending is invalid_state');
select is(pg_temp.out(pg_temp.after('update public.trips set status = ''boarding'' '
    || 'where id = ''a2800000-0000-4000-8000-000000000001''', 'svc',
    'select svc.insert_quote_context(''a3100000-0000-4000-8000-000000000001'')')), 'invalid_state trip boarding',
  'a trip no longer scheduled is invalid_state');
select is(pg_temp.out(pg_temp.after('update public.trips set seats_total = 1 '
    || 'where id = ''a2800000-0000-4000-8000-000000000001''', 'svc',
    'select svc.insert_quote_context(''a3100000-0000-4000-8000-000000000001'')')), 'seat_unavailable',
  'a full trip is seat_unavailable');
select is((pg_temp.call('U-DRV', 'select svc.insert_quote_context(''a3100000-0000-4000-8000-000000000001'')')) ->> 'state',
  '42501', 'a member cannot call it');

select * from finish();
rollback;
