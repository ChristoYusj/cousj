-- B42 part 1, the contests' two reads (design 06 §9.4, §10's rows for admin_list_disputes and admin_get_dispute;
-- 03 §3.12; 08 §12.2). Reads only: admin_resolve_dispute is part 2.
-- admin_list_disputes: the queue, a moderator or admin with MFA (private.require_staff), a keyset page (opened_at,
-- id) of 1 to 50 rows, the filters subject, status (default open) and decision. Not audited (06 §10: no audit on
-- the list). The money-held filter and column come with X6's wallet; the filter refuses the key until then.
-- admin_get_dispute: one dispute's DTO with the timeline of its booking (06 §9.4 Detail), audited as dispute.view,
-- one row per call. No e-mail, no member role and no coordinate in either DTO: the evidence keeps only its three
-- buckets (02 DM-10, 08 §12.2).
-- audit_catalogue is replaced whole: main's list when this lands (B41's user.search and user.view included) plus
-- dispute.view.

create or replace function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$
  select '{
    "role.grant": {"fields": ["role"], "reason": true},
    "role.revoke": {"fields": ["role"], "reason": true},
    "role.bootstrap": {"fields": ["role"], "reason": true},
    "consent.grant": {"fields": ["purpose"], "reason": false},
    "consent.withdraw": {"fields": ["purpose"], "reason": false},
    "trip.publish": {"fields": ["campus_id", "direction"], "reason": false},
    "trip.edit": {"fields": ["edit_seq", "changed"], "reason": false},
    "booking.create": {"fields": ["trip_id"], "reason": false},
    "report.create": {"fields": ["target_kind"], "reason": false},
    "block.system_cancel": {"fields": ["trip_id", "booking_id"], "reason": false},
    "console.access_denied": {"fields": ["cause"], "reason": false},
    "console.session_start": {"fields": [], "reason": false},
    "user.search": {"fields": ["mode", "query_length", "result_ids"], "reason": false},
    "user.view": {"fields": [], "reason": false},
    "dispute.view": {"fields": ["subject"], "reason": false}
  }'::jsonb
$$;

