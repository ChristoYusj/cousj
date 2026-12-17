# b16b-deploy-staging

The deploy-staging workflow, preflight's line rule and ADR 0020 (B16b).

## CHANGELOG

### Added

- B16b: `deploy-staging` deploys `main`'s head to the staging host after every push to `main` (every landing is one)
  or on a manual dispatch, once the student turns `STAGING_DEPLOY` on; the host's `deploy.sh` checks, smoke-tests and
  rolls back, and the job log shows the smoke test's PASS lines.

### Changed

- B16b: `preflight.sh` refuses an environment file line that is not blank, a comment or `NAME=value`; `deploy.sh`
  fetches `main` from `christoyaz/cousj`.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                             |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16b | Cloud thread (Claude Sonnet): the lane's `deploy-staging` rebuilt on main without the landing dispatch; the repository name fixed in the guard and `deploy.sh`; ADR 0020. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Recorded in full |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B16b | Decided by Claude (technical; ADR 0020), carrying out the student's choice of Tue 15 Dec 2026 (automatic staging deploys until rc.1): `deploy-staging` runs on a push to `main` and on a manual dispatch, off until the repository variable `STAGING_DEPLOY` is `on`; it runs no repository code and holds one forced-command key in the `staging` environment, which allows the branch `main` only. The lane's `repository_dispatch` from `land.yml` is dropped: since #286 `land` only enqueues with the App's token and the merge queue's merge is a push to `main`, so a dispatch would deploy `main` before the pull request was in it and then again on the queue's push. `land.yml` is not changed. The guard and `deploy.sh` name `christoyaz/cousj` (the repository moved on 16 Dec 2026; a stale name would skip every run silently). The ADR is 0020, the lane's 0019 being taken by the live-location task. The first landing after B16c proves that the queue's push starts the run; the manual dispatch is the fallback. |                  |

## steps-status

```yaml
steps:
  B16b:
    status: done
    notes: 'deploy-staging.yml: after a push to main or a dispatch, off until STAGING_DEPLOY is on (B16c); no repository code on the runner, one forced-command key; preflight refuses a line that is not NAME=value; ADR 0020; staging-e2e comes with its first user (B23)'
```
