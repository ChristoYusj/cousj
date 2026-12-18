# b45-settings-form

B45 part 2b-1: the console's versioned settings form, before the Rules and App settings pages that use it (part 2b-2).

## CHANGELOG

### Added

- B45: the console's settings form: every registry key by group with its unit and bounds, a diff of old and new values inside the reason dialog, and one save with the version each key was read at.

## AI-USAGE

| Date            | Step | What was done                                                            |
| --------------- | ---- | ------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B45  | Cloud thread (Claude Sonnet): the versioned settings form and its tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                    | Recorded in full                                      |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Fri 18 Dec 2026 | B45 | Decided by Claude: the diff of old and new values is shown inside the reason dialog (one step), list and object keys are edited as JSON text, a key the registry keeps read-only is shown disabled, and a draft is dropped when its key comes back with a new version (so a stale edit never goes out with a newer version). The pages follow in part 2b-2. | apps/console/src/components/VersionedSettingsForm.tsx |
