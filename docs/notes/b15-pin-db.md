# b15-pin-db

The database side of trip-quote's pin mode, for the pin picker (B15 pin mode, part 1 of 3).

## CHANGELOG

### Added

- B15: `public.begin_trip_quote` now takes the mode `pin` (the same caller, campus, direction, pin and limit checks),
  and `svc.pin_context` gives the trip-quote function the campus end, the label of the pin's area, `route.max_snap_m`
  and up to three nearby curated places (new setting `pin.nearby_places_radius_m`, 1,500 m); nothing is stored.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B15  | Cloud thread (Claude Opus): rebuilt the pin mode's database side on main (begin_trip_quote takes pin, svc.pin_context), tests first, renumbered. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Source                                      |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Tue 15 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 pin mode, `trip-quote` `pin` for 05 M17, database side). (1) `begin_trip_quote` is redefined to take `pin`, with the same checks and the per-minute limit shared with `publish` (one check per Confirm). (2) A new `svc.pin_context` instead of widening `quote_context`, which needs a departure and holidays a pin check does not use; it repeats quote_context's label rule. (3) The `route_cache` read for seeded place pairs (04 §3.3.6) waits for the cache key function. | 03 §4.3 as built; 04 §3.3.1, §3.3.6; 05 M17 |
