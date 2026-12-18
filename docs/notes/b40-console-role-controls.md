# b40-console-role-controls

B40, console: the Ban button and the lift of a ban show to admins only (06 §9.3, DL-10).

## CHANGELOG

### Changed

- B40 (06 §9.3, console): the member page and the Sanctions page show the Ban button and the lift of a ban to an admin
  only; a moderator still warns, suspends and lifts a suspension, and sees "Only an admin can lift a ban." on a banned
  member. The server still refuses every call a moderator makes; the page only stops offering it.

## AI-USAGE

| Date            | Step | What was done                                                                                                 |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): one shared `useStaff` hook; admin-only sanction controls hidden for moderators. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                               | Source                              |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical, easy to undo). `useStaff` (the caller's `admin_whoami`, moved out of `ReportActions`) is a hint, never the check: an admin-only control is hidden while the answer loads and when it cannot be read, so the failure is a missing button, not a refused one. The server stays the authority (08 §5, R-3). | `apps/console/src/auth/useStaff.ts` |
