# b29-series-table

B29 part 1a: the `public.trip_series` table (the weekly rule), its status edges and `private.rls_series_member`.

## CHANGELOG

### Added

- B29 (part 1a, 02 §6.3.1): `public.trip_series`, the weekly rule a driver repeats (weekdays, one Beirut time, one
  direction), with the enum `series_status`, the status edges active ⇄ paused and → ended, and
  `private.rls_series_member` (the driver only until B37). Read through RLS only, never in search; no client write.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B29  | Cloud thread (Claude Opus): split the B29 lane's part 1 by table and rebuilt the `trip_series` table on main (check_transition from B39's list), tests first; Sonnet critique, review rounds. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                        | Recorded in full |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B29 | Decided by Claude (B29 part 1a, technical): the series' promise span is at least a minute (`>= interval '1 minute'`, was `>`), as `trips`' 60 s span, so every occurrence of a valid series is a valid trip; `rls_series_member` answers for the driver only until B37's standing bookings (BUILD-STEPS §0). 02 §6.3.1 and BUILD-STEPS updated. | 02 §6.3.1        |
| Thu 17 Dec 2026 | B29 | Decided by Claude (process): the lane's part 1 (about 2,700 lines) lands by table and job: 1a `trip_series`, 1b `trip_series_exceptions` with the trips link (`series_id`, `detached`), then materialisation and the repeat, each under 600 changed lines.                                                                                      | —                |

## steps-status

```yaml
steps:
  B29:
    status: in-progress
    notes: 'part 1a: the trip_series table; part 1b (exceptions and the trips link), materialisation and the repeat next'
```
