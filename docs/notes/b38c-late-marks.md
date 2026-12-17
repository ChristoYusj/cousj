# b38c-late-marks

B38c part 1: the late evaluation, the driver's mark and the wrap-up's `late` (03 §3.10, 04 §6.3).

## CHANGELOG

### Added

- B38c (part 1; 03 §3.10, 04 §6.3, T-LATE-1 to 6): a to_campus trip's arrival is now measured against the driver's promise.
  The trip and each seat the driver's « Arrived » completed carry `late_by_s`, the trip a `late_status` (`on_time` up to 300 s,
  `half` up to 900 s, `full` above, `not_measured` for a passenger's tap or an auto-close). A late trip gets one pending
  `late_arrival` mark for the driver, open to contest for 24 h, and `late_arrival.marked` reaches each passenger on board.
  `get_trip_wrap_up` fills `late` (`minutes`, `mark`, `contest_until`). No money moves (X6).

## AI-USAGE

| Date            | Step | What was done                                                                                                                   |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38c | Cloud thread (Claude Sonnet): the late evaluation, the mark and the wrap-up's `late`, tests first (55 pgTAP); critique by Opus. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source                        |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Thu 17 Dec 2026 | B38c | Decided by Claude (B38c part 1, technical): the evaluation `private.evaluate_late` reads the stored trip-level arrival events and is called by `private.arrive_trip`, so every path that arrives a trip (the driver's tap, the passenger's tap, the auto-close) measures it the same way and `report_arrival` is not re-created in this part. A is the earliest clean geofence event's `effective_ts - dwell_s`, else the earliest tap's (or a flagged geofence's) `effective_ts`, else not measured; only events received within `late.reevaluate_window` of the first one count; `late_by_s` is the whole seconds (floored) between A and the promise, floored at 0. A geofence whose evidence says far, mocked or teleport is not clean even if no flag was stored, and A can never be before the trip's departure, so a made-up `dwell_s` of 600 cannot turn a late arrival into an early one. A re-evaluation inside the window that comes out on time voids the pending mark; a voided mark is not re-opened. | 03 §3.10, 04 §6.3, DL-12      |
| Thu 17 Dec 2026 | B38c | Decided by Claude (B38c part 1, technical): `private.emit` stays silent when the caller is the recipient, so the driver's own tap tells the passengers but not the driver; the driver reads the result in the same call and in the wrap-up (`late.mark`, `contest_until`). The catalogue has one push row for `late_arrival.marked` (action needed, high); 03 §3.20 gives the passengers "Trip update, normal". Both are refinements for the part that adds a side to the catalogue, and the notice context carries `side` for the app. Open for the coordinator: whether the driver needs a push when the arrival came from the geofence (the phone's own call).                                                                                                                                                                                                                                                                                                                                                   | 03 §3.10, §3.20, 03 §1.7      |
| Thu 17 Dec 2026 | B38c | Decided by Claude (B38c part 1, scope, for the 600-line rule): this part has the schema (`late_status`, `trips.late_status`, `trips.late_by_s`, `bookings.late_by_s`, the `geofence` arrival source and the `late_arrival` mark kind, with 02's own `minutes_late` check), the evaluation, the mark, the notice and the wrap-up. Part 2: `report_arrival` taking `geofence` (only with `features.live_location`, evidence `dwell_s` required, only a trip-level call on a to_campus trip), the `far`, `mocked` and `teleport` flags, `arrival_events.late_by_s` and the kind `departed`, the 15-minute replacement of a tap's A by a later geofence event on an arrived trip, `open_contest` for `late_arrival` with its `dispute_subject` value, and T-CAMP-8.                                                                                                                                                                                                                                                     | 03 §3.9, §3.10, 04 §6.1, §6.2 |

## steps-status

```yaml
steps:
  B38c:
    status: in-progress
    notes: "part 1 built: the late evaluation, the driver's mark, late_arrival.marked and the wrap-up's late; part 2 (report_arrival geofence, flags, the contest, T-CAMP-8) and the on-device detector follow"
```
