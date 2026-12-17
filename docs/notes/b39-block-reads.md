# b39-block-reads

B39: the two block reads in `@cousj/schemas` and `@cousj/api-client` (05 M63, M63b).

## CHANGELOG

### Added

- B39: `getBlockEffects` (the shared upcoming trips a block would end) and `listBlockedUsers` (the members the caller has blocked) in `@cousj/api-client`, with their answers parsed by `parseBlockEffects` and `parseBlockedUsers` in `@cousj/schemas`.

## AI-USAGE

| Date            | Step | What was done                                                                                                              |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): the two block reads and their parsers, tests first; reapplied from the IB1b patch onto main. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                   | Source          |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Thu 17 Dec 2026 | B39 | Decided by Claude (brief IB1b): `get_block_effects` returns the shared trips with the direction and the campus short name, and the sheet writes the label from them, so no campus is hard-coded. `list_blocked_users` returns the full name and the block time only. Both RPCs exist on main (20261216220000_b39_block.sql, checked 17 Dec 2026). A client never sends a target's name, a price or a role. | 03 §4.9; 05 M63 |
