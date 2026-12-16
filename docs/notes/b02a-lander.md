# b02a-lander

Moved from the logs by `pnpm docs:adopt`.

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recorded in full |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Wed 16 Dec 2026 | ci  | Decided by Claude (technical; the student's merge-queue plan step A2, Wed 16 Dec 2026). `/land` (land.yml's `if`, land.ts's commenter check and every record it reads) accepts the author association OWNER or MEMBER only for the student's account, so it keeps working after the move to an organisation, where the student shows as MEMBER. Beyond the plan's login check, the account id is pinned too: a login can be renamed and re-registered by someone else, an id never passes to another account; Actions compares strings case-insensitively, the id closes that too. Every other member, collaborator or deleted account counts for nothing. |                  |

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                           |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B02a | Cloud thread (Claude Opus): the allowlisted lander for the organisation move, tests first: land.yml and land.ts accept OWNER or MEMBER only for the student's login and account id; refusal wording "merge or enqueue". |

## CHANGELOG

### Added

- The allowlisted lander (B02a, process): `/land` and its records count only the student's account, as OWNER on
  the personal repository or MEMBER on an organisation's (by login and account id), ready for the merge queue.
