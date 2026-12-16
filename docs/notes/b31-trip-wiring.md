# b31-trip-wiring

The passenger's trip page (M26), M27 and the driver's card (B31).

## CHANGELOG

### Added

- B31: the trip page for a passenger (M26): Request a seat (M27, from the searched point, with a note), Request
  pending and Withdraw request, the driver's card (M35), and "This trip is no longer available." when it is gone.

## AI-USAGE

| Date            | Step | What was done                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B31  | Lane L3 (Claude Opus): the passenger trip page, tests first, with Sonnet review rounds 1 and 2. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Recorded in full                       |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Tue 15 Dec 2026 | B30 | Decided by Claude (technical; B30, the find pages as built). (1) M23 draws no Post my request bar until B32 builds M24. (2) search_trips sends no driver id, so M26 and M35 open a prospect's trip from the row M23 showed (an in-memory find session, dropped on a new search, a sign-out or another sign-in), by the trip id. (3) M22 passes only purpose, direction and campus to M17, never a point; the point comes back through lib/pin-result.ts. (4) The parsers take `route` or B33's `route_parts`, exactly one.                                                                                           | B30 PRs (pr-b30-client, pr-b30-wiring) |
| Tue 15 Dec 2026 | B31 | Decided by Claude (technical; B31, the passenger trip page as built). (1) M27's added minutes are the search row's est_detour_s / 60, rounded, until the server sends detour_min_display. (2) M35 from a ride shows no Report or Block until B39; PersonCardScreen draws no action row when neither is given. (3) One idempotency key per thing asked: kept on an error retry, new after a success or an edited note (the server refuses a reused key with other arguments). (4) A root Jest mock of AsyncStorage, the library's documented set-up, so a test can load a feature barrel that reaches the app client. | B31 PRs (pr-b31-client, pr-b31-wiring) |
