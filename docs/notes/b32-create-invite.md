# b32-create-invite

B32 part 3a, B1b: `create_invite` (03 §4.5; 08 §9.2), the call a driver uses to invite the owner of a matching pin.

## CHANGELOG

### Added

- B32 (part 3a, sending an invite): a driver of a scheduled trip invites the owner of a matching open pin on an invite quote; the invite holds no exact point until it is accepted, the 7-day decline cool-down and the daily and per-passenger caps apply, and the passenger is told.

## AI-USAGE

| Date            | Step | What was done                                                                                                               |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): built the `create_invite` call on main (B1b), tests first, from the saved and reviewed state. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                   | Source                  |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3a, `create_invite`). New setting `invite.max_pending_per_passenger` (5): a passenger holds at most 5 pending, unexpired invites, since part A stopped invites filling the request cap. New `invite.max_created_per_day` (20) and `request.decline_cooldown_days` (7, 08 §9.2). The invite's passenger comes from the pin's owner (the inviting driver's read of the pin needs it). | 03 §4.5; 08 §9.2, AC-05 |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3a). `create_invite` refuses with `not_found` and no detail an invitee who already holds a live seat for the same direction and day, or on a trip whose window meets the invited trip's (03 §4.5 step 8, DL-18), so a driver never learns where else the member rides. The invite's note stays readable to the inviting driver (02 §6.4.1 allows it).                               | 03 §4.5; 08 §9.2; V-3   |
