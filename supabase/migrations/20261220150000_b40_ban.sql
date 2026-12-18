-- B40 part 3 (FC2), the ban (design 06 §9.3, 03 §3.17, 02 §6.1.11, 08 §5.9, §13.3): public.admin_apply_sanction takes
-- 'ban' for an admin with a step-up (a fresh sign-in, 10 minutes); the preview shows it to any moderator. A ban is a
-- suspension with no end: every future trip, seat, request and pin ends as the suspension's do, the member's series end
-- for good, the account is banned (nothing recomputes a banned account), staff roles are revoked (audited as role.revoke),
-- the identity's keyed hash goes into private.banned_subjects (a missing ban_hash_key refuses the whole ban) and the
-- member is told (moderation.banned). Not here, the next parts: lifting a ban, the Before User Created hook's rule B8
-- that reads banned_subjects (sign-in code), and the Edge Function that signs the member out (03 §3.17's internal
-- account.revoke_sessions event); until then the banned status refuses every RPC, the member's client is told over
-- user:<id> (account.changed), and the access token lapses within its hour. Forward-only: the functions are replaced.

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
    "dispute.resolve": {"fields": ["subject", "decision", "booking_status"], "reason": true},
    "report.view": {"fields": [], "reason": false},
    "report.assign": {"fields": ["status", "assigned_to"], "reason": false},
    "report.dismiss": {"fields": ["status"], "reason": true},
    "report.escalate": {"fields": ["status"], "reason": true},
    "report.reopen": {"fields": ["status"], "reason": true},
    "moderation.warn": {"fields": ["suggested", "reports"], "reason": true},
    "moderation.suspend": {"fields": ["suggested", "ends_at", "trips_cancelled", "bookings_cancelled", "reports"],
      "reason": true},
    "moderation.ban": {"fields": ["suggested", "trips_cancelled", "bookings_cancelled", "reports"], "reason": true},
    "moderation.lift": {"fields": ["lifts_action_id"], "reason": true}
  }'::jsonb
$$;

-- 06 §9.3: the step a p_action names, as days (0 for a warning, -1 for a ban, which has no end).
create or replace function private.sanction_days(p_action text) returns integer
language plpgsql stable set search_path = ''
as $$
begin
  if p_action is null then
    perform private.invalid_input('action', 'required');
  elsif p_action not in ('warn', 'suspend_7d', 'suspend_30d', 'ban') then
    perform private.invalid_input('action', 'allowed');
  end if;
  return case p_action when 'warn' then 0 when 'suspend_7d' then 7 when 'suspend_30d' then 30 else -1 end;
end;
$$;

-- 06 §9.3 preview: a ban also ends the series a driver or an earlier suspension paused.
create or replace function private.sanction_impact(p_uid uuid, p_until timestamptz) returns jsonb
language sql stable set search_path = ''
as $$
  with live as (
    select b.passenger_id from public.bookings as b
    where b.trip_id in (select private.sanction_trips(p_uid, p_until)) and b.status in ('confirmed', 'boarded')
  )
  select jsonb_build_object(
    'trips_cancelled', (select count(*) from private.sanction_trips(p_uid, p_until)),
    'bookings_cancelled', (select count(*) from live) + (select count(*) from private.sanction_seats(p_uid, p_until)),
    'passengers_affected', (select count(distinct l.passenger_id) from live as l),
    'series_affected', case when p_until is null then 0
      when p_until = 'infinity' then (select count(*) from public.trip_series as s where s.driver_id = p_uid and s.status in ('active', 'paused'))
      else (select count(*) from public.trip_series as s where s.driver_id = p_uid and s.status = 'active') end,
    'held_amount_returned_minor', 0)
$$;

