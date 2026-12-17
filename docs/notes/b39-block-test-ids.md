# b39-block-test-ids

Tags the block tests with the design 08 §6.6 ids T-BLK-01..06 (brief KB). Test descriptions only: no assertion and
no plan count changed. Tagged: T-BLK-01 search (21-search-trips), T-BLK-02 pins (20-trip-read-passenger),
T-BLK-03 request (24-request-rpcs), T-BLK-05 chat send (36-send-message), T-BLK-06 live join (49-live-topic). Gap:
T-BLK-04 invite has no test yet, because invites come with B32 part 3a; that part must add it. Also for the design
owner: 08 AC-26 cites T-BLK-05 for the safety-cancel penalty dodge, but §6.6 gives 05 as chat send. Not changed here.

## AI-USAGE

| Date            | Step | What was done                                                                               |
| --------------- | ---- | ------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Haiku 5.5): tagged the block tests T-BLK-01..06 in their descriptions. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                       | Recorded in full                    |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Thu 17 Dec 2026 | B39 | Decided by Claude: design 08 AC-26 cites T-BLK-05 for the safety-cancel penalty dodge, but §6.6 gives 05 as chat send. Left for a later docs fix; the design text is not changed by this note. | design 08 AC-26 and §6.6 (brief KB) |
