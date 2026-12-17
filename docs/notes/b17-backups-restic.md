# b17-backups-restic

B17 part 1: encrypted staging backups with restic to Azure Blob (ADR 0021). Part 2 adds `restore.sh` and
`restore-drill.sh`; the watchdog (`uptime-probe`) and the error-tracking cleanup are other parts of B17.

Notes as built: not in this part: the restore script and drill (part 2), the replay of account deletions, `ops-health`'s read of
`backup_ok`, `preflight.sh`'s backup-age rule, the nightly timer inside the bootstrap script (the runbook has it), and any
call of `backup.sh --pre-deploy` from `deploy.sh`.

## CHANGELOG

### Added

- B17 (part 1): `infra/scripts/backup.sh` takes encrypted restic snapshots of the staging database and storage files to the student's Azure Blob storage (`docs/runbooks/backups.md`, ADR 0021). `RESTIC_REPOSITORY`, `RESTIC_PASSWORD`, `AZURE_ACCOUNT_NAME`, `AZURE_ACCOUNT_SAS` (a container SAS, preferred) and `AZURE_ACCOUNT_KEY` (fallback) join `infra/compose/.env.example`; `gen-secrets.sh` prints a restic password.

## AI-USAGE

| Date            | Step | What was done                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B17  | Cloud thread (Claude Sonnet): the restic backup script, ADR 0021, the backups runbook, tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recorded in full |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B17 | Decided by Claude (technical; the main thread's brief QB): restic 0.19.1 runs as a container pinned by digest (`restic/restic`, BSD-2-Clause, $0), its settings reach it through the process environment only, the credential is a container-scoped SAS (no Entra object; the account key is the fallback; no Google copy), `backup_ok` is written last (after restic, retention and the Sunday check), and the manifest holds row-count ranges taken before and after the dump. The Azure backend is not exercised in the cloud: the student's first backup is its proof. | ADR 0021         |

## steps-status

```yaml
steps:
  B17:
    status: in-progress
    notes: 'part 1 (backup.sh, restic) in review; open: restore.sh and restore-drill.sh (part 2), the uptime-probe watchdog, ops-health reads backup_ok'
```
