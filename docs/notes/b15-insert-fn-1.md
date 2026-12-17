# b15-insert-fn-1

trip-quote's insert mode, the context reader (B15 part 5b, first of three parts).

## CHANGELOG

### Added

- B15: `readInsertContext` in the trip-quote Edge Function, the checked read of `svc.insert_quote_context`'s answer
  (the trip, its live stops in order, the request's pin and label, the campus end, the settings and the holidays)
  that the insert computation will take.

## AI-USAGE

| Date            | Step | What was done                                                                                                       |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B15  | Cloud thread (Claude Opus): split the insert mode's Edge Function; part 1, the context reader and its tests, first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Source                   |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| Thu 17 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 part 5b, `trip-quote` `insert`, the context reader). The function reads `svc.insert_quote_context`'s answer through `readInsertContext`, which trusts nothing: the origin first, the destination last, only the trip's one passenger kind between them, two to five stops (seats ≤ 4), every id a UUID and no two stops with one id, the seqs growing, every point, time and count in range, no empty label, a promise only on a pick-up, the campus label and the settings the computation reads (finite, never negative). Any other shape is a fault (a 500), never a refusal, since the read is our own service call. | 03 §3.7, §4.3; 04 §3.3.2 |
