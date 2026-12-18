# b30-home-map-controls

Home's map controls (B30; 05 M11): the zoom buttons and "Map unavailable". The default camera's pin and position steps (04 §4.5) follow in a second part.

## CHANGELOG

### Added

- B30: Home's map has Zoom in and Zoom out buttons, and says "Map unavailable" when it cannot be drawn.

## AI-USAGE

| Date            | Step | What was done                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B30  | Cloud thread (Claude Sonnet): tests first, the zoom buttons, the Map unavailable state on Home. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Source                                                 |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Fri 18 Dec 2026 | B30 | Decided by Claude: Home's map gets the `MapControls` zoom buttons at the end side above the credit line (steps of one level through the map's handle, hidden while the map is not drawn), and "Map unavailable" (the `mapOff` icon and the line, over a plain background) takes the map's place where the campus points cannot be read, there is no campus, or MapLibre reports that the style failed to load (UNVERIFIED on a device whether a tile or sprite failure raises that event). A map config that cannot be read (or has no usable source) is the same state: `useMapUrls` tells its caller once the read answered with none. | HomeScreen.test, CampusesMap.test, MapUnavailable.test |
