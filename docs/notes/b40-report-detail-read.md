# b40-report-detail-read

B40 (console C03 Reports), part A: the typed read of one report, for the detail page that follows.

## CHANGELOG

### Added

- B40: `adminGetReport` in `@cousj/api-client` and `parseReportDetail` in `@cousj/schemas`: one report with its
  evidence snapshot, the target's history and the related reports, parsed before a page uses it. A coordinate, the
  photo path or any key the server adds later never reaches a page.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the schema and the typed call; Round 2 critique by Opus and /security-review (see the pull request body). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Source                                           |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Thu 17 Dec 2026 | B40 | Decided by Claude: the report pages are built in parts (the 600-line rule). Part A is the detail read in `@cousj/schemas` and `@cousj/api-client`. A parsed report keeps only the keys the pages show; the evidence snapshot is parsed as schema 1 (stop labels and message text only, no coordinate, no photo path, no rating) and a snapshot that is not schema 1 is `null`, so the report still opens without it. The queue's read, the two pages, the router entries and the console client hook are the later parts. | `packages/schemas/src/admin-reports.ts`, 06 §9.3 |
