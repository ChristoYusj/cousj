-- B32 part 1c (design 03 §3.3 PR-4, §6 trip-tick, DL-11; 02 §6.4.1, §7.1): an open request pin whose expires_at has
-- passed becomes expired in the minute tick, and no one is told (03 §3.20 has no pin event); "Where to?" counts the
-- campus of each pin the caller posted. Both functions are re-created word for word from their latest version on
-- main, but for the lines marked B32: private.job_expire_requests from 20261128225000_b31_request_expiry.sql (the
-- pin loop after the requests' loop; B31's inline expiry, 20261216210000_b31_fix_expired_requests.sql, covers
-- ride_requests only: a pin has no inline path, and part 1b's list of open pins reads expires_at > now() itself),
-- public.get_my_recent_campuses from 20261128220000_b31_request_reads.sql (the pin branch, any status). Grants are
-- unchanged.

create or replace function private.job_expire_requests(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
  v public.ride_requests;
  v_trip public.trips;
  v_rows integer := 0;
begin
  -- 03 §1.8: queue-like work rows, FOR UPDATE SKIP LOCKED, each re-checked after the lock.
  for v_id in
    select r.id from public.ride_requests as r
    where r.status = 'pending' and r.expires_at <= p_now
    order by r.expires_at, r.id
    for update skip locked
  loop
    update public.ride_requests as r set status = 'expired', closed_reason = 'expiry', decided_at = p_now
    where r.id = v_id and r.status = 'pending' and r.expires_at <= p_now
    returning * into v;
    if found then
      v_rows := v_rows + 1;
      if v.passenger_id is not null then
        select * into v_trip from public.trips as t where t.id = v.trip_id;
        perform private.emit('request.expired', v.passenger_id,
          jsonb_build_object('request_id', v.id, 'trip_id', v.trip_id, 'campus_id', v_trip.campus_id,
            'direction', v_trip.direction),
          'request.expired:' || v.id::text, p_now);
      end if;
    end if;
  end loop;
  -- B32, PR-4: the open pins past their expiry, the same way (open → expired, no event).
  for v_id in
    select p.id from public.passenger_requests as p
    where p.status = 'open' and p.expires_at <= p_now
    order by p.expires_at, p.id
    for update skip locked
  loop
    update public.passenger_requests as p set status = 'expired'
    where p.id = v_id and p.status = 'open' and p.expires_at <= p_now;
    if found then
      v_rows := v_rows + 1;
    end if;
  end loop;
  return v_rows;
end;
$$;
revoke all on function private.job_expire_requests(timestamptz) from public, anon, authenticated, service_role;

create or replace function public.get_my_recent_campuses() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_active_member(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('campus_id', r.id, 'last_chosen_at', r.last_chosen_at)
      order by r.last_chosen_at desc, r.sort, r.id)
    from (
      select c.id, c.sort, max(o.chosen_at) as last_chosen_at
      from (
        select t.campus_id, t.created_at as chosen_at
        from public.trips as t
        where t.driver_id = v_uid
        union all
        select t.campus_id, rr.created_at
        from public.ride_requests as rr
        join public.trips as t on t.id = rr.trip_id
        where rr.passenger_id = v_uid and rr.kind = 'request'
        union all
        select p.campus_id, p.created_at -- B32: the caller's pins, in any status
        from public.passenger_requests as p
        where p.passenger_id = v_uid) as o
      join public.campuses as c on c.id = o.campus_id and c.active
      group by c.id, c.sort
      order by max(o.chosen_at) desc, c.sort, c.id
      limit 3) as r), '[]');
end;
$$;
revoke all on function public.get_my_recent_campuses() from public, anon, service_role;
grant execute on function public.get_my_recent_campuses() to authenticated;
comment on function public.get_my_recent_campuses() is
  'B30, B31, B32, 02 §7.1: up to 3 active campuses the caller chose (its trips, its requests and its pins), newest first.';
