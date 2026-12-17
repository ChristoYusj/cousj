# b39-followups

B39 follow-ups: a suspended member may report (the student said yes on Thu 17 Dec 2026).

## CHANGELOG

### Added

- B39: a suspended member may report (a banned one, one being deleted and one still in first run may not); design 02,
  03 and 08 amended to match.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                  |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): rebuilt the suspended-may-report follow-up on main, tests first, critique by an Opus subagent; landed once the student said yes. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                         | Source                                                                      |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39 | Student decision 17 Dec 2026: a suspended member may report; a banned, deleting or not-onboarded member stays refused (new `private.can_report`, used by the three report checks; the subject rule is unchanged; the search branch of `trip_reportable` still needs an active viewer). Design 02 §5.3, 03 §4.9 and 08 §13.2 state it as decided. | migration `20261217070000_b39_followups.sql`, 39-reports-followups.test.sql |
