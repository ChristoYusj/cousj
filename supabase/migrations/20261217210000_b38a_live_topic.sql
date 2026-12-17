-- B38a part 2, EB1: the live: Realtime topic and the cap (design 02 §5.3, §7.2; 03 §3.16, §6; 08 §6.8, L-1, L-3;
-- PT-LIVE-01..04). Positions travel only as client Broadcast on live:<session id> and are never stored (02 DM-10,
-- 08 L-3), so nothing here writes a coordinate. Part 1 (20261217110000_b38a_live_sessions.sql) made the table,
-- private.rls_can_watch_live and the two RPCs; this part adds who may join the topic, who may send on it, and the
-- minute job that ends a session past its expires_at. The stops from report_arrival, cancel and interrupt, the
-- start_trip tap and the kill switch are the next part's (EB2).
-- Expand only: three RLS helpers, one policy re-created with a branch, one new INSERT policy, one job and the tick.

-- 02 §5.3, §7.2: the session is active and the caller is its driver. A session ended, or past its expires_at, sends
-- nothing at once (the job below only tidies the row), the same window rls_can_watch_live applies to the readers.
create function private.rls_can_send_live(p_session uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.live_sessions as s
                 where s.id = p_session and s.ended_at is null and pg_catalog.now() < s.expires_at
                   and s.driver_id = (select auth.uid()))
$$;
revoke all on function private.rls_can_send_live(uuid) from public, anon, service_role;
grant execute on function private.rls_can_send_live(uuid) to authenticated;

-- 02 §5.1, §7.2 (the trip: and conversation: branches' form): the live: branch's question about the caller. An RLS
-- helper wraps topic_uuid, so authenticated executes only private.rls_* (T-FN-2); a malformed topic reads nothing.
-- The driver joins to send (and to read nothing else of anyone's); a watcher is a confirmed or boarded passenger
-- while the session is active, unless a block separates them from the driver; both must be active members (a
-- suspended or banned account joins nothing new, as the conversation: branch). A block does not end a boarded seat
-- (03 §3.17, DL-9), so the join checks it here, as the conversation: branch does: a new join is refused at once
-- (PT-RT-03); the open channel's residual window is ended by the roster change's new topic (EB2).
create function private.rls_live_topic(p_topic text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    private.is_active_member((select auth.uid()))
    and (private.rls_can_send_live(t.id)
         or (private.rls_can_watch_live(t.id)
             and not exists (select 1 from public.live_sessions as s
                             where s.id = t.id and private.is_blocked_between(s.driver_id, (select auth.uid()))))),
    false)
  from (select private.topic_uuid(p_topic) as id) as t
$$;
revoke all on function private.rls_live_topic(text) from public, anon, service_role;
grant execute on function private.rls_live_topic(text) to authenticated;

-- The INSERT policy's form of the same wrapper: the driver sending on the topic's session (the join above also lets
-- the driver read, which Realtime asks of a channel before it sends). authenticated cannot execute topic_uuid, so the
-- policy calls this helper, never the function itself.
create function private.rls_live_send_topic(p_topic text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.is_active_member((select auth.uid())) and private.rls_can_send_live(private.topic_uuid(p_topic)),
    false)
$$;
revoke all on function private.rls_live_send_topic(text) from public, anon, service_role;
grant execute on function private.rls_live_send_topic(text) to authenticated;

-- 02 §7.2: B35's policy (20261216017000_b35_conversation_topic), the user:, trip: and conversation: branches exactly,
-- with the live: branch. Each branch checks its own prefix, and the row's topic stays the joined one (B12).
drop policy realtime_select on realtime.messages;
create policy realtime_select on realtime.messages for select to authenticated using (
  realtime.messages.extension = 'broadcast'
  and realtime.messages.topic = (select realtime.topic())
  and (
    (select realtime.topic()) = 'user:' || (select auth.uid())::text
    or ((select realtime.topic()) like 'trip:%' and private.rls_trip_topic((select realtime.topic())))
    or ((select realtime.topic()) like 'conversation:%' and private.rls_conversation_topic((select realtime.topic())))
    or ((select realtime.topic()) like 'live:%' and private.rls_live_topic((select realtime.topic())))
  )
);

-- 02 §7.2, 08 §6.8, L-3: the one client send in v1, the driver's position on the active session's topic. The row's
-- topic must be the sending topic (B12's defence in depth: without it a driver whose setting is a live topic could
-- write a row under another topic). A passenger, a staff member, anon and a past session send nothing (PT-LIVE-03).
create policy realtime_insert on realtime.messages for insert to authenticated with check (
  realtime.messages.extension = 'broadcast'
  and realtime.messages.topic = (select realtime.topic())
  and (select realtime.topic()) like 'live:%'
  and private.rls_live_send_topic((select realtime.topic()))
);

-- 03 §3.16, §6 trip-tick: a session past its expires_at ends with the cap (a closed app or a lost signal leaves it
-- active until a stop rule or this one ends it, S0-58). One statement, no coordinate, no session time zone; the
-- caller's p_now is the only clock (start_live_session ends a stale one the same way). Returns the rows ended.
create function private.job_stop_expired_live_sessions(p_now timestamptz) returns integer
language sql volatile security definer set search_path = ''
as $$
  with ended as (
    update public.live_sessions as s set ended_at = p_now, end_reason = 'cap'
    where s.ended_at is null and s.expires_at <= p_now
    returning 1)
  select count(*)::integer from ended
$$;
revoke all on function private.job_stop_expired_live_sessions(timestamptz) from public, anon, authenticated, service_role;

-- 03 §6 trip-tick: B34's tick (20261216235500_b34_reminders) with the cap's sub-step added in 03 §6's order, after
-- the completion; each sub-step in its own block, so one failing never stops the others; one job_runs row a tick,
-- its error naming the sub-step and the SQLSTATE only.
create or replace function private.job_trip_tick(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_run bigint;
  v_rows integer := 0;
  v_errors text[] := '{}'::text[];
begin
  insert into private.job_runs (job, started_at) values ('trip-tick', pg_catalog.clock_timestamp())
  returning id into v_run;
  begin
    v_rows := v_rows + private.job_advance_trips(p_now);
  exception when others then
    v_errors := v_errors || ('advance_trips: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_expire_requests(p_now);
  exception when others then
    v_errors := v_errors || ('expire_requests: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_enqueue_reminders(p_now);
  exception when others then
    v_errors := v_errors || ('enqueue_reminders: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_close_contest_windows(p_now);
  exception when others then
    v_errors := v_errors || ('close_contest_windows: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_complete_trips(p_now);
  exception when others then
    v_errors := v_errors || ('complete_trips: ' || sqlstate);
  end;
  begin
    v_rows := v_rows + private.job_stop_expired_live_sessions(p_now);
  exception when others then
    v_errors := v_errors || ('stop_expired_live_sessions: ' || sqlstate);
  end;
  update private.job_runs as r set finished_at = pg_catalog.clock_timestamp(), rows = v_rows,
    error = nullif(array_to_string(v_errors, '; '), '')
  where r.id = v_run;
  return v_rows;
end;
$$;
revoke all on function private.job_trip_tick(timestamptz) from public, anon, authenticated, service_role;
