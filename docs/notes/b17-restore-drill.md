# b17-restore-drill

B17 part 2: `restore.sh` and `restore-drill.sh` (ADR 0021, items 5 to 7).

## CHANGELOG

### Added

- B17 (part 2): `infra/scripts/restore.sh` restores a snapshot into a scratch database (`--live` replaces the live database after a typed phrase and a dump of it); `infra/scripts/restore-drill.sh` restores the latest snapshot, checks migrations and row-count ranges against the manifest, and drops the scratch database whatever happens. The runbook `docs/runbooks/backups.md` has the drill step and a "Restoring" section.

## AI-USAGE

| Date            | Step | What was done                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B17  | Cloud thread (Claude Sonnet): the restore and drill scripts rebuilt on the merged part 1, tests, runbook. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                              | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B17 | Decided by Claude (technical): restores go into a scratch database of the running stack, not a second compose project (the host has no room for one); design 01 §13.2 carries the dated note. `--live` needs a typed phrase, saves the live database first, and drops it with `DROP DATABASE postgres WITH (FORCE)` from `template1`. | ADR 0021         |
