# b39-report-evidence-purged

B39 follow-up (audit finding M-R1, coordinator decision 17 Dec, design 08 §6.4 (2)): a member or trip report with the yes to the conversation never freezes or holds a thread past its purge date.

Notes as built: `create_report` is re-created from `20261216200000_b39_reports.sql` with one added term, `c.purge_after > now()`, in the member branch's pick of the pair's latest thread (its A-or-B where clause is now in brackets) and in the trip branch's pick. With no thread left the report is filed without one: `conversation_id` null, no messages in the evidence, no hold set, a held thread's flag left as it was. The message branch is #440's helper. Equal counts as purged, as in the chat RPCs. Same signature, ACL and comment; no matrix cell, column or table changes.

## CHANGELOG

### Fixed

- B39: a member or trip report filed with the yes to the conversation no longer copies a purged chat thread into its evidence or holds it; the report is filed without the thread.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                          |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): test first, then `purge_after > now()` in both thread picks of `create_report`; Opus critique, Round 2, security review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                       | Source                                                                               |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B39 | Decided by the coordinator on 17 Dec, built by Claude: a member report or a trip report with the yes never freezes or holds a thread past `purge_after` (08 §6.4 (2)); the report is filed without the thread. | migration `20261218230000_b39_report_evidence_purged.sql`, 54-report-evidence-purged |
