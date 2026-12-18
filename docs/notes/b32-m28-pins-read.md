# b32-m28-pins-read

B32, M28 part 1: the driver's pin search read in the app (parser, client call, hook).

## CHANGELOG

### Added

- B32 (M28 part 1): the app can read the passenger requests along a driver's trip, each with its "invited" mark, so the "Invited" row can stay after a reload. The Find passengers screen itself comes in the next parts.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): tests first, then the `search_passenger_requests` parser in `@cousj/schemas`, `searchPassengerRequests` in `@cousj/api-client` and the `usePassengerPins` hook. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Source                       |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; M28 part 1). M28 did not exist on main, so the "Invited" row has no sheet yet: this part ships only the read. The parsed row keeps `id`, name, mark, the 08 V-9 area (never a point), time, note, `estDetourS`, `timeDeltaS` and `invited`; unknown keys are dropped; a list over 20 or a repeated pin makes the whole answer null. The hook reads once per trip and not on each focus, because the call is rate-limited (08 §14.2); `markInvited` flips the flag locally. | 03 §4.4; 05 M28; 08 V-3, V-9 |
