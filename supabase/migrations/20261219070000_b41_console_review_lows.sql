-- Two lows of the Opus re-review of the console staff calls (17 Dec 2026, audits/review-console-17dec.md):
-- L1: admin_get_user's report counts (received, filed) left out the party filter that the report reads apply (06 R-11):
--     a staff member counts only the reports they are not a party to (private.is_report_party, as admin_get_report).
-- L2: admin_resolve_dispute to 'completed' passes the trip's driver to private.mark_verified_all as well as the
--     passenger (DL-19, 06 §9.5): the function itself checks the driver's condition (a completed trip with a completed
--     seat boarded by code), so a driver is verified only when it holds.
-- Both functions are re-created from their current definitions in the database (the last text of admin_get_user is
-- in 20261217170000, that of admin_resolve_dispute in 20261217230000), changing only the lines above. The grants are
-- and the comments of both functions are restated as they are (the SQL convention check wants each re-created function's
-- migration to hold its comment).

CREATE OR REPLACE FUNCTION public.admin_get_user(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_months integer;
  v_since timestamptz;
  v_dto jsonb;
begin
  if p_user_id is null then
    raise exception using
      errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'user_id', 'rule', 'required')::text, hint = 'errors.invalid_input';
  end if;
  v_months := (private.setting('reliability.window') #>> '{}')::integer;
  v_since := private.months_before(now(), v_months);

  select jsonb_build_object(
      'user_id', p.id,
      'display_name', p.first_name || ' ' || p.last_name,
      'faculty', f.name,
      'account_status', pp.account_status,
      'suspended_until', pp.suspended_until,
      'member_since', to_char(p.created_at at time zone 'Asia/Beirut', 'YYYY-MM-DD'),
      'last_sign_in', (select to_char(l.last_sso_at at time zone 'Asia/Beirut', 'YYYY-MM-DD')
                       from private.identity_links as l where l.user_id = p.id),
      'verified', p.verified_at is not null,
      'verified_on', to_char(p.verified_at at time zone 'Asia/Beirut', 'YYYY-MM-DD'),
      'attestations', jsonb_build_object(
        'age_18_plus', (select to_char(a.attested_at at time zone 'Asia/Beirut', 'YYYY-MM-DD')
                        from public.attestations as a
                        where a.user_id = p.id and a.kind = 'age_18_plus' and a.withdrawn_at is null),
        'driving', (select to_char(a.attested_at at time zone 'Asia/Beirut', 'YYYY-MM-DD')
                    from public.attestations as a
                    where a.user_id = p.id and a.kind = 'driver_licence_insurance' and a.withdrawn_at is null),
        'charter', (select jsonb_build_object('version', c.text_version,
                      'on', to_char(c.created_at at time zone 'Asia/Beirut', 'YYYY-MM-DD'))
                    from public.consents as c
                    where c.user_id = p.id and c.purpose = 'charter' and c.action = 'grant'
                    order by c.created_at desc, c.id desc limit 1)),
      'reports', jsonb_build_object(
        'received', (select count(*) from public.reports as r where r.target_user_id = p.id
                      and not private.is_report_party(v_actor, r.reporter_id, r.target_user_id, r.trip_id)),
        'filed', (select count(*) from public.reports as r where r.reporter_id = p.id
                    and not private.is_report_party(v_actor, r.reporter_id, r.target_user_id, r.trip_id))),
      'reliability', jsonb_build_object(
        'window_months', v_months,
        'no_shows', (select count(*) from public.reliability_events as e
                     where e.user_id = p.id and e.kind = 'no_show' and e.status = 'confirmed' and e.created_at >= v_since),
        'late_cancellations', (select count(*) from public.reliability_events as e
                     where e.user_id = p.id and e.kind = 'late_cancel' and e.status = 'confirmed' and e.created_at >= v_since)),
      'blocks', jsonb_build_object(
        'system_cancellations', (select count(*) from private.audit_log as a
                                 where a.action = 'block.system_cancel' and a.actor_id = p.id)),
      'staff_roles', coalesce((select jsonb_agg(r.role order by r.role) from public.user_roles as r where r.user_id = p.id), '[]'::jsonb)
    ) || case when private.has_role(v_actor, 'admin')
      then jsonb_build_object('email', (select l.email from private.identity_links as l where l.user_id = p.id))
      else '{}'::jsonb end
  into v_dto
  from public.profiles as p
  join public.profile_private as pp on pp.user_id = p.id
  left join public.faculties as f on f.code = p.faculty_code
  where p.id = p_user_id;
  if v_dto is null then
    raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
  end if;
  perform private.audit(v_actor, 'user.view', 'user', p_user_id::text);
  return v_dto;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_resolve_dispute(p_dispute_id uuid, p_decision dispute_decision, p_booking_status booking_status, p_driver_amount_minor integer, p_marks jsonb, p_reason text, p_user_message text, p_client_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor constant uuid := private.require_staff('moderator'); -- 06 §5.2: a live staff role in good standing, and MFA
  v_now constant timestamptz := now();
  v_reason constant text := private.require_reason(p_reason);
  v_message constant text := nullif(btrim(p_user_message), '');
  v_given jsonb;
  v_expected jsonb;
  v_prior jsonb;
  d public.disputes;
  v_booking public.bookings;
  v_driver uuid;
  v_decisions text[];
  v_statuses public.booking_status[];
  v_outcome text;
  v_mark record;
  v_user uuid;
  v_claims text;
  v_response jsonb;
begin
  if p_client_request_id is null then
    perform private.invalid_input('client_request_id', 'required');
  end if;
  if p_decision is null then
    perform private.invalid_input('decision', 'required');
  end if;
  if p_booking_status is null then
    perform private.invalid_input('booking_status', 'required');
  end if;
  if p_driver_amount_minor is not null then
    perform private.invalid_input('driver_amount_minor', 'not_available'); -- X6's wallet; no money is held before it
  end if;
  if v_message is not null and not private.is_clean_text(v_message, 300) then
    perform private.invalid_input('user_message', 'clean_text_300');
  end if;
  begin -- the list of marks, normalised: [{event_id, decision}] in event order
    select coalesce(jsonb_agg(jsonb_build_object('event_id', (e ->> 'event_id')::bigint, 'decision', e ->> 'decision')
      order by (e ->> 'event_id')::bigint), '[]'::jsonb)
    into v_given from jsonb_array_elements(coalesce(p_marks, '[]'::jsonb)) as e;
  exception when others then
    perform private.invalid_input('marks', 'list');
  end;

  v_prior := private.idem_begin(v_actor, 'admin_resolve_dispute', p_client_request_id, jsonb_build_object(
    'dispute_id', p_dispute_id, 'decision', p_decision, 'booking_status', p_booking_status, 'marks', v_given,
    'reason', v_reason, 'user_message', v_message));
  if v_prior is not null then
    return v_prior;
  end if;

  select * into d from public.disputes as x where x.id = p_dispute_id;
  if not found then
    perform private.not_found('dispute_id');
  end if;
  select * into v_booking from public.bookings as b where b.id = d.booking_id;
  select t.driver_id into v_driver from public.trips as t where t.id = d.trip_id;
  -- A staff member who is a party (contester, other side, the trip's driver or any of its passengers) never decides.
  -- 06 §5.3 names the code involved_party; it is not in 03 §1.3 yet, so self_action_forbidden stands in (decisions log).
  if v_actor in (d.opened_by, d.against_user_id, v_booking.passenger_id, v_driver) or exists (
      select 1 from public.bookings as b where b.trip_id = d.trip_id and b.passenger_id = v_actor) then
    raise exception using errcode = 'PT403', message = 'self_action_forbidden', hint = 'errors.self_action_forbidden';
  end if;

  -- 03 §1.8: the trip, then the booking, then the conversation (6½), then the contest, then the marks.
  perform 1 from public.trips as t where t.id = d.trip_id for update;
  perform 1 from public.bookings as b where b.id = d.booking_id for update;
  perform 1 from public.conversations as c where c.booking_id = d.booking_id for update; -- level 6½
  select * into d from public.disputes as x where x.id = p_dispute_id for update;
  select * into v_booking from public.bookings as b where b.id = d.booking_id;
  -- A decided contest is final in v1 (06 §9.4); a trip-level contest (no booking) comes with B38c.
  if d.status <> 'open' or d.booking_id is null or v_booking.status <> 'disputed' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', d.status, 'booking', coalesce(v_booking.status::text, 'none'))::text,
      hint = 'errors.invalid_state';
  end if;

  -- 03 §3.12, 06 §9.4: what each subject's decision may be, and the booking states each decision may end in.
  v_decisions := case d.subject when 'conflicting_no_show' then array['passenger_absent', 'driver_absent', 'both_void']
    else array['uphold', 'void'] end;
  if p_decision::text <> all (v_decisions) then
    perform private.invalid_input('decision', 'subject');
  end if;
  v_statuses := case
    when p_decision = 'passenger_absent' then array['no_show']::public.booking_status[]
    when p_decision = 'driver_absent' then array['driver_no_show']::public.booking_status[]
    when p_decision = 'uphold' and d.subject = 'passenger_no_show' then array['no_show']::public.booking_status[]
    when p_decision = 'uphold' and d.subject = 'driver_no_show' then array['driver_no_show']::public.booking_status[]
    else array['completed', 'cancelled_by_system']::public.booking_status[] end;
  if p_booking_status <> all (v_statuses) then
    perform private.invalid_input('booking_status', 'decision');
  end if;
  perform private.check_transition('bookings', 'disputed', p_booking_status::text); -- BK-14

  select coalesce(jsonb_agg(jsonb_build_object('event_id', r.id, 'decision', case
      when p_decision in ('uphold') or (p_decision = 'passenger_absent' and r.role = 'passenger')
        or (p_decision = 'driver_absent' and r.role = 'driver') then 'confirm' else 'void' end) order by r.id),
    '[]'::jsonb)
  into v_expected
  from (select x.id, x.role from public.reliability_events as x
        where x.booking_id = d.booking_id and x.kind = 'no_show' and x.status = 'disputed' order by x.id for update) as r;
  if v_given is distinct from v_expected then
    perform private.invalid_input('marks', 'match');
  end if;

  update public.disputes as x set status = 'decided', decision = p_decision, resolved_by = v_actor, resolved_at = v_now,
    resolution_reason = v_reason
  where x.id = d.id;
  perform private.release_dispute_hold(d.booking_id); -- 03 §3.12: the contest's hold ends; a report's stays
  for v_mark in select (e ->> 'event_id')::bigint as id, e ->> 'decision' as decision
    from jsonb_array_elements(v_expected) as e loop
    update public.reliability_events as r
    set status = case v_mark.decision when 'confirm' then 'confirmed'::public.reliability_status
        else 'voided'::public.reliability_status end,
      resolved_at = v_now, resolved_by = v_actor
    where r.id = v_mark.id;
  end loop;
  -- BK-14: the booking leaves 'disputed' (its seat and stop were settled when the contested state began).
  update public.bookings as b set status = p_booking_status, status_before_dispute = null,
    completed_at = case when p_booking_status = 'completed' then v_now else b.completed_at end,
    cancelled_at = case when p_booking_status = 'cancelled_by_system' then v_now else b.cancelled_at end
  where b.id = d.booking_id;

  -- 06 §9.4: both members get the outcome and the optional message, never the reason; a system contest is "decided".
  v_outcome := case when d.opened_by is null or d.subject not in ('passenger_no_show', 'driver_no_show') then 'decided'
    when p_decision = 'void' then 'accepted' else 'not_accepted' end;
  -- private.emit skips a recipient who blocked the acting member and staff are members: the outcome is sent as the
  -- system's (no acting member), so a block on the moderator never hides it. The claims come back right after.
  v_claims := current_setting('request.jwt.claims', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  for v_user in select distinct u.id from (values (v_booking.passenger_id), (v_driver)) as u (id)
    where u.id is not null order by u.id loop
    perform private.emit('contest.resolved', v_user,
      jsonb_build_object('dispute_id', d.id, 'trip_id', d.trip_id, 'booking_id', d.booking_id,
        'decision', p_decision, 'outcome', v_outcome) || case when v_message is null then '{}'::jsonb
        else jsonb_build_object('message', v_message) end,
      'contest.resolved:' || d.id::text || ':' || v_user::text);
  end loop;

  perform pg_catalog.set_config('request.jwt.claims', coalesce(v_claims, ''), true);

  perform private.audit(v_actor, 'dispute.resolve', 'dispute', d.id::text,
    jsonb_build_object('subject', d.subject, 'decision', p_decision, 'booking_status', p_booking_status), v_reason);
  if p_booking_status = 'completed' then
    perform private.mark_verified_all(array[v_booking.passenger_id, v_driver], v_now); -- DL-19, 03 §1.8 level 10: last
  end if;
  v_response := jsonb_build_object('id', d.id, 'status', 'decided', 'decision', p_decision, 'resolved_at', v_now,
    'booking_status', p_booking_status, 'marks', v_expected);
  return private.idem_finish(v_actor, p_client_request_id, v_response);
end;
$function$;

revoke all on function public.admin_get_user(uuid) from public, anon, service_role;
grant execute on function public.admin_get_user(uuid) to authenticated;
revoke all on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb,
  text, text, uuid) from public, anon, service_role;
grant execute on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer,
  jsonb, text, text, uuid) to authenticated;

comment on function public.admin_get_user(uuid) is
  'Staff member detail (06 §9.5): moderator or admin with MFA; the e-mail key for an admin only; verified and the staff-only verified_on; no badge, no location; audited as user.view.';

comment on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb,
  text, text, uuid) is
  'Decides one open contest (06 §9.4, BK-14): moderator or admin with MFA, a reason of 10 to 500 characters, never a party; decision, booking state and marks fixed together; Verified on a completion; contest.resolved to both; audited as dispute.resolve; idempotent on the client request id; the contest''s hold on the conversation ends unless a report names it; no money before X6.';
