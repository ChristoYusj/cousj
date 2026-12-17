# b29-series-exceptions

B29 part 1b: `public.trip_series_exceptions` and the trips' series link (`series_id`, `detached`).

## CHANGELOG

### Added

- B29 (part 1b, 02 §6.3.2, §6.3.3): `public.trip_series_exceptions`, the dates a weekly series skipped or overrode
  (enum `series_exception_kind`, one row a date and kind), and `trips.series_id` and `trips.detached`, so an
  occurrence knows its series and a series edit skips a trip edited on its own. One occurrence a series a date,
  even a cancelled one. Read through RLS only (the driver for now); no client write.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                     |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B29  | Cloud thread (Claude Sonnet): rebuilt the lane's exceptions table and trips link on main (part 1b), tests first, with a mutant proof of each guard; Opus critique, review rounds. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                     | Recorded in full  |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Thu 17 Dec 2026 | B29 | Decided by Claude (B29 part 1b, technical): the enum `series_exception_kind` is made here, since part 1a made only `series_status`; `trips.occurrence_date` is B28's already, so only `series_id` and `detached` are added; the lane's `check_transition` re-creation is not repeated (1a made it). Exceptions are granted whole to authenticated, the trips link by column. | 02 §6.3.2, §6.3.3 |
