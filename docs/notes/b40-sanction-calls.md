# b40-sanction-calls

B40, console: the five typed sanction calls (06 §9.3, §10). The sanctions page that uses them follows.

## CHANGELOG

### Added

- B40 (06 §9.3, console): the typed calls the sanctions page needs, in `@cousj/api-client` with their parsers in
  `@cousj/schemas`: member search, member read, sanction preview, warn or suspend, and lift. Each answer is parsed; a
  malformed one is the `unknown` error, and a key the page does not name (an e-mail, a staff role) is dropped.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): the console's sanction calls and their parsers, tests first (part 1 of 3). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                         | Source                                       |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical, easy to undo). The console's sanction work is three parts, each under 600 hand-written lines: the calls (this one), the page that finds a member and previews a step, and the page's warn, suspend and lift. The ban is a later part: the calls offer `warn`, `suspend_7d` and `suspend_30d` only. | `packages/api-client/src/admin-sanctions.ts` |
