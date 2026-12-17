-- B42 part 3 (06 §9.4 Decision): admin_get_dispute also returns pending_marks, [{event_id, role}], the booking's
-- disputed no-show reliability marks in event order. admin_resolve_dispute (20261217220000) refuses a call whose p_marks
-- is not exactly that set with a decision per mark, and the console could not build it from the read. Nothing else
-- changes: same signature, same gate (private.require_staff('moderator')), same audit row (dispute.view), same DTO
-- otherwise; the grants are stated again below. A mark carries the trip role (driver or passenger), never the member
-- role, and no member identity.

create or replace function public.admin_get_dispute(p_dispute_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  d public.disputes;
  v_trip public.trips;
  v_booking public.bookings;
  v_campus text;
  v_here timestamptz;
  v_absent timestamptz;
  v_timeline jsonb;
begin
  select * into d from public.disputes as x where x.id = p_dispute_id;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'dispute_id')::text, hint = 'errors.not_found';
  end if;
  perform private.audit(v_actor, 'dispute.view', 'dispute', d.id::text, jsonb_build_object('subject', d.subject));
  select * into v_trip from public.trips as t where t.id = d.trip_id;
  select c.code into v_campus from public.campuses as c where c.id = v_trip.campus_id;
  select * into v_booking from public.bookings as b where b.id = d.booking_id;

  -- 03 DL-1: did the driver's « I'm here » come before « Absent »? Null when no « Absent » was marked.
  select min(e.received_at) filter (where e.kind = 'at_pickup'), min(e.received_at) filter (where e.kind = 'absent_marked')
  into v_here, v_absent
  from public.arrival_events as e where e.booking_id = d.booking_id;

  select coalesce(jsonb_agg(z.j order by z.at, z.ord), '[]'::jsonb) into v_timeline
  from (
    select b.confirmed_at as at, 0::bigint as ord,
      jsonb_build_object('kind', 'accepted', 'source', 'system', 'at', b.confirmed_at) as j
    from public.bookings as b where b.id = d.booking_id
    union all
    select b.window_start_at, 1,
      jsonb_build_object('kind', 'promised_pickup', 'source', 'system', 'at', b.window_start_at,
        'window_end_at', b.window_end_at)
    from public.bookings as b where b.id = d.booking_id
    union all
    select v_trip.latest_arrival_at, 2,
      jsonb_build_object('kind', 'promised_arrival', 'source', 'system', 'at', v_trip.latest_arrival_at)
    where v_trip.latest_arrival_at is not null
    union all
    select e.received_at, 10 + e.id,
      jsonb_build_object(
        'kind', e.kind,
        'source', case e.source when 'driver_tap' then 'driver' when 'passenger_tap' then 'passenger' else 'system' end,
        'at', e.received_at,
        'flags', to_jsonb(e.flags),
        -- 02 DM-10: the three buckets only, whatever the column holds; never a coordinate.
        'evidence', (select coalesce(jsonb_object_agg(k.key, k.value), '{}'::jsonb)
                     from jsonb_each(e.evidence) as k where k.key in ('dist_bucket', 'acc_bucket', 'dwell_s')))
    from (select a.* from public.arrival_events as a
          where a.trip_id = d.trip_id and (a.booking_id is null or a.booking_id = d.booking_id)
          order by a.received_at, a.id limit 200) as e
  ) as z;

  return jsonb_build_object(
    'id', d.id,
    'subject', d.subject,
    'status', d.status,
    'decision', d.decision,
    'decision_detail', d.decision_detail,
    'opened_at', d.opened_at,
    'window_ends_at', d.window_ends_at,
    'opened_role', d.opened_role,
    'reason_code', d.reason_code,
    'note', d.note,
    'resolved_at', d.resolved_at,
    'resolved_by', private.console_user_chip(d.resolved_by),
    'resolution_reason', d.resolution_reason,
    'contester', private.console_user_chip(d.opened_by),
    'other_party', private.console_user_chip(d.against_user_id),
    'contester_history', case when d.opened_by is null then null
      else private.console_dispute_history(d.opened_by, d.id) end,
    'other_party_history', case when d.against_user_id is null then null
      else private.console_dispute_history(d.against_user_id, d.id) end,
    'trip', jsonb_build_object('id', v_trip.id, 'direction', v_trip.direction, 'status', v_trip.status,
      'departure_at', v_trip.departure_at, 'latest_arrival_at', v_trip.latest_arrival_at, 'campus_code', v_campus),
    'booking', case when v_booking.id is null then null else jsonb_build_object(
      'id', v_booking.id, 'status', v_booking.status, 'window_start_at', v_booking.window_start_at,
      'window_end_at', v_booking.window_end_at, 'confirmed_at', v_booking.confirmed_at) end,
    'reliability_event', (select jsonb_build_object('kind', r.kind, 'role', r.role, 'status', r.status,
        'created_at', r.created_at, 'contest_until', r.contest_until)
      from public.reliability_events as r where r.id = d.reliability_event_id),
    -- 06 §9.4 Decision: p_marks of admin_resolve_dispute must list exactly these (the booking's disputed no-show marks,
    -- the same set and order that function locks), each answered with {event_id, decision}. The trip role only.
    'pending_marks', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.id, 'role', r.role) order by r.id)
      from public.reliability_events as r
      where r.booking_id = d.booking_id and r.kind = 'no_show' and r.status = 'disputed'), '[]'::jsonb),
    'at_pickup_before_absent', case when v_absent is null then null else coalesce(v_here < v_absent, false) end,
    'timeline', v_timeline,
    'related', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'subject', r.subject, 'status', r.status,
        'decision', r.decision, 'opened_role', r.opened_role) order by r.opened_at, r.id)
      from public.disputes as r where d.booking_id is not null and r.booking_id = d.booking_id and r.id <> d.id),
      '[]'::jsonb));
end;
$$;
revoke all on function public.admin_get_dispute(uuid) from public, anon, service_role;
grant execute on function public.admin_get_dispute(uuid) to authenticated;
comment on function public.admin_get_dispute(uuid) is
  'One contest with its timeline and its pending marks (06 §9.4): moderator or admin with MFA; audited as dispute.view; no e-mail, no member role, no coordinate (evidence buckets only).';
