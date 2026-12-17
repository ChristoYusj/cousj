# b38-trip-arrival-client

B38's typed client, part 2a: the arrival calls (the interrupt and contest calls are part 2b).

## CHANGELOG

### Added

- B38: typed calls for the trip day's arrival in `@cousj/api-client` (`reportArrival`, `confirmArrival`), with their parsers in `@cousj/schemas`. The driver's arrival is a driver tap only (the geofence source and the evidence are B38c's); an answer for another trip, seat or booking than the one sent is refused as malformed.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the arrival typed client (schemas + api-client), tests first; `get_navigation_stops` and `get_trip_wrap_up` left out (AB not on main). |
