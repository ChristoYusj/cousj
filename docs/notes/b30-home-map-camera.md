# b30-home-map-camera

Home's default camera (B30; 05 M11, 04 §4.5 rules 1 and 2): the member's area and the nearest campus, and the position dot.

## CHANGELOG

### Added

- B30: Home's map opens on the member's area and the nearest campus when a recent pin or an earlier location grant gives one, and shows the position dot where the permission was already given.

## AI-USAGE

| Date            | Step | What was done                                                                                          |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B30  | Cloud thread (Claude Sonnet): tests first, Home's camera pin and position steps, rebuilt from lane HM. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Source                                                                                  |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B30 | Decided by Claude: Home's first camera follows 04 §4.5 from `useHomeFocus` (recent pin with the most recent campus, else the last known position with the nearest campus, else every campus). The reads are optional and the map waits for them 2 s at most, since the camera is set once when the map opens; an answer after that is dropped. The dot shows whenever the foreground permission was already given, whichever rule framed the map; Home never asks. Notes as built: the zoom is computed from the window size and the padding, clamped 9 to 13, and the lone-campus case now uses the padding too. The camera centres on the midpoint of the fitted pair (area and campus), not on the pin alone; rule 1 falls back to the campus nearest the pin where there is no usable recent campus; the zoom is computed from the window size, not the map view's own size. | home-frame.test, home-focus.test, home-position.test, CampusesMap.test, HomeScreen.test |
