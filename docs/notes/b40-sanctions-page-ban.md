# b40-sanctions-page-ban

B40, console: the ban and the lift of a ban on the sanctions page (06 §9.3, DS-08), part 4.

## CHANGELOG

### Added

- B40 (06 §9.3, console): an admin can ban a member from `/sanctions`: the "Ban" step shows only to an admin, the dialog
  asks for the reason and the typed word `BAN`, and the page says what the ban did. An admin can also lift a ban from the
  banned member's page. A moderator sees neither; the server refuses them in any case.

## AI-USAGE

| Date            | Step | What was done                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): the console ban and ban lift on the sanctions page, tests first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Source                                             |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical, easy to undo). The ban's step-up (08 §5.9, a sign-in in the last 10 minutes) is checked by the server (`reauth_required`); the console has no sign-in again flow yet (it comes with the sign-in PR the student reads line by line), so the page shows the server's "sign in again" sentence and keeps the dialog. No auth code is added here. The typed word is `BAN`, as 06 §8.2 asks for bans. The ban step and the lift of a ban show only to an admin (a hint from `admin_whoami`; the server decides). | `apps/console/src/pages/sanctions/MemberPanel.tsx` |
