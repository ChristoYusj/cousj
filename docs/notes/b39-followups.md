# b39-followups

B39 follow-ups: a suspended member may report, and the report category `charter`.

## CHANGELOG

### Added

- B39: a suspended member may report (a banned one, one being deleted and one still in first run may not), and the
  report category `charter` (the server accepts it; the app still sends `other` until a screen follow-up); design 02, 03, 05, 06 and
  08 amended to match.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                            |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): rebuilt the B39 follow-ups on main (suspended may report, `charter`), tests first, renumbered the migration, critique by an Opus subagent. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source                                                                      |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B39 | Decided by Claude (the student's card of Tue 15 Dec 2026 and the main thread's list, B39 follow-ups): (a) a SUSPENDED member may report, a banned one, one being deleted and one still in first run may not (new `private.can_report`, used by the three report checks; the subject rule is unchanged); (b) the audit code `report.create {target_kind}` stays and is in 08 §13.4's catalogue; (c) 02's `report_category` stays the source and 08 §13.2's older list is amended to match, with a new value `charter` before `other`; (d) `list_my_reports` stays without an outcome category (02 §6.7.2's grant wins) and 05 M62 is amended; (e) releasing `legal_hold` is a follow-up note on the B40 and B43 cards, no code here. | migration `20261217014000_b39_followups.sql`, 39-reports-followups.test.sql |
