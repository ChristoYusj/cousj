# b33-trip-linked-cancelled

B33 part 1c: a passenger whose seat was cancelled less than 24 h ago still reads the trip row, nothing else of the trip (02 §5.3, §12.2; 08 DM-7, DM-8).

## CHANGELOG

### Fixed

- B33: a seat that was cancelled (by you, the driver or the system) less than 24 hours ago still shows you the trip's card, so the cancelled booking no longer points at a trip you cannot read. After 24 hours, or across a block, it does not.

## AI-USAGE

| Date            | Step | What was done                                                                                                                     |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B33  | Cloud thread (Claude Sonnet): the 24 h branch of private.rls_trip_linked, with the matrix cell for U-CXL and a pgTAP file for it. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Recorded in full                                                         |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B33 | Decided by Claude (technical; the design's own rule, 02 §5.3). `private.rls_trip_linked` now also holds for a booking of the caller in a cancelled status with `cancelled_at` under 24 h ago, when the caller is an active member and no block lies between them and the driver (DM-7, DM-8). It opens the `trips` row only (`trips_select`): `trip_stops_select`, `get_trip`, the `trip:` topic and `route_line` keep the participant rule. The booking branch (3) of `private.in_ride_context` is not built here and stays owed. | `20261221030000_b33_trip_linked_cancelled.sql`; 67-trip-linked-cancelled |
