-- B42 follow-up (03 §3.12, 02 §6.5.1, 08 §13.2): a contest holds the conversation, and its end releases only that
-- hold. Until now B38's private.open_dispute set no hold (03 §3.12 says it must) and nothing ever released one, so
-- B42's admin_resolve_dispute left it alone (decisions log, B42 part 2). The hold is the one flag, conversations
-- .legal_hold; who set it is read, not stored: only create_report and a dispute set it, and a report that holds a
-- thread always names it in reports.conversation_id. So a contest releases the flag only when no report names the
-- thread (a closed report's hold stays until its retention, 02 §6.5.1), and no column is added.
--
-- Open: private.open_dispute (every dispute: open_contest and the system paths) sets the flag. Release: withdraw_contest
-- and admin_resolve_dispute, through private.release_dispute_hold. Locks: each takes the booking's conversation FOR
-- UPDATE (03 §1.8 level 6½, after the bookings; withdraw and resolve take it before the dispute row, open_dispute
-- under the booking's lock after it inserts the row, which no other call can see yet). A report's insert already holds that row
-- FOR KEY SHARE until it commits (the foreign key reports.conversation_id), which conflicts with FOR UPDATE, so a
-- release never runs beside a report that is landing: it waits, then sees the report and keeps the flag (proved with
-- two sessions, see the pull request). create_report is not re-created.
-- The three functions below are main's bodies with these lines added and nothing else; audit_catalogue is untouched.

-- 03 §3.12: ends a contest's hold on the booking's conversation unless a report still names it. The caller holds the
-- conversation's lock and has already ended the contest.
create function private.release_dispute_hold(p_booking_id uuid) returns void
language sql volatile set search_path = ''
as $$
  update public.conversations as c set legal_hold = false
  where c.booking_id = p_booking_id and c.legal_hold
    and not exists (select 1 from public.reports as r where r.conversation_id = c.id)
$$;
revoke all on function private.release_dispute_hold(uuid) from public, anon, authenticated, service_role;

create or replace function private.open_dispute(p_booking_id uuid, p_subject public.dispute_subject, p_opened_by uuid,
  p_role public.dispute_opener, p_against uuid, p_reason text, p_note text, p_mark bigint, p_window timestamptz)
returns uuid
language plpgsql volatile set search_path = ''
as $$
declare
  v_id uuid;
  v_trip uuid;
  v_parties uuid[];
  v_user uuid;
begin
  update public.bookings as b set status_before_dispute = b.status, status = 'disputed'
  where b.id = p_booking_id
  returning b.trip_id, array[b.passenger_id, (select t.driver_id from public.trips as t where t.id = b.trip_id)]
  into v_trip, v_parties;
  update public.reliability_events as r set status = 'disputed' where r.id = p_mark;
  insert into public.disputes (subject, trip_id, booking_id, reliability_event_id, opened_by, opened_role,
    against_user_id, reason_code, note, window_ends_at)
  values (p_subject, v_trip, p_booking_id, p_mark, p_opened_by, p_role, p_against, p_reason, p_note, p_window)
  returning id into v_id;
  -- 03 §3.12, 02 §6.5.1: the thread is kept past its purge date while a contest is open. The lock (03 §1.8, level 6½)
  -- comes before the flag, so a report's insert and a release never pass each other.
  perform 1 from public.conversations as c where c.booking_id = p_booking_id for update;
  update public.conversations as c set legal_hold = true where c.booking_id = p_booking_id and not c.legal_hold;

  foreach v_user in array v_parties loop
    if v_user is not null and v_user is distinct from p_opened_by then
      perform private.emit('contest.opened', v_user,
        jsonb_build_object('trip_id', v_trip, 'booking_id', p_booking_id, 'dispute_id', v_id),
        'contest.opened:' || v_id::text || ':' || v_user::text);
    end if;
  end loop;
  for v_user in
    select distinct r.user_id from public.user_roles as r
    where r.role in ('moderator', 'admin') and r.user_id <> all (array_remove(v_parties, null))
  loop
    perform private.emit('staff.contest_new', v_user, jsonb_build_object('dispute_id', v_id),
      'staff.contest_new:' || v_id::text || ':' || v_user::text);
  end loop;
  return v_id;
end;
$$;

create or replace function public.withdraw_contest(p_dispute_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  d public.disputes;
  v_driver uuid;
  v_passenger uuid;
  v_status public.booking_status;
begin
  perform private.assert_not_deleted(v_uid);
  select * into d from public.disputes as x where x.id = p_dispute_id;
  select t.driver_id into v_driver from public.trips as t where t.id = d.trip_id;
  select b.passenger_id into v_passenger from public.bookings as b where b.id = d.booking_id;
  if d.id is null or v_uid is null or v_uid is distinct from d.opened_by and v_uid is distinct from d.against_user_id
      and v_uid is distinct from v_driver and v_uid is distinct from v_passenger then
    perform private.not_found('dispute_id');
  end if;
  if d.opened_by is distinct from v_uid then
    raise exception using errcode = 'PT403', message = 'forbidden',
      detail = json_build_object('field', 'dispute_id')::text, hint = 'errors.forbidden';
  end if;

  perform 1 from public.trips as t where t.id = d.trip_id for update;
  perform 1 from public.bookings as b where b.id = d.booking_id for update;
  perform 1 from public.conversations as c where c.booking_id = d.booking_id for update; -- 03 §1.8, level 6½
  select * into d from public.disputes as x where x.id = p_dispute_id for update;
  if d.status <> 'open' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', d.status)::text, hint = 'errors.invalid_state';
  end if;
  update public.disputes as x set status = 'withdrawn' where x.id = d.id;
  perform private.release_dispute_hold(d.booking_id);
  update public.bookings as b set status = b.status_before_dispute, status_before_dispute = null
  where b.id = d.booking_id and b.status = 'disputed'
  returning b.status into v_status;
  update public.reliability_events as r
  set status = case when r.contest_until > v_now then 'pending'::public.reliability_status
      else 'confirmed'::public.reliability_status end,
    resolved_at = case when r.contest_until > v_now then null else v_now end
  where r.id = d.reliability_event_id and r.status = 'disputed';
  return jsonb_build_object('dispute_id', d.id, 'status', 'withdrawn', 'booking_status', v_status);
end;
$$;

create or replace function public.admin_resolve_dispute(p_dispute_id uuid, p_decision public.dispute_decision,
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
    perform private.mark_verified_all(array[v_booking.passenger_id], v_now); -- DL-19, 03 §1.8 level 10: last
  end if;
  v_response := jsonb_build_object('id', d.id, 'status', 'decided', 'decision', p_decision, 'resolved_at', v_now,
    'booking_status', p_booking_status, 'marks', v_expected);
  return private.idem_finish(v_actor, p_client_request_id, v_response);
end;
$$;

-- The grants and comments are as before; restated so each function's file keeps its revoke and comment (create or
-- replace keeps the privileges and the comment text).
revoke all on function public.withdraw_contest(uuid) from public, anon, service_role;
grant execute on function public.withdraw_contest(uuid) to authenticated;
revoke all on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb,
  text, text, uuid) from public, anon, service_role;
grant execute on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer,
  jsonb, text, text, uuid) to authenticated;
comment on function public.withdraw_contest(uuid) is
  'B38, 03 §3.12: the opener withdraws an open contest; the mark waits again, or is confirmed once its window has passed; the contest''s hold on the conversation ends unless a report names it.';
comment on function public.admin_resolve_dispute(uuid, public.dispute_decision, public.booking_status, integer, jsonb,
  text, text, uuid) is
  'Decides one open contest (06 §9.4, BK-14): moderator or admin with MFA, a reason of 10 to 500 characters, never a party; decision, booking state and marks fixed together; Verified on a completion; contest.resolved to both; audited as dispute.resolve; idempotent on the client request id; the contest''s hold on the conversation ends unless a report names it; no money before X6.';
