# b45-settings-history-drawer

B45 part 2c, console side: the history drawer for one registry key, with its typed call and parser. The pages that open it (`/rules`, `/settings`, PR #610) are not on main yet, so the drawer is not wired to a button.

## CHANGELOG

### Added

- B45: `@cousj/schemas` and `@cousj/api-client` read `admin_settings_history` (the saved versions of one key); the console has a `SettingsHistoryDrawer` that lists them, newest first, with the old and new value, the reason and the Beirut time, and never who saved.

## AI-USAGE

| Date            | Step | What was done                                                                           |
| --------------- | ---- | --------------------------------------------------------------------------------------- |
| Sat 19 Dec 2026 | B45  | Cloud thread (Claude Sonnet): the settings history parser, typed call and drawer sheet. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                     | Recorded in full                                                                                         |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Sat 19 Dec 2026 | B45 | Decided by Claude: the drawer takes a key (not a row) and reads only while one is chosen; the string `withheld` in an old or new value is shown as "Not kept in the log" (the audit log writes it for values it refuses to hold), so a text setting whose real value is the word `withheld` would read the same, which no registry key does. | apps/console/src/components/SettingsHistoryDrawer.tsx, docs/design/06-admin-console.md (component table) |
