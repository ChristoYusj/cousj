# b38-trip-day-helpers

B38, Trip day (M36), the driver's view, part 1b: the two small helpers the screen needs. The screen, its route and its strings are part 1c.

## CHANGELOG

### Added

- B38: the route decoder for the trip-day map (an encoded polyline as map points, never an invented point) and the trip-day clock that moves every 30 seconds, with no screen yet.

## AI-USAGE

| Date            | Step | What was done                                                                                                      |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the route decoder and the trip-day clock, tests first; critique by an Opus subagent. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (brief HA): part 1b ships the decoder and the clock without the trip-day strings, because `pnpm i18n:check` refuses a catalogue key no app uses (09 §2.6), so the 20 `tripday.*` keys travel with the screen in part 1c. The decoder answers null for a character outside the alphabet and drops a tail that stops inside a point, so the route is drawn from real points only. |                  |
