-- B28 part 2b (design 02 §5.4, §7.1, §7.2; 03 §1.3, §1.7, §4.3; 05 M26; 08 §6.8, V-4; BUILD-STEPS B28): the trip
-- reads. get_trip gives a linked member the trip page (the driver alone until B31 and B33 widen
-- private.rls_trip_linked); svc.get_trip_for_quote gives trip-quote its snapshot (no caller until the Edge
-- Function's edit, insert and invite modes); the trip: topic joins realtime_select through
-- private.rls_trip_topic (rls_trip_participant of private.topic_uuid), and private.broadcast learns trip.updated.

-- 02 §5.4: the uuid after `<prefix>:` in a Realtime topic, the canonical lower-case form only, else null. It never
-- raises, so a malformed topic only reads nothing. Owner only: the policy reaches it through rls_trip_topic.
create function private.topic_uuid(p_topic text) returns uuid
language sql immutable parallel safe set search_path = ''
as $$
  select case
    when p_topic ~ '^[a-z]+:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(p_topic, ':', 2)::uuid
  end
$$;
revoke all on function private.topic_uuid(text) from public, anon, authenticated, service_role;

-- 02 §5.1, §7.2: the trip: branch's question about the caller, whether it takes part in the topic's trip. An RLS
-- helper wraps topic_uuid, so authenticated executes only private.rls_* (02 T-FN-2, 09-member-places T-SEC-2).
create function private.rls_trip_topic(p_topic text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.rls_trip_participant(private.topic_uuid(p_topic)), false)
$$;
revoke all on function private.rls_trip_topic(text) from public, anon, service_role;
grant execute on function private.rls_trip_topic(text) to authenticated;

-- 02 §7.2: the trip: branch, the trip's participants (the driver alone until B33; suggested, waits for the
-- student, doc item 15). Each branch checks its own prefix, and the row's topic stays the joined one (B12).
drop policy realtime_select on realtime.messages;
create policy realtime_select on realtime.messages for select to authenticated using (
  realtime.messages.extension = 'broadcast'
  and realtime.messages.topic = (select realtime.topic())
  and (
    (select realtime.topic()) = 'user:' || (select auth.uid())::text
    or ((select realtime.topic()) like 'trip:%' and private.rls_trip_topic((select realtime.topic())))
  )
);

-- 03 §1.7, 02 §7.2, 08 §6.8: as B12 wrote it, with the trip: prefix and its event, trip.updated {trip_id, edit_seq,
-- route_version}: the trip_id is the topic's own, each counter a whole number of digits only, at most 2^31 − 1
-- (B12's seq rule), and both the trip row's own values, so no packed name or coordinate rides on them (review of
-- Wed 9 Dec 2026: two free counters hold a lat and a lng); an unknown trip is refused. Each event on its prefix.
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
  if v_prefix not in ('user', 'trip') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'topic', 'rule', 'prefix')::text, hint = 'errors.invalid_input';
  end if;
  if p_event is null or not (
    (v_prefix = 'user' and p_event in ('notification.created', 'account.changed'))
    or (v_prefix = 'trip' and p_event = 'trip.updated')) then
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
  end;
  v_required := case p_event
    when 'notification.created' then array['notification_id']
    when 'account.changed' then array['status']
    when 'trip.updated' then array['trip_id', 'edit_seq', 'route_version']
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
  perform realtime.send(p_payload, p_event, p_topic, true);
end;
$$;
revoke all on function private.broadcast(text, text, jsonb) from public, anon, authenticated, service_role;

