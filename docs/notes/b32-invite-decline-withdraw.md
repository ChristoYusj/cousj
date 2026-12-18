# b32-invite-decline-withdraw

B32 part 3b, second half: the passenger declines an invite, the driver withdraws it, and a decline keeps the pair apart for a seat request too.

## CHANGELOG

### Added

- B32 (part 3b): a member can decline a driver's invite and a driver can withdraw one; after a decline the two cannot send each other a new request or invite for a week.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                       |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): the invite branch of `decline_ride_request` and `withdraw_ride_request`, the decline cool-down in `create_ride_request`; tests first, db suite green. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Source                                                |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3b, second half). `decline_ride_request` takes an invite from its passenger and `withdraw_ride_request` from its driver; anyone else gets `not_found` before any lock; a decline also checks again under the locks and answers `not_found` across a block either way (a withdrawal needs no block check: a block cancels pending invites, RQ-6, and an invite's driver never changes). An invite past its expiry is expired, not declined or withdrawn, whoever calls; the other member no longer active cancels it on a decline. A decline keeps the pair apart for `request.decline_cooldown_days` in `create_invite` (part 3a) and now in `create_ride_request` (before its caps, `rate_limited` with the setting named and `retry_after_s`). The pin stays open after a decline or a withdrawal. The inbox shows a withdrawn invite as "Request withdrawn" to its passenger: an "Invite withdrawn" title is an app-side follow-up. | 03 §3.4 RQ-3, RQ-4, RQ-5, §3.20, §4.5; 08 §9.2, AC-04 |
