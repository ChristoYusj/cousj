# b41-staff-target-sanctions

B41 (06 §9.3, §9.5): the Sanctions page panel hides warn, suspend and the lift of a suspension on a staff member from a moderator, as the member page does.

## CHANGELOG

### Fixed

- Console, sanctions page: on a staff member, the warn, suspend and lift-of-a-suspension controls are offered to an admin only; a moderator sees "Only an admin can warn or suspend a staff member." and no step. They also stay hidden while the caller's role loads or if reading it fails.

## AI-USAGE

| Date            | Step | What was done                                                                                                |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): tests first, then the parser and panel; Opus critique and Round 2 on the head. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                  | Recorded in full                                 |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Fri 18 Dec 2026 | B41 | Decided by Claude (06 §9.5): `parseSanctionMember` now requires `staff_roles` (a list of strings, as `admin_get_user` always returns it), so an answer without it is a fault and the panel fails closed instead of reading "not staff". `MemberPanel` passes `staffTarget` (roles not empty) to the Decide controls, which already gate the step, the preview read and the lift on it (#601). Closes the Sanctions-page low left by #601. | apps/console/src/pages/sanctions/MemberPanel.tsx |
