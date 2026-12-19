# b32-m28-invite-button

B32 M28 part P4b: the Invite button, the "Invite anyway?" sheet and the "Invite sent" notice on Find passengers.

## CHANGELOG

### Added

- B32 (M28 part P4b): on Find passengers the driver can invite the chosen passenger with one tap on "Invite {name}". A stop that would break the driver's promise asks "Invite anyway?" first; a sent invite shows "Invite sent to {name}" and chooses the next passenger. The sheet also says the trip's day and campus.

## AI-USAGE

| Date            | Step | What was done                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------- |
| Sat 19 Dec 2026 | B32  | Cloud thread (Claude Sonnet): tests first, then the Invite bar button, late sheet, sent snackbar and trip-gone exit. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                             | Source                  |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Sat 19 Dec 2026 | B32 | Decided by Claude (technical; M28 part P4b). The bar's primary is "Invite {name}" for the chosen row and stays visible, disabled, once that row is invited; "Back to my trip" remains only as the empty state's action. A `not_found` from `create_invite` that names `trip_id` means the trip is gone: the screen goes to the trip page and no row is dropped; any other `not_found` drops the row. | 05 M28; 03 §4.5; S0-104 |
