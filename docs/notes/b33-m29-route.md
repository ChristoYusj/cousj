# b33-m29-route

M29's route: the driver answers a request (B33, Z3).

## CHANGELOG

### Added

- B33: the request page `/request/<id>` reads the request, asks the insert quote, and lets the driver accept or
  decline; after an answer it leaves (an accept to the trip page, a decline to the Requests tab), and a request that
  is no longer open shows "This request is no longer open." with a way back. A card on the Requests tab opens it.

## AI-USAGE

| Date | Step | What was done |
| --------------- | ---- | --------------------------------------------------------------------------------------------- | --- |
| Thu 17 Dec 2026 | B33 | Cloud thread (Claude Sonnet): M29's route, its read and write hooks, the closed state, tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source                |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Thu 17 Dec 2026 | B33 | Decided by Claude (technical, easy to undo; B33 Z3, M29's route). (1) After a successful answer the route leaves and replaces the screen with a blank page at once, so RequestAnswer (which re-enables Accept once its port answers) is gone: a second Accept cannot be sent; an accept goes to the trip page M26, a decline to the Requests tab. (2) The closed state (05 M29 States) shows for a request no longer pending, an invite (B32 has no driver answer yet), `not_found`, accept's `expired` and `unavailable` outcomes, and `invalid_state`, `trip_full` or `not_found` from either write; `route_changed` and `quote_expired` stay S-STALE. (3) A refused decline shows as a refused accept does, above the bar. (4) `get_ride_request` carries no role: only To answer cards open the route, and a passenger who opens a sent request's id gets a refused quote, never a write the server would take. (5) Each write keeps one idempotency key per thing asked, as the trip feature's writes do (a retry of the same ask replays; a new quote is a new ask). | 05 M29, §4.4; 03 §4.5 |
