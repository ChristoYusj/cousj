# b39-charter

B39 follow-ups, the part that does not touch who may report: the report category `charter`, the 05 and 08 amendments and two BUILD-STEPS notes.

## CHANGELOG

### Added

- B39: the report category `charter` (the server accepts it; the app still sends `other` until a screen follow-up);
  design 02, 03, 05, 06 and 08 amended to match, and `list_my_reports` documented as carrying no outcome category.

## AI-USAGE

| Date            | Step | What was done                                                                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): split the `charter` category out of the B39 follow-ups on main, tests first, critique by an Opus subagent. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Source                                                                  |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B39 | Decided by Claude (B39 follow-ups, the category part; the part on a suspended member reporting waits for the student, who asked on Thu 17 Dec 2026 to keep the restrictive default for now): (c) 02's `report_category` stays the source and 08 §13.2's older list is amended to match, with a new value `charter` before `other`; (d) `list_my_reports` stays without an outcome category (02 §6.7.2's grant wins) and 05 M62 is amended; (e) releasing `legal_hold` is a follow-up note on the B40 and B43 cards, no code here. | migration `20261217020000_b39_charter.sql`, 39-reports-charter.test.sql |
