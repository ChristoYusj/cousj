-- B47 part core-invariants (design 03 §6, RC-23, T-INV-1; 06 §12): the nightly job that checks the core data for drift
-- and only reports. private.job_core_invariants(p_now) changes no row but its own job_runs row and the staff
-- notifications. Three checks: a trip's seats_booked against the count of its live bookings (confirmed or boarded,
-- 03 §3.5), a live booking with no pending stop of its own (02 §6.3.4), and a live booking on a cancelled or lapsed
-- trip. One alert per kind of drift, never per row, to every active admin, carrying the kind and the number of rows
-- and nothing else (no id, no member data). Decided by Claude (B47): the alert is the staff event
-- staff.core_invariants_red, beside wallet_invariants_red (06 §12), with the generic push text. Not here: 03 §6's
-- "one open hold per booking" (the wallet holds are X6's, and no table holds them yet) and "no live session past
-- expires_at" (public.live_sessions is B38a's, not on main yet); the part that adds each re-creates this job with its
-- check. The schedule is 03 §6's 02:15 UTC; the catch-up of a missed daily slot (job_catch_up_daily, B34) is not built.

-- B39's catalogue, copied whole with the staff.core_invariants_red row added.
create or replace function private.push_catalogue(p_event text) returns jsonb
language sql immutable parallel safe set search_path = ''
as $$
  select case when c.key is null then null
    else jsonb_build_object('push', c.key is not null and c.key <> '', 'generic_key', nullif(c.key, ''),
      'priority', c.priority) end
  from (select p_event as event) as e
  left join (values
    ('request.created', 'push.request', 'high'),
    ('request.accepted', 'push.trip_update', 'high'), ('request.declined', 'push.trip_update', 'high'),
    ('request.expired', 'push.trip_update', 'high'), ('request.cancelled', 'push.trip_update', 'high'),
    ('request.withdrawn', '', 'normal'), ('request.auto_withdrawn', '', 'normal'),
    ('request.needs_funds', 'push.action_needed', 'high'),
    ('invite.created', 'push.invite', 'high'),
    ('invite.accepted', 'push.trip_update', 'normal'), ('invite.declined', 'push.trip_update', 'normal'),
    ('invite.expired', 'push.trip_update', 'normal'),
    ('trip.edited', 'push.trip_update', 'high'), ('trip.route_changed', 'push.trip_update', 'high'),
    ('trip.cancelled', 'push.trip_update', 'high'), ('trip.started', 'push.trip_update', 'high'),
    ('trip.materialised', '', 'normal'), ('series.holiday_skipped', '', 'normal'),
    ('series.conflict_skipped', '', 'normal'),
    ('trip.holiday_prompt', 'push.action_needed', 'normal'),
    ('booking.cancelled_by_passenger', 'push.trip_update', 'high'),
    ('booking.removed_by_driver', 'push.trip_update', 'high'),
    ('booking.cancelled_by_system', 'push.trip_update', 'high'),
    ('booking.renewed', '', 'normal'),
    ('booking.renewal_needs_funds', 'push.action_needed', 'high'),
    ('series_booking.ended', 'push.trip_update', 'normal'),
    ('reminder.t60', 'push.reminder_60', 'high'), ('reminder.t15', 'push.reminder_15', 'high'),
    ('driver.at_pickup', 'push.trip_update', 'high'),
    ('noshow.marked', 'push.action_needed', 'high'), ('driver_no_show.reported', 'push.action_needed', 'high'),
    ('late_arrival.marked', 'push.action_needed', 'high'),
    ('arrival.recorded', 'push.trip_update', 'normal'),
    ('contest.opened', 'push.action_needed', 'high'), ('contest.resolved', 'push.trip_update', 'high'),
    ('message.new', 'push.message', 'normal'),
    ('rating.requested', 'push.rating', 'low'), ('rating.revealed', '', 'normal'),
    ('wallet.topup_completed', 'push.wallet', 'normal'), ('wallet.topup_failed', 'push.wallet', 'normal'),
    ('wallet.released', 'push.wallet', 'normal'), ('wallet.refunded', '', 'normal'),
    ('wallet.release_blocked', 'push.wallet', 'normal'), ('wallet.withdrawal_completed', 'push.wallet', 'normal'),
    ('wallet.withdrawal_failed', 'push.wallet', 'normal'), ('wallet.disabled', 'push.wallet', 'normal'),
    ('moderation.warned', 'push.account', 'high'), ('moderation.suspended', 'push.account', 'high'),
    ('moderation.banned', 'push.account', 'high'), ('moderation.lifted', 'push.account', 'high'),
    ('report.received', '', 'normal'), ('report.closed', '', 'normal'),
    ('export.ready', 'push.account', 'normal'), ('content.removed', 'push.account', 'normal'),
    ('trip.security_cancelled', 'push.trip_update', 'high'),
    ('live.started', '', 'normal'),
    ('vehicle.review_decided', 'push.account', 'normal'),
    ('wallet.hold_created', '', 'normal'),
    ('saved_search.match', 'push.trip_update', 'normal'),
    ('staff.report_new', 'push.staff', 'normal'), ('staff.report_escalated', 'push.staff', 'normal'),
    ('staff.contest_new', 'push.staff', 'normal'), ('staff.admin_granted', 'push.staff', 'normal'),
    ('staff.fuel_price_pending', 'push.staff', 'normal'), ('staff.release_blocked', 'push.staff', 'normal'),
    ('staff.wallet_invariants_red', 'push.staff', 'normal'), ('staff.core_invariants_red', 'push.staff', 'normal')
  ) as c (event, key, priority) on c.event = e.event
$$;

-- 03 §6 core-invariants. Each check runs in its own block, so one failing check never hides the others; the run's
-- job_runs row names the check and the SQLSTATE, nothing else. rows = the kinds of drift found. A kind found again
-- on the same Beirut day raises nothing new (the dedupe key names the kind, the day and the admin), so a late or
-- repeated run is safe (T-JOB-3). Returns the kinds found.
create function private.job_core_invariants(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_kind text;
  v_count integer;
  v_found integer := 0;
  v_errors text[] := '{}'::text[];
  v_admin uuid;
begin
  insert into private.job_runs (job, started_at) values ('core-invariants', pg_catalog.clock_timestamp())
  returning id into v_run;

  for v_kind in select k.kind from (values ('seat_counter'), ('booking_without_stop'), ('booking_on_ended_trip'))
    as k (kind) order by k.kind loop
    begin
      v_count := case v_kind
        -- RC-23: trips.seats_booked is the number of live bookings (03 §3.5).
        when 'seat_counter' then (
          select count(*)::integer from public.trips as t
          where t.seats_booked is distinct from (
            select count(*) from public.bookings as b where b.trip_id = t.id and b.status in ('confirmed', 'boarded')))
        -- A live seat keeps its one pending stop (02 §6.3.4) until it completes (done) or is released (removed).
        when 'booking_without_stop' then (
          select count(*)::integer from public.bookings as b
          where b.status in ('confirmed', 'boarded')
            and not exists (select 1 from public.trip_stops as s where s.booking_id = b.id and s.status = 'pending'))
        -- A cancelled or lapsed trip ends its bookings (03 §3.1, TR-4; BK-4).
        when 'booking_on_ended_trip' then (
          select count(*)::integer from public.bookings as b join public.trips as t on t.id = b.trip_id
          where b.status in ('confirmed', 'boarded') and t.status in ('cancelled', 'lapsed'))
      end;
      if v_count > 0 then
        v_found := v_found + 1;
        for v_admin in
          select distinct r.user_id from public.user_roles as r
          where r.role = 'admin' and private.is_active_member(r.user_id)
          order by r.user_id
        loop
          perform private.emit('staff.core_invariants_red', v_admin,
            jsonb_build_object('check', v_kind, 'rows', v_count),
            'staff.core_invariants_red:' || v_kind || ':' || (p_now at time zone 'Asia/Beirut')::date::text || ':'
              || v_admin::text);
        end loop;
      end if;
    exception when others then
      v_errors := v_errors || (v_kind || ': ' || sqlstate);
    end;
  end loop;

  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_found,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_found;
end;
$$;
revoke all on function private.job_core_invariants(timestamptz) from public, anon, authenticated, service_role;

-- 03 §6: nightly at 02:15 UTC.
select cron.schedule('core-invariants', '15 2 * * *', 'select private.job_core_invariants(now())');
