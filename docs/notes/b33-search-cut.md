# b33-search-cut

Search returns the line cut inside each stop circle (B33 part 2d, doc item 19 (f)).

## CHANGELOG

### Added

- B33 (part 2d, the cut line; doc item 19 (f)): `search_trips` returns a trip with riders' stops again, but its
  line only outside every stop circle (`private.stop_view`'s areas, in every visibility mode), as `route_parts`
  (encoded polylines in order, in place of `route`); the corridor, the detour, the fraction and the estimated pickup
  are measured on that cut line. A trip with a removed stop stays out of search. `20261216022000_b33_search_cut.sql`.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                                                          |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Wed 16 Dec 2026 | B33  | Main thread (Claude Opus): B33 part 2d, search's cut line (lane L4's commits, tests first, Sonnet review rounds 1 and 2 and a /security-review pass), rebuilt on #216's fix by cherry-pick, migration 20261216022000, pgTAP re-run on the local stack. |

## decisions-log

| Date           | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Recorded in full                      |
| -------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Wed 9 Dec 2026 | B33 | Doc item 19 (f), the cut, relayed as the student's choice by the Orchestrator chat on Wed 9 Dec 2026, built in B33 part 2d. `search_trips` no longer hides a trip whose line a rider's stop changed: it returns the line minus a disc 25 m wider than each circle `private.stop_view` draws in its area mode (whatever the visibility setting), so the buffer's polygon and the polyline's rounding never bring a part inside a circle. Every number measured against the pin uses the cut line, so probing pins cannot trace the line inside a circle: the corridor (after the GiST test on the whole line), `est_detour_s`, and `route_fraction` as the visible length before the pin's nearest visible point over the whole visible length (round 1: on the whole line, a spur inside a circle showed in it). | 08 V-4, V-9; 03 §4.4; doc item 19 (f) |
| Wed 9 Dec 2026 | B33 | Decided for you (B33 part 2d; technical, easy to undo): the search row's `route` becomes `route_parts`, an array of encoded polylines in order, since a cut line has gaps (no client reads search yet). Fail closed: a removed or pointless pickup or drop-off has no circle, so its trip stays out of search (nothing removes a stop yet). Left for a follow-up: `get_trip`'s interim for a requester (no `route`, no estimated pickup once the line changed).                                                                                                                                                                                                                                                                                                                                                  | B33 part 2d                           |
