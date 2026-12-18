# b33-trip-participant

B33 part 1b: a booked passenger joins the trip's links (02 §5.3, §7.2; 08 §6.8, DM-7, DM-8, V-4).

## CHANGELOG

### Added

- B33: a booked passenger can join the trip's realtime topic and read the trip's stops and its trip-level disputes, unless a block with the driver or their account state stops it.

## AI-USAGE

| Date            | Step | What was done                                                                                     |
| --------------- | ---- | ------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B33  | Cloud thread (Claude Sonnet): `rls_trip_participant` widened to the booked passenger, with tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Recorded in full                                               |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Fri 18 Dec 2026 | B33 | Decided by Claude (technical; B33 part 1b, the most restrictive reading where 02 leaves room). (1) `rls_trip_participant` is the driver or a passenger with a seat in 02 §5.3's statuses (no awaiting_funds before X6), who is also an active member with no block between them and the driver, the gate `get_trip` applies; the driver stays a participant in any account state. (2) `trip_stops_select` hides from a passenger a removed stop, and every stop while any rider is hidden from them by `private.person` (a block either way, a suspended, banned or deleting rider), through the new `private.rls_trip_stops_shown`, because the legs around a hidden pickup would place it (the Opus critique's medium finding) and `get_trip` drops the route for the same reason; the trips route totals stay a residual for the student (08 V-9, doc item 19 (f)), as for a requester; the driver reads every stop. (3) Not built here: the 24 h branch of `rls_trip_linked` and `in_ride_context`'s bookings branch. | `20261220200000_b33_trip_participant.sql`; 64-trip-participant |
