# b02a-lander-carry-merge

`/land` checks a `merge of main` carry-over line with GitHub's compare API (B02a, process; part 2b of 3).

## CHANGELOG

### Fixed

- B02a: `/land` counts a critique of an older head through `carry-over: merge of main diff since <reviewed SHA>` (alone or joined with `comment-only` or `rename`) once the lander has checked the diff with GitHub's compare API: every merge commit in the range merges main (two parents, the second on main, the merged main commits on one line), every file main brought is in the range, and every file of the range is a file the branch never touched. A file both sides changed, a change of main's that the merge dropped (`git merge -s ours`), a hand fix, and a branch file that is main's again are refused and need their own critique. Migrations main brought are left out of the migration-order check of a joined `rename`. Main is read as the tip of the branch `main` (never the bare name, which a tag of that name would shadow).

## AI-USAGE

| Date            | Step | What was done                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B02a | Cloud thread (Claude Sonnet): `merge of main` in `verifyCarryOver` of `tools/ci/land.ts`, tests first, red. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Recorded in full |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B02a | Part 2b of the student's audit item 2. Claude chose the conservative rule for `merge of main`: a file both sides changed is refused (a clean merge of it cannot be told from a hand fix by file lists, and the first, overlap-accepting rule failed open in two reviews), so a clean merge of main over such a file needs a fresh critique; a patch-equality rule could lift that later if landings stall. The newest main commit any merge took is found by comparing the merged main commits, never by list order. |                  |
