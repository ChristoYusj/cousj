# b30-find-direction-pickup

B30 fix: M22 "Where to?" keeps the direction for the session and pre-fills the pickup (demo walk 17 Dec, gap 9; DS-03 and DS-06).

Notes as built: 05 M22 says the direction is "by Beirut time ... remembered for the session" and that "the last used values prefill (from `get_my_recent_pins()` ...)". M22 rebuilt its form on every mount, so after noon it always opened on "From the campus", and the point row started empty. The direction now comes from the route link (`?direction=`), else the one the member last chose with the swap button (find session, memory only, dropped on sign-out like the search), else the hour; opening the page is not a choice, so nothing is remembered until the member swaps. The point row starts as the newest of the member's recent points and never replaces one the member picked on M17. No Home point exists yet (02 has no row for it), so this is what demo-script §8.2 (5) takes as "Recent". A pre-filled point is checked by the server when Search runs, not by M17's campus check.

## CHANGELOG

### Fixed

- B30: the "Where to?" page keeps the direction chosen earlier in the session instead of resetting to the hour, accepts `direction` in its link, and starts with the member's last used point as the pickup (or drop-off).

## AI-USAGE

| Date            | Step | What was done                                                                                       |
| --------------- | ---- | --------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B30  | Cloud thread (Claude Sonnet): M22 remembers its direction for the session and pre-fills the pickup. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                      | Source                                                           |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Thu 17 Dec 2026 | B30 | Decided by Claude (product, easy to undo; demo gap 9). M22's pre-filled point is the newest `get_my_recent_pins()` row until a Home point exists in 02; the direction is remembered only when the member swaps it, and the link's `direction` wins over the remembered one. Memory only, never local storage. | 05 M22 (Route, Trip step, Accept), 05 §7.5; demo-script §8.2 (5) |
