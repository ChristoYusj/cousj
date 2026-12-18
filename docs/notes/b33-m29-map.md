# b33-m29-map

M29's map band: the current route, the new route dashed, the requester's point (B33, JD2 part 1).

## CHANGELOG

### Added

- B33: M29 shows a map above the answer: the driver's current route with its start and the campus, the route through
  the new stop dashed once the insert quote is in, and the requester's exact point.

## AI-USAGE

| Date            | Step | What was done                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B33  | Cloud thread (Claude Sonnet): tests first, the request map layers, the band on M29, its tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source                                 |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Fri 18 Dec 2026 | B33 | Decided by Claude: M29's map draws the requester's point as a taupe circle layer (`map.pinOther`, white 2.5 dp ring) instead of a new teardrop image, so no marker image is added and S-UI-2 stays open; the numbered stops are left out because the new stop has no number. The map needs the driver's own `get_trip` read, which a refused or failed read simply omits. Notes as built: the whole new route is dashed (not only where it differs), the camera frames the trip and is not zoomed on the stop, and an invite has no map here (this route closes invites, B32 owns them); Home's campus map stays JD2 part 2. | request-layers.test, RequestRoute.test |
