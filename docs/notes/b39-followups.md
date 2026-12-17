# b39-followups

B39 follow-ups: a suspended member may report. Held for the student's answer (Thu 17 Dec 2026).

## CHANGELOG

### Added

- B39: a suspended member may report (a banned one, one being deleted and one still in first run may not); design 02,
  03 and 08 amended to match.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): rebuilt the suspended-may-report follow-up on main, tests first, critique by an Opus subagent; kept open and held. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                       | Source                                                                      |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B39 | Decided by Claude, waiting for the student before it lands (B39 follow-ups): (a) a SUSPENDED member may report, a banned one, one being deleted and one still in first run may not (new `private.can_report`, used by the three report checks; the subject rule is unchanged). The student asked on Thu 17 Dec 2026 to keep suspended members refused for now. | migration `20261217024000_b39_followups.sql`, 39-reports-followups.test.sql |
