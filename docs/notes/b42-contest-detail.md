# b42-contest-detail

B42 part 3c: the console's contest detail page, C04 (06 §9.4 Detail), read only. The Decide panel is part 4.

## CHANGELOG

### Added

- B42 (part 3c, 06 §9.4 Detail): the console's contest page at `/contests/:id`: the contest, its two parties, the
  reason and note, whether « I'm here » came before « Absent », the timeline of the booking with each event's source
  and time and the evidence as its three buckets (never a coordinate), each party's 12-month history, the related
  contests and, once decided, the decision with who took it and the staff reason.

## AI-USAGE

| Date            | Step | What was done                                                                              |
| --------------- | ---- | ------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B42  | Cloud thread (Claude Sonnet): the contest detail page (3c), tests first, mutation-checked. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Source           |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B42 | Decided by Claude (technical, easy to undo; B42 part 3c). The detail shows the contest's subject, reason, note, the timeline, the parties' history and the related contests; it does not draw the contested mark's own block or the trip's and booking's statuses (the subject and the timeline already say it; a later part adds them if the Decide panel needs them). A timeline event or source the console has no label for reads "Other event" or "Other source". The evidence shows the server's bucket codes as words (`le150` is "within 150 m"; the database allows only those codes) beside "No coordinates stored", and an event's signals (far, mocked, position jump, too early, sent late) as badges. The read maps every source that is not a tap to `system`, so the acceptance line "source: on-device geofence" waits for B38c and B45 to add that source. An id that is not a UUID shows the "not found" sentence without calling the server. | 06 §9.4 as built |
