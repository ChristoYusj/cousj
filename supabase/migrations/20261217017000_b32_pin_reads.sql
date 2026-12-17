-- B32 part 1b, A (design 03 §3.3 PR-3, §4.4's cancel row; 02 §7.1; 05 M13): the owner's reads of its request pins
-- and its removal of an open one (the table is part 1a's). Not here: create_passenger_request (part 1b, B), PR-4's
-- expiry in the minute tick and get_my_recent_campuses' pin branch (part 1c), the drivers' area search (part 2) and
-- the invites (part 3).

-- The owner's view of a pin, for the Sent card (05 M13) and get_passenger_request: everything it typed, the campus
-- by id, code and short name, and the point. Only for rows the caller owns (the callers check).
create function private.passenger_request_json(p public.passenger_requests) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'status', p.status, 'direction', p.direction, 'time_kind', p.time_kind,
    'campus', (select jsonb_build_object('id', c.id, 'code', c.code, 'short_name', c.short_name)
               from public.campuses as c where c.id = p.campus_id),
    'pin', jsonb_build_object('lat', extensions.st_y(p.pin::extensions.geometry),
      'lng', extensions.st_x(p.pin::extensions.geometry)),
    'pin_label', p.pin_label, 'local_date', p.local_date, 'local_time', to_char(p.local_time, 'HH24:MI'),
    'needed_at', p.needed_at, 'note', p.note, 'expires_at', p.expires_at, 'created_at', p.created_at)
$$;
revoke all on function private.passenger_request_json(public.passenger_requests) from public, anon, authenticated, service_role;

-- 05 M13 Sent, M12: the caller's open pins that have not expired, the soonest first (at most pin.max_open_per_passenger).
create function public.list_my_passenger_requests() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  return coalesce((
    select jsonb_agg(private.passenger_request_json(p) order by p.needed_at, p.id)
    from public.passenger_requests as p
    where p.passenger_id = v_uid and p.status = 'open' and p.expires_at > now()), '[]');
end;
$$;
revoke all on function public.list_my_passenger_requests() from public, anon, service_role;
grant execute on function public.list_my_passenger_requests() to authenticated;
comment on function public.list_my_passenger_requests() is
  'B32, 05 M13: the caller''s open request pins, the soonest first.';

-- 05 M13 (S0-99): one of the caller's pins, in any state. Anyone else gets not_found. The invites received for it
-- join with part 3.
create function public.get_passenger_request(p_passenger_request_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.passenger_requests;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.passenger_requests as p where p.id = p_passenger_request_id and p.passenger_id = v_uid;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'passenger_request_id')::text, hint = 'errors.not_found';
  end if;
  return private.passenger_request_json(v);
end;
$$;
revoke all on function public.get_passenger_request(uuid) from public, anon, service_role;
grant execute on function public.get_passenger_request(uuid) to authenticated;
comment on function public.get_passenger_request(uuid) is
  'B32, 05 M13: one of the caller''s request pins.';

-- 03 PR-3: the owner removes an open pin (Remove my request, 05 M13). Not the owner's: not_found; closed:
-- invalid_state with its status. Its pending invites are cancelled with part 3.
create function public.cancel_passenger_request(p_passenger_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.passenger_requests;
begin
  perform private.assert_active_member(v_uid);
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select * into v from public.passenger_requests as p
  where p.id = p_passenger_request_id and p.passenger_id = v_uid
  for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'passenger_request_id')::text, hint = 'errors.not_found';
  end if;
  if v.status <> 'open' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('status', v.status)::text, hint = 'errors.invalid_state';
  end if;
  update public.passenger_requests as p set status = 'cancelled' where p.id = v.id;
  return jsonb_build_object('passenger_request_id', v.id, 'status', 'cancelled');
end;
$$;
revoke all on function public.cancel_passenger_request(uuid) from public, anon, service_role;
grant execute on function public.cancel_passenger_request(uuid) to authenticated;
comment on function public.cancel_passenger_request(uuid) is
  'B32, 03 PR-3: the owner removes an open request pin.';

