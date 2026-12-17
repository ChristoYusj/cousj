-- B39 follow-ups (decided by Claude, decisions log; the student's card of 15 Dec; design 02 §4, §5.3, 03 §4.9, 08 §13.2):
-- (a) a SUSPENDED member may report: a report is a safety act, and the member most likely to need one may be the one
--     a moderator just suspended. A banned or deleting member stays refused (a deleting one at the door, 03 §1.2; a
--     banned one by can_report itself, which
--     answers false for it). The subject rule is unchanged: a suspended member can be reported.
-- (c) report_category gains `charter`, so "Didn't respect the charter" (05 M62) stops being filed as `other`.
-- Nothing else changes: the audit code report.create stays, list_my_reports stays without an outcome category.

-- 02 §4: before `other`, which stays last. Added, never used, in this migration.
alter type public.report_category add value if not exists 'charter' before 'other';

-- May p_uid file a report? An onboarded member who is active or suspended (whatever the suspension's end: the
-- account_status says suspended until a job clears it). Not banned, not deleting, not before first run.
create function private.can_report(p_uid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profile_private as pp
    where pp.user_id = p_uid and pp.onboarded_at is not null and pp.account_status in ('active', 'suspended'))
$$;
revoke all on function private.can_report(uuid) from public, anon, authenticated, service_role;

-- The three report checks of B39 part 2, with can_report for the reporter instead of is_active_member (their other
-- terms are unchanged, the trip's driver still has to be active to be seen in search). The search branch of
-- trip_reportable keeps is_active_member for the viewer: a suspended member is in no search (08 §13.2), so it cannot
-- report a trip it merely saw before, only one of its own ride context (a booking or a request).
create or replace function private.report_context(p_viewer uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when p_viewer is null or p_subject is null or p_subject = p_viewer then false
    when not private.can_report(p_viewer) then false
    when exists (select 1 from public.profile_private as t
                 where t.user_id = p_subject and t.account_status in ('banned', 'deleting')) then false
    else exists (
      -- Any state (B39 part 1 round 2, M2): a block's own cancel of the pair's request, a decline, an expiry and a
      -- withdrawal all leave the same history, so the answer never says which of them happened (08 AZ-9).
      select 1 from public.ride_requests as r
      where ((r.driver_id = p_viewer and r.passenger_id = p_subject)
          or (r.passenger_id = p_viewer and r.driver_id = p_subject)))
      or exists (
        select 1 from public.conversations as c
        where (c.driver_id = p_viewer and c.passenger_id = p_subject)
           or (c.passenger_id = p_viewer and c.driver_id = p_subject))
  end
$$;
revoke all on function private.report_context(uuid, uuid) from public, anon, authenticated, service_role;

create or replace function private.report_conversation_member(p_viewer uuid, p_conv uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.can_report(p_viewer) and exists (
    select 1 from public.conversations as c
    where c.id = p_conv and (c.driver_id = p_viewer or c.passenger_id = p_viewer)), false)
$$;
revoke all on function private.report_conversation_member(uuid, uuid) from public, anon, authenticated, service_role;

create or replace function private.trip_reportable(p_viewer uuid, p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.can_report(p_viewer) and exists (
    select 1 from public.trips as t
    where t.id = p_trip and t.driver_id is not null and t.driver_id <> p_viewer
      and not exists (select 1 from public.profile_private as pp
                      where pp.user_id = t.driver_id and pp.account_status in ('banned', 'deleting'))
      and (exists (select 1 from public.bookings as b where b.trip_id = t.id and b.passenger_id = p_viewer)
        or exists (select 1 from public.ride_requests as r
                   where r.trip_id = t.id and r.passenger_id = p_viewer)
        or (t.status = 'scheduled' and private.is_active_member(p_viewer) and private.is_active_member(t.driver_id)
          and not private.is_blocked_between(p_viewer, t.driver_id)))), false)
$$;
revoke all on function private.trip_reportable(uuid, uuid) from public, anon, authenticated, service_role;
