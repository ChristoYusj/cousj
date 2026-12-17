# b02a-lander-haiku-author

The lander accepts a Haiku author for mechanical work (B02a, process).

## CHANGELOG

### Changed

- B02a: `/land` reads `Author: Haiku` as well as Opus and Sonnet. The critic must still be Opus or Sonnet and another model than the author, so a Haiku critique never counts.

## AI-USAGE

| Date            | Step | What was done                                                                                     |
| --------------- | ---- | ------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B02a | Cloud thread (Claude Sonnet): `tools/ci/land.ts` accepts a Haiku author, tests first (red/green). |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                          | Recorded in full |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B02a | Decided by the student (17 Dec 2026, window 4): Haiku may write mechanical work (notes folds, docs notes, test-only additions). Claude implemented it in `land.ts`: the Author line may name Haiku; a critique counts only from Opus or Sonnet and only from a model other than the author. No other guard of the lander changed. |                  |
