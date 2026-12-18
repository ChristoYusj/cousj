# b40-sanctions-page-ban

B40, console: the ban and the lift of a ban on the sanctions page (06 §9.3, DS-08), admin only, with a typed word.

## CHANGELOG

### Added

- B40 (06 §9.3, console): on `/sanctions` an admin sees a "Ban" step beside warn and the two suspensions. It shows what
  the ban does, asks for the reason (10 to 500 characters), an optional message and the typed word BAN, and sends it
  once. A banned member has a "Lift this ban" button for an admin, with the typed word UNBAN. A moderator sees neither.

## AI-USAGE

| Date            | Step | What was done                                                                              |
| --------------- | ---- | ------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): the console ban and the lift of a ban, tests first (part 4). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Source                                             |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical, easy to undo). The console shows the ban and the lift of a ban to a caller whose `admin_whoami` roles hold `admin`; this is only a hint and the server decides (06 §5.3, `forbidden`). The typed words are the i18n values `BAN` and `UNBAN`. The fresh sign-in the server asks for (08 §5.9, 10 minutes) has no console flow yet: a refusal `reauth_required` is shown as the server's sentence ("sign in again"), with the reason and the word kept. Until the console's step-up sign-in exists (B19, sign-in code the student reads line by line), an admin signs out and back in, then bans or lifts a ban within 10 minutes. | `apps/console/src/pages/sanctions/MemberPanel.tsx` |
