# b30-home-campus-map

Home's campus map (B30, JD2 part 2; 05 M11): every active campus as a pin behind the "Where to?" card.

## CHANGELOG

### Added

- B30: Home shows a map of the USJ campuses behind the "Where to?" card; a tap on a campus pin opens "Where to?" with that campus chosen.

## AI-USAGE

| Date            | Step | What was done                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B30  | Cloud thread (Claude Sonnet): tests first, the campus points read and parser, CampusesMap, Home's map band. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Source                                                  |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Fri 18 Dec 2026 | B30 | Decided by Claude: Home's map is `CampusesMap` over the points read of #521 (`useCampusPoints`, no retry: a failed read leaves the map out and the card works). It reuses the campus pin and name-block layers of route-layers.ts, and a tap on a pin opens M22 with that campus chosen (`/find?campus=`). Notes as built: the camera frames every campus (04 §4.5's last step; the pin and position steps, the zoom buttons and the "Map unavailable" state are owed); the framing padding is an estimate and only the credit line follows the card's measured height; a lone campus is centred at the default zoom, not framed. | CampusesMap.test, HomeScreen.test, useCampusPoints.test |

## steps-status

```yaml
steps:
  B30:
    status: in-progress
    notes: 'on main: the search_trips and recent-campus RPCs, the WhereTo and results screens M22 and M23, the route map behind the results, the trip card, the Home card M11 and Home''s campus map (every active campus; a tap opens M22 with it chosen); left: the search-trips Edge Function, trip-quote''s refine mode, the M11 map''s pin and position framing, zoom buttons and "Map unavailable", the M23 sheet, the EXPLAIN and p95 evidence, and the find and home device flows'
```
