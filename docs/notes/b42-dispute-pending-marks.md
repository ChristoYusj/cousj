# b42-dispute-pending-marks

B42 part 3: `admin_get_dispute` also returns `pending_marks` (06 §9.4 Decision), database only.

## CHANGELOG

### Changed

- B42 (part 3, 06 §9.4): `admin_get_dispute` returns `pending_marks`, `[{event_id, role}]`, the booking's disputed no-show
  marks in event order, so the console can build `admin_resolve_dispute`'s `p_marks`. Nothing else in the read changes.

## AI-USAGE

| Date            | Step | What was done                                                                                              |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B42  | Cloud thread (Claude Sonnet): `pending_marks` on `admin_get_dispute`, tests first (part 3, database only). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                        | Source            |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Thu 17 Dec 2026 | B42 | Decided by Claude (technical; B42 part 3). `pending_marks` is computed from the booking, not from the contest: it lists the booking's `no_show` marks that are still `disputed`, ordered by id, the exact set `admin_resolve_dispute` locks and compares `p_marks` with, so a twin or withdrawn contest on the same booking shows the same marks. A mark carries the trip role (`driver` or `passenger`) and no member identity or member role. | 06 §9.4, 03 §3.12 |
