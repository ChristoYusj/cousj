-- B32 part 1b, A (03 §3.3 PR-3, §4.4's cancel row; 02 §6.4.1, §7.1; 05 M13; 08 V-3): a pin's owner reads its pins
-- through list_my_passenger_requests and get_passenger_request and removes an open one with cancel_passenger_request;
-- anyone else gets not_found and never the point. The per-persona grants are the generated rpc tests. On the fixture
-- pins R1 (U-INV), R2 (U-PIN) and R3 (U-BLK), to CST tomorrow at 08:00; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(20);
set local search_path = "$user", public, extensions;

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

-- 'ok', or the error's message, then its field when it names one.
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else concat_ws(' ', p ->> 'message', p #>> '{detail,field}') end
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- list_my_passenger_requests (05 M13 Sent): the caller's own open pins, with what the card shows.
select is(pg_temp.call('U-PIN', 'select public.list_my_passenger_requests()') #>> '{ok,0,id}',
  'a3200000-0000-4000-8000-000000000002', 'the owner lists its open pin (R2)');
select is(jsonb_array_length(pg_temp.call('U-PIN', 'select public.list_my_passenger_requests()') -> 'ok'), 1,
  'and only its own, not R1 or R3');
select ok((pg_temp.call('U-PIN', 'select public.list_my_passenger_requests()') #> '{ok,0}') ?& array['id', 'campus',
  'direction', 'pin', 'pin_label', 'local_date', 'local_time', 'time_kind', 'needed_at', 'note', 'status',
  'expires_at'], 'with the fields the Sent card needs (05 M13)');
select is(pg_temp.call('U-PIN', 'select public.list_my_passenger_requests()') #> '{ok,0,pin}',
  '{"lat": 33.9235, "lng": 35.5951}'::jsonb, 'its own point, as it typed it');
select is(pg_temp.call('U-PIN', 'select public.list_my_passenger_requests()') #>> '{ok,0,local_time}', '08:00',
  'the time as HH:MM');
select is(pg_temp.call('U-DRV', 'select public.list_my_passenger_requests()') -> 'ok', '[]'::jsonb,
  'a member with no pin gets an empty list, never another''s pin');
select is(pg_temp.out(pg_temp.call('U-SUS', 'select public.list_my_passenger_requests()')), 'account_inactive',
  'a suspended member is refused');

-- ---------------------------------------------------------------------------------------------------------------
-- get_passenger_request (05 M13): one of the caller's pins; not_found to anyone else, so it never reveals the pin.
select is(pg_temp.call('U-PIN', $$select public.get_passenger_request('a3200000-0000-4000-8000-000000000002')$$)
  #>> '{ok,pin_label}', 'Jal el Dib roundabout', 'the owner reads its pin');
select is(pg_temp.out(pg_temp.call('U-DRV', $$select public.get_passenger_request('a3200000-0000-4000-8000-000000000002')$$)),
  'not_found passenger_request_id', 'a driver gets not_found (08 V-3: pins reach drivers only as areas)');
select is(pg_temp.out(pg_temp.call('U-PIN', $$select public.get_passenger_request('a3200000-0000-4000-8000-000000000001')$$)),
  'not_found passenger_request_id', 'another passenger''s pin is not_found');
select is(pg_temp.call('U-DRV', $$select public.get_passenger_request('a3200000-0000-4000-8000-000000000002')$$)::text
  ~ '33\.9|35\.5', false, 'no coordinate in the refusal');
select is(pg_temp.out(pg_temp.call('U-PIN', $$select public.get_passenger_request('a3200000-0000-4000-8000-0000000000ff')$$)),
  'not_found passenger_request_id', 'a missing pin is the same not_found');

-- ---------------------------------------------------------------------------------------------------------------
-- cancel_passenger_request (03 PR-3, Remove my request): the owner, an open pin.
select is(pg_temp.out(pg_temp.call('U-DRV', $$select public.cancel_passenger_request('a3200000-0000-4000-8000-000000000002')$$)),
  'not_found passenger_request_id', 'only the owner removes a pin');
select is(pg_temp.run('U-PIN', $$select public.cancel_passenger_request('a3200000-0000-4000-8000-000000000002')$$),
  '{"status": "cancelled", "passenger_request_id": "a3200000-0000-4000-8000-000000000002"}'::jsonb,
  'Remove my request answers the pin and its new status');
select is((select status::text from public.passenger_requests where id = 'a3200000-0000-4000-8000-000000000002'),
  'cancelled', 'the pin is cancelled');
select is((select concat_ws(' ', r ->> 'message', r #>> '{detail,status}') from pg_temp.call('U-PIN',
    $$select public.cancel_passenger_request('a3200000-0000-4000-8000-000000000002')$$) as r),
  'invalid_state cancelled', 'a closed pin cannot be removed again: invalid_state with its status');
select is(pg_temp.call('U-PIN', $$select public.get_passenger_request('a3200000-0000-4000-8000-000000000002')$$)
  #>> '{ok,status}', 'cancelled', 'the owner still reads a closed pin (any state)');
select is(pg_temp.call('U-PIN', 'select public.list_my_passenger_requests()') -> 'ok', '[]'::jsonb,
  'and the Sent list no longer shows it');

-- An open pin whose expiry has passed but that the minute tick has not reached yet (part 1c) is no longer listed.
select is(jsonb_array_length(pg_temp.call('U-INV', 'select public.list_my_passenger_requests()') -> 'ok'), 1,
  'R1 is listed while open and ahead of its expiry');
update public.passenger_requests set expires_at = now() - interval '1 minute'
where id = 'a3200000-0000-4000-8000-000000000001';
select is(pg_temp.call('U-INV', 'select public.list_my_passenger_requests()') -> 'ok', '[]'::jsonb,
  'and not once its expiry has passed, before the tick');

select * from finish();
rollback;
