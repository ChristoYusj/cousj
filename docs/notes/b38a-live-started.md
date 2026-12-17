# b38a-live-started

B38a part 3 (EB3): the `live.started` notice and B47's fourth check.

## CHANGELOG

### Added

- B38a (part 3, EB3; 03 §3.16, §3.20, §6): starting a live session now tells each passenger with a live seat, in the
  app, that the driver is sharing (`live.started`). A repeat start tells nobody again, and a new session after a stale
  one tells once more. The nightly core check also reports a live session still open more than five minutes past its
  end time.

## AI-USAGE

| Date            | Step | What was done                                                                                                  |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): live.started and the fourth core check, tests first (106 pgTAP, mutants caught). |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Source                       |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Thu 17 Dec 2026 | B38a | Decided by Claude (B38a part 3, technical): `live.started` goes to each passenger whose booking is `confirmed` or `boarded` when `start_live_session` opens a NEW session, with the trip, its campus and its direction and nothing else (no session id, topic or position). The dedupe key carries the session id, so a retry of one session cannot tell twice, and a restart after a stale session (ended with `cap`) is a new session and tells again. A repeat start on an open session returns it and tells nobody. A passenger the driver blocked, or who blocked the driver, is not told (a block made during the trip ends the session but not the seat, so a restart could otherwise reach them; found by the Opus critique). The push stays `trip.started`, sent by `start_trip`. B47's fourth check, `live_session_past_expiry`, counts sessions still open more than five minutes past `expires_at` (the minute tick ends one within a minute); still read-only, one alert per kind. 06's alert list names the new kind. Not here: the sanction stop (B40 part 2 calls `private.end_live_sessions`), `get_trip` and `get_home` returning `driver_started_at`, the app. | 03 §3.16, §3.20, §6, T-INV-1 |
