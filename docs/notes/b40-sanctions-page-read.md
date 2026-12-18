# b40-sanctions-page-read

B40, console: the sanctions page, read side (06 §9.3, DS-08): find a member, read the account, preview a step. Applying and lifting are part 3.

## CHANGELOG

### Added

- B40 (06 §9.3, console): the page `/sanctions`. A moderator finds a member by name or e-mail address (or arrives with
  `?user=` and `?report=`), reads the account and the ladder's suggested step, and previews what a warning or a 7 or
  30 day suspension would do. Nothing is written yet.

## AI-USAGE

| Date            | Step | What was done                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): the console sanctions page, read side, tests first (part 2 of 3). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source                                             |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical, easy to undo). Sanctions have their own page `/sanctions` (member search, step, preview) so the report page stays with its own thread; a report links to it with `?user=<id>&report=<id>`. The lift (part 3) is offered only for the suspension just recorded on the page, because no read on `main` returns a member's `moderation_actions` ids: a lift of an earlier suspension needs `admin_get_user` to carry the active suspension's id (a database part, owed). | `apps/console/src/pages/sanctions/MemberPanel.tsx` |
