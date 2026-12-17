-- B38a follow-up (L1 of the 17 Dec live-location review; student decision 17 Dec 2026): a live session is hidden
-- between two members when either has blocked the other, in both directions. Until now live_sessions_select used
-- private.rls_can_watch_live, which has no block check, so a passenger who blocked the driver (or whom the driver
-- blocked) could still read a restarted session's row (its id is the live: topic, with its start and expiry). The join
-- to the topic was already refused (private.rls_live_topic, 20261217210000) and live.started already skips a blocked pair.
-- The policy now asks a new helper, private.rls_can_read_live: the session's driver, or a watcher (rls_can_watch_live)
-- with no block between the viewer and the driver. rls_can_watch_live is unchanged (the Realtime join helper builds on
-- it). The driver keeps the row of the driver's own trip: the driver's app needs it to restart sharing. 02 §5.3,
-- §6.10.1 and the rls-matrix comment say the same.
create function private.rls_can_read_live(p_session uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.live_sessions as s
                 where s.id = p_session
                   and (s.driver_id = (select auth.uid())
                        or (private.rls_can_watch_live(s.id)
                            and not private.is_blocked_between(s.driver_id, (select auth.uid())))))
$$;
revoke all on function private.rls_can_read_live(uuid) from public, anon, service_role;
grant execute on function private.rls_can_read_live(uuid) to authenticated;

drop policy live_sessions_select on public.live_sessions;
create policy live_sessions_select on public.live_sessions for select to authenticated using (
  private.rls_can_read_live(id));
