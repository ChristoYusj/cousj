# b32-m28-map

B32 / M28 part P2: the driver's map draws the passenger requests as areas.

## CHANGELOG

### Added

- B32 (M28 part P2): the driver's route map can draw the passenger requests it is choosing among, each as the area the passenger chose (a disc of 500 or 1000 m and a taupe badge, larger with a navy ring when selected), and tells the screen which one was tapped.

## AI-USAGE

| Date            | Step | What was done                                                                                                       |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): tests first (pin-areas, RouteMap), then `pin-areas.ts` and `RouteMap` `requestAreas`. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                  | Source                           |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; M28 part P2). The badge is a circle layer and the time stays in the sheet row, because the chip helper's native module has not landed (B14b); the glyph and the "by 07:55" chip come with it. The disc is a polygon of 48 points on the sphere, so it is the true radius at every latitude. | 05 M28 (S0-104); 07 §6.4; 08 V-9 |
