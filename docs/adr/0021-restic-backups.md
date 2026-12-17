# ADR 0021: encrypted staging backups with restic, to Azure Blob (B17)

- **Status:** accepted, Thu 17 Dec 2026 (Claude, technical; the destination is the student's own Azure for Students
  storage, which CLAUDE.md allows as the one off-site copy, decisions log of Tue 15 Dec 2026)
- **Step:** B17 part 1: `backup.sh`. Part 2 (its own pull request): `restore.sh` and `restore-drill.sh`. The watchdog
  (`uptime-probe`) and the error-tracking cleanup are other pull requests of B17. **Design:** 01 §3, §13.1 to §13.3, AR-3; 08 §23

## Decision

1. **restic 0.19.1, as a container pinned by digest.** `infra/compose/images.lock` pins the multi-architecture index
   (`restic/restic:0.19.1@sha256:1366…`, linux/amd64 and linux/arm64 both present, read from the registry on
   17 Dec 2026), so the same pin serves the Google Cloud host and a later Oracle ARM host. The host installs nothing:
   the scripts `docker run` it, read-only, with every capability dropped (`--cap-drop ALL`; `DAC_READ_SEARCH` to read
   the storage files, and `CHOWN`, `FOWNER` and `DAC_OVERRIDE` only for a restore), `no-new-privileges`, and a fixed
   `--hostname` so every snapshot belongs to one group.

   | Dependency                                                             | Version | Used for                                              | Licence             | Cost                                                                                                                                              |
   | ---------------------------------------------------------------------- | ------- | ----------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
   | restic (container, no code in our bundles)                             | 0.19.1  | client-side AES-256 encrypted, deduplicated snapshots | BSD-2-Clause        | $0                                                                                                                                                |
   | Azure Blob Storage, cool LRS (the student's Azure for Students credit) | n/a     | the off-site repository `cousj-backups`               | proprietary service | under US$0.05 a month for the expected 5 GB (US$0.01 per GB, design 01 §13.1); no card, a used-up credit disables the account and is never billed |

2. **The credential is a container-scoped SAS, and no Entra object exists.** The student's Azure for Students
   subscription sits in USJ's tenant, so only a storage account is used (storage only; CLAUDE.md exception 2, hard
   limits). `AZURE_ACCOUNT_SAS` (a SAS for the one container `cousj-backups`, signed with the account key, expiry
   after 18 Jan 2027) is preferred; `AZURE_ACCOUNT_KEY` is the fallback. When both are set the script hands restic
   only the SAS, because restic would otherwise take the key first (restic 0.19.1, `azure.go`). No service
   principal, app registration or OIDC link is made or needed. There is no Google bucket copy: Azure is already off
   the Google host, and the trial ends 28 Feb 2027 (the coordinator's brief, 17 Dec 2026).
   `RESTIC_REPOSITORY`, `RESTIC_PASSWORD`, `AZURE_ACCOUNT_NAME` and the credential are read from `/opt/cousj/.env` with
   `env_get`, checked for shape (messages name the variable, never a value), and given to the container as
   `-e NAME` with no value, so none is on a command line or in a script log. The Docker daemon holds them in the
   container's environment while it runs (`docker inspect` as root shows them): root can read the file anyway.
3. **What a backup holds.** `pg_dump -Fc --create` of the `postgres` database, `pg_dumpall --globals-only` (roles; their
   password hashes make the repository's encryption the only thing between a reader and them), a manifest, and
   `data/storage`. The manifest holds the migration count and newest version, and for each of our tables, Auth's and
   Storage's the lowest and highest row count seen while the dump ran (counts are taken before and after it, since a
   dump is not instantaneous). `backup_ok` is written only after restic succeeded.
4. **Retention** is 7 daily, 4 weekly and 3 monthly (01 §13.1), then `--prune`; on Sundays, `restic check
--read-data-subset=5%`. `--pre-deploy` tags a snapshot and skips both; `deploy.sh` does not call it yet (its own
   dump before a deploy stays).
5. **Not in this part:** part 2, `restore.sh` (scratch-database restore; `--live` only with a typed phrase) and
   `restore-drill.sh`, which also amends this ADR and 01 §13.2; the nightly timer is a runbook step (`docs/runbooks/backups.md`) until the host bootstrap
   script lands; `ops-health`'s read of `backup_ok` and `preflight.sh`'s backup-age rule (01 §5.4.4) arrive with their
   own pull requests; the replay of account deletions after a restore (01 §13.1) is a runbook step until the domain
   routine exists.

## Verified, and not

Run on 17 Dec 2026 in the cloud VM, with the pinned restic image and the pinned `supabase/postgres:17.12.0.002` image,
through a throwaway `docker` wrapper that sent the Compose calls to a lone Postgres container and pointed restic at a
local repository (the scripts were not changed): `backup.sh` end to end (dump, manifest, snapshot, retention,
`restic check`). That run was before the SAS, the exit-10 check and the join fix of this version, which the stub tests
cover.
**Not run:** the Azure backend itself (no Azure access in the cloud; the first run is the student's, runbook step 6),
the real stack's objects, and the timer on the host. Nothing here is claimed for the host before the student's first
backup passes.

## Consequences

- One new container image (restic, BSD-2-Clause) and five names in `infra/compose/.env.example`.
- A lost `RESTIC_PASSWORD` means unreadable backups: the runbook has two copies, the password manager and the host file.
- Row counts in the manifest are a range, not a point, since the dump is not instantaneous (the drill of part 2 reads them).
