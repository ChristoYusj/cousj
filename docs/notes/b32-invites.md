# b32-invites

B32 part 3a, B1a: the links an invite needs (a pending invite comes from a pin; the inviting driver reads the pin row; a pin's removal and an invite's expiry close or tell).

## CHANGELOG

### Added

- B32 (part 3a, invite links): an invite is linked to the pin it comes from; the inviting driver reads that pin without its exact point and label, removing a pin cancels its pending invites, and an invite's expiry tells the driver.

## AI-USAGE

| Date            | Step | What was done                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): split the saved `create_invite` work; built its link layer (B1a) on main, tests first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Source                   |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3a, B1a). An invite holds no point until accepted. `pin` and `pin_label` leave the column grant for every reader (the owner reads them through the pin RPCs). The inviting driver reads the pin only while its invite is pending or accepted. The CHECK lets a closed invite lose its pin (retention). An invite's expiry tells its driver through the job and `private.expire_request` alike. The inviting driver's read also needs the invite to go to the pin's owner. The 600-line rule split `create_invite` into B1a (links, this part) and B1b (the RPC). | 02 §6.4.1; 08 V-3; S0-96 |
