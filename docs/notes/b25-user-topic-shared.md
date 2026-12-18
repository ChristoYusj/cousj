# b25-user-topic-shared

The member's `user:` topic shared by its listeners, and the notification.created parser (B25, part 1 of 3).

## CHANGELOG

### Added

- B25: `subscribeNotifications` in `@cousj/api-client` and `parseNotificationCreated` in `@cousj/schemas`: the app can
  hear notification.created on the member's own `user:` topic. The inbox and bell wiring follows in part 3.

### Changed

- B38a: `subscribeLiveRestart` now shares one `user:` channel with the other listeners of the topic instead of joining
  it alone.

## AI-USAGE

| Date | Step | What was done |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| Fri 18 Dec 2026 | B25 | Cloud thread (Claude Sonnet): the shared `user:` topic, `subscribeNotifications`, the strict parser that accepts Realtime's `id`, int test on the real stack. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Recorded in full |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B25 | Decided by Claude (technical): the listeners of one client and `user:<uid>` share one channel (`packages/api-client/src/user-topic.ts`), made for the first and removed after the last, because realtime-js hands back the channel it still holds for a topic (a second join never answers, and the first leave would remove it for the rest). A broadcast listener is bound when the first listener that wants its event arrives. A listener that throws is swallowed. |                  |
