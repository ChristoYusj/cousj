# b38-get-trip-day-state

B38: `get_trip` carries the trip-day state, so Trip day (M36) needs no second call.

## CHANGELOG

### Added

- B38: `get_trip` returns the trip's day state: the trip's `boarding_at`, `started_at` and `arrived_at`; for the driver, one entry per seat (its status, pickup stop, `at_pickup_at`, `boarded_at` and the instants « I'm here » and « Absent » open); for a booked passenger, their own seat's `at_pickup_at`, `boarded_at` and the instant « Driver didn't come » opens. `parseDriverTrip` reads the new keys as optional.

## AI-USAGE

| Date            | Step | What was done                                                                                                             |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): `get_trip` trip-day state (migration, pgTAP, driver parser), tests first; critique by Opus. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                            |     |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (brief BC): `get_trip` leaves `driver_started_at` out because its column is B38a's (#377); it joins in a one-line follow-up after that merges. « I'm here » opens at the pickup − 15 min, the fixed lead `signal_at_pickup` and `mark_boarded` check, since no setting holds it; the read mirrors the guard so the screen and the server agree. The passenger's page has no parser yet, so only `parseDriverTrip` gains the keys. |     |
