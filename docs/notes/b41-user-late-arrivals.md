# b41-user-late-arrivals

B41 part 5 (06 §9.5): the member page's Reliability block shows the late-arrivals count.

## CHANGELOG

### Added

- B41 (part 5): a member's page in the console now shows how many confirmed late arrivals the member has in the last 12 months, beside no-shows and late cancellations.

## AI-USAGE

| Date            | Step | What was done                                                                                                             |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): tests first, then the key and the row; Opus critique, Round 2 and review on the exact head. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                            | Source                                                               |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41 | Decided by Claude (product; B41 part 5; 06 §9.5). `admin_get_user` adds `reliability.late_arrivals`: the member's `reliability_events` rows of kind `late_arrival` with status `confirmed` inside the same 12-month window as the no-shows. Pending, disputed and voided marks are not counted, as for the other two counts. A number only: no trip, minutes or position. The audit row is unchanged (`user.view`). | migration `20261222000000_b41_user_late_arrivals.sql`, 51-user-reads |
