# b40-reports-queue

B40 (console C03 Reports), part B1: the queue read and the `/reports` page, read only.

## CHANGELOG

### Added

- B40: the console's Reports queue at `/reports`: five filters kept in the address, the columns of 06 §9.3 and paging,
  read through `adminListReports` in `@cousj/api-client` and `parseReportList` in `@cousj/schemas`. Read only: the detail
  page, the triage and the sanction buttons come in later parts.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the list read and the queue page; critique and /security-review (see the pull request body). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source                                    |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Thu 17 Dec 2026 | B40 | Decided by Claude: the queue page is its own part of the report pages (the 600-line rule): the `ReportsPage`, the `reports` route and the queue's i18n keys; the detail page comes later. The queue's filters live in the address and an unknown value is ignored; an error settles as a plain read failure. Left for later parts, as 06 §9.3 lists them: the Overdue badge (needs the `moderation.first_action_target_h` setting, which no read carries yet) and the "money held" badge (X6). The page relies on the router's sign-in guard (AuthProvider, #360, with the student); until it lands the server's `require_staff` is the only gate. `Shell.test.tsx` used `/reports` as its example of a route no step has built, so it now uses `/wallet`. | `apps/console/src/pages/reports`, 06 §9.3 |
