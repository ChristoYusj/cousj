# b34-reminders

B34 part 1: the T-60 and T-15 trip reminders, run by the minute tick.

## CHANGELOG

### Added

- B34 (part 1, reminders, 03 §3.20, §6): `private.job_enqueue_reminders`, the T-60 and T-15 reminders for each
  confirmed passenger (at the pickup) and each driver with a confirmed seat (at the departure), sent only when due in
  the last 10 minutes and keyed by the due instant; the minute tick runs it after the request expiry.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                              |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B34  | Lane L6 (Claude Opus): the reminder job and pgTAP 34-reminders, tests first; round 1, round 2, /security-review and critique by Sonnet.                                    |
| Wed 16 Dec 2026 | B34  | Cloud thread (Claude Opus): rebuilt the part on main, renumbered the migration, rebuilt `job_trip_tick` on B38's body (reminders third, per 03 §6), an order test, review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                           | Recorded in full |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Tue 15 Dec 2026 | B34 | Decided by Claude (technical; B34 part 1): a reminder is sent only when due in (p_now - 10 min, p_now], so a late "in 60 min" is never sent; its dedupe key is the event, the booking or trip, and the due instant's epoch, so an edited time gives a new reminder; a to-campus booking with no pickup stop gets none, never one at the departure. | 03 §3.20         |

## steps-status

```yaml
steps:
  B34:
    status: in-progress
    notes: 'parts merged: each push names its Android channel (notify-dispatch sends channelId); the T-60 and T-15 reminders in the minute tick; the notification catalogue screens next'
```
