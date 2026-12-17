# b38a-live-read-blocks

B38a follow-up (L1 of the 17 Dec live-location review): a block hides the live session in both directions.

## CHANGELOG

### Security

- B38a: a member who blocked a driver, or whom a driver blocked, no longer reads that driver's live session row (its
  id, start and expiry). The live position was already refused by the `live:` join; now the session itself is hidden
  too, in both directions. The driver keeps the row of the driver's own trip.

## AI-USAGE

| Date            | Step | What was done                                                                                                                     |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): live_sessions read rule hides a blocked pair, tests first (56-live-read-blocks), critique, Round 2. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Source                   |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Thu 17 Dec 2026 | B38a | Student decision 17 Dec 2026 (the review's L1, asked as a matrix cell that differs from 02 §5.3): a live session is hidden completely between two members when either has blocked the other, in both directions (no session row, so no topic, start or expiry). The new `private.rls_can_read_live` is the `live_sessions_select` rule: the session's driver, or a watcher with no block between the viewer and the driver. The driver keeps the own trip's row, since the app needs it to restart sharing. `rls_can_watch_live` is unchanged (the Realtime join builds on it). | 02 §5.3, §6.10.1, 08 L-5 |