-- 03 §3.17: what a suspension ending at p_until (a ban: 'infinity') does to the member's rides, requests, series, live sharing and account.
create or replace function private.suspend_effects(p_uid uuid, p_until timestamptz, p_now timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- 03 §1.8: the member's series (2) first, as materialise_series takes it, then the trips (3) in ascending id before the
  -- member's own lock (4) and what hangs below it.
  perform 1 from public.trip_series as s where s.driver_id = p_uid and s.status in ('active', 'paused') order by s.id for update;
  perform 1 from public.trips as t where t.id in (select private.sanction_trips(p_uid, p_until)
    union select s.trip_id from private.sanction_seats(p_uid, p_until) as s) order by t.id for update;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', p_uid));
  for v_id in select private.sanction_trips(p_uid, p_until) order by 1 loop
    perform private.moderation_cancel_trip(v_id, p_now);
  end loop;
  for v_id in
    select s.booking_id from private.sanction_seats(p_uid, p_until) as s order by s.booking_id
  loop
    perform 1 from public.bookings as b where b.id = v_id for update;
    perform private.end_booking(v_id, 'cancelled_by_system', null::public.cancel_reason, null, false, p_now);
    perform private.sanction_notify('booking.cancelled_by_system', t.driver_id,
      jsonb_build_object('booking_id', v_id, 'trip_id', t.id, 'campus_id', t.campus_id, 'direction', t.direction,
        'departure_at', t.departure_at), 'booking.cancelled_by_system:' || v_id::text)
    from public.bookings as b join public.trips as t on t.id = b.trip_id where b.id = v_id;
  end loop;
  for v_id in
    select r.id from public.ride_requests as r where r.passenger_id = p_uid and r.status = 'pending' order by r.id for update of r
  loop
    perform private.cancel_request(v_id, 'party_inactive', p_now);
  end loop;
  update public.passenger_requests as p set status = 'cancelled' where p.passenger_id = p_uid and p.status = 'open';
  -- Series: active ones pause until the day after the end (Beirut); one already paused keeps its date (the driver's own pause
  -- is never ended early by a lift, and materialise_series makes nothing for a member who is not active).
  if p_until = 'infinity' then
    -- A ban has no end (03 §3.17): the series end for good (SE-4), their future trips were cancelled above.
    update public.trip_series as s set status = 'ended', ended_at = p_now, paused_until = null
    where s.driver_id = p_uid and s.status in ('active', 'paused');
  else
    update public.trip_series as s set status = 'paused',
      paused_until = ((p_until at time zone 'Asia/Beirut')::date + 1)
    where s.driver_id = p_uid and s.status = 'active';
  end if;
  -- A trip that goes on (in progress, or arrived) loses its live sharing; a cancelled one ended with its cancel.
  for v_id in
    select s.trip_id from public.live_sessions as s join public.trips as t on t.id = s.trip_id
    where t.driver_id = p_uid and s.ended_at is null and t.status <> 'cancelled' order by s.trip_id
  loop
    perform private.end_live_sessions(v_id, 'switched_off', p_now);
  end loop;
  -- A passenger's live seat on a trip that goes on (confirmed or boarded) would keep watching: that trip's session ends
  -- with roster_changed (the same reason as a seat that leaves the roster; live_end_reason has no sanction value).
  for v_id in
    select distinct s.trip_id from public.live_sessions as s join public.bookings as b on b.trip_id = s.trip_id
    where b.passenger_id = p_uid and b.status in ('confirmed', 'boarded') and s.ended_at is null order by s.trip_id
  loop
    perform private.end_live_sessions(v_id, 'roster_changed', p_now);
  end loop;
  if p_until = 'infinity' then
    -- 02 §6.7.3: banned outranks every suspension; recompute_account_status leaves a banned account alone.
    update public.profile_private as pp set account_status = 'banned', suspended_until = null, status_changed_at = p_now
    where pp.user_id = p_uid and pp.account_status in ('active', 'suspended');
    perform private.broadcast('user:' || p_uid::text, 'account.changed', jsonb_build_object('status', 'banned'));
  else
    perform private.recompute_account_status(p_uid, p_now);
  end if;
end;
$$;

create or replace function public.admin_preview_sanction(p_user_id uuid, p_action text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_now constant timestamptz := now();
  v_days constant integer := private.sanction_days(p_action);
begin
  perform private.sanction_target(v_actor, p_user_id, false);
  return case when v_days = 0 then private.sanction_impact(p_user_id, null)
    when v_days < 0 then private.sanction_impact(p_user_id, 'infinity')
    else private.sanction_impact(p_user_id, v_now + make_interval(hours => v_days * 24)) end
    || jsonb_build_object('suggested', private.sanction_suggestion(p_user_id, v_now));
end;
$$;

create or replace function public.admin_apply_sanction(p_user_id uuid, p_action text, p_reason text, p_user_message text default null,
  p_report_ids uuid[] default '{}', p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_reason constant text := private.require_reason(p_reason);
  v_now constant timestamptz := now();
  v_days constant integer := private.sanction_days(p_action);
  v_ban constant boolean := v_days < 0;
  v_until constant timestamptz := case when v_days > 0 then v_now + make_interval(hours => v_days * 24) end;
  v_reports constant uuid[] := (select coalesce(array_agg(distinct x order by x), '{}') from unnest(coalesce(p_report_ids, '{}')) as x
    where x is not null);
  v_suggested text;
  v_response jsonb;
  v_impact jsonb;
  v_action uuid;
  v_audit bigint;
  v_report public.reports;
  v_found integer := 0;
  v_closed integer := 0;
  v_role record;
  v_link record;
begin
  -- 06 §9.3, DL-10: a ban is an admin's, with a fresh sign-in (08 §5.9's step-up, 10 minutes), like granting a role.
  if v_ban then
    if not private.has_role(v_actor, 'admin') then
      raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
    end if;
    perform private.assert_recent_sso(interval '10 minutes');
    -- 06 §5.7: at least one admin stays active. Every ban takes the admin rows first, as admin_grant_role and
    -- admin_revoke_role do, then asks again whether the actor is still an active admin: two admins banning each other, or
    -- a ban racing a revoke, run one after the other, and the second finds itself refused.
    perform 1 from public.user_roles as ur where ur.role = 'admin' order by ur.user_id for update;
    if not private.has_role(v_actor, 'admin') then
      raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
    end if;
  end if;
  if p_user_message is not null and not private.is_clean_text(p_user_message, 300) then
    perform private.invalid_input('user_message', 'clean_text_300');
  end if;
  if cardinality(v_reports) > 20 then
    perform private.invalid_input('report_ids', 'max_20');
  end if;
  v_response := private.idem_begin(v_actor, 'admin_apply_sanction', p_client_request_id, jsonb_build_object('user_id', p_user_id,
    'action', p_action, 'reason', v_reason, 'user_message', p_user_message, 'report_ids', v_reports));
  if v_response is not null then
    return v_response;
  end if;
  perform private.sanction_target(v_actor, p_user_id, true);
  v_suggested := private.sanction_suggestion(p_user_id, v_now);
  for v_report in select r.* from public.reports as r where r.id = any (v_reports) order by r.id for update loop
    v_found := v_found + 1;
    if v_report.target_user_id is distinct from p_user_id then
      perform private.invalid_input('report_ids', 'target');
    end if;
    perform private.refuse_report_party(v_actor, v_report.reporter_id, v_report.target_user_id, v_report.trip_id);
    if v_report.status not in ('in_review', 'escalated') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('state', v_report.status, 'allowed', array['in_review', 'escalated'])::text,
        hint = 'errors.invalid_state';
    end if;
    if v_report.status = 'escalated' and not private.has_role(v_actor, 'admin') then
      raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
    end if;
  end loop;
  if v_found <> cardinality(v_reports) then
    perform private.not_found('report_ids');
  end if;

  v_impact := private.sanction_impact(p_user_id, case when v_ban then 'infinity'::timestamptz else v_until end);
  insert into public.moderation_actions (target_user_id, moderator_id, action, suspend_days, starts_at, ends_at, report_ids,
    reason, user_message, client_request_id)
  values (p_user_id, v_actor, case when v_days = 0 then 'warn' when v_ban then 'ban' else 'suspend' end::public.moderation_action_kind,
    case when v_days > 0 then v_days end, v_now, v_until, v_reports, v_reason, p_user_message, p_client_request_id)
  returning id into v_action;

  if v_days <> 0 then
    perform private.suspend_effects(p_user_id, case when v_ban then 'infinity'::timestamptz else v_until end, v_now);
  end if;
  if v_ban then
    -- 06 §9.3: staff roles go with the ban (audited as role.revoke); the keyed hash of the identity stays refused at
    -- sign-in after the account is deleted (02 §6.1.11). A missing ban_hash_key refuses the whole ban (fails closed).
    for v_role in select ur.role from public.user_roles as ur where ur.user_id = p_user_id order by ur.role for update loop
      delete from public.user_roles as ur where ur.user_id = p_user_id and ur.role = v_role.role;
      perform private.audit(v_actor, 'role.revoke', 'user', p_user_id::text, jsonb_build_object('role', v_role.role), v_reason);
    end loop;
    for v_link in select l.tid, l.oid from private.identity_links as l where l.user_id = p_user_id loop
      insert into private.banned_subjects (subject_hash, action_id) values (private.subject_hash(v_link.tid, v_link.oid), v_action)
      on conflict (subject_hash) do nothing;
    end loop;
  end if;

  v_audit := private.audit(v_actor, case when v_days = 0 then 'moderation.warn' when v_ban then 'moderation.ban' else 'moderation.suspend' end, 'user',
    p_user_id::text, case when v_days = 0 then jsonb_build_object('suggested', v_suggested, 'reports', cardinality(v_reports))
      when v_ban then jsonb_build_object('suggested', v_suggested, 'trips_cancelled', v_impact -> 'trips_cancelled',
        'bookings_cancelled', v_impact -> 'bookings_cancelled', 'reports', cardinality(v_reports))
      else jsonb_build_object('suggested', v_suggested, 'ends_at', v_until, 'trips_cancelled', v_impact -> 'trips_cancelled',
        'bookings_cancelled', v_impact -> 'bookings_cancelled', 'reports', cardinality(v_reports)) end, v_reason);
  for v_report in select r.* from public.reports as r where r.id = any (v_reports) order by r.id loop
    update public.reports as r set status = 'actioned', closed_by = v_actor, closed_at = v_now, resolution_reason = v_reason
    where r.id = v_report.id;
    v_closed := v_closed + 1;
    if v_report.reporter_id is not null then
      perform private.sanction_notify('report.closed', v_report.reporter_id, jsonb_build_object('report_id', v_report.id),
        'report.closed:' || v_report.id::text || ':' || v_audit::text);
    end if;
  end loop;
  perform private.sanction_notify(case when v_days = 0 then 'moderation.warned' when v_ban then 'moderation.banned'
      else 'moderation.suspended' end, p_user_id,
    jsonb_strip_nulls(jsonb_build_object('action_id', v_action, 'ends_at', v_until, 'user_message', p_user_message)),
    case when v_days = 0 then 'moderation.warned:' when v_ban then 'moderation.banned:' else 'moderation.suspended:' end || v_action::text);
  return private.idem_finish(v_actor, p_client_request_id, jsonb_build_object('action_id', v_action, 'action', p_action,
    'ends_at', v_until, 'status', (select pp.account_status from public.profile_private as pp where pp.user_id = p_user_id),
    'trips_cancelled', case when v_days <> 0 then v_impact -> 'trips_cancelled' else to_jsonb(0) end,
    'bookings_cancelled', case when v_days <> 0 then v_impact -> 'bookings_cancelled' else to_jsonb(0) end,
    'reports_actioned', v_closed));
end;
$$;

revoke all on function public.admin_preview_sanction(uuid, text) from public, anon, service_role;
revoke all on function public.admin_apply_sanction(uuid, text, text, text, uuid[], uuid) from public, anon, service_role;
revoke all on function private.sanction_days(text) from public, anon, authenticated, service_role;
revoke all on function private.suspend_effects(uuid, timestamptz, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.sanction_impact(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.audit_catalogue() from public, anon, authenticated, service_role;
comment on function public.admin_apply_sanction(uuid, text, text, text, uuid[], uuid) is
  'Warns, suspends or bans a member (06 §9.3, 03 §3.17): moderator with MFA (a ban: admin with a step-up), a reason of 10 to 500 characters, never oneself, staff only by an admin; ends what the suspension or ban covers, closes the reports it names, tells the member and the reporters; one audit row.';
comment on function public.admin_preview_sanction(uuid, text) is
  'Previews a sanction (06 §9.3): moderator with MFA; the trips, seats, passengers and series a warning, a suspension or a ban would touch and the ladder''s suggestion; nothing is written.';
