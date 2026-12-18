# b38a-live-ended-stop

B38a client part 6b: the driver's app stops sharing when the server ends the session (02 §7.2, 08 L-5, L-6). Follows part 6a (the task hears `live.ended`).

Notes as built: a live.restart that comes more than 5 s after its live.ended is dropped as stale: sharing has stopped and the driver taps again. The passengers' side (leave the topic on `live.ended`) is the later live-car part. Accepted lows: a join check whose read takes longer than the 5 s wait (its limit is 10 s) loses the restart the roster change owed, so sharing stops and the driver taps again; sharing goes on for at most the wait (one or two positions) on the ended topic. Owed, not here: the stop notice must survive leaving the screen, `realtime.setAuth()` after an end, sharing after an app restart, an integration test that the real `live.ended` payload is exactly `{session_id, reason}`, and the 08 L-5 copy "Sharing ended (time limit)", which needs `now` against `expires_at` because the payload is generic. The listener works only while `watchLiveRestart` runs, so Start trip (5b) must keep it for the whole time sharing is on.

## CHANGELOG

### Added

- B38a: the driver's app now stops sharing when the server ends the live session for any reason it writes (a block, a sanction, the kill switch, the time-limit job), and tells the driver, instead of going on until the time limit.

## AI-USAGE

| Date            | Step | What was done                                                                           |
| --------------- | ---- | --------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): the stop on live.ended with the restart wait, with tests. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full     |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Fri 18 Dec 2026 | B38a | Decided by Claude (technical; B38a client part 6b): a live.ended for the session the task shares on waits 5 s for the live.restart of the same session (a roster change sends both, in no fixed order). A restart seen first or within the wait decides, and every restart (the event's and the join check's) counts as seen; otherwise the task stops and the driver is told `ended`. A stale session id, a task that moved on, a repeated event, or a watcher that stopped changes nothing; the timers and the listener are given back on stop. A live.ended sent while no channel of the task was joined is never replayed; the deadline remains the backstop. | 02 §7.2, 08 L-5, L-6 |
