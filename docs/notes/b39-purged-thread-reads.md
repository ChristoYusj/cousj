# b39-purged-thread-reads

B35/B39 follow-up (audit finding M1): a thread past its purge date is hidden from both members, held or not.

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
| Thu 17 Dec 2026 | B39 | Decided by Claude: `private.conversation_member` and branch (2) of `private.in_ride_context` require `purge_after > now()`, the same test the chat RPCs use (equal counts as purged). The rows stay for the purge job (B43) and staff evidence reads. No matrix cell changes: the design already hides a held thread after its date. | migration `20261218080000_b35_purged_thread_reads.sql`, 53-purged-thread-reads |
