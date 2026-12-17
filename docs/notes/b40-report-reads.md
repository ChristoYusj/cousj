# b40-report-reads

B40 part 1b: the two report reads of the console.

## CHANGELOG

### Added

- B40: the console's two report reads, `admin_list_reports` (the queue: filtered, escalated first then oldest first, a
  keyset cursor, a limit capped at 100) and `admin_get_report` (the evidence snapshot as filed, the target's history,
  one `report.view` audit row per call).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                       |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the two report reads; critique by an Opus subagent, Round 2 and /security-review (design 08 §23.1). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Source                                                                 |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40 | Decided by Claude: `admin_get_report` returns the evidence snapshot as filed, message bodies included (06 §9.3 draws them as chat bubbles; 03's table says "with its `reports.evidence` snapshot"), and reads no live message (08 §13.3, PT-MOD: the conversation is a separate audited RPC in part 2). Escalation follows main's `report_status` (`escalated` is a state, not 06's `escalated_at` flag): the queue's "escalated" filter is that state. The target history leaves the reliability counts for the step that adds `get_reliability_counts`, and counts the blocking cancellations from the `block.system_cancel` audit rows. A party to a report (its reporter, its target, its trip's driver or a passenger) never reads it: the queue leaves it out and the detail answers `not_found` and writes no audit row (06 R-11; `not_found` rather than part 2's `involved_party`, which is no error code yet). Student decision 17 Dec 2026: any moderator may read report evidence; every read is audited (the code follows 03 and 06 §9.3; design 08 §6.6's matrix row and §20's retention row are amended to say so, in this pull request). | migration `20261217225000_b40_report_reads.sql`, 52-admin-report-reads |