-- UserChip's data (06 §6.3: display_name only, no role, no faculty, no e-mail). Null when the profile is gone.
create function private.console_user_chip(p_user_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', p.id, 'display_name', p.first_name || ' ' || p.last_name)
  from public.profiles as p where p.id = p_user_id
$$;
revoke all on function private.console_user_chip(uuid) from public, anon, authenticated, service_role;

-- 06 §9.4 Detail, "each party's dispute history (last 12 months)": as the contester (opened) and as the other
-- party (received); decided_for and decided_against count the decisions `void` and `uphold` (the conflicting
-- no-show outcomes favour neither side by themselves). The dispute being read is left out.
create function private.console_dispute_history(p_user_id uuid, p_except uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'opened', count(*) filter (where d.opened_by = p_user_id),
    'received', count(*) filter (where d.against_user_id = p_user_id and d.opened_by is distinct from p_user_id),
    'decided_for', count(*) filter (where d.status = 'decided'
      and ((d.opened_by = p_user_id and d.decision = 'void')
        or (d.against_user_id = p_user_id and d.opened_by is distinct from p_user_id and d.decision = 'uphold'))),
    'decided_against', count(*) filter (where d.status = 'decided'
      and ((d.opened_by = p_user_id and d.decision = 'uphold')
        or (d.against_user_id = p_user_id and d.opened_by is distinct from p_user_id and d.decision = 'void'))))
  from public.disputes as d
  where d.id <> p_except and (d.opened_by = p_user_id or d.against_user_id = p_user_id)
    and d.opened_at > now() - interval '12 months'
$$;
revoke all on function private.console_dispute_history(uuid, uuid) from public, anon, authenticated, service_role;

-- 06 §9.4 Queue. p_filter: {subject, status, decision}; status defaults to open, JSON null means every status.
-- p_cursor: the previous page's next_cursor. p_limit: 1 to 50 (default 20; a value outside is moved to the bound).
create function public.admin_list_disputes(p_filter jsonb default '{}', p_cursor jsonb default null,
  p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_filter jsonb := coalesce(p_filter, '{}'::jsonb);
  v_limit constant integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_subject public.dispute_subject;
  v_status public.dispute_status;
  v_decision public.dispute_decision;
  v_cur_at timestamptz;
  v_cur_id uuid;
  v_target_h integer;
  v_key text;
  v_rows jsonb;
  v_next jsonb;
begin
  perform private.require_staff('moderator'); -- 06 §5.2: a live staff role in good standing, and MFA
  if jsonb_typeof(v_filter) <> 'object' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'filter', 'rule', 'object')::text, hint = 'errors.invalid_input';
  end if;
  for v_key in select jsonb_object_keys(v_filter) loop
    if v_key not in ('subject', 'status', 'decision') then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'filter', 'rule', 'key', 'key', v_key)::text, hint = 'errors.invalid_input';
    end if;
  end loop;
  begin
    v_subject := (v_filter ->> 'subject')::public.dispute_subject;
    v_decision := (v_filter ->> 'decision')::public.dispute_decision;
    v_status := case when v_filter ? 'status' then (v_filter ->> 'status')::public.dispute_status
                     else 'open'::public.dispute_status end;
  exception when invalid_text_representation then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'filter', 'rule', 'value')::text, hint = 'errors.invalid_input';
  end;
  if p_cursor is not null and jsonb_typeof(p_cursor) <> 'null' then
    begin
      if jsonb_typeof(p_cursor) = 'object' and p_cursor ?& array['opened_at', 'id'] then
        v_cur_at := (p_cursor ->> 'opened_at')::timestamptz;
        v_cur_id := (p_cursor ->> 'id')::uuid;
      end if;
    exception when others then
      v_cur_at := null;
      v_cur_id := null;
    end;
    if v_cur_at is null or v_cur_id is null then
      raise exception using errcode = 'PT400', message = 'invalid_input',
        detail = json_build_object('field', 'cursor', 'rule', 'shape')::text, hint = 'errors.invalid_input';
    end if;
  end if;
  -- 06 §11: the overdue age, 120 h until the setting is registered.
  select coalesce((select (s.value #>> '{}')::integer from public.app_settings as s
                   where s.key = 'moderation.contest_target_h'), 120) into v_target_h;

  select coalesce(jsonb_agg(x.j order by x.n) filter (where x.n <= v_limit), '[]'::jsonb),
    case when count(*) > v_limit then
      (array_agg(jsonb_build_object('opened_at', x.opened_at, 'id', x.id) order by x.n) filter (where x.n = v_limit))[1]
    end
  into v_rows, v_next
  from (
    select row_number() over (order by d.opened_at, d.id) as n, d.opened_at, d.id,
      jsonb_build_object(
        'id', d.id,
        'subject', d.subject,
        'status', d.status,
        'decision', d.decision,
        'opened_at', d.opened_at,
        'window_ends_at', d.window_ends_at,
        'overdue', d.status = 'open' and d.opened_at < now() - pg_catalog.make_interval(hours => v_target_h),
        'opened_role', d.opened_role,
        'reason_code', d.reason_code,
        'contester', private.console_user_chip(d.opened_by),
        'other_party', private.console_user_chip(d.against_user_id),
        'trip_id', d.trip_id,
        'trip_date', t.departure_at) as j
    from public.disputes as d
    join public.trips as t on t.id = d.trip_id
    where (v_status is null or d.status = v_status)
      and (v_subject is null or d.subject = v_subject)
      and (v_decision is null or d.decision = v_decision)
      and (v_cur_id is null or (d.opened_at, d.id) > (v_cur_at, v_cur_id))
    order by d.opened_at, d.id
    limit v_limit + 1
  ) as x;
  return jsonb_build_object('rows', v_rows, 'next_cursor', v_next);
end;
$$;
revoke all on function public.admin_list_disputes(jsonb, jsonb, integer) from public, anon, service_role;
grant execute on function public.admin_list_disputes(jsonb, jsonb, integer) to authenticated;
comment on function public.admin_list_disputes(jsonb, jsonb, integer) is
  'The contests queue (06 §9.4): moderator or admin with MFA; filters subject, status (default open), decision; keyset pages of 1 to 50 oldest first; no e-mail, no role, no coordinate; not audited.';

-- 06 §9.4 Detail. The timeline is the booking's events (and the trip's own), each with its source and server time.
create function public.admin_get_dispute(p_dispute_id uuid) returns jsonb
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
  'One contest with its timeline (06 §9.4): moderator or admin with MFA; audited as dispute.view; no e-mail, no role, no coordinate (evidence buckets only).';
