# b40-report-action-client

B40, console: the client side of the four report actions (06 §9.3 Actions and rules, §10).

## CHANGELOG

### Added

- B40 (06 §9.3, console): `adminAssignReport` (take, or release with a null assignee), `adminDismissReport`,
  `adminEscalateReport` and `adminReopenReport` in `@cousj/api-client`, and `parseReportAction` in `@cousj/schemas`
  for the report as the action left it. No page calls them yet; the report page's controls follow.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): the report action calls and their parsed answer, tests first (UI part 2a). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                             | Source                                       |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (process, easy to undo). The console's report actions were over 600 hand-written lines, so they land in two pull requests: this client part, then the page's Take, Release and Decide controls. The calls send no request id (the RPCs take none). | `packages/api-client/src/console-reports.ts` |
