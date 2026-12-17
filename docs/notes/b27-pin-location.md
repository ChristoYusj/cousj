# b27-pin-location

## CHANGELOG

### Added

- B27 (part 2b, "Use my location"): the pin picker's button reads one foreground position and centres the map on it,
  with the explainer first and the S-PERM sheet (Open settings) when the phone refuses; the "Approximate location"
  and "Turn on location services" notices; the `location_pin` consent is recorded on the first grant.

## AI-USAGE

| Date            | Step | What was done                                                                         |
| --------------- | ---- | ------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B27  | Cloud thread (Claude Sonnet): the pin picker's "Use my location" flow (part 2b, 1/2). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Source          |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Thu 17 Dec 2026 | B27 | Decided by Claude (technical, easy to undo; B27 part 2b). The position comes through MapLibre's `LocationManager.getCurrentPosition` (no expo-location, so no new dependency): one fix, given up after 10 s, foreground only, never stored on disk, logged or sent. It moves the camera and is not kept by us (MapLibre keeps its last fix in memory, never on disk, never sent). A fix wider than 500 m is "approximate" (the 05 §10.1 notice). The `location_pin` consent is recorded in part 2b-2. The map has one explainer card, shared by the open-time ask and the button. Where the build differs from 05 §10.1: one `getCurrentPosition` with the 10 s limit (MapLibre has no last-known read); a denied permission shows the explainer and the OS ask again, then the S-PERM sheet if refused (no "can ask again" flag); on iOS the explainer shows on each tap (unverified, no iOS run yet). | 05 M17 as built |
