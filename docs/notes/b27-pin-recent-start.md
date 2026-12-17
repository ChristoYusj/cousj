# b27-pin-recent-start

## CHANGELOG

### Added

- B27 (part 2b, the start point): with no point held by the caller, the pin picker moves the map to the newest of the
  member's own recent pins once they are read, unless the member has already moved the map; a failed or empty read
  changes nothing.

## AI-USAGE

| Date            | Step | What was done                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B27  | Cloud thread (Claude Sonnet): the pin picker starts at the member's newest recent pin (2b-3). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                      | Source          |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Thu 17 Dec 2026 | B27 | Decided by Claude (technical, easy to undo; B27 part 2b-3). The picker opens on Beirut (the campuses read keeps no location) and, once get_my_recent_pins answers, centres on its first (newest) point, as the brief's start-point order says: a held confirmed point, else the newest recent pin, else the first area. It does not recentre if the member moved the map by more than about 10 m first, and a failed or empty read is silent. | 05 M17 as built |
