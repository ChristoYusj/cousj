# b45-settings-parsers

B45 part 2a: the console's settings registry reads and saves, parsed and typed, before the pages that use them (part 2b).

## CHANGELOG

### Added

- B45: `@cousj/schemas` and `@cousj/api-client` read the settings registry and save a versioned change (`admin_list_settings`, `admin_update_settings`), with a client-side check of a value against its key's schema.

## AI-USAGE

| Date            | Step | What was done                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B45  | Cloud thread (Claude Sonnet): the settings parsers, the two typed calls and the draft helpers. |
