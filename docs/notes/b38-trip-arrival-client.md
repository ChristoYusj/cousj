# b38-trip-arrival-client

B38's typed client, part 2: the arrival and contest calls.

## CHANGELOG

### Added

- B38: typed calls for the trip day's arrival and contests in `@cousj/api-client` (`reportArrival`, `confirmArrival`, `interruptTrip`, `openContest`, `withdrawContest`), with their parsers in `@cousj/schemas`. The driver's arrival is a driver tap only (the geofence source and the evidence are B38c's); an answer for another trip, seat, booking or dispute than the one sent is refused as malformed.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                    |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the arrival and contest typed client (schemas + api-client), tests first; `get_navigation_stops` and `get_trip_wrap_up` left out (AB not on main). |
