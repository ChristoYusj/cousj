# b40-sanctions-page-write

B40, console: the sanctions page, write side (06 §9.3, DS-08): warn, suspend 7 or 30 days, and lift. The ban is a later part.

## CHANGELOG

### Added

- B40 (06 §9.3, console): on `/sanctions` a moderator warns or suspends the member for 7 or 30 days with a reason (10 to
  500 characters) and an optional message; the reports named in the address are closed by the step. A suspended member
  has a "Lift this suspension" button for the suspension that stands now. Each step shows what it did.

## AI-USAGE

| Date            | Step | What was done                                                                                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): the console sanctions page, write side, tests first (part 3 of 3). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                       | Source                                             |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical, easy to undo). The lift takes the suspension's id from `admin_get_user`'s `active_action_id` (#529), so an older suspension can be lifted, not only one made on the page. The ban is not on this page yet: it is an admin's, with a typed confirmation and a fresh sign-in (08 §5.9), and the lift of a ban the same, so it is its own part; a banned or deleting account shows "can't be sanctioned from here". | `apps/console/src/pages/sanctions/MemberPanel.tsx` |
