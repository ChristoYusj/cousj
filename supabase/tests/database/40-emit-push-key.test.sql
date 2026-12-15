-- B36 part 3c, the push key (design 03 §1.7 amended, §3.20 "Bulk operations", DL-17, T-OUT-5): private.emit
-- takes p_push_key as its last parameter. Every call still writes its own inbox row (deduped by dedupe_key), but
-- the outbox row is deduped by the push key, so one operation that emits several events to one member queues
-- one push for that member. The key is DL-17's '<operation>:<operation_id>:<recipient>': it must end with the
-- recipient's id, so no caller can let one member's push swallow another's. Without a key nothing changes.
-- Fictitious people only (the personas of 08 §7.1); everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(25);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- What a statement raises, as {state, message, detail (parsed)}; {"state": "none"} when it raises nothing.
create function pg_temp.error_of(p_sql text) returns jsonb
language plpgsql
as $$
declare
  v_state text;
  v_message text;
  v_detail text;
begin
  execute p_sql;
  return '{"state": "none"}';
exception when others then
  get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
  return jsonb_build_object('state', v_state, 'message', v_message,
    'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb else to_jsonb(nullif(v_detail, '')) end);
end;
$$;

create function pg_temp.invalid(p_field text, p_rule text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('state', 'PT400', 'message', 'invalid_input',
    'detail', jsonb_build_object('field', p_field, 'rule', p_rule))
$$;

create function pg_temp.inbox(p_user text, p_like text) returns bigint
language sql stable as $$
  select count(*) from public.notifications as n where n.user_id = pg_temp.uid(p_user) and n.dedupe_key like p_like
$$;
create function pg_temp.pushes(p_user text) returns bigint
language sql stable as $$
  select count(*) from private.notification_outbox as o where o.recipient_id = pg_temp.uid(p_user)
$$;

-- ---------------------------------------------------------------------------------------------------------
-- The signature: one function, the old five-argument one dropped, still owner-only and still the definer's.
select has_function('private', 'emit', array['text', 'uuid', 'jsonb', 'text', 'timestamp with time zone', 'text'],
  'private.emit takes the push key as its sixth parameter');
select hasnt_function('private', 'emit', array['text', 'uuid', 'jsonb', 'text', 'timestamp with time zone'],
  'the five-argument private.emit is dropped, so no caller can reach an old body');
select is((select count(*) from pg_catalog.pg_proc as p join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'emit'), 1::bigint, 'there is exactly one private.emit');
select is_definer('private', 'emit', array['text', 'uuid', 'jsonb', 'text', 'timestamp with time zone', 'text'],
  'private.emit is SECURITY DEFINER');
select is((select p.proconfig from pg_catalog.pg_proc as p join pg_catalog.pg_namespace as n
    on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'emit'),
  array['search_path=""'], 'private.emit sets search_path to empty');
select is((select pg_catalog.pg_get_function_arguments(p.oid) like '%p_push_key text DEFAULT NULL%'
    from pg_catalog.pg_proc as p join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'emit'), true, 'the push key defaults to null, so every caller still works');

insert into public.push_tokens (user_id, token, platform, app_version)
values (pg_temp.uid('U-ACC'), 'ExponentPushToken[b36-3c-acc]', 'android', '1.0.0'),
  (pg_temp.uid('U-REQ'), 'ExponentPushToken[b36-3c-req]', 'ios', '1.0.0');

-- ---------------------------------------------------------------------------------------------------------
-- T-OUT-5 at the emit boundary: one operation, five occurrences (a Mon–Fri series edit), five inbox rows and one
-- push for the standing passenger; the other passenger of the same operation gets their own one push.
select private.emit('trip.edited', pg_temp.uid('U-ACC'), jsonb_build_object('occurrence', g),
    'b36-3c:edit:' || g || ':' || pg_temp.uid('U-ACC'),
    now(), 'series_edit:5c000000-0000-4000-8000-000000000001:' || pg_temp.uid('U-ACC'))
  from generate_series(1, 5) as g;
select private.emit('trip.edited', pg_temp.uid('U-REQ'), jsonb_build_object('occurrence', g),
    'b36-3c:edit:' || g || ':' || pg_temp.uid('U-REQ'),
    now(), 'series_edit:5c000000-0000-4000-8000-000000000001:' || pg_temp.uid('U-REQ'))
  from generate_series(1, 5) as g;
select is(pg_temp.inbox('U-ACC', 'b36-3c:edit:%'), 5::bigint, 'T-OUT-5: five occurrences give five inbox rows');
select is(pg_temp.pushes('U-ACC'), 1::bigint, 'T-OUT-5: and exactly one push');
select is((select o.dedupe_key from private.notification_outbox as o where o.recipient_id = pg_temp.uid('U-ACC')),
  'series_edit:5c000000-0000-4000-8000-000000000001:' || pg_temp.uid('U-ACC'),
  'the outbox row is deduped by the push key (DL-17)');
select is((select n.dedupe_key from private.notification_outbox as o
    join public.notifications as n on n.id = o.notification_id where o.recipient_id = pg_temp.uid('U-ACC')),
  'b36-3c:edit:1:' || pg_temp.uid('U-ACC'), 'the push points at the first inbox row of the operation');
select is(pg_temp.pushes('U-REQ'), 1::bigint, 'the other recipient of the same operation gets their own one push');

-- A second operation is a second push; a retried call of the first changes nothing.
select private.emit('trip.edited', pg_temp.uid('U-ACC'), '{}', 'b36-3c:edit:1:' || pg_temp.uid('U-ACC'),
  now(), 'series_edit:5c000000-0000-4000-8000-000000000001:' || pg_temp.uid('U-ACC'));
select is(pg_temp.inbox('U-ACC', 'b36-3c:edit:%') || '/' || pg_temp.pushes('U-ACC'), '5/1',
  'the same event again writes no inbox row and no push (03 RC-22)');
select private.emit('trip.cancelled', pg_temp.uid('U-ACC'), '{}', 'b36-3c:cancel:1:' || pg_temp.uid('U-ACC'),
  now(), 'series_cancel:5c000000-0000-4000-8000-000000000002:' || pg_temp.uid('U-ACC'));
select is(pg_temp.pushes('U-ACC'), 2::bigint, 'another operation is another push');

-- Without a key, every push event is its own push, deduped by its own dedupe_key, as before.
select private.emit('trip.edited', pg_temp.uid('U-ACC'), '{}', 'b36-3c:plain:1');
select private.emit('trip.edited', pg_temp.uid('U-ACC'), '{}', 'b36-3c:plain:2');
select is((select count(*) from private.notification_outbox as o where o.dedupe_key like 'b36-3c:plain:%'),
  2::bigint, 'without a push key, the outbox row keeps the event''s dedupe_key');
select private.emit('trip.edited', pg_temp.uid('U-ACC'), '{}', null, now(), null);
select is(pg_temp.pushes('U-ACC'), 5::bigint, 'with neither key, the push is keyed by its own inbox row');

-- An in-app event under a push key still queues nothing.
select private.emit('request.withdrawn', pg_temp.uid('U-REQ'), '{}', 'b36-3c:inapp:1',
  now(), 'series_edit:5c000000-0000-4000-8000-000000000003:' || pg_temp.uid('U-REQ'));
select is(pg_temp.inbox('U-REQ', 'b36-3c:inapp:%') || '/' || pg_temp.pushes('U-REQ'), '1/1',
  'an in-app event writes its inbox row and no push, key or not');

-- The actor and block rules still come first: no inbox row, no push, and the key is not used up.
select pg_catalog.set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid('U-REQ'))::text, true);
select private.emit('trip.edited', pg_temp.uid('U-REQ'), '{}', 'b36-3c:self:1',
  now(), 'series_edit:5c000000-0000-4000-8000-000000000004:' || pg_temp.uid('U-REQ'));
