# b32-m28-rows

B32 / M28 part P3a: the passenger row, its helpers and the route map's areas (the pieces of the driver's sheet).

The sheet and the route that use them are part P3b. As built: a row is one 48 dp button that selects; its label reads the name (with "Verified" when true), the area and time, the detour and "Invited" in one sentence, so the text inside is not read twice. The detour is the server's cheap estimate in whole buckets, so the row says "about" and never less than 1 min. `TripRouteMap` hands `requestAreas` (the caller's own memoized array) and `onSelectArea` to `RouteMap` and passes neither key when the screen has none (M26 and M23 draw no areas).

## CHANGELOG

### Added

- B32 (M28 part P3a): the pieces of the driver's "Find passengers" list: one row per passenger (full name, ✓ when verified, area and time, about how many minutes the stop adds, "Invited"), and the driver's route map can now draw those areas. The screen itself comes in the next part.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): tests first (row, area helpers, map pass-through), then `find-passengers.ts`, `PassengerPinRow` and `TripRouteMap`'s areas. |
