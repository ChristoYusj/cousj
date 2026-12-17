# b39-safety-client

B39: the typed report and block calls in `@cousj/schemas` and `@cousj/api-client`.

## CHANGELOG

### Added

- B39: `createReport`, `listMyReports`, `blockUser`, `unblockUser`, `getBlockEffects` and `listBlockedUsers` in `@cousj/api-client`, with their answers parsed by `parseReportCreated`, `parseMyReports`, `parseUserBlocked`, `parseUserUnblocked`, `parseBlockEffects` and `parseBlockedUsers` in `@cousj/schemas`. The report enums (`REPORT_CATEGORIES`, `REPORT_SOURCES`, `REPORT_STATUSES`, `REPORT_TARGET_KINDS`) match the migrations, `charter` included.

## AI-USAGE

| Date            | Step | What was done                                                                                                          |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): the typed report and block calls and their parsers, tests first; critique by Opus (IB1). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |     |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| Thu 17 Dec 2026 | B39 | Decided by Claude (brief IB1): the brief said `get_block_effects` and `list_blocked_users` were missing on the server; main's 20261216220000_b39_block.sql defines both, so the client wraps all six functions of the safety feature (checked against main on 17 Dec 2026). `get_block_effects` returns the shared trips with the direction and the campus short name, and the sheet writes the label from them, so no campus is hard-coded. A client never sends a target's name, a price or a role. |     |
