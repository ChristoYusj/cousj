# b38-trip-day-schemas

B38's trip-day parsers, part 1 of the typed client: the answers of the day actions (start the trip, I'm here, on board, the pickup code, absent, the driver didn't come).

## CHANGELOG

### Added

- B38: parsers for the answers of the trip day's actions (`start_trip`, `signal_at_pickup`, `mark_boarded`, `get_pickup_code`, `submit_pickup_code`, `mark_absent`, `report_driver_no_show`); the typed calls follow.

## AI-USAGE

| Date            | Step | What was done                                                                                         |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the trip-day answer parsers, tests first, critique by an Opus subagent. |
