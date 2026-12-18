# b13c-push-test

The push-test workflow and the host's `push-test` request (B13c).

## CHANGELOG

### Added

- B13c: the `push-test` workflow (manual, `main` only, `staging` environment) asks the staging host for one test push
  to a fictitious Keycloak persona the phone is signed in as, with no login to the server; `deploy.sh` takes the
  request `push-test <persona> <run>` from a fixed list and queues one `request.created` event.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B13c | Cloud thread (Claude Sonnet): `push-test` sub-command in `deploy.sh`, `push-test.yml`, its tests and a runbook section; critique by Claude Opus. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B13c | Decided by Claude (technical), for the student's ask of 17 Dec to test push on staging with no server login: the staging key's forced command also accepts `push-test <persona> <run id>-<attempt>`. The persona list is fixed in `deploy.sh` (four fictitious students, by Keycloak `sub`); the host finds the member through `auth.identities`, refuses a persona with no sign-in or no push token, runs only on `APP_ENV=staging`, and sends fixed SQL (`private.emit('request.created', …)`) with the persona and the run as psql variables, never in the SQL text. The workflow is a manual dispatch on `main`, in the `staging` environment, off until `STAGING_DEPLOY` is `on`, and has its own concurrency group (a shared one would let a queued test push cancel a pending deploy; the host's lock already refuses a test push during a deploy). The inbox row of the persona gets one extra `request.created` row (a test row of a fictitious member). |                  |
