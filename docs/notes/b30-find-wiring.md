# b30-find-wiring

"Where to?" (M22) and the results (M23) wired to the search (B30).

## CHANGELOG

### Added

- B30: "Where to?" (M22) and the results (M23) wired to the server: the campuses and recent campuses, the point from
  the pin picker, one search per Search, the loading rows; the find session keeps the rows for the trip page and is
  dropped on sign-out. Post my request (M24) waits for B32, so the results draw no bar until then.

## AI-USAGE

| Date            | Step | What was done                                                                                                                               |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B30  | Lane L3 (Claude Opus): M22 and M23 wired (pin hand-off, search, results, the find session), tests first, with Sonnet review rounds 1 and 2. |
| Wed 16 Dec 2026 | B30  | Main thread (Claude Opus): the find wiring rebuilt on main by cherry-picking the lane's commits, no conflict, diff identical.               |