select pg_catalog.set_config('request.jwt.claims', '', true);
select is(pg_temp.inbox('U-REQ', 'b36-3c:self:%') || '/' || pg_temp.pushes('U-REQ'), '0/1',
  'the actor gets nothing about their own action, key or not');
select private.emit('trip.edited', pg_temp.uid('U-REQ'), '{}', 'b36-3c:self:2',
  now(), 'series_edit:5c000000-0000-4000-8000-000000000004:' || pg_temp.uid('U-REQ'));
select is(pg_temp.pushes('U-REQ'), 2::bigint, 'so a later event of that operation still pushes');

-- ---------------------------------------------------------------------------------------------------------
-- The key's shape fails closed: it names its recipient, so it cannot suppress another member's push.
select is(pg_temp.error_of(format($$select private.emit('trip.edited', %L, '{}', 'b36-3c:bad:1', now(), %L)$$,
    pg_temp.uid('U-ACC'), 'series_edit:5c000000-0000-4000-8000-000000000001:' || pg_temp.uid('U-REQ'))),
  pg_temp.invalid('push_key', 'recipient'), 'a push key that names another recipient is refused');
select is(pg_temp.error_of(format($$select private.emit('trip.edited', %L, '{}', 'b36-3c:bad:2', now(), 'series_edit')$$,
    pg_temp.uid('U-ACC'))), pg_temp.invalid('push_key', 'recipient'), 'a push key without the recipient is refused');
select is(pg_temp.error_of(format($$select private.emit('trip.edited', %L, '{}', 'b36-3c:bad:3', now(), %L)$$,
    pg_temp.uid('U-ACC'), ':' || pg_temp.uid('U-ACC'))),
  pg_temp.invalid('push_key', 'recipient'), 'a push key with no operation before the recipient is refused');
select is(pg_temp.error_of(format($$select private.emit('trip.edited', %L, '{}', 'b36-3c:bad:4', now(), %L)$$,
    pg_temp.uid('U-ACC'), repeat('x', 200) || ':' || pg_temp.uid('U-ACC'))),
  pg_temp.invalid('push_key', 'length'), 'a push key over 200 characters is refused');
select is(pg_temp.error_of(format($$select private.emit('trip.edited', %L, '{}', 'b36-3c:bad:5', now(), %L)$$,
    pg_temp.uid('U-ACC'), 'series_edit:' || pg_temp.uid('U-ACC'))) ->> 'state',
  'none', 'the shortest valid key is <operation>:<recipient>');
select is(pg_temp.inbox('U-ACC', 'b36-3c:bad:%'), 1::bigint, 'a refused call writes no inbox row');
select is((select count(*) from private.notification_outbox as o where o.dedupe_key like 'b36-3c:bad:%'),
  0::bigint, 'and no push under its own dedupe_key');

select * from finish();
rollback;
