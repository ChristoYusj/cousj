# b40-moderation-expiry

B40 part 3, last piece (FC1c): the `moderation-expiry` job (03 §6, §3.17), database only. The involved-party guard (L1) and the ban are later parts.

## CHANGELOG

### Added

- B40 (part 3, last piece): a suspension that has run its course ends on its own. Every five minutes the account returns to active (or stays suspended while a later suspension remains) and the member is told that it has ended.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the expiry job; critique by an Opus subagent, Round 2 and /security-review with a cross-check. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Source                                                                     |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (security; B40 part 3, last piece; found by Opus in Round 2 and the /security-review). The expiry job takes the member's profile row, then their user lock (03 §1.8's order, as the apply takes it), and re-checks under the lock (03 §1.5): the account is told it has ended only if it is active after the recompute, so a suspension applied between the job's scan and its lock keeps the account suspended and says nothing. Each account runs in its own block. | migration `20261220120000_b40_moderation_expiry.sql`, 57-moderation-expiry |
