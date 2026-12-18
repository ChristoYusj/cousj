# b33-ride-context-bookings

B33: the bookings branch (3) of `private.in_ride_context` (02 §5.3; 08 §6.4 lines 1 and 3; DM-5, DM-7, DM-8).

## CHANGELOG

### Added

- B33: members who share a trip now see each other's name and person card: the driver and a passenger, and two passengers of one trip, as long as their seats are not cancelled or were cancelled less than a day ago. A block, a suspension or a ban still hides them.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                 |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B33  | Cloud thread (Claude Sonnet): branch (3) of private.in_ride_context (the seats of one trip), its pgTAP file, the profiles matrix cells it opens, and two older tests adapted. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Recorded in full                                                            |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B33 | Decided by Claude (technical; the design's own rule, 02 §5.3 and 08 §6.4). `private.in_ride_context` now also holds for the driver of a trip and a passenger whose seat is live, and for two passengers of one trip whose seats are both live (not cancelled, or cancelled under 24 h ago; `completed`, `no_show` and `disputed` stay live, as 02's `booking_is_live`). Branches (1) and (2) and the block, account and subject guards are unchanged. As the design has it, a completed seat keeps the link and a seat cancelled under 24 h ago still reaches the driver and the live co-passengers. Tests 34 and 53 (branch (2) alone) now cancel the seat first. | `20261221040000_b33_ride_context_bookings.sql`; 68-in-ride-context-bookings |
