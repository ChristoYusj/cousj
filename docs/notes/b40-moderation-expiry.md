# b40-moderation-expiry

B40 part 3, last piece (FC1c): the `moderation-expiry` job (03 §3.17, §6), database only. Split off from the effects and lift
part (the 600-line rule).

## CHANGELOG

### Added

- B40 (part 3, last piece): a suspension now ends by itself. `moderation-expiry`, every five minutes, returns an account
  to active when its suspension ends (or keeps it suspended for the later one that remains) and tells the member once.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): test first, then the expiry job; critique by an Opus subagent, Round 2 and /security-review with a cross-check. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Source                                                                     |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical; B40 part 3, last piece; found by the Opus Round 2 and the security review of the effects part). The expiry job takes its locks in design 03 §1.8's order, as the apply does (the member's profile row, then their user lock), and re-checks under them (03 §1.5): it tells the member that the suspension has ended, and counts the row, only when the account is active after `private.recompute_account_status`. A suspension applied between the job's scan and its lock keeps the account suspended and says nothing.                                                                                                                                                | migration `20261220120000_b40_moderation_expiry.sql`, 57-moderation-expiry |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical; B40 part 3, last piece; Opus critique). The job re-reads the account's status and `suspended_until` under its locks and skips an account that a lift or a new suspension changed since the scan (that change told the member itself), as well as telling no one when the recompute leaves it suspended. As built against 03 §6, which says the job "resumes their series and standing bookings": it resumes neither itself. A series resumes through `job_materialise_series` on its `paused_until` date (the Beirut day after the end, set by the effects part), and the bookings a suspension cancelled are not restored (03 §3.17: cancelled trips are not restored). | migration `20261220120000_b40_moderation_expiry.sql`, 57-moderation-expiry |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical; B40 part 3, last piece; Opus Round 2). Known and left, for a later small fix: `admin_lift_sanction` (effects part) takes `v_now` at its start, so a lift that begins just before a suspension's end and waits for the job's lock still passes its `ends_at <= v_now` guard, and the member then gets two `moderation.lifted` notices (the job's `{expired}` and the lift's). The notice is harmless and the account state is right; the fix is to re-check the suspension's end with `clock_timestamp()` under the lock.                                                                                                                                                 | migration `20261220120000_b40_moderation_expiry.sql`, 57-moderation-expiry |
