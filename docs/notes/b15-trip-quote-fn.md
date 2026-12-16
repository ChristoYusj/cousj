# b15-trip-quote-fn

B15 part 3d, moved from the logs by `pnpm docs:adopt`. Its B15 status line waits for the next fold: the db part's note already sets that field.

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Recorded in full                |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Tue 15 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 part 3d, the `trip-quote` function). (1) The gateway's `verify_jwt` is off: PostgREST checks the member's token in `begin_trip_quote` before any route or service call, with the stack's own keys. (2) No road to the pin (OSRM `NoRoute`) is `pin_off_road`; OSRM down is the straight-line estimate, so `publish` never raises `route_unavailable`. (3) The departure must fall between a day ago and 31 days ahead; `publish_trip` keeps the real window. (4) `pin_off_road` and `route_too_short` are the function's codes, kept apart from the RPC list in `@cousj/schemas`; `pin_off_road` takes 05 §4.4's copy, and `route_too_short`'s English copy is drafted by Claude (05 has none). (5) The function reads the publishable key, as the env check asks. | 03 §4.3 as built; 04 §1.4, §3.1 |

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B15  | Lane L11: trip-quote's Edge Function, mode publish, with quotePublish in @cousj/api-client, tests first. |

## CHANGELOG

### Added

- B15 (part 3d, the `trip-quote` Edge Function, 03 §4.3): mode `publish` checks the member through
  `begin_trip_quote`, snaps and routes the pin with OSRM (2 s, one retry) or falls back to the straight-line
  estimate, plans the times with the ETA model and the holidays, and stores the quote; the errors `pin_off_road`
  and `route_too_short` with their English strings; `@cousj/api-client`'s `quotePublish` and `@cousj/schemas`'
  `parsePublishQuote` for the app.
