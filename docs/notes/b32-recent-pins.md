# b32-recent-pins

B32 part 1d: the pin picker's Recent list counts the caller's own request pins.

## CHANGELOG

### Added

- B32 (part 1d, 05 M17): the pin picker's Recent points include the member's own request pins, in any status, with
  the same rules as the others (one entry per point, latest label, newest first, at most three).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                    |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B32  | Cloud thread (Claude Sonnet): re-created `get_my_recent_pins` on main's body with the request pins as a third arm, tests first (pgTAP 45-places-pins section 3c), Opus critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                   | Recorded in full        |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 1d; follows the design). `get_my_recent_pins` counts a member's `passenger_requests` pin in any status, like its trips and requests. Retention needs no extra rule: the 7-day deletion of the row (02 §6.4.1) takes the point away. An invite's point is not counted (the driver's choice, as for `ride_requests`). | 05 M17; 02 §6.4.1, §7.1 |
