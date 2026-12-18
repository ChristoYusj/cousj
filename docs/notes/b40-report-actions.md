# b40-report-actions

B40, console: Take, Release and the Decide panel on the report page (06 §9.3 Actions and rules).

## CHANGELOG

### Added

- B40 (06 §9.3, console): on the report page, a moderator or an admin takes an open report and releases one they hold
  (an admin releases anyone's). The Decide panel in the right-hand column offers Dismiss or Escalate on an in-review
  report, Dismiss on an escalated one (admins) and Reopen on a closed one (admins), each with a reason of 10 to 500
  characters. The page offers only what the server would take, shows the server's refusal and keeps the reason.

## AI-USAGE

| Date            | Step | What was done                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): Take, Release and Decide on the console report page, tests first (UI part 2). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                              | Source                                             |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical, easy to undo). The report page reads who the caller is once through `admin_whoami` (their id for Take, the admin role to choose which actions to offer) and offers only what the server would take; the server still decides and its refusal is shown. A moderator on an escalated or closed report is told an admin decides. Warn, suspend and ban wait for the sanction calls (#443) in a later part. | `apps/console/src/pages/reports/ReportActions.tsx` |
