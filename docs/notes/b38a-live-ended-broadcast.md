# b38a-live-ended-broadcast

B38a security fix M1 (re-review of the live code, 17 Dec 2026): the server tells open live channels when a session ends.

## CHANGELOG

### Fixed

- B38a (security re-review M1): every end of a live session that the stop rules, the kill switch and the cap job write (a block or seat change,
  the 2 h cap, the trip's own ends) now broadcasts `live.ended` on `live:<id>`, generic, and a roster change also sends the driver
  `live.restart` on their own `user:` topic. Before, an open channel kept delivering after the end until the next token
  refresh. The apps' reaction is a later PR.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): M1 server half, `live.ended` and `live.restart` broadcasts, 56 pgTAP tests, 3 open-channel Realtime int tests; Opus critique. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Decided by Claude (B38a M1, technical): one helper, `private.notify_live_ended`, is called by `private.end_live_sessions`, `live_ends_switch` and the cap job, so no end path stays silent. The `live.ended` payload is `{session_id, reason}` with `reason` always the word `ended`: a watcher cannot tell a block from the kill switch or the cap (08 §23 threat row). `live.restart {session_id}` goes to the driver alone, on their `user:` topic, for `roster_changed` only; the other ends need no restart. `private.broadcast` sends a live event only for a session the database has already ended, and a restart only to the session's driver. Two ends send nothing: the driver's own `stop_live_session` and `start_live_session`'s stale-session end (cap), where the driver's own app is the one that stops or restarts sharing; neither is re-created here (a low from the Opus rounds). Accepted residual written into 08 §23: a hostile app that ignores `live.ended` and never refreshes its token. | 08 §23, 02 §7.2 |
