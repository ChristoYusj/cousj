# b38a-live-task

## CHANGELOG

### Added

- B38a: the driver's live-location task. It starts and stops the foreground location updates and sends each due
  position on the private `live:<session>` topic, rounded as 04 §5.4 says, hidden inside the start zone, and
  never stored or logged. Not wired into Start trip yet; the move to a new topic (`roster_changed`) is the next part.

## AI-USAGE

| Date            | Step | What was done                                                                                                                     |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): the live task and its tests (packages, config and ADR 0019 landed in #433); Opus critique, Round 2. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                              | Source                  |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Thu 17 Dec 2026 | B38a | Decided by Claude (technical): the task hands the device clock (`Date.now()`) to the throttle, so a cached fix of minutes or days ago can never become the start zone; the throttle works on the fix's own time otherwise (a batched iOS delivery keeps its spacing), and `eta` is an empty list until `eta-live` (04 §5.6) is built. | ADR 0019; 04 §5.3, §5.4 |
