# b33-races

B33's live races (T-RACE-1 to 3, 08 PT-BIZ-01) join `int:test`.

## CHANGELOG

### Added

- B33 (the races, T-RACE-1 to 3): 14 live races of accept, decline, withdraw, publish and the minute tick run in
  `int:test`, among them twenty accepts at once on the last seat giving exactly one booking.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                                                      |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B33  | Lane L4 (Claude Opus): part 4, the races test (14 held-session races, no sleeps), with Sonnet review rounds 1 and 2 and a planted-fault red run.                                                                                                   |
| Wed 16 Dec 2026 | B33  | Main thread (Claude Opus): part 4 rebuilt on main by cherry-picking the lane's commits; two fixtures updated for checks main gained since (publish_trip's quote-departure check, B38's trip advance in the tick), the planted fault re-proven red. |
