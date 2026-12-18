-- B40 part 3, L1 (design 06 §5.3, R-11): a staff member who is a party to the member they would sanction does not act.
-- private.sanction_target, which the preview, the apply (warn, suspend) and the lift all call, now refuses with
-- `involved_party` (403, the code FB's refuse_report_party already uses) when the actor
--   (a) filed a report naming the target in the last `moderation.involved_report_days` days, whatever its status, or
--   (b) shares a trip with the target that departs no earlier than `moderation.involved_ride_days` days ago (a ride still
--       to come counts), as its driver or as a passenger with a live booking, on a trip that was not cancelled.
-- Another staff member acts instead. Self-action stays `self_action_forbidden` (checked first); an unknown target stays
-- `not_found`; the staff-target rule (#458) follows. Both windows are settings, not literals.

insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
values ('moderation.involved_report_days', '90', '{"type":"integer","unit":"days","minimum":1,"maximum":3650}', 'staff', true, 'moderation', 'Core',
    'settings.moderation.involved_report_days.help'),
  ('moderation.involved_ride_days', '30', '{"type":"integer","unit":"days","minimum":1,"maximum":3650}', 'staff', true, 'moderation', 'Core',
    'settings.moderation.involved_ride_days.help');

create function private.sanction_involved(p_actor uuid, p_target uuid, p_now timestamptz) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
      select 1 from public.reports as r
      where r.reporter_id = p_actor and r.target_user_id = p_target
        and r.created_at >= p_now - pg_catalog.make_interval(days => (private.setting('moderation.involved_report_days') #>> '{}')::integer))
    or exists (
      select 1 from public.trips as t
      where t.departure_at >= p_now - pg_catalog.make_interval(days => (private.setting('moderation.involved_ride_days') #>> '{}')::integer)
        and t.status <> 'cancelled'
        and (t.driver_id = p_actor or exists (select 1 from public.bookings as b where b.trip_id = t.id and b.passenger_id = p_actor
          and b.status not in ('cancelled_by_passenger', 'cancelled_by_driver', 'cancelled_by_system')))
        and (t.driver_id = p_target or exists (select 1 from public.bookings as b where b.trip_id = t.id and b.passenger_id = p_target
          and b.status not in ('cancelled_by_passenger', 'cancelled_by_driver', 'cancelled_by_system'))))
$$;
revoke all on function private.sanction_involved(uuid, uuid, timestamptz) from public, anon, authenticated, service_role;

create or replace function private.sanction_target(p_actor uuid, p_user_id uuid, p_lock boolean) returns void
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
  if private.sanction_involved(p_actor, p_user_id, now()) then
    raise exception using errcode = 'PT403', message = 'involved_party', hint = 'errors.involved_party';
  end if;
  if exists (select 1 from public.user_roles as ur where ur.user_id = p_user_id) and not private.has_role(p_actor, 'admin') then
    raise exception using errcode = 'PT403', message = 'forbidden', hint = 'errors.forbidden';
  end if;
end;
$$;
