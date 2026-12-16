# b02a-lander-app

`/land` merges with the student's GitHub App (B02a, process).

## CHANGELOG

### Changed

- `/land` (B02a, process): the merge step uses a short-lived token of the student's GitHub App `cousj-lander`,
  minted only after every guard passes, so an enqueue starts the merge queue's checks; reads and refusal comments
  keep the job's token, now read-only on contents.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                          |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Wed 16 Dec 2026 | B02a | Cloud thread (Claude Opus): land.yml mints the lander App's token after the guards, for the merge step only, tests first; ADR 0001 row for the action. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recorded in full |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Wed 16 Dec 2026 | ci  | Decided by the student (the token) and Claude (the wiring). `/land` merges or enqueues with a GitHub App's installation token, since an enqueue with `GITHUB_TOKEN` starts no `merge_group` workflow (#281). The token is minted with `actions/create-github-app-token` (pinned by SHA) only after `tools/ci/land.ts` passed every guard, scoped to this repository with contents and pull requests write only, given to the merge step alone and revoked at the job's end; the job's own token drops to `contents: read`. | ADR 0001         |
