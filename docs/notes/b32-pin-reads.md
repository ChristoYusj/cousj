# b32-pin-reads

B32 part 1b, A: the owner's reads of its request pins and Remove my request.

## CHANGELOG

### Added

- B32 (part 1b, 05 M13 and 03 PR-3): a passenger sees its open request pins (`list_my_passenger_requests`) or one
  pin (`get_passenger_request`) and removes an open one (`cancel_passenger_request`); anyone else gets not_found.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                       |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B32  | Cloud thread (Claude Opus): split the pin reads and cancel out of lane L4's part 1 onto main, tests first (pgTAP 40-passenger-pin-reads on the fixture pins, generated RPC tests), Sonnet critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                              | Recorded in full      |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 1b, A; cells that follow the design). `list_my_passenger_requests` leaves out an open pin already past `expires_at` before the minute tick closes it; `get_passenger_request` answers a pin in any state to its owner; both, and `cancel_passenger_request`, are `not_found` to anyone else, a missing pin alike, with no staff bypass (DM-9). | 03 §3.3 PR-3; 02 §7.1 |
