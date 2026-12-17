# b29-materialise

B29 part P2: the hourly job that makes a weekly series' dates (03 §3.2, §6), on main's tables from #334 and #370. The repeat path of `publish_trip` (P3) and the series RPCs come next.

Notes as built: the job's loop orders by `driver_id, id`, not `id` as 03 §3.2's algorithm block writes it, so the drivers' advisory locks, held until the run commits, are taken in ascending id as 03 §1.8 asks (the design block is a rule file and waits for its own change).

## CHANGELOG

### Added

- B29 (part P2, the materialisation job): `private.job_materialise_series(p_now)` runs hourly at :05 and makes each active series' dates inside the 7-day horizon, with the series' route and its two stops (`private.copy_series_route`); a holiday of the series' campus or a date the driver already drives is recorded as `holiday_skip` or `conflict_skip` and told to the driver in-app; a series whose `ends_on` has passed ends, and a pause that has run out resumes.

## AI-USAGE

| Date            | Step | What was done                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B29  | Cloud thread (Claude Sonnet): the series materialisation job rebuilt on main (copy_series_route, the job, its test). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Source                                            |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Thu 17 Dec 2026 | B29 | Decided by Claude (technical, easy to undo; B29 part P2). The 15 Dec lane's materialiser is carried onto main unchanged after each helper it calls was checked against main's current signature (`private.emit` with its push key, B33's `private.user_has_overlap`, `private.is_holiday`, `has_consent`, `publish_horizon_end`). It sorts after #370's migration. The occurrence is inserted with the trips' defaults for the trip-day columns, and `copy_series_route` sets its route and `route_status`. The test file is `48-materialise-series.test.sql` (41 was taken by the pickup-code test). `private.materialise_series` is shared with the repeat path of `publish_trip` (P3). | 03 §3.2, §6; `20261217040000_b29_materialise.sql` |
