# b38a-live-restart-api

B38a client part 4a: the api-client and schemas side of the driver's restart after a roster change (04 §5.2, 08 L-6).

## CHANGELOG

### Added

- B38a: `startLiveSession` (start_live_session under the caller's signal) and `subscribeLiveRestart` (the driver's own topic, live.restart only), with their two parsers. The app's side follows in the next part.

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): `startLiveSession`, `subscribeLiveRestart` and the two parsers, with their tests. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Files                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Decided by Claude (technical; B38a client part 4a). The driver learns of a roster change from the server's `live.restart {session_id}` on its own `user:` topic (the M1 fix, PR 465), since the driver's `live:` channel has no receive side and `live.ended` says only `ended`. `subscribeLiveRestart(client, userId, { onRestart, onJoined })` listens to that one event, drops any payload that is not exactly `{session_id: uuid}`, and tells when the topic is joined, because an event sent while it was not joined is never replayed. `startLiveSession` takes only the id, topic and expiry from the answer, and an answer whose topic is not `live:` plus its own id is a fault, never a switch. The app's own `user:` channel (MOB-04) must hand `live.restart` on and not join the topic a second time: realtime-js hands back the channel it holds. | `packages/api-client/src/live-session.ts`, `packages/schemas/src/live-session.ts` |
