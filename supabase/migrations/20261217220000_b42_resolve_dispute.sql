-- B42 part 2 (design 06 §9.4 Decision, §10; 03 §3.12 Resolution, BK-14, DL-19; 02 §5.5; BUILD-STEPS B42):
-- admin_resolve_dispute. A moderator or an admin with MFA decides one open contest with a reason: the contest's
-- decision (02 dispute_decision), the booking's final state through check_transition (BK-14), each pending mark
-- confirmed or voided, the passenger's Verified milestone when the booking completes (private.mark_verified_all, which
-- keeps DL-19's pickup-code rule), contest.resolved to both members, the thread's legal hold released when nothing
-- else holds it, one audit row (dispute.resolve), idempotent on the client request id.
-- Money is X6: v1 takes no p_driver_amount_minor (a value is refused) and there is no money to settle, so a moderator
-- decides; X6 re-creates this function for held money (admin only, 06 AC-9) and widens the decision list with
-- release, refund and split. The C04 page is a later part. Decided by Claude (technical, B42 part 2), logged in the
-- note docs/notes/b42-resolve-dispute.md.
-- audit_catalogue is replaced whole: main's list when this lands (B41's and part 1's entries included) plus
-- dispute.resolve.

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
    "dispute.view": {"fields": ["subject"], "reason": false},
    "dispute.resolve": {"fields": ["subject", "decision", "booking_status"], "reason": true}
  }'::jsonb
$$;

-- 06 §9.4 Decision. p_marks lists every pending mark of the booking as {event_id, decision} (confirm or void); the
-- decision fixes each one (uphold confirms, void and both_void void, passenger_absent and driver_absent confirm the
-- claimed role's mark and void the other), so the list must match exactly: a contradiction or a missing mark is
-- refused, never guessed.
create function public.admin_resolve_dispute(p_dispute_id uuid, p_decision public.dispute_decision,
  p_booking_status public.booking_status, p_driver_amount_minor integer, p_marks jsonb, p_reason text,
  p_user_message text, p_client_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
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
  -- 06 §5.3 / the brief's self-action rule: a staff member who is a party (the contester, the other side, the seat's
  -- passenger or the trip's driver) never decides it.
  if v_actor in (d.opened_by, d.against_user_id, v_booking.passenger_id, v_driver) then
    raise exception using errcode = 'PT403', message = 'self_action_forbidden', hint = 'errors.self_action_forbidden';
  end if;

  -- 03 §1.8: the trip, then the booking, then the contest, then the marks.
  perform 1 from public.trips as t where t.id = d.trip_id for update;
  perform 1 from public.bookings as b where b.id = d.booking_id for update;
  select * into d from public.disputes as x where x.id = p_dispute_id for update;
  select * into v_booking from public.bookings as b where b.id = d.booking_id;
  -- A decided contest is final in v1 (06 §9.4). A trip-level contest (no booking) comes with B38c's late arrival.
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
  for v_mark in select (e ->> 'event_id')::bigint as id, e ->> 'decision' as decision
    from jsonb_array_elements(v_expected) as e loop
    update public.reliability_events as r
    set status = case v_mark.decision when 'confirm' then 'confirmed'::public.reliability_status
        else 'voided'::public.reliability_status end,
      resolved_at = v_now, resolved_by = v_actor
    where r.id = v_mark.id;
  end loop;
  -- BK-14: the booking leaves 'disputed' (the transition trigger checks it again). Its seat and stop were settled
  -- when the contested state began, so nothing is given back here.
  update public.bookings as b set status = p_booking_status, status_before_dispute = null,
    completed_at = case when p_booking_status = 'completed' then v_now else b.completed_at end,
    cancelled_at = case when p_booking_status = 'cancelled_by_system' then v_now else b.cancelled_at end
  where b.id = d.booking_id;
  if p_booking_status = 'completed' then
    perform private.mark_verified_all(array[v_booking.passenger_id], v_now); -- DL-19, 03 §1.8 level 10: last
  end if;

  -- 03 §3.12: the thread's hold ends with the contest unless a report on it is still open or the booking has another
  -- open contest. (B38's open_dispute does not set the hold yet: a follow-up; a hold a report set stays.)
  update public.conversations as c set legal_hold = false
  where c.booking_id = d.booking_id and c.legal_hold
    and not exists (select 1 from public.reports as r where r.conversation_id = c.id
      and r.status in ('open', 'in_review', 'escalated'))
    and not exists (select 1 from public.disputes as o where o.booking_id = d.booking_id and o.status = 'open'
      and o.id <> d.id);

  -- 06 §9.4: both members get the outcome and the optional message, never the internal reason. A contest nobody
  -- opened (the system's) has no side to accept or refuse: "decided".
  v_outcome := case when d.opened_by is null or d.subject not in ('passenger_no_show', 'driver_no_show') then 'decided'
    when p_decision = 'void' then 'accepted' else 'not_accepted' end;
  for v_user in select distinct u.id from (values (v_booking.passenger_id), (v_driver)) as u (id)
    where u.id is not null order by u.id loop
    perform private.emit('contest.resolved', v_user,
      jsonb_build_object('dispute_id', d.id, 'trip_id', d.trip_id, 'booking_id', d.booking_id,
        'decision', p_decision, 'outcome', v_outcome) || case when v_message is null then '{}'::jsonb
        else jsonb_build_object('message', v_message) end,
      'contest.resolved:' || d.id::text || ':' || v_user::text);
  end loop;

  perform private.audit(v_actor, 'dispute.resolve', 'dispute', d.id::text,
    jsonb_build_object('subject', d.subject, 'decision', p_decision, 'booking_status', p_booking_status), v_reason);
  v_response := jsonb_build_object('id', d.id, 'status', 'decided', 'decision', p_decision, 'resolved_at', v_now,
    'booking_status', p_booking_status, 'marks', v_expected);
  return private.idem_finish(v_actor, p_client_request_id, v_response);
end;
$$;
revoke all on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb,
  text, text, uuid) from public, anon, service_role;
grant execute on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer,
  jsonb, text, text, uuid) to authenticated;
comment on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb,
  text, text, uuid) is
  'Decides one open contest (06 §9.4, BK-14): moderator or admin with MFA, a reason of 10 to 500 characters, never a party; decision, booking state and marks fixed together; Verified on a completion; contest.resolved to both; audited as dispute.resolve; idempotent on the client request id; no money before X6.';
