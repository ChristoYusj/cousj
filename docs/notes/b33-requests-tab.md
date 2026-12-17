# b33-requests-tab

The Requests tab reads its rows (B33, Z2): M13 shows the boxes of `list_ride_requests`.

## CHANGELOG

### Added

- B33: the Requests tab reads To answer, Sent and History from `list_ride_requests` on focus, shows a failed read
  with Try again and Get help, opens a card's request at `/request/<id>`, and Withdraw on a request I sent takes it
  back.

## AI-USAGE

| Date            | Step | What was done                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B33  | Cloud thread (Claude Sonnet): the Requests tab's read hook, its row mapping, Withdraw, tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source                                      |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Thu 17 Dec 2026 | B33 | Decided by Claude (technical, easy to undo; B33 Z2, M13's read). (1) A To answer card's effect (`extraMinutes`, `campusEtaAt`) is optional: `list_ride_requests` carries neither (the detour comes from the insert quote, which M29 asks for), so the list's card shows its asked line only and no effect line. (2) History shows only the three outcomes the copy has words for: accepted by them, expired, and withdrawn when another request was accepted; the rest wait for their sentence (decisions log, B33). (3) A row whose other member the server hides is left out. (4) Withdraw reads the boxes again whenever it ran, whatever its answer; a failed withdraw has no message yet. (5) A card opens `/request/<id>`, M29's route, which the next part (Z3) adds: until it lands a pressed card finds no page, so the two should reach staging together. | 05 M13, §4.4; 03 §4.5; `list_ride_requests` |
