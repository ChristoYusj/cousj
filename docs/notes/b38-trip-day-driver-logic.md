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

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (brief FD): the buttons' open times are the server's seat instants and the client only compares them with its 30 s clock, so the server stays the one to refuse (`too_early`). Start trip is tappable while the trip is scheduled or boarding and a seat is live, and the server decides T−15, since the lead is the setting `trip.boarding_lead`, not a number the app may hold. The next stop follows the seats, not the stop's status, because no call marks a pickup stop done before the arrival: a stop is left behind once none of its seats needs the driver (reached, on board, absent, cancelled), and the last one stays with « I'm here » shown as sent; a seat the passenger says the driver missed (`driver_no_show`) still offers « Absent », the counter-claim. « Absent » calls `mark_absent` at once: M39's sheet is a later part. A stop will show its place and number, not the passenger's name, because get_trip's stops and seats carry no name yet (part 1b). |                  |
