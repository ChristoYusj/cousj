# b16a-ops-health

The watchdog's status endpoint, `ops-health`, and its database snapshot `svc.ops_health` (B16a part 4, rebuilt on main).

## CHANGELOG

### Added

- B16a part 4: `ops-health`, the watchdog's status endpoint behind its header token, with `svc.ops_health` (the compose and `smoke.sh` wiring follows as part 4b).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                               |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16a | Cloud thread (Claude Sonnet): rebuilt part 4 (Opus lane code from `step/b16a-4-ops-health`) on main: tests first, `ops-health`, `svc.ops_health`; migration renumbered; compose and `smoke.sh` wiring split off as part 4b. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Recorded in full |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B16a | Decided by Claude (technical; 01 §14.5 note as built), B16a part 4 (`ops-health`): it answers 503 when `ok` is false, so a probe that reads only the status also sees a fault; the numbers come from `svc.ops_health(p_now)` (service role only, counts and times, no member data) and the function decides what is stale (a job with no success yet counts as stale); part 4b (a second pull request, split for the 600-line rule) makes `smoke.sh` check the reported commit and `checks.db` after each deploy, not `ok`, since a new database's jobs have not run yet; `backup_age_h`, `disk_used_pct` and `osrm` stay `null` until B17 and the routing functions land, and `idle_margin` is left out (Oracle only; the staging host is on Google Cloud, ADR 0017). | 01 §14.5; 03 §4  |

## steps-status

```yaml
steps:
  B16a:
    status: in-progress
    notes: 'part 1: the production compose (upstream self-host compose vendored at d65dacdb, our override with every image pinned), the Caddy edge with rate limits, the host scripts (deploy with rollback, preflight, smoke, host-audit, dns-update, gen-secrets), compose-guard and ADR 0017; part 4: ops-health and svc.ops_health (the watchdog probe reads it); the stack first boots on the real host at B16c; the config check staging rules to come'
```
