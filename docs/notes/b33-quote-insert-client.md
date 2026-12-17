# b33-quote-insert-client

B33 part A: the insert quote in the app's client (`quoteInsert` and `parseInsertQuote`), for 05 M29. B33's status
line does not move here: M29's screen (part B) comes next.

## CHANGELOG

### Added

- B33 (part A, the insert quote in the app's client): `quoteInsert` in `@cousj/api-client` asks trip-quote's insert
  mode for one pending request, and `parseInsertQuote` in `@cousj/schemas` reads the answer (the detour, the new
  stop's and the campus times, the promise check, the route and the stops), refusing one that does not hold together.

## AI-USAGE

| Date            | Step | What was done                                                                                                |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B33  | Cloud thread (Claude Opus): quoteInsert in the api client and its schema, for M29 (part A), rebuilt on main. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Source          |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| Thu 17 Dec 2026 | B33 | Decided by Claude (technical, easy to undo; B33 part A, `quoteInsert` and its schema). `parseInsertQuote` drops the shifts (other passengers' stop ids, which M29 does not show) and refuses an answer that does not hold together: the stops in order from the origin to the destination with exactly one new stop between them (the only one without an id), and a broken promise late by at least a second on a trip with a campus arrival. `quotePublish` and `quoteInsert` share one call path (`invokeQuote`), so both read errors the same way. | 05 M29 as built |
