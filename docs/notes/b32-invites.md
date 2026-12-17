# b32-invites

B32 part 3a: a driver invites a passenger pin (`create_invite`, 03 §4.5; 08 §9.2).

## CHANGELOG

### Added

- B32 (part 3a, sending an invite): a driver of a scheduled trip invites the owner of a matching open pin; the invite holds no exact point until it is accepted, the 7-day decline cool-down and the daily cap apply, and the search flags the pins already invited.

## AI-USAGE

| Date            | Step | What was done                                                                                                              |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B32  | Cloud thread (Claude Sonnet): rebuilt the Opus lane's `create_invite` on main (tests first), and the older tests it moved. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Source                  |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3a, `create_invite`). An invite holds no point until accepted: `pickup_point` null, `pickup_label` the pin's area locality. `pin` and `pin_label` leave the column grant for every reader. The cool-down is both ways between the pair (08 §9.2). The inviting driver reads the pin only while its invite is pending or accepted. The CHECK lets a closed invite lose its pin (retention).                                                                        | 03 §4.5; 08 §9.2; S0-96 |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3a, side effects). The search keeps a pin this trip already invited, flagged `invited` (02 §12.2, M28). `get_trip`'s `pending_requests_count` counts requests only, so a driver's own invites are no "to answer" work. `create_report` reads the target's note from a request only, since an invite stores the driver's own note (audit of 17 Dec). `create_ride_request`'s pending cap counts the caller's own requests only, so received invites never fill it. | 02 §12.2; 03 §4.9       |
