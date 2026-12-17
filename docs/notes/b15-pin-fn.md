# b15-pin-fn

trip-quote's pin mode, the function's pin module (B15 pin mode, part 2 of 3). The handler part wires it in; B15's
status line moves with that part.

## CHANGELOG

### Added

- B15: the trip-quote Edge Function's pin module (`parsePin`, `pinCheck`): the pin picker's body check, OSRM's snap
  (`pin_off_road`), the drive between the pin and the campus in the trip's direction without geometry (or the
  straight-line estimate), and up to three nearby curated places with their drive times inside 3 s; OSRM's client
  gains `snap` and `drive`.

## AI-USAGE

| Date            | Step | What was done                                                                                                          |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B15  | Cloud thread (Claude Opus): the pin mode's function module (pin.ts, OSRM snap and drive) rebuilt on main, tests first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Source                             |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Thu 17 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 pin mode, the function's pin module). (1) The body carries `purpose` as 05 M17 sends it, and the function refuses a purpose that disagrees with the direction (`invalid_input`, rule `direction`). (2) OSRM down gives the straight-line estimate with `snapped` and `snap_m` null, not a guessed snap of 0. (3) Until the `route_cache` read for seeded place pairs exists, every place time is one OSRM call without geometry, share one 3 s budget that starts after the snap (the snap and the pin's own drive are outside it, as in `publish`), and a place whose call fails or runs late shows no time. (4) OSRM's client gains `snap` and `drive` beside `nearest` and `route`, so the insert mode's callers are untouched. | 03 §4.3; 04 §3.3.1, §3.3.6; 05 M17 |
