# b17-uptime-probe

B17 part 2: the watchdog workflow `uptime-probe` (01 §14.4), its script `tools/ci/uptime-probe.ts` and the student's runbook.

Notes as built: the design's REST, Realtime, tiles, console, www and `ops-health` monitors are all built but switched on by the variable `STAGING_PROBES`, since most of those services do not exist on staging yet and a monitor for a missing service would turn the watchdog red from the first run (the unknown-name check makes a typo fail the run). Always on: `GET https://api.<d>/healthz` (it covers Caddy, Envoy and Auth, which is the design's two API-gateway rows) and the identity provider's discovery document. The certificate check runs in every run on every probed host, not only in the first of the day (one TLS connection each, about a second). `ops-health` itself is not on `main` yet (`supabase/functions` has no `ops-health`): its probe and the `idle_margin` read are built to the 01 §14.5 contract and wait for that function.

## CHANGELOG

### Added

- B17 (part 2): the `uptime-probe` watchdog: a GitHub Actions run every two hours that probes the staging hosts' health, reads each certificate's end date (fail under 14 days) and, once switched on, `ops-health`; a failed run is the alert. It is skipped while `STAGING_DEPLOY` is not `on`. The student's steps are in `docs/runbooks/uptime-probe.md`.

## AI-USAGE

| Date            | Step | What was done                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B17  | Cloud thread (Claude Sonnet): `uptime-probe.yml`, `tools/ci/uptime-probe.ts` with tests, and its runbook. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Thu 17 Dec 2026 | B17 | Decided by Claude (the coordinator's brief, 17 Dec): `uptime-probe` runs in its own GitHub environment `staging-probe`, which holds only the secret `OPS_HEALTH_TOKEN` and the variables `STAGING_PUBLIC_DOMAIN`, `STAGING_PROBES` and `STAGING_PUBLISHABLE_KEY`, with deployment branches `main` only. Design 09 §5.1 and §5.12 had put the token in `staging-e2e`, which also holds the reset SSH key and the ZAP key; a probe that runs every two hours and reads nothing else should not reach them. 09 is amended in this change. The monitors live in `tools/ci/uptime-probe.ts` (tested), so no run line holds an expression or a secret. | design 09 §5.1   |
