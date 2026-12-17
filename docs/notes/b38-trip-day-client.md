# b38-trip-day-client

B38's typed client, part 1b: the day actions' calls (start the trip, I'm here, on board, the pickup code, absent, the driver didn't come).

## CHANGELOG

### Added

- B38: typed calls for the trip day's actions (`startTrip`, `signalAtPickup`, `markBoarded`, `getPickupCode`, `submitPickupCode`, `markAbsent`, `reportDriverNoShow`), each parsed with `@cousj/schemas`, ready for the Trip day screen (M36).

## AI-USAGE

| Date            | Step | What was done                                                                                                              |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the trip-day typed calls over the merged parsers, tests first, critique by an Opus subagent. |
