# b39-purged-thread-reads

B35/B39 follow-up (audit finding M1): a thread past its purge date is hidden from both members, held or not.

Notes as built: design 02 §5.3's SQL sketch (about :386) and the §5.4 row for `rls_conversation_member` (:398) omit
the purge test, while 02's own comment ("not purged yet"), 08 §6.4 (2) and BUILD-STEPS :643 require it; the code follows
the higher text and 02 is to be aligned in a design pass. On a purged thread, `send_message` (a replay or a write) now
answers `not_found`, since the thread is hidden.

Follow-up: `private.report_conversation_member` must honour `purge_after` (coordinator decision 17 Dec): a purged thread
cannot be reported and answers `not_found`, the same as a deleted one, so nothing leaks. Not in this change.

## CHANGELOG

### Fixed

- B39: a chat thread whose purge date has passed, held by a report or not, no longer shows to its two members through
  the tables, the conversation channel or the person card. Only the chat lists and reads had checked the date.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                       |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): test first from the audit's proof, then `purge_after > now()` in two private helpers; critique by Opus, Round 2 and /security-review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                             | Source                                                                         |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B39 | Decided by Claude: `private.conversation_member` and branch (2) of `private.in_ride_context` require `purge_after > now()`, the same test the chat RPCs use (equal counts as purged). The rows stay for the purge job (B43) and staff evidence reads. No matrix cell changes: the design already hides a held thread after its date. | migration `20261219130001_b35_purged_thread_reads.sql`, 53-purged-thread-reads |
