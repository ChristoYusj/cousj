# b38-trip-day-reads-client

B38's typed client, part 2c: the trip day's two reads (part 2b is the interrupt and contest calls).

## CHANGELOG

### Added

- B38: typed reads `getNavigationStops` and `getTripWrapUp` in `@cousj/api-client`, with their parsers in `@cousj/schemas`. `late` is parsed as nullable (null until B38c); an answer for another trip than the one asked for is refused as malformed.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the trip-day reads typed client (schemas + api-client), tests first (red). |
