# b15-insert-fn-2

trip-quote's insert mode, the computation (B15 part 5b, second of three parts). B15's status line moves with the
handler part, once the notes before it are folded.

## CHANGELOG

### Added

- B15: `insertQuote` in the trip-quote Edge Function, the driver's quote for accepting one pending request: the pin
  tried at every position between the trip's ends, the ETA chain with the existing promises, the winner, the detour,
  the promise check, the shifts and the straight-line fallback when OSRM is down.

## AI-USAGE

| Date            | Step | What was done                                                                                       |
| --------------- | ---- | --------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B15  | Cloud thread (Claude Opus): the insert mode's Edge Function, part 2, the computation and its tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Source                            |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Thu 17 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 part 5b, `trip-quote` `insert`, the computation). (1) One OSRM `route` per position through all its stops (at most five, in parallel), as 03 §3.7 step 2 allows, rather than 04 §3.3.2's `/table`: every leg from one dataset. (2) The winner is the earliest last arrival either way, then the smallest largest shift, then the earliest position. (3) OSRM down: the straight line for the two legs at the pin, the stored legs elsewhere, `estimated`. (4) The detour is against the trip's current totals, never below zero. | 03 §3.7, §4.3 as built; 04 §3.3.2 |
