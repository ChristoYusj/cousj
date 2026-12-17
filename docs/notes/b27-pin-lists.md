# b27-pin-lists

The pin picker's Common spots and Recent lists (B27, 05 M17).

## CHANGELOG

### Added

- B27 (part 2c-2, the lists): the pin picker's sheet lists the campus's Common spots and the member's own Recent
  points under their headers, before "Use my location". A row moves the map to its point, as a tap does, and the point
  is then checked as for any move. A failed, malformed or empty read shows no section and the map still works.

## AI-USAGE

| Date            | Step | What was done                                                                                     |
| --------------- | ---- | ------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B27  | Cloud thread (Claude Sonnet): the pin picker's Common spots and Recent lists, tests first (2c-2). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source          |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| Thu 17 Dec 2026 | B27 | Decided by Claude (technical, easy to undo; B27 part 2c-2). The route reads both lists once when the picker opens (get_my_recent_pins for any valid link, list_places once the campus is an active one), each under the 10 s limit; the one recent read also gives the start point (the held-point rule is unchanged: a held point is still the start, and the recent list is still shown). A list that fails or is empty has no section and no error text, since both are optional tools. A row shows only a name or label, never a coordinate or the kind, and pressing one counts as the member moving the map, so a late recent read never moves it again. The sheet is not collapsed after a row press (05 does not say it should); a phone session can show whether it should. | 05 M17 as built |
