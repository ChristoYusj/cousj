# b38a-live-position

B38a client part 1a: what the driver's task sends on the live topic, and when (04 §5.4), and the channel that sends it.

## CHANGELOG

### Added

- B38a: the position rules of the driver's live sharing (the 4-decimal and 10 m rounding, the 5 s, 20 m and 30 s
  throttle, the start-zone mask with no coordinates) and `openLiveChannel`, which sends a position as a Broadcast on
  the private `live:<session>` topic. Not used by the app yet; the task that calls them is part 1b.

## AI-USAGE

| Date            | Step | What was done                                                                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): tests first, then the position rules and the channel adapter; Opus critique, Round 2 and /security-review. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Source          |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Thu 17 Dec 2026 | B38a | Decided by Claude (technical): the throttle works on the fix's own time (a batched iOS delivery keeps its spacing), and `ts` is that time in milliseconds; accuracy is rounded up to the next 10 m so a message never claims a better fix than the phone had; a fix over 100 m of accuracy is not sent and does not set the start zone; inside the start zone only the first message and a 30 s heartbeat go out, never a coordinate, and the zone lifts for good once the car has left it; `mocked` is not sent (04 §6's plausibility checks read the fix on the server); `eta` is an empty list until `eta-live` (04 §5.6) is built; a channel error is `live_join_failed`, `live_send_failed` or `live_topic_invalid`, with no topic, session or coordinate in it. | 04 §5.4, 08 L-1 |
