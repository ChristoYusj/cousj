# b38-trip-day-passenger-logic

B38, Trip day (M36), the booked passenger's view, part A: the view model and the taps. The screen, the route and the strings are part B (it waits for the passenger page's parser).

## CHANGELOG

### Added

- B38: the booked passenger's trip day, as logic: the pickup and the promise, the ride status line, I'm on board, Driver didn't come (open from the server's instant), I've arrived (from the departure while the trip runs) and the quick replies (from T−60 until the ride is over), each tap one write with its own event id. The screen follows in part B.

## AI-USAGE

| Date            | Step | What was done                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the passenger's trip-day view model and taps, tests first; critique by an Opus review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recorded in full |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (brief JC1 part A, as built): the passenger's view model reads a narrow shape of get_trip's passenger page (`PassengerDayTrip`), so it does not wait for that page's parser; the pickup range is `lib/time`'s `pickupRange` (the card draws it), not a second rule; « I'm on board » is offered while the seat waits and the trip is boarding or running, « Driver didn't come » only then and only from the server's `driver_report_opens_at`, « I've arrived » only while the trip runs and from the departure (as `confirm_arrival` guards it); the quick replies' T−60 is the chat feature's (`quickRepliesOpen`); a quick reply does not read the trip again; the trip feature now imports the chat feature's index (`useChats`, the reply sets), which already imports the trip index (`tripDay`): a cycle used only at call time. |                  |
