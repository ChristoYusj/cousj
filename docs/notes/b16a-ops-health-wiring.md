# b16a-ops-health-wiring

Wires `ops-health` into the staging host (B16a part 4b).

## CHANGELOG

### Added

- B16a part 4b: the functions container gets `APP_ENV` and `COUSJ_RELEASE`, so `ops-health` reports the environment and the commit that runs; `smoke.sh` checks after each deploy that `ops-health` refuses a call without its token and, with it, reports this release and a database that answers.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                        |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B16a | Cloud thread (Claude Sonnet): part 4b, re-applied the saved wiring patch on main: tests first, compose environment, release name in the host scripts, `smoke.sh`'s ops-health check. |
