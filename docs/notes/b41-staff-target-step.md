# b41-staff-target-step

B41 (06 §9.5): the member page hides warn and suspend on a staff member from a moderator. The late-arrivals count is left out.

## CHANGELOG

### Fixed

- Console, member page: on a staff member, the warn, suspend and lift-of-a-suspension controls are offered to an admin only on a staff member (the server already refused a moderator); a moderator sees "Only an admin can warn or suspend a staff member." and no step. The step also stays hidden while the caller's role loads or if reading it fails.

## AI-USAGE

| Date            | Step | What was done                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): tests first, then the hidden step; Opus critique and Round 2 on the head. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Recorded in full                                    |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Fri 18 Dec 2026 | B41 | Decided by Claude (06 §9.5): the member page passes `staffTarget` (the member's `staff_roles` is not empty) to the Decide controls, which show the warn and suspend step only when the shared `useStaff` says admin, and read no preview otherwise. The lift of a suspension on a staff member is hidden the same way (the server's `sanction_target` refuses a moderator there too; a suspension keeps the roles). The Sanctions page's own panel does not pass `staffTarget` yet (its parser has no `staff_roles`): a moderator there still sees the step and the server refuses it (left, low). The reliability block shows no late-arrivals count: `admin_get_user` returns only `late_cancellations` (kind `late_cancel`), and a `late_arrival` count would need a database change, left for its own part. | apps/console/src/pages/sanctions/DecideControls.tsx |
