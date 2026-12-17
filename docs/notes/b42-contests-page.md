# b42-contests-page

B42 part 3b: the console's Contests queue page, C04 (06 §9.4). The detail page is part 3c, the Decide panel part 4.

## CHANGELOG

### Added

- B42 (part 3b, 06 §9.4): the console's Contests page at `/contests`: the queue of contested marks, oldest first,
  with the filters subject, status (open by default) and decision, the two parties, the trip date, the status and
  the overdue badge, and a link to each contest.

## AI-USAGE

| Date            | Step | What was done                                                                              |
| --------------- | ---- | ------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B42  | Cloud thread (Claude Sonnet): the Contests queue page (3b), tests first, mutation-checked. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Source           |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B42 | Decided by Claude (technical, easy to undo; B42 part 3b). The queue's money-held filter and column wait for X6's wallet (the server refuses that key until then). A subject, status or decision the console has no label for shows the group's generic label (`Other contest`, `Other status`, `Other decision`), never the raw value. The page relies on the router's sign-in guard (B19's AuthProvider, a student-read PR) and on the server's `require_staff`; it adds no guard of its own. | 06 §9.4 as built |
