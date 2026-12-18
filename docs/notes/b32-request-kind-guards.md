# b32-request-kind-guards

B32 part 3a, part A: three reads and a cap take requests only, ahead of `create_invite` (part B).

## CHANGELOG

### Fixed

- B32 (part 3a, part A): a driver's pending-request count, a report's request note and a passenger's pending-request cap now look at requests only, so the invites that come with part B never count as requests to answer, never show as a member's own note, and never fill a passenger's cap.

## AI-USAGE

| Date            | Step | What was done                                                                                                  |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B32  | Cloud thread (Claude Sonnet): split part A (three `kind = 'request'` guards) from the rebuilt `create_invite`. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                | Source                  |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3a split, the student's 600-line rule). Part A re-creates `get_trip`, `create_report` and `create_ride_request` with `kind = 'request'` in the one count or read each makes, so a driver's own invites are no work to answer, a driver's invite note is not shown as the target's request note (audit of 17 Dec), and a received invite does not fill the passenger's pending cap (Opus review). | 05 M26; 03 §4.9; 08 §14 |