-- 02 §7.1, 05 M26: the trip page of a linked member. An active member (03 §1.2: not among the reads open while
-- suspended or banned; suggested, waits for the student, doc item 15); a null, unknown or unlinked trip is
-- not_found, whatever the reason (a block is never revealed). The driver gets every stop not removed with its exact
-- point (08 V-4); a removed stop is left out. The conversation, the live session and driver_started_at come
-- with B35, B38a and B38; the passengers' view with B31 and B33.
create function public.get_trip(p_trip_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.trips;
  v_campus public.campuses;
  v_driver public.profiles;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.trips as t where t.id = p_trip_id;
  if not found or not private.rls_trip_linked(p_trip_id) or v.driver_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  select * into v_campus from public.campuses as c where c.id = v.campus_id;
  select * into v_driver from public.profiles as p where p.id = v.driver_id;
  return jsonb_build_object(
    'relation', 'driver',
    'id', v.id,
    'status', v.status,
    'is_full', v.is_full,
    'direction', v.direction,
    'campus', jsonb_build_object('id', v_campus.id, 'code', v_campus.code, 'short_name', v_campus.short_name),
    'departure_at', v.departure_at,
    'latest_arrival_at', v.latest_arrival_at,
    'planned_arrival_at', v.planned_arrival_at,
    'seats_total', v.seats_total,
    'seats_left', v.seats_total - v.seats_booked,
    'edit_seq', v.edit_seq,
    'route_version', v.route_version,
    'route_status', v.route_status,
    'notes', v.notes,
    'route', extensions.st_asencodedpolyline(v.route_line::extensions.geometry, 5),
    'driver', jsonb_build_object('id', v_driver.id, 'first_name', v_driver.first_name,
      'last_name', v_driver.last_name, 'verified', private.is_verified(v_driver.id)),
    'stops', coalesce((
      select jsonb_agg(jsonb_build_object(
        'seq', s.seq, 'kind', s.kind, 'label', s.label,
        'point', case when s.point is not null then jsonb_build_object(
          'lat', extensions.st_y(s.point::extensions.geometry), 'lng', extensions.st_x(s.point::extensions.geometry)) end,
        'eta_at', s.planned_eta_at, 'promised_at', s.promised_at, 'status', s.status) order by s.seq)
      from public.trip_stops as s where s.trip_id = v.id and s.status <> 'removed'), '[]'),
    'co_riders', '[]'::jsonb);
end;
$$;
revoke all on function public.get_trip(uuid) from public, anon, service_role;
grant execute on function public.get_trip(uuid) to authenticated;
comment on function public.get_trip(uuid) is
  'B28, 02 §7.1: the trip page of a member linked to the trip (the driver until B31 and B33); not_found otherwise.';

-- 03 §4.3: the trip snapshot trip-quote computes on: the stops (all but removed ones, done ones included with
-- their status, [lng, lat] as route_quotes.stops), the times and route_version. An unknown trip is not_found;
-- a trip past in_progress is invalid_state.
create function svc.get_trip_for_quote(p_trip_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v public.trips;
  v_campus public.campuses;
begin
  select * into v from public.trips as t where t.id = p_trip_id;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'trip_id')::text, hint = 'errors.not_found';
  end if;
  if v.status not in ('scheduled', 'boarding', 'in_progress') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['scheduled', 'boarding', 'in_progress'])::text,
      hint = 'errors.invalid_state';
  end if;
  select * into v_campus from public.campuses as c where c.id = v.campus_id;
  return jsonb_build_object(
    'trip_id', v.id,
    'campus_id', v.campus_id,
    'campus_point', jsonb_build_array(extensions.st_x(v_campus.location::extensions.geometry),
      extensions.st_y(v_campus.location::extensions.geometry)),
    'direction', v.direction,
    'status', v.status,
    'route_version', v.route_version,
    'departure_at', v.departure_at,
    'latest_arrival_at', v.latest_arrival_at,
    'planned_arrival_at', v.planned_arrival_at,
    'seats_total', v.seats_total,
    'seats_booked', v.seats_booked,
    'stops', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'seq', s.seq, 'kind', s.kind,
        'point', case when s.point is not null then jsonb_build_array(extensions.st_x(s.point::extensions.geometry),
          extensions.st_y(s.point::extensions.geometry)) end,
        'label', s.label, 'planned_eta_at', s.planned_eta_at, 'promised_at', s.promised_at, 'status', s.status)
        order by s.seq)
      from public.trip_stops as s where s.trip_id = v.id and s.status <> 'removed'), '[]'));
end;
$$;
revoke all on function svc.get_trip_for_quote(uuid) from public, anon, authenticated;
grant execute on function svc.get_trip_for_quote(uuid) to service_role;
comment on function svc.get_trip_for_quote(uuid) is
  'B28, 03 §4.3: the live trip snapshot (stops as [lng, lat], times, route_version) that trip-quote computes on.';
