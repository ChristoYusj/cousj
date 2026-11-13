-- B12, Realtime plumbing (design 01 §12; 02 §7.2; 03 §1.7; 08 §6.8, §23 P1.5; BUILD-STEPS B12, issue #93): the
-- policy on realtime.messages with its first branch, `user:<uid>`, and private.broadcast, the database's
-- status-only send. Realtime runs private channels only (the tenant's private_only, set outside the database:
-- infra/realtime/tenant.json). Policies are OR-combined, so each branch checks its own prefix (research 09
-- §3.2): `trip:` joins in B28, `conversation:` in B35 and `live:` in B38a, each as one more branch of this
-- policy, and `live:` brings the one INSERT policy. No presence policy, no staff branch (04 PV-5).

-- 02 §7.2: the member whose uid the topic carries, in any account state (account.changed must reach a
-- suspended or banned member). The topic is exactly 'user:' and the canonical lower-case uuid.
create policy realtime_select on realtime.messages for select to authenticated using (
  realtime.messages.extension = 'broadcast'
  and (select realtime.topic()) = 'user:' || (select auth.uid())::text
);

-- 03 §1.7, 02 §7.2, 08 §6.8: sends one private broadcast from the database so open screens refresh. Ids and
-- states only: the stored copy stays in realtime.messages for days (research 09 §3.1), so a payload is one
-- flat object of at most 8 lower-case keys whose values are uuids, short lower-case state words, whole
-- numbers, booleans or null; never a coordinate, never text. Only a prefix with its policy branch is
-- accepted, each with its events of 02 §7.2 (B28 and B35 add theirs), and never `live:`, which only the
-- driver's client sends. A refusal is a programming error of the calling RPC, so it raises invalid_input; a
-- failure inside realtime.send is only a warning there, and the caller's transaction goes on.
create function private.broadcast(p_topic text, p_event text, p_payload jsonb) returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_prefix text;
  v_key text;
  v_value jsonb;
begin
  if p_topic is null
    or p_topic !~ '^[a-z]+:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'topic', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  v_prefix := split_part(p_topic, ':', 1);
  if v_prefix <> 'user' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'topic', 'rule', 'prefix')::text, hint = 'errors.invalid_input';
  end if;
  if p_event is null or p_event not in ('notification.created', 'account.changed') then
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
  for v_key, v_value in select e.key, e.value from jsonb_each(p_payload) as e loop
    if v_key in ('lat', 'lng', 'lon', 'long', 'latitude', 'longitude', 'coord', 'coords', 'coordinates',
                 'position', 'location', 'geom', 'geometry', 'point') then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'payload', 'rule', 'coordinate')::text, hint = 'errors.invalid_input';
    end if;
    if v_key !~ '^[a-z][a-z0-9_]{0,39}$' or not (
      jsonb_typeof(v_value) in ('boolean', 'null')
      or (jsonb_typeof(v_value) = 'number' and (v_value #>> '{}')::numeric = trunc((v_value #>> '{}')::numeric))
      or (jsonb_typeof(v_value) = 'string' and (v_value #>> '{}') ~ (
        '^([a-z][a-z0-9_]{0,39}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'))
    ) then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'payload', 'rule', 'ids_and_states')::text,
        hint = 'errors.invalid_input';
    end if;
  end loop;
  perform realtime.send(p_payload, p_event, p_topic, true);
end;
$$;
revoke all on function private.broadcast(text, text, jsonb) from public, anon, authenticated, service_role;
