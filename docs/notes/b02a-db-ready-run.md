# b02a-db-ready-run

`pnpm db:ready` runs the regeneration and ends with a summary (B02a, process; part 3 of 3).

## CHANGELOG

### Added

- B02a: `pnpm db:ready` now finishes the job. After the renames it updates a note the branch added (every mention of the old migration name, its Source cell included; a note already on main is never touched), then, with the local stack up and the branch current with main, runs `db:reset`, `rls:gen`, `db:types`, the ERD and the private-helpers tests in order and stops at the first failure; otherwise it prints those commands. It lists the tracked files that still name an old migration name, and ends with what is left to commit, the generated files marked. It still never commits, pushes, merges or posts.

### Fixed

- B02a: `db:ready` no longer counts its own pull request when commits were made since the push and the branch has another name (a PR head that is in the branch's history is its own), and `gh` has a time limit (30 s a call, 120 s in all), after which it goes on with main's versions only.

## AI-USAGE

| Date            | Step | What was done                                                                             |
| --------------- | ---- | ----------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B02a | Cloud thread (Claude Sonnet): part 3 of `db:ready`, the run and the summary, tests first. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Source |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Thu 17 Dec 2026 | B02a | Decided by Claude (process, easy to undo): part 3 runs only the fixed commands of `GENERATED_STEPS` (no input is put into them), only on a branch that is current with `origin/main` and with `supabase status` answering; it never edits the hand-written plan count of the private-helpers tests, a wrong count shows as that test failing. A note is rewritten only when it is not on main. Stale names are searched after the regeneration, so a generated file is not listed for a name the commands already replaced. A PR head is the branch's own when it is in the branch's history (`merge-base --is-ancestor`, only for a 40-hex id); a force-pushed or amended branch is the one case left that counts its own PR, and the fix is `--no-gh` or pushing first. |        |
