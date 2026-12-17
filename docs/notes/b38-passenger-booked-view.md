# b38-passenger-booked-view

M26 for a booked passenger (B38, B36): get_trip's `passenger` page is parsed, and the trip route shows the booked view.

## CHANGELOG

### Fixed

- B38: a booked passenger (Maya after Karim accepts) now sees the trip page with "You're booked" (or "You're on board", "Completed"), the pickup range from her seat's planned time and the driver row. Before, the app read only the driver's and the requester's pages, so she saw "This trip is no longer available."

## AI-USAGE

| Date            | Step | What was done                                                                                                                |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): `parsePassengerTrip`, `getTrip` reads the passenger page, the booked view of M26; tests first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (easy to undo): the passenger page is parsed whole (route, stops with their riders at exact points, co-riders, the seat, the trip-day marks, `driver_started_at` as null until get_trip sends it) so the live and trip-day screens build on one parser; the booked view of M26 shows only the card and a status strip for now, with no action until M36's passenger screen. No migration: the server already sends the page (08 V-4). |                  |
