# b25-user-topic-shared

The member's `user:` topic shared by its listeners (B25, part 1a: the hub, no new event).

## CHANGELOG

### Changed

- B38a: `subscribeLiveRestart` now shares one `user:` channel with the other listeners of the topic instead of joining
  it alone, so a second listener (the inbox's, B25) is not left deaf and the first to leave does not remove the channel.

## AI-USAGE

| Date            | Step | What was done                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B25  | Cloud thread (Claude Sonnet): the shared `user:` channel (`user-topic.ts`), its tests, `subscribeLiveRestart` on it. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B25 | Decided by Claude (technical): the listeners of one client and `user:<uid>` share one channel (`packages/api-client/src/user-topic.ts`), made for the first and removed after the last, because realtime-js hands back the channel it still holds for a topic (a second join never answers, and the first leave would remove it for the rest). An event is bound once per channel object; a listener that throws is swallowed; a join that threw is tried again by the next listener. |                  |
