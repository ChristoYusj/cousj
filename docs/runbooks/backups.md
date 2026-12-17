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
3. **The credential: a SAS token for that one container** (a storage account needs no Entra object for this). In the
   portal, open the container `cousj-backups`, then Settings, Shared access tokens. Signing method: **Account key**
   (not "User delegation key", which needs Entra). Permissions: Read, Add, Create, Write, Delete, List. Expiry: 1 March
   2027 or later (the competition ends 18 January 2027). Allowed protocols: HTTPS only. Click "Generate SAS token and
   URL" and copy the **Blob SAS token** (the first box, `sp=…&sig=…`, not the URL). It goes only into the host file
   (step 5) and the password manager, never into GitHub, chat or the repository. If the SAS cannot be made, use the
   storage account's key instead (Security + networking, Access keys, Show, copy `key1`) and name it
   `AZURE_ACCOUNT_KEY` in step 5. Rotating the account key later also kills a SAS signed with it: make a new SAS.
4. **The restic password.** If the host's file was made by `env-assemble.sh` (staging-host runbook, step 11), the
   file already holds a fresh `RESTIC_PASSWORD`: read it once with `sudo grep ^RESTIC_PASSWORD= /opt/cousj/.env` and
   put its value into the password manager now. (A later rotation by hand: `sudo infra/scripts/gen-secrets.sh` prints
   a fresh `RESTIC_PASSWORD=…` line; a new password needs a new repository.) **A lost password means every backup is
   unreadable**, so the password manager is the second copy.
5. **The typed names in `/opt/cousj/.env`** (root-only file; one line each, no quotes, no spaces; `env-assemble.sh`
   leaves them blank): `RESTIC_REPOSITORY=azure:cousj-backups:/staging`, `AZURE_ACCOUNT_NAME=<the account's name>` and
   `AZURE_ACCOUNT_SAS=<the SAS token>` (or `AZURE_ACCOUNT_KEY=<key1>` instead of the SAS; when both are set the SAS is
   used). The script refuses a missing or badly shaped one, naming the variable only.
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
   TimeoutStartSec=3h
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

   (When the deploy later installs units of the same names itself, this step is replaced, not repeated.) Check with `systemctl list-timers cousj-backup.timer`.

## Verification

- `sudo cat /opt/cousj/backups/backup_ok` shows last night's time. The file is written last: only after restic
  saved the snapshot, applied the retention and, on Sundays, checked a sample. A stale time therefore means a failed
  step. Look at it weekly until the `ops-health` check reads it. `journalctl -u cousj-backup --since yesterday` shows a
  failed run's reason, with no secret in it.
- Sundays, the job itself runs `restic check` on a 5 % sample.
- Retention is 7 daily and 4 weekly snapshots (about 28 days, inside the 30 days of design 01 §13.1); the job prunes them.

## When it fails

- **See why:** `journalctl -u cousj-backup --since yesterday`. Each message names what failed; none holds a secret.
- **"restic cannot open the repository":** a wrong password or SAS, an expired SAS, or no network. Also check the container name in `RESTIC_REPOSITORY` (`cousj-backups`). Fix the value in
  `/opt/cousj/.env` and run step 6 again.

## Rollback

- Stop backups: `sudo systemctl disable --now cousj-backup.timer`. Nothing else changes.
- Replace the credential: make a new SAS (step 3), put it in `/opt/cousj/.env`, run step 6. Then delete the old
  SAS's access policy or rotate the account key in Azure.
- Delete everything: delete the container in Azure. A new first backup then starts a fresh repository.
