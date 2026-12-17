# b39-block-screens

B39 part 3a: the report and block screens, props-fed (M62, M62b, M63, M63b). They are already on `main` (with the
B35 import, #282) and tested; this note records them.

## CHANGELOG

### Added

- B39 (part 3a, screens, 05 M62, M62b, M63, M63b): `features/safety` holds the report sheet (two steps: the seven
  category rows, then an optional note and "Also block <name>"), My reports (status only: Received, Under review,
  Closed), the block sheet (names the shared trips that will be cancelled, no penalty) and Blocked members (full
  name, "Unblock <name>"). The screens take their data as props; typed calls, routes and the sheet host come next.

## AI-USAGE

| Date            | Step | What was done                                                                                                                      |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B39  | Lane L16 (Claude Sonnet): the four props-fed safety screens, tests first, with review by Opus.                                     |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): checked the screens against `main` (safety suites and AppButton, 83 tests pass) and wrote this note. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                        | Recorded in full                         |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Tue 15 Dec 2026 | B39 | Decided by Claude (B39 part 3a): "Didn't respect the charter" is filed as `other`, since 02 has no `charter` value and `discrimination` would record, under legal hold, an allegation the member never made; My reports shows "Other" for it until a `charter` value exists. Block is disabled until the shared trips are read. | `features/safety/categories.ts` (header) |

## steps-status

```yaml
steps:
  B39:
    notes: 'parts 1 (block_user) and 2 (reports) merged; part 3a merged: the report, My reports, block and Blocked members screens, props-fed; open: typed calls, routes and the sheet host, the `charter` category, the chat menu Report'
```
