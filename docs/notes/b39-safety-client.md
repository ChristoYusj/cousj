# b39-safety-client

B39: the typed report and block calls in `@cousj/schemas` and `@cousj/api-client`.

## CHANGELOG

### Added

- B39: `createReport`, `listMyReports`, `blockUser` and `unblockUser` in `@cousj/api-client`, with their answers parsed by `parseReportCreated`, `parseMyReports`, `parseUserBlocked` and `parseUserUnblocked` in `@cousj/schemas`. The report enums (`REPORT_CATEGORIES`, `REPORT_SOURCES`, `REPORT_STATUSES`, `REPORT_TARGET_KINDS`) match the migrations, `charter` included.

## AI-USAGE

| Date            | Step | What was done                                                                                                          |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): the typed report and block calls and their parsers, tests first; critique by Opus (IB1). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                             |     |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| Thu 17 Dec 2026 | B39 | Decided by Claude (brief IB1): the brief said `get_block_effects` and `list_blocked_users` were missing on the server; main's 20261216220000_b39_block.sql defines both (checked 17 Dec 2026). They are not stubbed: the client wraps them, and their parsers join, in a second part (split to keep this one under 600 hand-written lines). A client never sends a target's name, a price or a role. |     |
