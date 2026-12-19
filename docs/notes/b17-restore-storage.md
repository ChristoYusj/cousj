# b17-restore-storage

B17: `restore.sh --storage` for the storage files and the roles of a snapshot (ADR 0021, items 7 and 8).

## CHANGELOG

### Added

- B17: `infra/scripts/restore.sh <snapshot> --storage` unpacks the storage files of a snapshot into a new folder beside the live one; with `--live` and a typed phrase it swaps the folder in and keeps the old one. The snapshot's roles file is copied aside, never applied. The runbook `docs/runbooks/backups.md` says how.

## AI-USAGE

| Date            | Step | What was done                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B17  | Cloud thread (Claude Sonnet): `restore.sh --storage`, its tests, the runbook and ADR addendum. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                          | Recorded in full |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B17 | Decided by Claude (technical): the roles of `globals.sql` are copied aside and never applied by a script, since their password hashes would replace the ones `.env` gives the roles; storage files are swapped by two renames in `data/`, with the old folder kept until removed. | ADR 0021         |
