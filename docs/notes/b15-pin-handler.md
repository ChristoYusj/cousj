# b15-pin-handler

trip-quote's pin mode, the handler (B15 pin mode, part 3 of 3). B15's status line moves in a later note, once the
insert-quote database note is folded (two notes may not set one step field).

## CHANGELOG

### Added

- B15: `POST {mode: "pin", campus_id, direction, purpose, point}` in the trip-quote Edge Function: the pin picker's
  check of one point, through `begin_trip_quote` in mode `pin` with the member's token and `svc.pin_context` with the
  server key; it answers the snapped point, the drive to or from the campus and up to three nearby places, and
  stores nothing.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B15  | Cloud thread (Claude Opus): the pin mode's handler wiring rebuilt on main, tests first; Sonnet critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source                             |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Thu 17 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 pin mode, the handler). (1) The handler dispatches on `mode` before any key check, so a `pin` body is checked only by pin.ts's keys and `purpose` is refused in `publish` and `insert`. (2) The pin is rounded to 5 decimals once, before `begin_trip_quote`, `svc.pin_context` and OSRM. (3) The pin check's OSRM calls go through `pinRouter`, the same client as `publish` by default, so tests fake it apart. (4) Only the places' drive times share the 3 s budget; the snap and the pin's own drive keep the client's 2 s and one retry each, so a slow OSRM can make a check take about 8 s, as in `publish`. | 03 §4.3; 04 §3.3.1, §3.3.6; 05 M17 |
