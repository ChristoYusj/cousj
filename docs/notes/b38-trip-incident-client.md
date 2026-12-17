# b38-trip-incident-client

B38's typed client, part 2b: the interrupt and contest calls (part 2a, the arrival calls, is #374).

## CHANGELOG

### Added

- B38: typed calls for ending a running trip and for contests in `@cousj/api-client` (`interruptTrip`, `openContest`, `withdrawContest`), with their parsers in `@cousj/schemas`. Contest subjects are the two the server takes today (`passenger_no_show`, `driver_no_show`); `late_arrival` (B38c) and `payment` (X6) come with their steps. An empty note is sent as null; an answer for another trip, booking or dispute than the one sent is refused as malformed.

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the interrupt and contest typed client (schemas + api-client), tests first (red). |
