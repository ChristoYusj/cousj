# b38-trip-day-reads-client

B38's typed client for the trip day's two reads: the stops the Navigate hand-off needs, and what the wrap-up sheet shows.

## CHANGELOG

### Added

- B38: typed calls `getNavigationStops` and `getTripWrapUp` in `@cousj/api-client`, with their parsers (`parseNavigationStops`, `parseTripWrapUp`) in `@cousj/schemas`. A stop carries the `lat`, `lng` and `label` of `navigate.ts`'s `NavStop`; an answer for another trip than the one asked about is refused as malformed. `late` stays `null` until B38c, which types it.

## AI-USAGE

| Date            | Step | What was done                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the trip-day reads typed client (schemas + api-client), tests first (BB). |
