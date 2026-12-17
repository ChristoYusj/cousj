# b36-3c-emit-push-key

B36 part 3c: `private.emit`'s push key, one push per recipient per operation (DL-17, T-OUT-5).

## CHANGELOG

### Added

- B36 (part 3c, one push per change): an operation that tells one member about several trips at once (a series edit,
  a bulk cancel) can now send that member one push, while the inbox still lists each trip.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B36  | Cloud thread (Claude Opus): B36 part 3c rebuilt on main (lane L12's private.emit push key, one push per recipient per operation), test-first; Sonnet critique, two review rounds and a security review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Notes |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Tue 15 Dec 2026 | B36 | Decided by Claude (technical; B36 part 3c, lane L12, agreed with L6's B93). private.emit takes p_push_key text default null as its last parameter (DL-17's '<operation>:<operation_id>:<recipient>'): the inbox row stays deduped by dedupe_key, the outbox row by coalesce(push_key, dedupe_key, 'notification:' + id), so one operation gives a member one push (T-OUT-5 at the emit boundary). A key over 200 characters or not ending with ':' and the recipient's id is invalid_input (push_key), failing closed so no caller can swallow another member's push. Dropped and re-created with its revoke, not overloaded. B93's mute block and this key: the second to land keeps both, with their tests. |       |

## steps-status

```yaml
steps:
  B36:
    notes: "part merged: the Trips list, its rows and the weekly line (#146); part 1 built: the cancel RPCs and get_cancel_terms; part 2 built: list_my_trips; part 3a built: update_trip for the seats and the note, trip_changes, get_last_trip_change, acknowledge_trip_change; part 3b built: the departure, latest arrival and pin edits with an edit quote; part 3c built: private.emit's push key (one push per recipient per operation, DL-17); the screens follow"
```
