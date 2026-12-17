# b02a-land-two-writers

`/land` asks a clean critique for every writer an Author line names (B02a, process).

## CHANGELOG

### Changed

- B02a: `/land` reads every model an Author line names as a writer, and needs a clean critique on the head by Opus or Sonnet for each writer, from a model other than that writer. "Author: Sonnet draft, rebuilt by Opus" now needs a clean Sonnet critique and a clean Opus critique. A Haiku author named with another model stays refused. The refusal names the writer whose critique is missing.

## AI-USAGE

| Date            | Step | What was done                                                                                        |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B02a | Cloud thread (Claude Sonnet): `tools/ci/land.ts` counts every named writer, tests first (red/green). |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Recorded in full |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B02a | Student rule (17 Dec 2026, 02:22 UTC): when a thread rebuilds another model's work, the rebuilder's commits get a critique by a different model. Claude built it in `land.ts` as "each writer needs a clean critique by a critic other than that writer", not "a critic different from every writer": with only two critics (Opus, Sonnet) the second wording would refuse every rebuild. A one-model Author line is unchanged. Several models count as a rebuild only inside one Author line; separate Author lines that name different models, and an Author line that names Haiku with another model, stay refused as before. Any model named on an Author line is a writer ("landed by a Sonnet thread" counts), and a Haiku Critique line covers no writer. |                  |
