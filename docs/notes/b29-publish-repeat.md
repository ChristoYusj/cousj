# b29-publish-repeat

B29 part P3b: `publish_trip` takes a weekly repeat (03 §4.2 steps 3, 6 to 11; SE-1). The server side of the repeating-commute demo scene (DS-02); the app side ("Every Monday" in Offer a ride) follows.

Notes as built: the repeat is its own branch of `publish_trip`, after step 5 and ending in a return, so the one-off steps below it are B33's, unchanged (the one change is dropping step 7's `repeat not_available` stub). The branch calls `private.check_repeat` (P3a) for step 7 and `private.materialise_series` (P2) for the dates, and shares only the driver's lock, the daily limit, the extras refusals and the live-location consent with the one-off path. It refuses `departure_at` and `latest_arrival_at` (`invalid_input`, rule `not_with_repeat`). A quote with no drive is refused in `publish_trip` itself (`invalid_input`, `p_route_quote_id`, rule `quote_mismatch`), since `check_repeat` reads a missing drive as 60 s. Design 03 §4.2 step 3 says "a series quotes its first departure": as built, the quote's first stop must leave at the repeat's `local_departure_time` (Beirut, to the second; else `quote_mismatch`), because the first occurrence's date depends on holidays and the horizon and the drive depends on the time of day (04 §3.4). A table fault from the series insert or its dates is `invalid_input` (`trip_series`, `check`), never the row. A series counts once against `limits.trips_per_day` (03 §4.2 step 9); design 08 §14.2 words the same limit as "10 occurrences per day", which 08 should be amended to match.

## CHANGELOG

### Added

- B29 (part P3b, publish a repeat): `publish_trip` takes a weekly repeat: it stores the series with the quote's base route, makes the dates inside the horizon at once and returns `{series_id, trip_ids, first_departure_at}`.

## AI-USAGE

| Date            | Step | What was done                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B29  | Cloud thread (Claude Sonnet): publish_trip's weekly repeat path and its pgTAP file (P3b), with 19's change. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                     | Source                                                         |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Thu 17 Dec 2026 | B29 | Decided by Claude (technical, easy to undo; B29 part P3b). A series' quote must leave at the repeat's local departure time, to the second (else `quote_mismatch`): the design's "a series quotes its first departure" cannot be checked exactly before the dates exist. A quote with no drive is refused in `publish_trip`, not read as 60 s. The repeat is its own branch so the one-off path is unchanged. | 03 §4.2 steps 3 and 7; `20261218170000_b29_publish_repeat.sql` |

## steps-status

```yaml
steps:
  B29:
    status: in-progress
    notes: 'part 1a: the trip_series table; part 1b (exceptions and the trips link), materialisation, the repeat checks and publishing a repeat (P3b) landed; the app side and the series RPCs follow'
```
