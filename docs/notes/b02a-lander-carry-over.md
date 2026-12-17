# b02a-lander-carry-over

`/land` reads a Critique line by the head it reviewed (B02a, process; part 1 of 2).

## CHANGELOG

### Fixed

- B02a: `/land` took a Critique line as a record of the landed head when the head's SHA stood anywhere in it, so a critique of an older head passed with the landed head named in a carry-over sentence (#367). The first SHA of a Critique line is now the head it reviewed, and a Critique line on the landed head that tells of a carry-over no longer counts. A critique of an older head needs its own owner comment line `carry-over: <merge of main | rename | comment-only> diff since <reviewed SHA>`; the check of that diff with GitHub's compare API is part 2, so until it lands no carry-over counts and a changed head needs a new critique.

## AI-USAGE

| Date            | Step | What was done                                                                                                  |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B02a | Cloud thread (Claude Sonnet): `tools/ci/land.ts` reads the reviewed head and the carry-over line, tests first. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Recorded in full |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B02a | Student audit (17 Dec 2026, item 2): a carry-over covers only a merge of main, a 100%-similar migration rename, or a comment- or doc-only diff, and the lander must check it. Claude split the work in two pull requests (the 600-line rule counts tests): part 1 (this one) makes the reviewed head the first SHA of a Critique line, refuses a Critique line on the landed head that tells of a carry-over, and reads the carry-over line `carry-over: <comment-only, merge of main or rename, joined by +> diff since <40-hex SHA>`; a carry-over counts only with a check that passes, and no check exists yet, so none counts (fail closed: a changed head gets a new critique). Part 2 builds the check on GitHub's compare API. |                  |
