# b32-m28-pins-hook

B32, M28 part 2: the hook that reads the driver's passenger pins (parser and client landed in #613).

## CHANGELOG

### Added

- B32 (M28 part 2): the app can load the passenger requests along a driver's trip with the "invited" mark, read once and again only when asked. The Find passengers screen itself comes in the next parts.

## AI-USAGE

| Date            | Step | What was done                                                                                                       |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): tests first, then the `usePassengerPins` hook (read, retry, notFound, `markInvited`). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                      | Source           |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; M28 part 2). `usePassengerPins` reads once per trip and not on each focus, because `search_passenger_requests` is rate-limited (08 §14.2); `refetch` reads again only when asked and keeps the shown rows; `markInvited` flips the flag locally so an invite shows at once without a second read. A later screen must not call `refetch` by itself on an error. | 05 M28; 08 §14.2 |
