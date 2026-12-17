# b39-report-purged-thread

B39 follow-up (audit finding M1, coordinator decision 17 Dec): a thread past its purge date cannot be reported in.

Notes as built: `private.report_conversation_member` now requires `purge_after > now()`, so `create_report` for a
message of a purged thread answers `not_found`, the same as for a deleted message (held or not). The member and trip
paths of `create_report` are not changed: `private.report_context` counts a conversation, in any state, as history
between two members as before (a request, in any state, gives the same history), and a member report with the yes still
freezes the pair's latest thread, which sets its hold even past the date (Opus critique and Round 2 both saw it; no
leak to the members). Follow-up, not in this change (coordinator decision 17 Dec, 08 §6.4 (2)): a purged thread is never
frozen as evidence or held by a member report or a trip report; `purge_after > now()` goes in the include thread picks
of both branches. Design 02 :359 names the helper and is not changed.

## CHANGELOG

### Fixed

- B39: a chat message can no longer be reported once its thread is past its purge date, held by a report or not; the
  answer is the same as for a message that does not exist.

## AI-USAGE

| Date            | Step | What was done                                                                                                                         |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): test first, then `purge_after > now()` in `private.report_conversation_member`; Opus critique, Round 2. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                        | Source                                                                           |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39 | Decided by the coordinator on 17 Dec, built by Claude: a message of a purged thread (held or not) cannot be reported; `create_report` answers `not_found`, so nothing tells a member whether a report holds the thread. No matrix cell changes. | migration `20261218180000_b39_report_purged_thread.sql`, 53-report-purged-thread |
| Thu 17 Dec 2026 | B39 | Decided by the coordinator on 17 Dec, follow-up to this change (not built here): a member report with the yes and a trip report never freeze or hold a thread past `purge_after`, as 08 §6.4 (2) says.                                          | follow-up PR to `create_report`'s include thread picks                           |
