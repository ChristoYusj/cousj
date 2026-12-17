# b39-block-db

B39 part 1: `block_user` and its DL-9 effects, `unblock_user`, `list_blocked_users`, `get_block_effects`.

## CHANGELOG

### Added

- B39 (part 1, block, 03 §3.17, §4.9, DL-9): `block_user` makes the pair's threads read-only, cancels their
  pending requests and ends their shared future bookings as system cancellations (no fee, no mark, a neutral
  `booking.cancelled_by_system` notice, one `block.system_cancel` audit row each); `unblock_user`,
  `list_blocked_users` and `get_block_effects`; the setting `limits.blocks_per_day`.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                                           |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B39  | Lane L16 (Claude Sonnet): block_user, unblock_user, list_blocked_users, get_block_effects and pgTAP 40-block, tests first; two review rounds and /security-review by Opus.                                                              |
| Wed 16 Dec 2026 | B39  | Cloud thread (Claude Opus): rebuilt part 1 on part 2 (own commits only), renumbered the migration, restored `trip.edit` in the re-created audit catalogue, moved the audit codes to 08 §13.4's, regenerated files, review and critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Recorded in full    |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Tue 15 Dec 2026 | B39 | Decided by Claude (technical; B39 part 1): block history is `private.report_context`'s (a request in any state or a conversation, a block ignored, so a member can block back); `p_client_request_id` and `limits.blocks_per_day` = 50; an existing block is a success with no second effect; after an unblock a member's own booking and request never say why (null reason, `party_inactive`); the other member gets the new neutral event `booking.cancelled_by_system` (in-app and push) per booking, the blocker gets none (M63 shows the effects first). | 03 §4.9             |
| Wed 16 Dec 2026 | B39 | Decided by Claude (B39 part 1, open items): the block's audit code is 08 §13.4's `block.system_cancel` {trip_id, booking_id}, one per cancelled booking; no audit row for the block itself, since a staff row naming the blocked member would outlive the unblock, against the data inventory's retention of `blocks` (until unblocked); "seen in a search result" (08 §6.6) is not a block history yet, since nothing stores a search view and storing one would be new personal data (the student's); invites and pin matches join with B32.                 | 03 §4.9, 08 §13.4   |
| Wed 16 Dec 2026 | B39 | Decided by Claude (B39 part 1, review rounds of the rebuild, low notes kept): after an unblock, a thread a block closed shows `read_only_at` equal to the booking's `cancelled_at` (other cancels give 2 h later), since 02 §6.5.1 says a block makes the thread read-only now; and each `block.system_cancel` row (actor the blocker, a booking) stays for the audit log's retention after the `blocks` row goes, as DL-9's "logged for moderators" asks. Both are staff-only or need the blocker to unblock first.                                           | 02 §6.5.1, 08 §13.4 |
