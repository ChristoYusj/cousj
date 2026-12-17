# b30-route-maps

A fixed route map behind M26 and M23 (B30, JD1).

## CHANGELOG

### Added

- B30: a route map behind the trip page (M26, driver, pending request and prospect) and behind the search results (M23), drawn from the trip the screen already holds.

## AI-USAGE

| Date            | Step | What was done                                                                 |
| --------------- | ---- | ----------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B30  | Cloud thread (Claude Sonnet): the route maps behind M26 and M23, tests first. |

## decisions-log

| Date | Id | Decision | |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | |
| Thu 17 Dec 2026 | B30 | Decided by Claude (product, easy to undo): the map is fixed, not yet the three-height sheet (B27). M26's map fills the screen under the sheet and is framed above the sheet's measured height; M23's map takes the upper half and the results the lower. The driver sees the route, the start, the numbered stops that have a point and the campus (08 V-4). A booked passenger sees the route, the start and the campus (the numbered stops and the teal own pin wait: the booked page does not say which stop is the viewer's own). A pending requester and a prospect see the route, the start, the campus and only their own pin (the request's pickup, or the searched point): another rider's stop is an area or a point in their read (08 V-9) and is never drawn, because RouteMap draws no area. A route cut in pieces (`route_parts`) is drawn as one line per piece, never a chord across a cut. M23 draws the best match (the first row shown) and, with no row shown, nothing: the campus's point reaches the client only inside a trip row, so an empty result has no campus pin until the campuses read carries coordinates. Choosing another result by tapping its start marker, the grey lines for the other results and the half and full heights come with B27 and S-UI-2. | |
