# b38a-live-topic

B38a part 2 (EB1): who joins and who sends on the live topic, and the cap that ends an expired session.

## CHANGELOG

### Added

- B38a (part 2, EB1; 02 §5.3, §7.2; 03 §3.16, §6; 08 §6.8, L-3): the `live:<session id>` Realtime topic. The
  `live:` branch of `realtime_select` lets the session's driver and its confirmed or boarded passengers join while
  the session is active, and `realtime_insert` lets only the driver send on it. `private.job_stop_expired_live_sessions`
  ends a session past its `expires_at` with the cap, and `trip-tick` runs it. Positions are still never stored. The
  stops from arrival, cancel and interrupt and the start tap are the next part's.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                          |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): the live topic's read branch, the driver's send policy, the cap job in trip-tick, tests first (83 pgTAP tests, 5 mutants caught); Opus critique, review. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Source            |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Thu 17 Dec 2026 | B38a | Decided by Claude (B38a part 2, technical): the `live:` branch calls `private.rls_live_topic(text)` and the INSERT policy calls `private.rls_live_send_topic(text)`, the RLS-helper form of the `trip:` and `conversation:` branches, because `authenticated` cannot execute `topic_uuid` (02's policy text calls it inline and would fail). A watcher is refused when a block separates them from the driver: a block does not end a boarded seat (BK-11), so without this a blocked passenger in the car would keep joining (PT-RT-03; the same rule as `conversation:`). `realtime_insert` also requires the row's topic to equal the sending topic, as the select policy does (B12 defence in depth). It does not test the event name (`pos`), since Realtime's write check inserts a row with the topic and extension only. `rls_can_send_live` also stops at `expires_at`, as the watch helper does, so a driver cannot send in the minute before the job ends the row. The cap job is the sixth sub-step of trip-tick, after the completion, in 03 §6's order. | 02 §7.2, 03 §3.16 |
