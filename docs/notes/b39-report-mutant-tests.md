# b39-report-mutant-tests

B39 and B40 report tests added after the 17 Dec 2026 mutation run (items 1 to 8 and 22 of `audits/mutation-17dec.md`).

## CHANGELOG

### Changed

- B39: new pgTAP tests pin the report dedupe per reporter, the legal hold on the reported thread only, the evidence
  thread choice, a trip report's target and booking, the request note and the open statuses; B40: a queue page with
  exactly the limit left has no next cursor. Tests only: no migration.

## AI-USAGE

| Date            | Step | What was done                                                                                                                          |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): report tests from the mutation run, each proved by rerunning its mutant; the two suspected bugs checked. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                   | Source                                                               |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39 | Decided by Claude: the two survivors read as bugs were not bugs in the shipped code. `create_report` already dedupes by `r.reporter_id = v_uid` (03 §3.17: "by the same reporter"), and `admin_list_reports` already gives a `next_cursor` only when it read more than `limit` rows. Both were mutants no test killed; they are now tested as built, so no migration and no design change. | `39-reports-mutants.test.sql`, `52-admin-report-reads.test.sql` (69) |
