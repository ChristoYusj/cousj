# b38a-live-ended-channel

B38a client part 6a: the live.ended event reaches the driver's task (02 §7.2, 08 L-5). Part 6b makes the app stop sharing on it.

Notes as built: nothing listens to the task yet (`onLiveEnded` has no caller until part 6b). A live.ended sent while no channel of the task is joined is never replayed.

## CHANGELOG

### Added

- B38a: the driver's sharing task now hears the server's "session ended" message on the session's topic, ready for the app to stop sharing on it (next part).

## AI-USAGE

| Date            | Step | What was done                                                                                        |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): the live.ended parser, channel listener and task registry, with tests. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Recorded in full     |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Fri 18 Dec 2026 | B38a | Decided by Claude (technical; B38a client part 6a): `openLiveChannel` takes an optional `onEnded` and adds the `live.ended` listener before the join, so no message can arrive without it, and goes quiet at once if the join fails; only exactly `{session_id, reason: 'ended'}` for the topic's own session reaches it, and a channel that cannot listen refuses to join. The task gives that handler to every channel it joins (first, send's reopen, switch) and passes the session id to its listeners (`onLiveEnded`) while sharing runs. | 02 §7.2, 08 L-5, L-6 |
