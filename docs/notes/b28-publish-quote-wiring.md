# b28-publish-quote-wiring

B28 (M16, DS-02): the publish quote port calls B15's `quotePublish` instead of answering `unknown`.

## CHANGELOG

### Changed

- B28: the publish pages ask the server for the route quote (trip-quote, mode `publish`), so M16 shows the usual drive time and Publish carries a real quote id.

## AI-USAGE

| Date            | Step | What was done                                                                                                                |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B28  | Cloud thread (Claude Sonnet): `publishQuoter` wired to `quotePublish`, tests first (red output in the PR); critique by Opus. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                      | Source                 |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Thu 17 Dec 2026 | B28 | Decided by Claude (M16, 03 §4.3): `publishQuoter` makes no call while the departure is not chosen (the server needs `departure_at`) and answers `invalid_input` locally, so the drive time shows once the time is set; the client sends only the campus, direction, point and time (extra 3). | publish-server.test.ts |
