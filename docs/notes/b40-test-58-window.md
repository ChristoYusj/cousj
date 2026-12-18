# b40-test-58-window

B40: test 58 no longer depends on the hour the suite runs.

## CHANGELOG

### Fixed

- B40: `58-sanction-involved.test.sql` moved the fixture trip's departure to tomorrow at the current time without moving its window end, so after about 06:25 UTC (the fixture's fixed 08:25 Beirut window end) the update broke `trips_window_chk` and the `db` job went red on `main`. The window end now moves with the departure.

## AI-USAGE

| Date            | Step | What was done                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): made test 58's trip update independent of the time of day. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                            | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical): a test that moves a fixture trip's departure moves its window end with it; the fixture's fixed window end made test 58 fail by hour. | this note        |
