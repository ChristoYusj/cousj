# b38-roster-changed

B38 part 1e: the trip topic sends roster.changed when a seat enters or leaves the car (05 §8, 02 §7.2).

## CHANGELOG

### Added

- B38: the trip's live channel now tells the driver's and the passengers' apps when a seat is booked, boarded, cancelled or dropped off, so the trip page can read the trip again without a pull. The message carries the trip's id and nothing else.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38  | Cloud thread (Claude Sonnet): roster.changed in private.broadcast and its bookings trigger, tests first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Recorded in full                                           |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Fri 18 Dec 2026 | B38 | Decided by Claude (technical; B38 part 1e). `roster.changed` on `trip:` is `{trip_id}` only: 02 §7.2 says "ids and states" and 05 §8 gives no payload, and any seat count, status or id would tell a rider that a rider hidden from them by a block (DM-7) exists or moved, so the event is a bare hint and the app reads `get_trip` again (the event's timing can still show that some seat changed, as `live:` payload v2's stop list does: an accepted residual). A statement trigger on `bookings` (transition tables) sends one per trip and statement when a seat enters or leaves `confirmed`/`boarded`. `eta.updated` is not built on the database side: no write has a live ETA to announce (planned times move with `route_version`, already in `trip.updated`; live ones ride `live:` payload v2, 04 §5.4); 05 §8, the design index and 02 §7.2 now list it off `trip:`. | `20261220220000_b38_roster_changed.sql`; 66-roster-changed |
