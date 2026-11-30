-- B33 part 2c (design 03 §1.3, §1.4, §1.8, §3.4 RQ-3, RQ-5, RQ-6, §3.20, §4.5; BUILD-STEPS B33): the driver declines
-- a pending seat request (public.decline_ride_request). The checks run in accept's order, and an expired request or
-- an unavailable passenger is handled as accept handles it (part 2b's private.expire_request and
-- private.cancel_request), committed and returned. The plan's other part 2c items, the siblings and the DL-3
-- notices, are accept's (part 2b). No reason code is taken: 03's p_reason_code is "kept private", yet every
-- ride_requests column is read by the passenger, and the screen sends none (the plan's D6; waits for the student,
-- doc item 21). Invites are declined by their passenger with B32.

-- 03 §4.5: the driver declines a pending request; the passenger is told (request.declined, a push with a generic
-- text, 03 §3.20). Returns {request_id, status}: declined, or expired or cancelled when that is what happened
-- instead; idempotent by p_client_request_id (03 §1.4). No error detail names the passenger's plans.
create function public.decline_ride_request(p_request_id uuid, p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v public.ride_requests;
  v_trip public.trips;
begin
  perform private.assert_active_member(v_uid);
  v_response := private.idem_begin(v_uid, 'decline_ride_request', p_client_request_id,
    jsonb_build_object('request_id', p_request_id));
  if v_response is not null then
    return v_response;
  end if;

  -- The counterpart only: the driver of a request's trip; anyone else gets not_found before any lock, and again
  -- under the locks (as accept).
  select * into v from public.ride_requests as r where r.id = p_request_id;
  if not found or v.kind <> 'request'
    or not exists (select 1 from public.trips as t where t.id = v.trip_id and t.driver_id = v_uid) then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.not_found';
  end if;

  -- 03 §1.8: the trip (level 3), the passenger (level 4), the caller still active (RC-18), the request (level 5).
  select * into v_trip from public.trips as t where t.id = v.trip_id for update;
  if v.passenger_id is not null then
    perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v.passenger_id));
  end if;
  perform private.assert_active_member(v_uid);
  select * into v from public.ride_requests as r where r.id = p_request_id for update;
  if v_trip.driver_id is distinct from v_uid then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'request_id')::text, hint = 'errors.not_found';
  end if;
  if v.status <> 'pending' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['pending'])::text, hint = 'errors.invalid_state';
  end if;

  -- Past its expiry: it expires and the passenger is told that, not a decline (RQ-5).
  if v_now >= v.expires_at then
    perform private.expire_request(v.id, v_now);
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('request_id', v.id, 'status', 'expired'));
  end if;
  -- The passenger no longer active, or a block either way: cancelled, nobody told (RQ-6), as accept's unavailable.
  if not private.is_active_member(v.passenger_id) then
    perform private.cancel_request(v.id, 'party_inactive', v_now);
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('request_id', v.id, 'status', 'cancelled'));
  end if;
  if private.is_blocked_between(v_trip.driver_id, v.passenger_id) then
    perform private.cancel_request(v.id, 'blocked', v_now);
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('request_id', v.id, 'status', 'cancelled'));
  end if;

  -- RQ-3.
  update public.ride_requests as r set status = 'declined', decided_at = v_now where r.id = v.id;
  perform private.emit('request.declined', v.passenger_id,
    jsonb_build_object('request_id', v.id, 'trip_id', v_trip.id, 'campus_id', v_trip.campus_id, 'direction', v_trip.direction),
    'request.declined:' || v.id::text);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('request_id', v.id, 'status', 'declined'));
end;
$$;
revoke all on function public.decline_ride_request(uuid, uuid) from public, anon, service_role;
grant execute on function public.decline_ride_request(uuid, uuid) to authenticated;
comment on function public.decline_ride_request(uuid, uuid) is
  'B33, 03 §4.5 RQ-3: the driver declines a pending seat request; the passenger is told.';
