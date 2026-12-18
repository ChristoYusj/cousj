# b32-pin-search-invited

B32 part 3a, B2: the driver's pin search keeps a pin the driver already invited and flags it `invited`.

## CHANGELOG

### Changed

- B32 (part 3a): the driver's list of matching passenger requests keeps a request the driver has already invited and marks it invited, so the "Invited" row stays after the sheet is reopened.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): tests first (58-pin-search-invited, 19 tests, 17 red), then `search_passenger_requests` with the `invited` flag. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Source                                   |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3a, B2). `search_passenger_requests` adds `invited` (true only for the caller's own `pending` invite from that pin on that trip) and keeps such a pin in the list, the single exception to the "no pending or accepted request or invite on this trip" rule. IV1 stays built inside the 58-invite tests and is not moved into `personas.sql`: a shared IV1 changes the pin lists and counts of about twenty older suites (53-pin-search, 38-home, 38-trip-edits, 39, the rls tests and more, measured by one full `supabase test db` run: 26 failures in 53-pin-search alone), which is churn that proves nothing new. `QI2` is already in `personas.sql`; the 02 §12.1 text of IV1 is met by the tests that build it. | 03 §4.4; 02 §12.1, §12.2; 05 M28; 08 V-3 |
