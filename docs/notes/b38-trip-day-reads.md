# b38-trip-day-reads

The trip day's two reads (B38): the stops the Navigate hand-off needs, and what the wrap-up sheet shows.

## CHANGELOG

### Added

- B38: `get_navigation_stops` (the driver's pending stops in route order, with coordinates, then the campus point or
  the driver's own end) and `get_trip_wrap_up` (per seat: the arrival, the no-show mark and a `late` key that
  B38c fills), database side only.

## AI-USAGE

| Date            | Step | What was done                                                                           |
| --------------- | ---- | --------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the two trip-day reads, their tests and matrix rows (AB). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Source                 |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (technical, easy to undo; B38 reads). Both reads check `assert_active_member`, as `get_trip` does: 03 §1.2's list of calls a suspended member may still make names `report_arrival` and `confirm_arrival` only, so a read is not added to it. A suspended driver mid-trip therefore cannot read the stops (the maps app still works with the pickup they know); widening 03 §1.2 is the student's, if wanted. `late` is `null` in `get_trip_wrap_up` until B38c, which adds `bookings.late_by_s` and the mark and re-creates the read. A rider across a block, or suspended, banned or deleting, is left out of the driver's list (DM-7). | 03 §1.2, §3.10, 05 M40 |
