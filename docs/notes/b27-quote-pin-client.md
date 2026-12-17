# b27-quote-pin-client

B27 part W: the pin check in the app's client (`quotePin` and `parsePinQuote`), for 05 M17. B27's status line does
not move here: the pin picker's route wired to it (part W2) comes next.

## CHANGELOG

### Added

- B27 (part W, the pin check in the app's client): `quotePin` in `@cousj/api-client` asks trip-quote's pin mode
  about one point for the campus already picked, and `parsePinQuote` in `@cousj/schemas` reads the answer (the road
  point and how far it moved, the area's label, the drive to or from the campus, up to three nearby places),
  refusing one that does not hold together.

## AI-USAGE

| Date            | Step | What was done                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B27  | Cloud thread (Claude Opus): quotePin in the api client and its schema, for M17 (part W). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source          |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Thu 17 Dec 2026 | B27 | Decided by Claude (technical, easy to undo; B27 part W, `quotePin` and its schema). `quotePin` rounds the point to 5 decimals (about 1 m, the server's own rounding) before it is sent, so the map centre's full precision never leaves the phone. `parsePinQuote` keeps only what M17 shows or hands back, drops unknown keys, and refuses an answer that does not hold together: a road point with its distance or neither, and with neither an estimate whose places carry no drive time. | 05 M17 as built |
