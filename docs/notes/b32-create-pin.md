# b32-create-pin

B32 part 1b, B: `create_passenger_request`, a passenger posts a request pin.

## CHANGELOG

### Added

- B32 (part 1b, 03 PR-1): a passenger posts a request pin for one campus, one direction and one time
  (`create_passenger_request`), at most 5 open pins and 10 a day (the new staff setting `pin.max_created_per_day`).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                               |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B32  | Cloud thread (Claude Opus): split `create_passenger_request` out of lane L4's part 1 onto main, tests first (pgTAP 40-passenger-pins, generated RPC test), Sonnet critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Recorded in full      |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 1b, B; cells that follow the design). `create_passenger_request` refuses a pin whose expiry (15 min before the needed time, DL-11) is not ahead with `too_late` and `closed_at`, a code 03's PR-1 row does not list. DL-18's live seat for the same need is a confirmed or boarded booking in the same direction on the same Beirut date whose promise (to a campus) or departure (from one) is within `match.time_window_min` of the needed time, at any campus. The daily cap is the new staff setting `pin.max_created_per_day` = 10 (08 §9.1). | 03 §3.3 PR-1; 08 §9.1 |
