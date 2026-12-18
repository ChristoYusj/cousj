# b40-admin-lock

B40 part 4 (FC2b): a suspension of a staff member takes the admin rows first (06 §5.7), database only.

## CHANGELOG

### Fixed

- B40 (part 4): two admins suspending each other at the same moment can no longer leave the app with no active admin: the second suspension is refused.

## AI-USAGE

| Date            | Step | What was done                                                                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the lock; critique by an Opus subagent, Round 2 and /security-review with a cross-check. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Source                                                                |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (security; B40 part 4; 06 §5.7, 03 §1.8). A suspension of a member who holds a staff role (only an admin may, `sanction_target`) now takes the admin rows `for update` first and asks again whether the actor is still an admin, as a ban, `admin_grant_role` and `admin_revoke_role` do. A suspended admin stops counting as an active admin, so before this two admins suspending each other could both commit and leave none (the low left by part 3's review). A suspension of a member with no role takes no lock, a warning changes no standing so takes none, and a role granted to the target meanwhile holds the same lock. One session cannot race, so 61-sanction-admin-lock reads this transaction's row locks with `pgrowlocks`; the second-of-two refusal is shown by reading. | migration `20261220160000_b40_admin_lock.sql`, 61-sanction-admin-lock |
