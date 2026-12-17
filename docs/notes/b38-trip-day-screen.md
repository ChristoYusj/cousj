# b38-trip-day-screen

B38, Trip day (M36), the driver's view, part 1c: the screen, its route and its strings. The passenger's view is part 2.

## CHANGELOG

### Added

- B38: Trip day for the driver (M36, `trip/[tripId]/day`): the route on the map under the three-height sheet; the peek shows the next stop only, with « I'm here » (open from the pickup − 15 min) and « Absent » (greyed as "Absent · 07:51" until its time); half lists the other stops and the campus with its planned arrival and promise; the bar holds Start trip, then Navigate with Arrived. The server's `too_early` shows with its opening time, and an early Arrived asks before it is recorded.

## AI-USAGE

| Date            | Step | What was done                                                                                                             |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the driver's trip-day screen, route and strings, tests first; critique by an Opus subagent. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (brief FD part 1c, as built): M36 reads get_trip on opening and after each tap, not yet on `trip:<id>` events (the app has no trip topic client; owed with part 1d, so until then a server start at departure shows after the next tap); the peek shows the next stop's place, not the passenger's name and check, because the seats carry no name yet; a lapsed trip reads "Cancelled"; on a trip from a campus the map numbers the drop-offs. |                  |
