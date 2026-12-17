# b38-navigate-chooser

B38 (M37): the Navigate route and its chooser sheet, over the merged URL builders and the per-device preference.

## CHANGELOG

### Added

- B38: Navigate (M37). The first time, a sheet "Navigate with" (Google Maps, Waze, and on Android Other app); after that the saved app opens at once with the stops it can take. Only coordinates leave the phone.

## AI-USAGE

| Date            | Step | What was done                                                                                              |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the Navigate route, chooser sheet and stops read, tests first, red recorded. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Source                 |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (M37, S0-114): the app's name is saved only after the phone took the link, so an app that is not installed is never remembered; a saved app whose link fails shows the chooser with a sentence. Google Maps is always asked for its app's limit (9 waypoints); 04 §4.4.1's "your browser can show 3 stops" warning needs a way to tell whether the app is installed (a `queries` entry) and is not built, the Google Maps line reads "All N stops" (the campus counted as a stop) in place of S0-114's "Both stops, then CST", which fits one passenger only, and a trip with more stops than one link holds shows "The next N stops" and is navigated again. | NavigateRoute.test.tsx |
