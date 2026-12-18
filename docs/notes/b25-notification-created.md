# b25-notification-created

The app can hear notification.created (B25, part 1b; the shared channel is part 1a, `b25-user-topic-shared`).

## CHANGELOG

### Added

- B25: `subscribeNotifications` in `@cousj/api-client` and `parseNotificationCreated` in `@cousj/schemas`: the app can
  hear notification.created on the member's own `user:` topic. The inbox and bell wiring follows (part 3).

## AI-USAGE

| Date            | Step | What was done                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B25  | Cloud thread (Claude Sonnet): the strict notification.created parser, `subscribeNotifications`, int test. |
