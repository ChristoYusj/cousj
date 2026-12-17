# Runbook: encrypted backups of staging (B17)

- **Purpose:** every night, the staging database and storage files go, encrypted, to the student's Azure for Students
  storage. (The restore script and the restore drill follow in the next pull request, which adds their steps here.)
- **Trigger:** once after the first deploy (B16c).
- **Who:** the student. Claude never signs in to Azure or the host, and never sees a value (CLAUDE.md hard limits).
- **Sources:** design 01 §13.1 to §13.3, AR-3; ADR 0021; `infra/scripts/backup.sh`.
- **Needs first:** the staging host with a running stack (`docs/runbooks/staging-host.md`, then one successful
  deploy): the scripts dump the database through the `db` container.

## Steps

1. **A storage account, in the Azure for Students subscription.** In the Azure portal: Storage accounts, Create.
   Resource group: a new one called `cousj-backups-rg`. Name: 3 to 24 lower-case letters or digits, unique across
   Azure (for example `cousjbackups` and four digits). Region: a European one. Performance Standard, redundancy
   locally-redundant (LRS). On the Advanced tab choose the **Cool** access tier and turn **off** "Allow enabling
   anonymous access on individual containers". Create it. Nothing else is needed: no card, no billing change.
2. **A private container.** In the account: Data storage, Containers, New container, name `cousj-backups`, access
   level Private.
3. **The access key.** In the account: Security + networking, Access keys, Show, copy `key1` (the long base64
   text). It goes only into the host file (step 5) and the password manager. Never into GitHub, chat or a file in the
   repository.
4. **The restic password.** On the host, in a terminal: `sudo /opt/cousj/current/infra/scripts/gen-secrets.sh`
   prints a line `RESTIC_PASSWORD=…` among the others. Put that line's value into the password manager now. **A
   lost password means every backup is unreadable**, so the password manager is the second copy.
5. **The four names in `/opt/cousj/.env`** (root-only file; one line each, no quotes, no spaces):
   `RESTIC_REPOSITORY=azure:cousj-backups:/staging`, `RESTIC_PASSWORD=<the password>`,
   `AZURE_ACCOUNT_NAME=<the account's name>` and `AZURE_ACCOUNT_KEY=<key1>`. The scripts refuse a missing or
   badly shaped one, naming the variable only.
6. **The first backup.** `sudo /opt/cousj/current/infra/scripts/backup.sh`. It ends with `backup: done`; before that it
   prints `snapshot <id> saved`. In the Azure portal the container now holds `config`, `data`, `index`, `keys` and
   `snapshots` under `staging`. (The first run creates the repository; a later run only adds a snapshot.)
7. **The nightly timer.** As root, create two files and start the timer (00:30 UTC is 02:30 in Beirut in winter):

   ```
   sudo tee /etc/systemd/system/cousj-backup.service >/dev/null <<'UNIT'
   [Unit]
   Description=CoUSJ nightly encrypted backup
   Requires=docker.service
   After=docker.service

   [Service]
   Type=oneshot
   ExecStart=/opt/cousj/current/infra/scripts/backup.sh
   Nice=10
   UNIT
   sudo tee /etc/systemd/system/cousj-backup.timer >/dev/null <<'UNIT'
   [Unit]
   Description=CoUSJ nightly backup

   [Timer]
   OnCalendar=*-*-* 00:30:00 UTC
   Persistent=true

   [Install]
   WantedBy=timers.target
   UNIT
   sudo systemctl daemon-reload && sudo systemctl enable --now cousj-backup.timer
   ```

   (Until the bootstrap script installs these itself.) Check with `systemctl list-timers cousj-backup.timer`.

## Verification

- `cat /opt/cousj/backups/backup_ok` shows last night's time (the file is written only after restic succeeded).
  Look at it weekly until the `ops-health` check reads it. `journalctl -u cousj-backup --since yesterday` shows a
  failed run's reason, with no secret in it.
- Sundays, the job itself runs `restic check` on a 5 % sample.
- Retention is 7 daily, 4 weekly and 3 monthly snapshots; the job prunes them.

## Rollback

- Stop backups: `sudo systemctl disable --now cousj-backup.timer`. Nothing else changes.
- Rotate the storage key: in Azure, Access keys, Rotate key1, put the new value in `/opt/cousj/.env`, run step 6.
- Delete everything: delete the container in Azure. A new first backup then starts a fresh repository.
