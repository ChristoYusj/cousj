# b32-invite-quote-b

B32 part 4B: trip-quote's invite computation and the InviteQuote answer schema, without the handler or the database half.

## CHANGELOG

### Added

- B32 (part 4, Edge Function half): the quote computation for an invite and its narrowed answer (detour in whole buckets, pickup range, arrival in whole minutes), with its schema.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): `trip-quote/invite.ts`, the `mode` parameter of `insertQuote` and the `InviteQuote` schema; tests first, Deno and schema suites green. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Source                 |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (security; B32 part 4B). The invite quote's answer is narrowed to the invite card's numbers: `detour_s` rounded up to a whole `match.detour_bucket_s`, the 4-minute `pickup_window` (to a campus only), `arrival_at` in whole minutes, the promise, `breaks_promise` and `late_by_s` up to the minute; never the route, the stops, the shifts or a point, which would give a driver the exact point of a pin before the passenger accepts. The stored quote keeps the exact numbers. Residual, left open with the search's refine item (student decision 17 Dec 2026): a driver with several trips can compare bucketed detours and ETAs across them. | 03 §4.3; 08 V-3, S0-96 |
