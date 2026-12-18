# b38a-session-check

B38a client part 5c: the read-only check of the driver's session each time the restart topic is joined (04 §5.2, 08 L-5, L-6). Part 5b (Start trip wiring) must not go live without it.

## CHANGELOG

### Added

- B38a: the driver's app now reads its own live session each time it joins its restart topic, so a restart or an end it missed is not carried on until the time limit: the sharing restarts after a roster change, and stops, with a sentence for the driver, after any other end.

## AI-USAGE

| Date            | Step | What was done                                                                       |
| --------------- | ---- | ----------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): the read-only session check on each join, with tests. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recorded in full     |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| Fri 18 Dec 2026 | B38a | Decided by Claude (technical; B38a client part 5c): on each join of the driver's `user:` topic (the first one and every rejoin) the app selects the driver's own `live_sessions` row of the session the task shares on (`getOwnLiveSession`, a table read the driver's RLS policy allows), never `start_live_session`, which makes a session after a cap or a last drop-off. An active, unexpired row changes nothing. An end with `roster_changed` runs the restart the lost `live.restart` owed (the same queue, so a `live.restart` that also arrives restarts once), unless its time has passed: a restart then would make a session beyond the limit the tap granted, so it stops as expired. Any other end, an expiry by the device clock, or no visible row stops the task and tells the driver (`ended` or `expired`). A read that fails or times out (10 s) changes nothing: only the server ends a session, and the next join reads again. An answer for a session the task has left, or after the listener stopped, is dropped. | 04 §5.2, 08 L-5, L-6 |
