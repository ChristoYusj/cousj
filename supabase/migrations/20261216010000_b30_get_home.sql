-- B30, Home's read (05 M11 Reads; S0-86 the next ride, S0-87 what waits; 02 §7.1's person fields; S0-58's pickup
-- times). The caller's first name; the next occurrence within 7 days, as My trips' row (B36's list_my_trips, so a
-- block, a cancellation and the row's fields read the same on both pages): a trip they drive or a seat they hold,
-- still ahead or under way; and the counts of what waits for them, which the Requests and Trips badges read the
-- same way: requests to answer on the trips they drive, invites to answer, and edits of a booked trip not yet seen.
-- Notes as built: 05 M11 also names contests to answer (B38's disputes) and ratings to give (X4): each step adds its
-- count here when its table lands. driver_started_at joins next_occurrence with B38a, as on get_trip (02 §7.1).
-- No place is returned: no pin, no point, no label.
create function public.get_home()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_next jsonb;
begin
  perform private.assert_active_member(v_uid);
  -- A trip under way departed up to its window ago; 12 h covers every window (03 §3.7's spans are shorter).
  select x.v into v_next
  from jsonb_array_elements(public.list_my_trips(v_now - interval '12 hours', v_now + interval '7 days', 'all'))
    as x (v)
  where (x.v ->> 'trip_status' in ('boarding', 'in_progress')
      or (x.v ->> 'trip_status' = 'scheduled' and (x.v ->> 'departs_at')::timestamptz >= v_now))
    and (x.v ->> 'side' = 'driving' or x.v ->> 'status' in ('confirmed', 'boarded'))
  order by (x.v ->> 'departs_at')::timestamptz, x.v ->> 'trip_id'
  limit 1;

  return jsonb_build_object(
    'first_name', (select p.first_name from public.profiles as p where p.id = v_uid),
    'next_occurrence', v_next,
    'attention', jsonb_build_object(
      -- The Requests tab's To answer as a driver: pending, unexpired requests on trips still ahead, none across a
      -- block (DM-7).
      'requests_to_answer', (
        select count(*)
        from public.ride_requests as r
        join public.trips as t on t.id = r.trip_id
        where t.driver_id = v_uid and t.status = 'scheduled' and t.departure_at > v_now
          and r.kind = 'request' and r.status = 'pending' and r.expires_at > v_now
          and not private.is_blocked_between(v_uid, r.passenger_id)),
      -- As a passenger: the invites sent to the caller (B32 sends them), on the same terms.
      'invites', (
        select count(*)
        from public.ride_requests as r
        join public.trips as t on t.id = r.trip_id
        where r.passenger_id = v_uid and t.status = 'scheduled' and t.departure_at > v_now
          and r.kind = 'invite' and r.status = 'pending' and r.expires_at > v_now
          and not private.is_blocked_between(v_uid, r.driver_id)),
      -- My trips' "Changed · review": a held seat on a trip edited since the passenger last saw it.
      'trip_changes', (
        select count(*)
        from public.bookings as b
        join public.trips as t on t.id = b.trip_id
        where b.passenger_id = v_uid and b.status = 'confirmed' and b.edit_seq_seen < t.edit_seq
          and t.status = 'scheduled' and t.departure_at > v_now
          and not private.is_blocked_between(v_uid, t.driver_id))));
end;
$$;
revoke all on function public.get_home() from public, anon, service_role;
grant execute on function public.get_home() to authenticated;
comment on function public.get_home() is
  'B30, 05 M11: the caller''s first name, next occurrence within 7 days and counts of what waits for them.';
