# b42-decide-panel

B42 part 4: the Decide panel on the console's contest detail (06 §9.4 Decision, S0-136's right-hand panel). No migration.

## CHANGELOG

### Added

- B42 (part 4, 06 §9.4 Decision): an open contest at `/contests/:id` has a Decide panel beside it. A moderator or an
  admin picks one of the decisions the subject allows (uphold or void for a no-show, an interrupted trip or a late
  arrival; the two claims or both void for conflicting no-shows), the booking's end state when the decision leaves a
  choice, and confirms in the reason dialog with a reason and an optional message to both members. The call sends the
  contest's pending marks, each confirmed or voided by the decision, and no amount (no money before X6). A refused
  decision keeps the dialog and its text, and a retry replays the same request.

## AI-USAGE

| Date            | Step | What was done                                                                                       |
| --------------- | ---- | --------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B42  | Cloud thread (Claude Sonnet): the Decide panel (part 4), tests first, with the resolve client call. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source           |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B42 | Decided by Claude (technical; B42 part 4). The panel takes S0-136's layout (a sticky right-hand panel with the decisions as a radio list and one confirm button named after the choice) but asks for the reason in the `ReasonDialog` that the confirm button opens, not inline: the dialog already keeps one request id per opening and a refused call keeps its text, and the coordinator's brief asked for it. Where 06 §9.4 and the RPC differ the RPC wins: a payment contest, a subject this build does not know and a contest with no booking show "cannot be decided here yet" and no form (the RPC accepts only a disputed booking, and X6 decides payments with the wallet). The contest chunk now shares the schemas with the shell, so `vite.config.ts` puts zod and `zod-jitless.ts` in one chunk (otherwise the schemas are built before the jitless switch and zod's eval probe breaks the CSP e2e). A decision that leaves two end states (void, both void, uphold on an interrupted trip or a late arrival) makes the moderator choose `completed` or `cancelled_by_system`; none is pre-selected. | 06 §9.4 as built |
