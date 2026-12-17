# b23-seed-series

B23 IE2: the demo seed's weekly series, its reports and its contest, and the drivers' live-location consent.

## CHANGELOG

### Added

- B23: the demo seed now holds six weekly series (Karim's S1, Tuesday to Friday at 07:25 to CST, and his 17:30 return, then CSM, CFDSS, CIS and CLS), made by `private.job_materialise_series` at the reset instant; the live-location consent of every seeded driver; two absent passengers (Léa Azar's confirmed no-show on T4, and one contested through `open_contest`, so the console's contests page has its dispute); and three reports filed through `create_report` (one open about cash, one in review for Lina Fares, one dismissed).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                        |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B23  | Cloud thread (Claude Sonnet): IE2, the series, reports, contest and live consent of the demo seed (`seed-series.ts`, `seed-safety.ts`), tests first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |     |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| Thu 17 Dec 2026 | B23 | Decided by Claude (IE2): a series is inserted as a rule and its trips are made by the job (`job_materialise_series(p_now)`), never by hand, so a date that clashes with T1, T2 or today's trip is a `conflict_skip` and a holiday a `holiday_skip`, as in operation (demo script §8.1 (5)); the job's in-app notices to the drivers are marked read. Six series give about 15 occurrences, not 8 series and 34 occurrences: the day of the reset sets the 7-day horizon, and no series to CSH is made (U06 stays one trip, DS-06). Karim has no Monday morning series (DS-02); his return series runs on Mondays too. |     |
| Thu 17 Dec 2026 | B23 | Decided by Claude (IE2): a staff action needs a fresh sign-in (`require_staff`), which a seed has not got, so the report in review and the dismissed one are written the way `admin_assign_report` and `admin_dismiss_report` leave them, with their `report.assign` and `report.dismiss` audit rows and the reporter's `report.closed` notice. The reports themselves go through `create_report` as the reporter, so the evidence snapshot and the conversation's legal hold are the real ones. Nobody reports Karim, Maya or the driver of Maya's past ride, whom she reports live in DS-08.                        |     |
| Thu 17 Dec 2026 | B23 | Decided by Claude (IE2): the contested no-show is a passenger's contest through `open_contest`; its mark is dated from the reset, since the demo profile's 3-minute window would have closed long before anyone could contest a mark dated at the trip (02 §14.4 asks for an open dispute). The seed still has no late-cancelled booking, no pending late arrival and not the design's counts of 12 pending requests, 18 upcoming seats and 4 invites; those wait for the later seed parts.                                                                                                                           |     |
