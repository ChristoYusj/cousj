# b38-trip-day-driver-logic

B38, Trip day (M36), the driver's view, part 1a: the logic under the screen. The screen and its route are part 1b.

## CHANGELOG

### Added

- B38: the driver's trip-day logic for M36, with no screen yet: which stop is next, when « I'm here » and « Absent » open (the server's instants), what the bar offers; the taps (Start trip, « I'm here », « Absent », Arrived) with one client event id each and the server's `too_early` shown with its opening time; a decoder for the route's encoded polyline.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the driver's trip-day logic (view model, taps hook, polyline decoder), tests first; critique by an Opus subagent. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (brief FD): the buttons' open times are the server's seat instants and the client only compares them with its 30 s clock, so the server stays the one to refuse (`too_early`). Start trip is tappable while the trip is scheduled or boarding and a seat is live; the server decides T−15. « Absent » calls `mark_absent` at once: M39's sheet is a later part. A stop will show its place and number, not the passenger's name, because get_trip's stops and seats carry no name yet (part 1b). |                  |
