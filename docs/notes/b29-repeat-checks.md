# b29-repeat-checks

B29 part P3a: the weekly repeat's input checks (03 §4.2 step 7), as two private helpers. `publish_trip` is unchanged; its repeat path (P3b) calls them.

Notes as built: the 15 Dec lane wrote step 7 inline in `publish_trip`. Here it stands alone as `private.check_repeat(p_repeat, p_to, p_drive_s, p_now)`, which returns the checked values (`o_weekdays`, `o_departure_time`, `o_latest_arrival_time`, `o_starts_on`, `o_ends_on`, `o_skip_holidays`) and takes the clock as `p_now` so Beirut's "today" is testable at a fixed instant. The checks and their order are the lane's, unchanged; the drive is floored at a minute inside the helper, as `publish_trip` floors the quote's duration.

## CHANGELOG

### Added

- B29 (part P3a, repeat checks): `private.check_repeat` and `private.repeat_date` check a weekly repeat's weekdays, local times, dates and holiday flag, with the first refusal named `repeat.<key>`; nothing calls them yet.

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B29  | Cloud thread (Claude Sonnet): the weekly repeat's input checks as private helpers, with their pgTAP file (P3a). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                        | Source                                                 |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Thu 17 Dec 2026 | B29 | Decided by Claude (technical, easy to undo; B29 part P3a). The repeat's step 7 is split out of `publish_trip` into `private.check_repeat`, so P3a lands with no change to the live publish function and P3b only adds the call. The helper reads the settings (`trip.local_time_window`, `trip.max_promise_span`) itself and takes `p_now`, so it is tested at a fixed instant. | 03 §4.2 step 7; `20261217060000_b29_repeat_checks.sql` |
