-- B40 part 3, first half (FC1a), the sanctions' core (design 06 §9.3, §10; 03 §3.17, §4.9; 02 §6.7.3; 08 §6.7):
-- public.admin_preview_sanction (the consequences of a step, no write) and public.admin_apply_sanction. Here it warns:
-- one moderation_actions row, one audit row, the reports it names closed as actioned (all in review or escalated, about
-- the member, an escalated one by an admin only, none involving the actor), and the member and the reporters told.
-- A suspension takes the same path (row, audit, reports, notice) but its effects on the member's trips, seats, requests,
-- pins, series, live sharing and account status are the next migration's (FC1b: private.suspend_effects, the lift and
-- the expiry job): until then private.suspend_effects refuses, so a suspension is not_available and nothing is written.
-- Ban, with its identity row and the sign-out, comes after that. Nothing here touches profiles.verified_at (S0-38).
--
-- Decided by Claude (B40 FC1a), logged in docs/notes/b40-sanctions.md: the target is never the actor, is active or
-- suspended and, when staff, is sanctioned only by an admin; the ladder's hint counts the unlifted warn, suspend and ban
-- rows of the last 12 months, newest first, and is kept in the audit row; the notices go out as the system's own.

-- Main's catalogue (as 20261218100000_b40_report_triage.sql left it) plus the three moderation actions.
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
    "moderation.lift": {"fields": ["lifts_action_id"], "reason": true}
  }'::jsonb
$$;

-- 06 §9.3: the step a p_action names, as days (0 for a warning). A ban waits for the next part.
create function private.sanction_days(p_action text) returns integer
language plpgsql stable set search_path = ''
as $$
begin
  if p_action is null then
    perform private.invalid_input('action', 'required');
  elsif p_action = 'ban' then
    perform private.invalid_input('action', 'not_available');
  elsif p_action not in ('warn', 'suspend_7d', 'suspend_30d') then
    perform private.invalid_input('action', 'allowed');
  end if;
  return case p_action when 'warn' then 0 when 'suspend_7d' then 7 else 30 end;
end;
$$;

-- 06 §9.3 "Ladder hint": the next step from the member's unlifted warn, suspend and ban rows of the last 12 months
-- (none: warn; warn: 7 days; 7 days: 30 days; 30 days or a ban: ban). A hint only: the moderator may choose any step.
create function private.sanction_suggestion(p_uid uuid, p_now timestamptz) returns text
language sql stable set search_path = ''
as $$
  select coalesce((
    select case when m.action = 'warn' then 'suspend_7d'
      when m.action = 'suspend' and m.suspend_days = 7 then 'suspend_30d' else 'ban' end
    from public.moderation_actions as m
    where m.target_user_id = p_uid and m.action in ('warn', 'suspend', 'ban')
      and m.created_at > private.months_before(p_now, 12)
      and not exists (select 1 from public.moderation_actions as l where l.lifts_action_id = m.id)
    order by m.created_at desc, m.id desc limit 1), 'warn')
$$;

-- The target of a sanction or of its preview: not the actor (self_action_forbidden), a known account that is active or
-- suspended (invalid_state for a banned or deleting one), and staff only for an admin (06 §5.3). p_lock holds the
-- account's row for the writer.
create function private.sanction_target(p_actor uuid, p_user_id uuid, p_lock boolean) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_status public.account_status;
begin
  if p_user_id is null then
    perform private.invalid_input('user_id', 'required');
  end if;
  if p_user_id = p_actor then
    raise exception using errcode = 'PT403', message = 'self_action_forbidden', hint = 'errors.self_action_forbidden';
  end if;
  if p_lock then
    perform 1 from public.profile_private as pp where pp.user_id = p_user_id for update;
  end if;
  select pp.account_status into v_status from public.profile_private as pp where pp.user_id = p_user_id;
  if not found then
    perform private.not_found('user_id');
  end if;
  if v_status not in ('active', 'suspended') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v_status, 'allowed', array['active', 'suspended'])::text,
      hint = 'errors.invalid_state';
  end if;
  if exists (select 1 from public.user_roles as ur where ur.user_id = p_user_id) and not private.has_role(p_actor, 'admin') then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
end;
$$;

-- The rows a suspension ending at p_until cancels: the member's trips as a driver not yet started, and their
-- confirmed seats as a passenger on trips not yet started, that depart before it (a trip in progress may finish).
create function private.sanction_trips(p_uid uuid, p_until timestamptz) returns setof uuid
language sql stable set search_path = ''
as $$
  select t.id from public.trips as t
  where t.driver_id = p_uid and t.status in ('scheduled', 'boarding') and t.departure_at < p_until
$$;
create function private.sanction_seats(p_uid uuid, p_until timestamptz) returns table (booking_id uuid, trip_id uuid)
language sql stable set search_path = ''
as $$
  select b.id, t.id from public.bookings as b join public.trips as t on t.id = b.trip_id
  where b.passenger_id = p_uid and b.status = 'confirmed' and t.status in ('scheduled', 'boarding')
    and t.departure_at < p_until
$$;

-- 06 §9.3 "Preview": the counts the dialog shows. held_amount_returned_minor is X6's (no wallet yet): 0.
create function private.sanction_impact(p_uid uuid, p_until timestamptz) returns jsonb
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
    'series_affected', case when p_until is null then 0 else
      (select count(*) from public.trip_series as s where s.driver_id = p_uid and s.status = 'active') end,
    'held_amount_returned_minor', 0)
$$;

