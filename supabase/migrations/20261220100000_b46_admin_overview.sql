-- B46 (design 06 §9.2 Overview, §8.1 the sidebar badges, §10's row for admin_overview; 02 §6.7; 08 §13): the counts
-- behind the Overview's "Needs you" list, the "Campuses this week" table and the sidebar's count badges. One read,
-- counts only: no id of a person, report or contest, no name, no e-mail, no coordinate. Not audited (06 §10).
-- The week is 168 hours (make_interval), never a calendar interval, so no session time zone moves it.
-- Core tiles only (Campuses, Reports, Contests): every one is visible to a moderator and an admin (06 §9.2), so nothing
-- is role-filtered yet. The X tiles (fuel price, vehicle review, traffic, wallet; admin or moderator by tile) are added
-- by their own steps, each in its own re-creation of this function behind its tables and flag.
--
-- p_campus_id null counts every campus. A campus id counts only what is tied to a trip of that campus (a report or a
-- contest through its trip; the Campuses tile lists that campus only); a report with no trip is counted only under
-- null (06 §9.2). The closed campus is accepted (its reports and contests still exist) and not listed in the tile.
-- queue_total is the sidebar's Reports badge: the size of the queue (open, in_review and escalated) as admin_list_reports
-- lists it for the caller, so the badge and the list agree. They agree under all campuses (null), which is what the
-- sidebar calls; under a campus filter queue_total counts that campus only, and the list has no campus filter.
-- Decided by Claude: "open" for the oldest-age line is the queue's three states (open, in_review, escalated); "open
-- unassigned" is state open (a taken report is in_review with its assignee); "assigned to me" is in_review or escalated
-- with the caller as assignee; "overdue" is state open (no first action yet) and older than
-- moderation.first_action_target_h (default 48); a contest is overdue when open and older than
-- moderation.contest_target_h (default 120). Neither setting is registered yet, so both default as the contests read does.
-- 06 R-11, §5.3: a report the caller is a party to (private.is_report_party) is never counted, as the queue leaves it
-- out, so a count never says that such a report exists; the same for a contest (private.is_dispute_party).

create function public.admin_overview(p_campus_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator'); -- 06 §5.2: a live staff role, MFA and a recent SSO
  v_now constant timestamptz := now();
  v_report_h integer;
  v_contest_h integer;
  v_reports jsonb;
  v_contests jsonb;
  v_campuses jsonb;
begin
  if p_campus_id is not null and not exists (select 1 from public.campuses as c where c.id = p_campus_id) then
    perform private.invalid_input('campus_id', 'unknown');
  end if;
  select coalesce((select (s.value #>> '{}')::integer from public.app_settings as s
                   where s.key = 'moderation.first_action_target_h'), 48) into v_report_h;
  select coalesce((select (s.value #>> '{}')::integer from public.app_settings as s
                   where s.key = 'moderation.contest_target_h'), 120) into v_contest_h;

  select jsonb_build_object(
    'open_unassigned', count(*) filter (where r.status = 'open' and r.assigned_to is null),
    'assigned_to_me', count(*) filter (where r.status in ('in_review', 'escalated') and r.assigned_to = v_actor),
    'escalated', count(*) filter (where r.status = 'escalated'),
    'queue_total', count(*),
    'oldest_open_at', min(r.created_at),
    'overdue', count(*) filter (where r.status = 'open'
      and r.created_at < v_now - pg_catalog.make_interval(hours => v_report_h)))
  into v_reports
  from public.reports as r
  left join public.trips as t on t.id = r.trip_id
  where r.status in ('open', 'in_review', 'escalated')
    and (p_campus_id is null or t.campus_id = p_campus_id)
    and not private.is_report_party(v_actor, r.reporter_id, r.target_user_id, r.trip_id);

  select jsonb_build_object(
    'open', count(*),
    'overdue', count(*) filter (where d.opened_at < v_now - pg_catalog.make_interval(hours => v_contest_h)))
  into v_contests
  from public.disputes as d
  join public.trips as t on t.id = d.trip_id
  where d.status = 'open' and (p_campus_id is null or t.campus_id = p_campus_id)
    and not private.is_dispute_party(v_actor, d.opened_by, d.against_user_id, d.trip_id); -- 06 R-11, as the queue

  -- 06 §9.2 Campuses: every active campus (one only under a filter), with 0 where nothing is planned, never hidden.
  select coalesce(jsonb_agg(jsonb_build_object(
      'campus_id', c.id, 'code', c.code, 'short_name', c.short_name,
      'trips_next_7d', x.trips, 'booked_seats', x.seats, 'open_pins', x.pins) order by c.sort, c.code), '[]'::jsonb)
  into v_campuses
  from public.campuses as c
  cross join lateral (
    select
      (select count(*) from public.trips as t
        where t.campus_id = c.id and t.status not in ('cancelled', 'lapsed')
          and t.departure_at >= v_now and t.departure_at < v_now + pg_catalog.make_interval(hours => 168)) as trips,
      (select coalesce(sum(t.seats_booked), 0) from public.trips as t
        where t.campus_id = c.id and t.status not in ('cancelled', 'lapsed')
          and t.departure_at >= v_now and t.departure_at < v_now + pg_catalog.make_interval(hours => 168)) as seats,
      (select count(*) from public.passenger_requests as p
        where p.campus_id = c.id and p.status = 'open' and p.expires_at > v_now) as pins
  ) as x
  where c.active and (p_campus_id is null or c.id = p_campus_id);

  return jsonb_build_object('campus_id', p_campus_id, 'reports', v_reports, 'contests', v_contests,
    'campuses', v_campuses);
end;
$$;
revoke all on function public.admin_overview(uuid) from public, anon, service_role;
grant execute on function public.admin_overview(uuid) to authenticated;
comment on function public.admin_overview(uuid) is
  'The console Overview counts (06 §9.2): moderator or admin with MFA; Campuses, Reports and Contests tiles, all campuses or one; counts only, no id, name, e-mail or coordinate; reports and contests the caller is a party to are not counted; not audited.';
