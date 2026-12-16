# b35-conversation-3d

The rest of the conversation screen (B35 part 3d, M42): older pages, the read mark and the queue of sends while
offline.

## CHANGELOG

### Added

- B35 (part 3d): the conversation screen loads earlier messages from the top of the thread, shows "Read" with a
  double check once the other member has read my message, and holds messages sent without network as pending,
  sending them again by themselves, in order, when the connection comes back.

## AI-USAGE

| Date            | Step | What was done                                                                                                                      |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B35  | Cloud thread (Claude Opus): B35 part 3d, M42's older pages, read mark and offline send queue, tests first, with a Sonnet critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Recorded in full |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Wed 16 Dec 2026 | B35 | Decided by Claude (technical; B35 part 3d, M42): (1) 05 §9.1's chat queue lives with the open conversation screen: sends go one at a time in the order written; one without network or answer in time stays pending and goes again under its client_msg_id on the topic's rejoin, after a read that came back, on the next send and every 10 s; a send still waiting when the member leaves the screen is not sent, so nothing goes out that a pending bubble did not show (no app-wide queue: no network-state library, and a stale quick reply such as "5 min late" sent later would mislead; X7's durable queue replaces it). (2) The read mark is a new icon, `message.read` (`check-all`), in the primary ink, on each of my stored messages whose time is at or before `other_read_at`, compared to the microsecond; it is as fresh as the last page read (the topic has no read event). (3) Older pages load from a "Show earlier messages" button above the thread, also pressed by a scroll to the top; such a page is never announced and keeps the view where it was. (4) The ⋯ menu sheet and the long-press report still wait for B39's report routes, which are not on main; ⋯ keeps opening M35. | 05 M42 as built  |