-- The effects of a suspension on the member's rides, requests, series, live sharing and account (03 §3.17): FC1b replaces
-- this. Until then it refuses, so a suspension is not_available and the whole call rolls back.
create function private.suspend_effects(p_uid uuid, p_until timestamptz, p_now timestamptz) returns void
language plpgsql volatile set search_path = ''
as $$
begin
  perform private.invalid_input('action', 'not_available');
end;
$$;

-- private.emit skips a recipient who blocked the acting member, and staff are members: a sanction's notices are sent as
-- the system's own (no acting member), so a block on the moderator never hides one. The claims come back right after.
create function private.sanction_notify(p_event text, p_to uuid, p_ctx jsonb, p_key text) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_claims constant text := current_setting('request.jwt.claims', true);
begin
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  perform private.emit(p_event, p_to, p_ctx, p_key);
  perform pg_catalog.set_config('request.jwt.claims', coalesce(v_claims, ''), true);
end;
$$;

-- 06 §9.3 "Preview": what a step would do, nothing written. Moderator; the same target and step checks as the apply.
create function public.admin_preview_sanction(p_user_id uuid, p_action text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_now constant timestamptz := now();
  v_days constant integer := private.sanction_days(p_action);
begin
  perform private.sanction_target(v_actor, p_user_id, false);
  return case when v_days = 0 then private.sanction_impact(p_user_id, null) else
    private.sanction_impact(p_user_id, v_now + make_interval(hours => v_days * 24)) end
    || jsonb_build_object('suggested', private.sanction_suggestion(p_user_id, v_now));
end;
$$;
revoke all on function public.admin_preview_sanction(uuid, text) from public, anon, service_role;
grant execute on function public.admin_preview_sanction(uuid, text) to authenticated;
comment on function public.admin_preview_sanction(uuid, text) is
  'Previews a sanction (06 §9.3): moderator with MFA; the trips, seats, passengers and series a suspension would touch and the ladder''s suggestion; nothing is written.';

-- 06 §9.3 Warn / suspend, 03 §3.17: one moderation_actions row, the account's status, the effects above, the reports it
-- closes (all in review or escalated, about this member, an escalated one by an admin only), one audit row and the
-- notices. A step the member's reports or roles forbid refuses the whole call. Idempotent on p_client_request_id.
create function public.admin_apply_sanction(p_user_id uuid, p_action text, p_reason text, p_user_message text default null,
  p_report_ids uuid[] default '{}', p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_reason constant text := private.require_reason(p_reason);
  v_now constant timestamptz := now();
  v_days constant integer := private.sanction_days(p_action);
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
begin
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

  v_impact := private.sanction_impact(p_user_id, v_until);
  insert into public.moderation_actions (target_user_id, moderator_id, action, suspend_days, starts_at, ends_at, report_ids,
    reason, user_message, client_request_id)
  values (p_user_id, v_actor, case when v_days = 0 then 'warn' else 'suspend' end::public.moderation_action_kind,
    case when v_days > 0 then v_days end, v_now, v_until, v_reports, v_reason, p_user_message, p_client_request_id)
  returning id into v_action;

  if v_days > 0 then
    perform private.suspend_effects(p_user_id, v_until, v_now);
  end if;

  v_audit := private.audit(v_actor, case when v_days = 0 then 'moderation.warn' else 'moderation.suspend' end, 'user',
    p_user_id::text, case when v_days = 0 then jsonb_build_object('suggested', v_suggested, 'reports', cardinality(v_reports))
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
  perform private.sanction_notify(case when v_days = 0 then 'moderation.warned' else 'moderation.suspended' end, p_user_id,
    jsonb_strip_nulls(jsonb_build_object('action_id', v_action, 'ends_at', v_until, 'user_message', p_user_message)),
    case when v_days = 0 then 'moderation.warned:' else 'moderation.suspended:' end || v_action::text);
  return private.idem_finish(v_actor, p_client_request_id, jsonb_build_object('action_id', v_action, 'action', p_action,
    'ends_at', v_until, 'status', (select pp.account_status from public.profile_private as pp where pp.user_id = p_user_id),
    'trips_cancelled', case when v_days > 0 then v_impact -> 'trips_cancelled' else to_jsonb(0) end,
    'bookings_cancelled', case when v_days > 0 then v_impact -> 'bookings_cancelled' else to_jsonb(0) end,
    'reports_actioned', v_closed));
end;
$$;
revoke all on function public.admin_apply_sanction(uuid, text, text, text, uuid[], uuid) from public, anon, service_role;
grant execute on function public.admin_apply_sanction(uuid, text, text, text, uuid[], uuid) to authenticated;
comment on function public.admin_apply_sanction(uuid, text, text, text, uuid[], uuid) is
  'Warns or suspends a member (06 §9.3, 03 §3.17): moderator with MFA, a reason of 10 to 500 characters, never oneself, staff only by an admin; ends what the suspension covers, closes the reports it names, tells the member; one moderation.* audit row; ban is the next part.';

revoke all on function private.sanction_days(text) from public, anon, authenticated, service_role;
revoke all on function private.sanction_suggestion(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.sanction_target(uuid, uuid, boolean) from public, anon, authenticated, service_role;
revoke all on function private.sanction_trips(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.sanction_seats(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.sanction_impact(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.sanction_notify(text, uuid, jsonb, text) from public, anon, authenticated, service_role;
revoke all on function private.suspend_effects(uuid, timestamptz, timestamptz) from public, anon, authenticated, service_role;
