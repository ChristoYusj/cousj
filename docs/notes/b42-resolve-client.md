# b42-resolve-client

B42 part 4a: what the console's Decide panel needs from the client side (06 §9.4 Decision). No screen and no migration; the panel is part 4b.

## CHANGELOG

### Added

- B42 (part 4a, 06 §9.4 Decision): `adminResolveDispute` in `@cousj/api-client` and its parser in `@cousj/schemas`;
  `admin_get_dispute`'s `pending_marks` is parsed (the mark's id and trip role only); the console's `decide.ts` holds
  the rules the panel builds its call from (the decisions a subject allows, the booking's end states, and which pending
  mark each decision confirms or voids).

## AI-USAGE

| Date            | Step | What was done                                                                                         |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B42  | Cloud thread (Claude Sonnet): the resolve call, the pending-marks parser and the decision rules (4a). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Source           |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B42 | Decided by Claude (technical; B42 part 4a). The Decide panel is split in two for the 600-line rule: 4a is the call, the parser and the rules (about 380 hand-written lines, tests included); 4b is the panel and its page layout. `pending_marks` is required in the parsed contest: an answer without it is a fault, never an empty list, because a decision sent with a missing mark is refused by the server and the moderator would not know why. `p_driver_amount_minor` is always a JSON null (no money before X6). | 06 §9.4 as built |
