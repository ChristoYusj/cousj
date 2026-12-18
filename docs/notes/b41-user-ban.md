# b41-user-ban

B40 and B41: the ban and the lift of a ban in the console's Decide controls (so on the member page `/users/:id` and the Sanctions page), and the Members link in the sidebar. B40 and B41 stay in progress, so there is no status fragment.

## CHANGELOG

### Added

- B41: the member page and the Sanctions page offer "Ban this member" (an admin's step, with the typed word BAN, a reason of 10 to 500 characters and an optional message to the member) and "Lift this ban". The page does not decide who may ban or when a sign-in is fresh enough: the server's sentences (`forbidden`, `reauth_required`) show in the dialog, which keeps its text and its request id.
- B41: the console sidebar lists Members, which opens the member search.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): the ban and lift-ban controls and the Members sidebar link. Opus critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                              | Recorded in full                                |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Fri 18 Dec 2026 | B41 | Decided by Claude: the ban is its own button and dialog, not a radio of the ladder, so a click on a step never lands on it; it is shown to every staff member and the server refuses a moderator (`forbidden`), since the console has no `whoami` yet to hide it. The ban preview is read only when the dialog opens. The sidebar link reads "Members" like the page. | apps/console/src/pages/sanctions/BanControl.tsx |
