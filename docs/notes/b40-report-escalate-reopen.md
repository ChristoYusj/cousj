# b40-report-escalate-reopen

B40 part 2, second half: `admin_escalate_report` and `admin_reopen_report` (06 §9.3, §12; 03 §3.17), database only.

## CHANGELOG

### Added

- B40 (part 2, second half): `admin_escalate_report` (in_review to escalated, every admin who is no party is told
  `staff.report_escalated`) and `admin_reopen_report` (an admin brings an actioned or dismissed report back; one that
  was escalated before it closed returns as escalated). Each writes one audit row and refuses the report's target
  and its other parties.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then escalate and reopen from the saved split of part 2; critique by an Opus subagent, Round 2 and /security-review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Source                                                                               |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B40 | Decided by Claude (technical; B40 part 2, second half). Escalate moves an `in_review` report to the state `escalated` (02's `report_status`, as part 1's note records), with a reason of 10 to 500 characters; a moderator or an admin may do it, never a party; every admin who is no party and not the actor is told `staff.report_escalated` (ids only), as the system's notice so a block never hides it; a repeat is `invalid_state`, so nobody is told twice.                                                                                                                                                                                                                | migration `20261218120000_b40_report_escalate_reopen.sql`, 54-report-escalate-reopen |
| Thu 17 Dec 2026 | B40 | Decided by Claude (technical; B40 part 2, second half). Reopen is an admin's: an `actioned` or `dismissed` report goes back, with a reason, the closing cleared and the assignee kept, the conversation's `legal_hold` untouched. A report that was escalated before it closed goes closed, `in_review`, `escalated` (both edges exist in `check_transition`), read from its `report.escalate` audit row, so a moderator cannot decide it again (06 §9.3: from escalation on, only an admin decides; found by the independent review, round 1). B43's retention job must keep `report.*` audit rows while the report exists, or a reopen would lose the escalation (round 2, low). | migration `20261218120000_b40_report_escalate_reopen.sql`, 54-report-escalate-reopen |
