-- Issue #216 (B33, from #205's security review; 08 V-4, V-9; 02 §6.4.3). An insert quote is computed over the trip's
-- live stops, which hold the other riders' exact pickups, and svc.store_route_quote copies its numbers onto the
-- request (latest_quote_id, detour_m, detour_s, pickup_eta_at, campus_eta_at, breaks_promise). The table's select
-- grant let the request's passenger read them: request with a chosen pickup, read the detour or ETA, withdraw,
-- repeat. No member reads them from the table now (a column grant, every other column kept, as 20261128234000 did
-- for trips.route_line); the driver gets them through a definer RPC's DTO. A column added later joins the grant
-- in its own migration. private.check_insert_quote also refuses a quote its trip's driver did not ask for.

revoke select on public.ride_requests from authenticated;
grant select (id, kind, trip_id, passenger_id, driver_id, scope, pickup_point, pickup_label, note, status, closed_reason,
  expires_at, decided_at, created_at, updated_at, booking_id) on public.ride_requests to authenticated;

-- 03 §3.7 step 3: check_insert_quote, as 20261128233000_b33_insert_quote.sql made it, with the asker's check (above).
create or replace function private.check_insert_quote(
  p_quote_id uuid,
  p_trip_id uuid,
  p_request_id uuid,
  p_now timestamptz default now()
) returns private.route_quotes
language plpgsql stable set search_path = ''
as $$
declare
  v private.route_quotes;
  v_trip public.trips;
  v_request public.ride_requests;
  v_new jsonb;
  v_point extensions.geography;
begin
  select q.* into v from private.route_quotes as q
  where q.id = p_quote_id and q.mode = 'insert' and q.trip_id = p_trip_id and q.subject_request_id = p_request_id;
  if not found or p_quote_id is null or p_trip_id is null or p_request_id is null then
    perform private.invalid_input('p_route_quote_id', 'quote_unknown');
  end if;
  select * into v_trip from public.trips as t where t.id = p_trip_id;
  -- Issue #216 (hardening): only the trip's driver asks for an insert quote; any other asker's is unknown. B32's
  -- invites (03 §3.7: the passenger accepts on a fresh quote) make the asker depend on the request's kind.
  if v.requested_by is distinct from v_trip.driver_id then
    perform private.invalid_input('p_route_quote_id', 'quote_unknown');
  end if;
  select * into v_request from public.ride_requests as r where r.id = p_request_id;
  if v.route_version is distinct from v_trip.route_version then
    raise exception using errcode = 'PT409', message = 'route_changed',
      detail = json_build_object('field', 'p_route_quote_id')::text, hint = 'errors.route_changed';
  end if;
  if jsonb_typeof(v.stops) is distinct from 'array'
    or array(select lower(s.x ->> 'stop_id') from jsonb_array_elements(v.stops) with ordinality as s (x, o)
        where s.x ->> 'stop_id' is not null order by s.o)
      is distinct from array(select ts.id::text from public.trip_stops as ts
        where ts.trip_id = p_trip_id and ts.status <> 'removed' order by ts.seq)
    or (select count(*) from jsonb_array_elements(v.stops) as s (x) where s.x ->> 'stop_id' is null) <> 1 then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;
  select s.x into v_new from jsonb_array_elements(v.stops) as s (x) where s.x ->> 'stop_id' is null;
  if jsonb_typeof(v_new -> 'point') = 'array' and jsonb_array_length(v_new -> 'point') = 2
    and jsonb_typeof(v_new -> 'point' -> 0) = 'number' and jsonb_typeof(v_new -> 'point' -> 1) = 'number' then
    v_point := extensions.st_setsrid(extensions.st_makepoint((v_new -> 'point' ->> 0)::float8,
      (v_new -> 'point' ->> 1)::float8), 4326)::extensions.geography;
  end if;
  -- Fails closed (B15 round 2): st_distance of an empty geography is null, so a null distance is no match.
  if v_new ->> 'kind' is distinct from (case when v_trip.direction = 'to_campus' then 'pickup' else 'dropoff' end)
    or v_point is null or v_request.pickup_point is null
    or extensions.st_isempty(v_request.pickup_point::extensions.geometry)
    or coalesce(extensions.st_distance(v_point, v_request.pickup_point), 'Infinity') > 1 then
    perform private.invalid_input('p_route_quote_id', 'quote_mismatch');
  end if;
  if p_now is null or p_now >= v.expires_at then
    raise exception using errcode = 'PT409', message = 'quote_expired',
      detail = json_build_object('field', 'p_route_quote_id')::text, hint = 'errors.quote_expired';
  end if;
  return v;
end;
$$;
revoke all on function private.check_insert_quote(uuid, uuid, uuid, timestamptz) from public, anon, authenticated, service_role;
