# b40-reports-list-read

B40 (console C03 Reports), part B1a: the typed read of the report queue, for the page that follows.

## CHANGELOG

### Added

- B40: `adminListReports` and `reportFilterArgs` in `@cousj/api-client` and `parseReportList` in `@cousj/schemas`: one
  page of the report queue with its filters (the default status set, escalation, category, source, assignee) and its
  cursor, parsed before a page uses it. A key the server adds later (an e-mail, a coordinate) never reaches a page.

## AI-USAGE

| Date            | Step | What was done                                                                                                             |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the list read; critique and /security-review (see the pull request body). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Source                                                |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Thu 17 Dec 2026 | B40 | Decided by Claude: part B of the report pages is split again (the 600-line rule): B1a is the queue's typed read in `@cousj/schemas` and `@cousj/api-client`, B1b the `/reports` page, its route and keys, B2 the detail page. The filter sent to `admin_list_reports` is built only from the default status set and values of the report enums; a category or a source is sent only when chosen; the first page sends no cursor. The category list holds every value of the database enum, `charter` included, since one row the parser refuses would blank the whole page. | `packages/api-client/src/console-reports.ts`, 06 §9.3 |
