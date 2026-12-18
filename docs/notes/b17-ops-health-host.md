# b17-ops-health-host

B17: `ops-health` reads the backup age and the disk use, and probes OSRM (design 01 §14.5).

## CHANGELOG

### Added

- B17: `ops-health` now reports `backup_age_h`, `disk_used_pct` and `osrm` instead of `null`. `backup.sh` leaves `backup_ok` and `disk` in `$COUSJ_DATA_DIR/status`, which the functions container mounts read-only; a backup older than 26 hours, a disk above 80 %, or an OSRM that does not answer turns `ok` false (the new booleans `backup_fresh` and `disk_ok` let the watchdog's alert name the check). `docs/runbooks/backups.md` and the DG monitoring chapter say how to read it.

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B17  | Cloud thread (Claude Sonnet): `ops-health` reads the backup job's status files and probes OSRM; tests and docs. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Recorded in full |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B17 | Decided by Claude (technical; the coordinator's brief, 18 Dec): the host's two facts reach the function as two small files in `$COUSJ_DATA_DIR/status` (mounted read-only; the backups folder, which holds database dumps, is never mounted into a function), written by `backup.sh` (`disk` at the start of every run and again at the end, so a backup that dies on a full disk still reports it; `backup_ok` last, a copy of the one in `backups/`). With the folder set, a missing, unreadable or old file is not fresh and turns `ok` false (a new host is red until its first backup); with no folder (local, CI) the checks are null. `osrm` is a liveness probe (one short route between two fixed points, plausible length), null until `OSRM_URL` is set; the golden routes stay in CI. No new dependency, no new environment name in the host file. | design 01 §14.5  |
