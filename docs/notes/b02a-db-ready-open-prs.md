# b02a-db-ready-open-prs

`pnpm db:ready` also stays above the other open pull requests' migrations (B02a, process; part 2 of 3).

## CHANGELOG

### Added

- B02a: `pnpm db:ready` reads the migration versions the other open pull requests add, with read-only `gh api` calls, and renames the branch's migrations above main's newest and all of those, so two open PRs no longer pick the same version. Without `gh` (or with `--no-gh`) it says so and goes on with main's versions only. A pull request from a fork, a version that is not a real timestamp and a version more than a year past main are ignored, and it says how many.

## AI-USAGE

| Date            | Step | What was done                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B02a | Cloud thread (Claude Sonnet): part 2 of `db:ready`, the open PRs' versions, tests first. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |     |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| Thu 17 Dec 2026 | B02a | Decided by Claude (process, easy to undo): the open PRs' versions are read with `gh api` GET calls only (the open pull request list and each one's changed files, up to 10 pages of 100 pull requests and 5 pages of 100 files each; a pull request with more files says so). This branch's own PR is skipped by its branch name or its head commit (a detached HEAD, or a branch pushed under another name). A fork's pull request is ignored because anyone can open one on a public repository and plant a far-future version; a version that is not a real timestamp, or is more than a year past main's newest, is dropped for the same reason. The list is optional: no `gh` or no GitHub remote means main's versions only, said in the output, and `--no-gh` skips it. Part 3 (running the commands and the summary) is still to come. |     |
