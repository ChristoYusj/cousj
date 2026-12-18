# b25-notification-refresh

The bell and an open inbox read again when a notification comes in (B25, part 3; the listener is `b25-notification-created`).

## CHANGELOG

### Added

- B25: the signed-in shell joins the member's `user:` topic; the bell reads its count again and an open inbox puts new
  rows in front of the ones it holds, on each notification.created and on each join of the topic.

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B25  | Cloud thread (Claude Sonnet): the notification signal, `useNotificationTopic` in the shell, bell/inbox refresh. |

## steps-status

```yaml
steps:
  B25:
    status: in-progress
    notes: 'on main: the inbox M43, the tabs, the bell (now refreshed live), push registration and Android channels, deep-link routing, the list, mark-read and push-token RPCs, the user: Realtime channel client and its shell listener; left: the in-context push pre-prompt sheet, the notif-01 and link-01 flows, and the device evidence (staging push clip, TalkBack)'
```

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                               | Recorded in full |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B25 | Decided by Claude: rows that arrive while the inbox is open are marked read as the visit's mark did for the rest, since the member sees them; a whole new page replaces the held rows. | this note        |
