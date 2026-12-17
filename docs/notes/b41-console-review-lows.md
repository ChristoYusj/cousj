# b41-console-review-lows

Two lows (L1, L2) of the 17 Dec 2026 Opus re-review of the console staff calls.

## CHANGELOG

### Fixed

- B41: `admin_get_user`'s report counts (received, filed) leave out the reports the staff member is a party to, as the
  report reads do (06 R-11), so a reported staff member no longer sees who may have reported them.
- B42: a contest the staff decide to `completed` also earns the trip's driver the Verified milestone when the trip is
  completed and the seat was boarded by code (DL-19), as it already did for the passenger.

## AI-USAGE

| Date            | Step | What was done                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B41  | Cloud thread (Claude Sonnet): pgTAP first (red output saved), then one migration re-creating two functions. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                         | Source                                                 |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Thu 17 Dec 2026 | B41 | Decided by Claude: review lows L1 and L2 fixed in one migration that copies the current definitions from the database. L1 counts only reports the caller is not a party to (`private.is_report_party`, as `admin_get_report`). L2 passes the trip's driver to `private.mark_verified_all` beside the passenger; that function checks the driver's own condition. | migration `20261219140002_b41_console_review_lows.sql` |
