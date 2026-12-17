# b32-request-expiry

B32 part 1c: the minute tick expires request pins (03 PR-4), and "Where to?" counts the campuses of the caller's pins.

## CHANGELOG

### Added

- B32 (part 1c, 03 PR-4): the minute tick expires an open request pin 15 minutes before its time, telling no one,
  and the "Where to?" recent campuses count the campus of each pin the member posted.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                              |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B32  | Cloud thread (Claude Opus): re-created `job_expire_requests` (PR-4) and `get_my_recent_campuses` (pin branch) on main's latest bodies from lane L4's part 1, tests first (pgTAP 40-passenger-pin-expiry), Sonnet critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                        | Recorded in full |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 1c; follows the design). PR-4 runs inside `private.job_expire_requests`, after RQ-5's loop, with the same `FOR UPDATE SKIP LOCKED` pattern; the job's return (the trip tick's `job_runs.rows`) counts expired requests and pins together. A pin has no inline expiry path. `get_my_recent_campuses` counts a pin in any status, as it does trips and requests (02 §7.1). | 03 §3.3 PR-4     |
