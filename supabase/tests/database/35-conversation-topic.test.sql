-- B35 part 1b, the conversation: Realtime topic (design 02 §5.4, §7.2; 03 §4.8; 08 §6.8 :650, §7.2 :747; BUILD-STEPS
-- B35): the conversation: branch of realtime_select (the two members while the thread is not purged, through
-- private.rls_conversation_topic), private.broadcast's message.created {message_id}, and the trigger that sends it
-- when a message is written, so no message text sits in realtime.messages. The live join is the integration suite's
-- (tools/realtime/user-topic.int.test.ts, PT-RT-01 conversation part). Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(30);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as a persona (or the owner) in a subtransaction that is always rolled back.
create function pg_temp.call(p_code text, p_sql text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    if p_code is not null then
      perform tests.authenticate_as(p_code);
    end if;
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
  return v;
end;
$$;

-- What a persona reads of a probe row on a topic, as Realtime's join check does (20-trip-read's helper; only the
-- probe is counted, since the fixtures' messages broadcast on their topics too).
create function pg_temp.reads(p_code text, p_topic text) returns text
language plpgsql as $$
declare
  v_state text;
  v_message text;
begin
  begin
    insert into realtime.messages (topic, extension, event, payload, private)
    values (p_topic, 'broadcast', 'probe', '{}', true);
    perform tests.authenticate_as(p_code);
    perform pg_catalog.set_config('realtime.topic', p_topic, true);
    raise exception using errcode = 'P0U01', message = (
      select count(*)::text from realtime.messages as m
      where m.topic = p_topic and m.extension = 'broadcast' and m.event = 'probe');
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
  end;
  return case when v_state = 'P0U01' then v_message else v_state end;
end;
$$;

-- What private.broadcast says to a call: 'ok', or the code and the detail's rule.
create function pg_temp.send(p_topic text, p_event text, p_payload text) returns text
language sql as $$
  select case when r ? 'ok' then 'ok' else concat_ws(' ', r ->> 'message', r #>> '{detail,rule}') end
  from (select pg_temp.call(null, format('select to_jsonb(true) from private.broadcast(%L, %L, %L::jsonb)', p_topic, p_event, p_payload)) as r) as x
$$;

create function pg_temp.msg(p_conv text) returns bigint
language sql stable as $$
  select min(m.id) from public.messages as m where m.conversation_id = p_conv::uuid
$$;

-- 1. The helper (02 §5.4, T-FN-2): an RLS helper, authenticated only; topic_uuid stays the owner's.
select ok(has_function_privilege('authenticated', 'private.rls_conversation_topic(text)', 'execute')
  and not has_function_privilege('anon', 'private.rls_conversation_topic(text)', 'execute')
  and not has_function_privilege('service_role', 'private.rls_conversation_topic(text)', 'execute')
  and not has_function_privilege('authenticated', 'private.topic_uuid(text)', 'execute'),
  'rls_conversation_topic: authenticated only; topic_uuid stays the owner''s');
select is((select p.prosecdef::text || ' ' || array_to_string(p.proconfig, ',') from pg_proc as p
  where p.oid = 'private.rls_conversation_topic(text)'::regprocedure), 'true search_path=""',
  'a SECURITY DEFINER helper with an empty search_path');

-- 2. The conversation: branch of realtime_select (02 §7.2; 08 :650, :747): the two members, no one else.
select is(pg_temp.reads('U-DRV', 'conversation:a3500000-0000-4000-8000-000000000001'), '1', 'the driver reads conversation:<C1>');
select is(pg_temp.reads('U-ACC', 'conversation:a3500000-0000-4000-8000-000000000001'), '1', 'the passenger reads conversation:<C1>');
select is(pg_temp.reads('U-REQ', 'conversation:a3500000-0000-4000-8000-000000000001'), '0', 'a member with a request on the trip reads nothing');
select is(pg_temp.reads('U-UNR', 'conversation:a3500000-0000-4000-8000-000000000001'), '0', 'an unrelated member reads nothing (PT-RT-02)');
select is(pg_temp.reads('MOD', 'conversation:a3500000-0000-4000-8000-000000000001'), '0', 'no staff branch (DM-9)');
select is(pg_temp.reads('U-CXL', 'conversation:a3500000-0000-4000-8000-000000000002'), '1',
  'Ccx: a cancelled booking''s thread stays readable by its members until purge (08 :650)');
select is(pg_temp.reads('U-BLK', 'conversation:a3500000-0000-4000-8000-000000000003'), '0', 'Cblk: the blocked member reads nothing');
select is(pg_temp.reads('U-DRV', 'conversation:a3500000-0000-4000-8000-000000000003'), '0', 'Cblk: nor does the blocker (02 :1098)');
select is(pg_temp.reads('U-DRV', 'conversation:not-a-uuid'), '0', 'a malformed topic reads nothing and does not error');
select is(pg_temp.reads('U-DRV', 'conversation:a2800000-0000-4000-8000-000000000001'), '0', 'a trip id is no conversation');
select is(pg_temp.reads('U-DRV', 'trip:a3500000-0000-4000-8000-000000000001'), '0',
  'C1''s id under trip: is refused: the branch checks its own prefix');
select is(pg_temp.reads('U-DRV', 'user:' || pg_temp.uid('U-DRV')), '1', 'the user: branch still holds');
-- A block made now cuts a new join at once (PT-RT-03); the residual window of an open channel carries ids only.
savepoint blocked_now;
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV'));
select is(pg_temp.reads('U-DRV', 'conversation:a3500000-0000-4000-8000-000000000001'), '0', 'after U-ACC blocks U-DRV, U-DRV reads nothing');
select is(pg_temp.reads('U-ACC', 'conversation:a3500000-0000-4000-8000-000000000001'), '0', 'and U-ACC neither');
rollback to savepoint blocked_now;

-- 3. private.broadcast's message.created (02 §7.2 :1931): {message_id} only, the id of a message of the topic's own
-- conversation, so no number can carry anything else.
select is(pg_temp.send('conversation:a3500000-0000-4000-8000-000000000001', 'message.created',
  format('{"message_id": %s}', pg_temp.msg('a3500000-0000-4000-8000-000000000001'))), 'ok', 'message.created with a C1 message''s id');
select is(pg_temp.send('conversation:a3500000-0000-4000-8000-000000000001', 'message.created',
  format('{"message_id": %s}', pg_temp.msg('a3500000-0000-4000-8000-000000000002'))), 'invalid_input current',
  'a message of another conversation is refused');
select is(pg_temp.send('conversation:a3500000-0000-4000-8000-000000000001', 'message.created', '{"message_id": 33893800}'),
  'invalid_input current', 'an id that is no message (a packed number) is refused');
select is(pg_temp.send('conversation:a3500000-0000-4000-8000-000000000001', 'message.created',
  format('{"message_id": "%s"}', pg_temp.msg('a3500000-0000-4000-8000-000000000001'))), 'invalid_input ids_and_states',
  'a message id as a string is refused');
select is(pg_temp.send('conversation:a3500000-0000-4000-8000-000000000001', 'message.created',
  format('{"message_id": %s.5}', pg_temp.msg('a3500000-0000-4000-8000-000000000001'))), 'invalid_input ids_and_states',
  'a fraction is refused');
select is(pg_temp.send('conversation:a3500000-0000-4000-8000-000000000001', 'message.created',
  format('{"message_id": %s, "body": "hi"}', pg_temp.msg('a3500000-0000-4000-8000-000000000001'))), 'invalid_input ids_and_states',
  'a body is refused: no message text in realtime.messages (02 :1125)');
select is(pg_temp.send('conversation:a3500000-0000-4000-8000-000000000001', 'message.created', '{}'),
  'invalid_input ids_and_states', 'the message id is required');
select is(pg_temp.send('trip:a2800000-0000-4000-8000-000000000001', 'message.created',
  format('{"message_id": %s}', pg_temp.msg('a3500000-0000-4000-8000-000000000001'))), 'invalid_input catalogue',
  'message.created only on its own prefix');
select is(pg_temp.send('conversation:a3500000-0000-4000-8000-000000000001', 'trip.updated',
  '{"trip_id": "a3500000-0000-4000-8000-000000000001", "edit_seq": 1, "route_version": 2}'), 'invalid_input catalogue',
  'and trip.updated only on trip:');

-- 4. The trigger (03 §4.8 "a Realtime broadcast to the conversation topic (trigger)"): a new message sends
-- message.created with its id alone on its conversation's topic, in the same transaction.
insert into public.messages (conversation_id, sender_id, kind, body)
values ('a3500000-0000-4000-8000-000000000001', pg_temp.uid('U-ACC'), 'text', 'Probe, a fictitious line.');
select is((select jsonb_build_object('event', m.event, 'private', m.private, 'keys',
    (select jsonb_agg(k order by k) from jsonb_object_keys(m.payload) as k), 'id', (m.payload ->> 'message_id')::bigint)
  from realtime.messages as m
  where m.topic = 'conversation:a3500000-0000-4000-8000-000000000001' and m.event = 'message.created'
  order by (m.payload ->> 'message_id')::bigint desc limit 1),
  jsonb_build_object('event', 'message.created', 'private', true, 'keys', '["id", "message_id"]'::jsonb,
    'id', (select max(id) from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001')),
  'a new message broadcasts message.created {message_id}, private, its id alone (Realtime adds its own id)');
select is((select count(*)::int from realtime.messages as m
  where m.topic like 'conversation:%' and m.payload::text like '%fictitious line%'), 0, 'no message text reaches realtime.messages');
select is((select count(*)::int from realtime.messages as m
  where m.topic = 'conversation:a3500000-0000-4000-8000-000000000001' and m.event = 'message.created'),
  (select count(*)::int from public.messages where conversation_id = 'a3500000-0000-4000-8000-000000000001'),
  'one message.created per message of C1 (the fixtures'' messages too)');
select ok(not has_function_privilege('authenticated', 'private.broadcast_message_created()', 'execute')
  and not has_function_privilege('service_role', 'private.broadcast_message_created()', 'execute'),
  'the trigger function is the owner''s only');
-- No client sends on the topic (08 :650): a member's own insert on conversation:<C1> is refused (review round 2).
select is((pg_temp.call('U-DRV', $s$
    with s as (select pg_catalog.set_config('realtime.topic', 'conversation:a3500000-0000-4000-8000-000000000001', true))
    insert into realtime.messages (topic, extension, event, payload, private)
    select 'conversation:a3500000-0000-4000-8000-000000000001', 'broadcast', 'message.created', '{"message_id": 1}', true
    from s returning to_jsonb(true)$s$) ->> 'state'), '42501',
  'a member''s own send on conversation:<C1> is refused (no client send, 08 :650)');

select * from finish();
rollback;
