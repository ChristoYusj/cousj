# b38-seat-names

The driver's trip-day peek names the next passenger (B38, M36).

## CHANGELOG

### Added

- B38: `get_trip` names the rider on each of the driver's seats (full name and the verified mark, as every member read
  shows a member), and the trip-day peek shows it under the next stop.

## AI-USAGE

| Date            | Step | What was done                                                                                                       |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): pgTAP first (red output saved), one migration, the schema parser and the peek's name. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source                                                                  |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude: each entry of the driver's `seats` carries `rider`, the output of `private.person(caller, passenger)` (`id`, `first_name`, `last_name`, `verified`), not the brief's `display_name`: it is the one shape 02 §7.1 already uses for every member, null across a block (DM-7) and for a suspended, banned or deleting rider, so the peek shows no name rather than a barred member's. Passengers and requesters get no `seats`; the driver's `stops` still carry no owner. | migration `20261218233000_b38_seat_riders.sql`, 49-get-trip-seat-riders |
