-- B35 part 1b (design 02 §5.4, §7.2 :1931, :1943; 03 §4.8; 08 §6.8 :650, §7.2 :747; BUILD-STEPS B35): the
-- conversation: Realtime topic. Its branch of realtime_select lets the thread's two members join while it is not
-- purged, unless a block separates them (private.rls_conversation_topic, the trip: branch's form of B28 part 2b);
-- private.broadcast learns message.created {message_id}, the id of a message of the topic's own conversation; and a
-- trigger on public.messages sends it, so no message text sits in realtime.messages (02 :1125). No client sends on
-- this topic (realtime.messages has no INSERT policy until B38a's live: branch).

-- 02 §5.1, §7.2: the conversation: branch's question about the caller. An RLS helper wraps topic_uuid, so
-- authenticated executes only private.rls_* (02 T-FN-2); a malformed topic reads nothing.
create function private.rls_conversation_topic(p_topic text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.rls_conversation_member(private.topic_uuid(p_topic)), false)
$$;
revoke all on function private.rls_conversation_topic(text) from public, anon, service_role;
grant execute on function private.rls_conversation_topic(text) to authenticated;

-- 02 §7.2: B28's policy with the conversation: branch. Each branch checks its own prefix, and the row's topic stays
-- the joined one (B12).
drop policy realtime_select on realtime.messages;
create policy realtime_select on realtime.messages for select to authenticated using (
  realtime.messages.extension = 'broadcast'
  and realtime.messages.topic = (select realtime.topic())
  and (
    (select realtime.topic()) = 'user:' || (select auth.uid())::text
    or ((select realtime.topic()) like 'trip:%' and private.rls_trip_topic((select realtime.topic())))
    or ((select realtime.topic()) like 'conversation:%' and private.rls_conversation_topic((select realtime.topic())))
  )
);

-- 03 §1.7, 02 §7.2, 08 §6.8: as B28 wrote it, with the conversation: prefix and its event, message.created
-- {message_id}. The id is a whole number of digits only (a bigint identity, kind row_id), and it must be a message
-- of the topic's own conversation, so no number that is not a real message id can ride on it.
create or replace function private.broadcast(p_topic text, p_event text, p_payload jsonb) returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_prefix text;
  v_key text;
  v_value jsonb;
  v_kinds jsonb;
  v_required text[];
  v_ok boolean;
begin
  if p_topic is null
    or p_topic !~ '^[a-z]+:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'topic', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  v_prefix := split_part(p_topic, ':', 1);
  if v_prefix not in ('user', 'trip', 'conversation') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'topic', 'rule', 'prefix')::text, hint = 'errors.invalid_input';
  end if;
  if p_event is null or not (
    (v_prefix = 'user' and p_event in ('notification.created', 'account.changed'))
    or (v_prefix = 'trip' and p_event = 'trip.updated')
    or (v_prefix = 'conversation' and p_event = 'message.created')) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'event', 'rule', 'catalogue')::text, hint = 'errors.invalid_input';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'object')::text, hint = 'errors.invalid_input';
  end if;
  if (select count(*) from jsonb_object_keys(p_payload)) > 8 then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'size')::text, hint = 'errors.invalid_input';
  end if;
  -- Each event's keys, the kind of value each takes, and the keys it must carry (02 §7.2; 05 §8).
  v_kinds := case p_event
    when 'notification.created' then '{"notification_id": "uuid"}'::jsonb
    when 'account.changed' then '{"status": "account_status"}'::jsonb
    when 'trip.updated' then '{"trip_id": "topic_uuid", "edit_seq": "counter", "route_version": "counter"}'::jsonb
    when 'message.created' then '{"message_id": "row_id"}'::jsonb
  end;
  v_required := case p_event
    when 'notification.created' then array['notification_id']
    when 'account.changed' then array['status']
    when 'trip.updated' then array['trip_id', 'edit_seq', 'route_version']
    when 'message.created' then array['message_id']
  end;
  for v_key, v_value in select e.key, e.value from jsonb_each(p_payload) as e loop
    if v_key in ('lat', 'lng', 'lon', 'long', 'latitude', 'longitude', 'coord', 'coords', 'coordinates',
                 'position', 'location', 'geom', 'geometry', 'point') then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'payload', 'rule', 'coordinate')::text, hint = 'errors.invalid_input';
    end if;
    v_ok := case v_kinds ->> v_key
      when 'uuid' then jsonb_typeof(v_value) = 'string'
        and (v_value #>> '{}') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      when 'topic_uuid' then jsonb_typeof(v_value) = 'string' and (v_value #>> '{}') = split_part(p_topic, ':', 2)
      when 'counter' then jsonb_typeof(v_value) = 'number' and (v_value #>> '{}') ~ '^[0-9]{1,10}$'
        and (v_value #>> '{}')::bigint <= 2147483647
      when 'row_id' then jsonb_typeof(v_value) = 'number' and (v_value #>> '{}') ~ '^[1-9][0-9]{0,15}$'
      when 'account_status' then jsonb_typeof(v_value) = 'string'
        and (v_value #>> '{}') = any (enum_range(null::public.account_status)::text[])
      else false
    end;
    if not v_ok then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'payload', 'rule', 'ids_and_states')::text,
        hint = 'errors.invalid_input';
    end if;
  end loop;
  if not (p_payload ?& v_required) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'ids_and_states')::text,
      hint = 'errors.invalid_input';
  end if;
  if p_event = 'trip.updated' and not exists (
    select 1 from public.trips as t
    where t.id = private.topic_uuid(p_topic)
      and t.edit_seq = (p_payload ->> 'edit_seq')::integer
      and t.route_version = (p_payload ->> 'route_version')::integer) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'current')::text, hint = 'errors.invalid_input';
  end if;
  if p_event = 'message.created' and not exists (
    select 1 from public.messages as m
    where m.id = (p_payload ->> 'message_id')::bigint and m.conversation_id = private.topic_uuid(p_topic)) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'payload', 'rule', 'current')::text, hint = 'errors.invalid_input';
  end if;
  perform realtime.send(p_payload, p_event, p_topic, true);
end;
$$;
revoke all on function private.broadcast(text, text, jsonb) from public, anon, authenticated, service_role;

-- 03 §4.8 "a Realtime broadcast to the conversation topic (trigger)": every message written, by send_message
-- (part 2a) or by the database, sends message.created with its id alone, in the writer's transaction.
create function private.broadcast_message_created() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.broadcast('conversation:' || new.conversation_id::text, 'message.created',
    jsonb_build_object('message_id', new.id));
  return null;
end;
$$;
revoke all on function private.broadcast_message_created() from public, anon, authenticated, service_role;
create trigger messages_broadcast_created after insert on public.messages
  for each row execute function private.broadcast_message_created();
