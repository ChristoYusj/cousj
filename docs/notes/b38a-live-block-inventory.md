# b38a-live-block-inventory

B38a follow-up: the data inventory and design 02's table of tables name the same readers of `live_sessions` as the rest of the design.

## CHANGELOG

### Changed

- `docs/data-inventory.yaml`: every `live_sessions` column row now says the readers are the trip's driver and the trip's confirmed or boarded passengers while the session is active, unless a block separates them from the driver (02 §6.10.1; student decision of 17 Dec 2026). Design 02's table of tables (row 38) now says "confirmed or boarded", as 02 §6.10.1 and `rls_can_watch_live` already do. Wording only: no table, column, function, policy or data field changes.

## AI-USAGE

| Date            | Step | What was done                                                                                                                       |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): the block rule in the `live_sessions` inventory rows, and "confirmed or boarded" in design 02 row 38. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                     | Recorded in full |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B38a | Decided by Claude (docs only, easy to undo): the data inventory and 02's row 38 now carry the rule the student decided on 17 Dec 2026 and the policy implements (confirmed or boarded passengers, active session, no block). | 02 §6.10.1       |
