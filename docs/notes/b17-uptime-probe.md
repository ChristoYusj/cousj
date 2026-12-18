# b17-uptime-probe

B17 part 2: the watchdog workflow `uptime-probe` (01 §14.4), its script `tools/ci/uptime-probe.ts` and the student's runbook.

Notes as built: the design's `tiles`, `www`, console and `ops-health` monitors are built but switched on by the variable `STAGING_PROBES`, since most of those services do not exist on staging yet and a monitor for a missing service would turn the watchdog red from the first run (an unknown name fails the run, so a typo cannot switch one off). Always on: `GET https://api.<d>/healthz` (it covers Caddy, Envoy and Auth, which is the design's two API-gateway rows) and the identity provider's discovery document. The certificate check runs in every run on every probed host, not only the first of the day (one TLS connection each). The idle watch of 01 §5.4.6 is the probe name `idle-margin` (option (a) only): when it is named, the first run of the day and any manual run fail unless `checks.idle_margin.ok` is true, so a margin that ops-health stops reporting is a failure, not a pass. The schedule is the option (a) one (`0 */2 * * *`); on option (b) the cron line changes (runbook). `ops-health` itself is not on `main` yet (`supabase/functions` has no `ops-health`): its probe and the `idle_margin` read are built to the 01 §14.5 contract and wait for that function. Owed, a small follow-up PR: the design's REST monitor (`/rest/v1/` with the publishable key) and the Realtime WebSocket monitor, left out of this one to keep it smaller (the PR is still about 790 lines, 696 of them code and tests, over the 600-line rule: its size is accepted or split by the PC manager, see the PR); until then PostgREST and Realtime stopping is seen only through `ops-health`, once it exists.

## CHANGELOG

### Added

- B17 (part 2): the `uptime-probe` watchdog: a GitHub Actions run every two hours that probes the staging hosts' health, reads each certificate's end date (fail under 14 days) and, once switched on, `ops-health`; a failed run is the alert. It is skipped while `STAGING_DEPLOY` is not `on`. The student's steps are in `docs/runbooks/uptime-probe.md`.

## AI-USAGE

| Date            | Step | What was done                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B17  | Cloud thread (Claude Sonnet): `uptime-probe.yml`, `tools/ci/uptime-probe.ts` with tests, and its runbook. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Thu 17 Dec 2026 | B17 | Decided by Claude (the coordinator's brief, 17 Dec): `uptime-probe` runs in its own GitHub environment `staging-probe`, which holds only the secret `OPS_HEALTH_TOKEN` and the variables `STAGING_PUBLIC_DOMAIN`, `STAGING_PROBES`, with deployment branches `main` only. Design 09 §5.1 and §5.12 had put the token in `staging-e2e`, which also holds the reset SSH key and the ZAP key; a probe that runs every two hours and reads nothing else should not reach them. 09 is amended in this change. The monitors live in `tools/ci/uptime-probe.ts` (tested), so no run line holds an expression or a secret. | design 09 §5.1   |
