# Runbook: set up the staging host (B16a, B16c)

- **Purpose:** turn the bare Ubuntu 24.04 VM of ADR 0017 into the staging host, ready for the first deploy.
- **The host:** the Google Cloud free-trial VM `cousj-staging` (zone `europe-west1-b`, `e2-standard-2`: x86_64,
  2 vCPU and 8 GB, 50 GB disk, Ubuntu 24.04). Its firewall opens inbound 22, 80 and 443 only. It answers at
  `cousj-staging.duckdns.org` (DuckDNS). The trial is free until Sun 28 Feb 2027; do not upgrade it or add billing.
  Staging does not use an Azure or Oracle host.
- **Trigger:** once, before B16c's first deploy; again after a rebuild or a move to another host.
- **Who:** the student, signed in to the VM as the administrator. Claude never signs in to the host, never
  sees a value and never runs these steps (01 §6.4; CLAUDE.md hard rules).
- **Sign-in:** staging signs in through Keycloak (`AUTH_PROVIDER=keycloak`). It has no Microsoft (Entra) test
  directory, no app registration and no test users; the Azure for Students subscription holds backup storage only
  (ADR 0017; the 17 Dec 2026 correction in the decisions log).
- **Sources:** design 01 §5.4.1 to §5.4.5, §6.3, §6.4, §7.1; ADR 0017; `docs/notes/correction-staging-host.md`.

## Steps

1. **Confirm the host.** The student confirms `cousj-staging` (the Google VM) as the host on Fri 18 Dec 2026.
   Check it is running and note its external IP.
2. **Open the VM's shell.** Google Cloud console, Compute Engine, VM instances, `cousj-staging`, then the "SSH"
   button (a browser window; no key needed for this step).
3. **Get the code.** `git clone https://github.com/christoyaz/cousj.git ~/cousj && cd ~/cousj` (the `main` branch).
4. **Make the deploy key on the student's PC.** `ssh-keygen -t ed25519 -f cousj-deploy -C cousj-deploy` (no
   passphrase). Upload only the public file, `cousj-deploy.pub`, with the SSH window's "Upload file" button.
   The private file goes into GitHub later (step 8 of the student's list) and is then deleted from the PC.
5. **Packages.** `sudo apt-get update && sudo apt-get install -y ca-certificates curl git python3 postgresql-client
fail2ban chrony unattended-upgrades`, then Docker Engine and the Compose plugin from Docker's own apt
   repository (docs.docker.com, "Install Docker Engine on Ubuntu"). `docker compose version` must be 2.24.4 or
   later (`include:` with a list of paths, the `!override` and `!reset` tags); `deploy.sh` refuses an older one
   (that floor is UNVERIFIED).
6. **Users.** One administrator account (`admin`, in the `sudo` group) and one deploy account:
   `sudo adduser --disabled-password --gecos '' deploy`. `deploy` joins no group: not `sudo`, not `docker`.
   If there is no `admin` account yet: `sudo adduser --disabled-password --gecos '' admin && sudo usermod -aG sudo admin`,
   then give it your SSH key, so that step 7 does not lock you out (step 7 allows only `deploy` and `admin`).
7. **SSH** (`/etc/ssh/sshd_config.d/10-cousj.conf`): `PasswordAuthentication no`,
   `KbdInteractiveAuthentication no`, `PermitRootLogin no`, `AllowUsers deploy admin`; then
   `sudo systemctl reload ssh`. Keep the browser window open until a new sign-in works.
8. **The layout.** `sudo mkdir -p /opt/cousj/bin /opt/cousj/data /opt/cousj/releases` (01 §5.4.2), then, once,
   copy the host scripts of a commit that has `infra/scripts/lib/host-install.sh`, root-owned and read-only for
   others:
   `sudo cp -r infra/scripts/deploy.sh infra/scripts/dns-update.sh infra/scripts/lib /opt/cousj/bin/ && sudo chown -R root:root /opt/cousj/bin && sudo chmod -R go-w /opt/cousj/bin`.
   This first copy is the last one made by hand: from the first deploy on, `deploy.sh` replaces it (step 13).
9. **The deploy key on the host.** The public part of the deploy key goes on one line of
   `/home/deploy/.ssh/authorized_keys` (owned by `deploy`, mode 0600):
   `command="sudo -n /opt/cousj/bin/deploy.sh \"$SSH_ORIGINAL_COMMAND\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 <public key>`
   and one sudoers file, `sudo visudo -f /etc/sudoers.d/cousj-deploy`:
   `deploy ALL=(root) NOPASSWD: /opt/cousj/bin/deploy.sh`. The private part goes only into GitHub (step 8 of
   the student's list), then is deleted from the PC.
10. **The DuckDNS name.** The student makes a new DuckDNS token (the old one was shown once) and points
    `cousj-staging` at the VM's external IP on duckdns.org.
11. **The values.** First `sudo mount -o remount,hidepid=2 /proc` (skip it if the bootstrap script already did):
    while upstream's key scripts run (a few seconds) a secret is on their command line, and this hides other users'
    processes from `/proc` until the next reboot (the VM has one administrator, so it is a second line only; ADR
    0022). Then, from a checkout of the commit, run `sudo infra/scripts/env-assemble.sh` once. It writes
    `/opt/cousj/.env` (root-owned, mode 0600) with every name of `infra/compose/.env.example`: the plain staging
    values of `infra/compose/staging.plain.env`, fresh random secrets, and the Supabase key set (upstream's
    `utils/generate-keys.sh` and `utils/add-new-auth-keys.sh`, run in a scratch folder with the pinned node image and
    no network, then deleted). It prints no value, only
    `filled N names; type these 7 by hand: DUCKDNS_TOKEN EXPO_ACCESS_TOKEN ACME_EMAIL RESTIC_REPOSITORY
AZURE_ACCOUNT_NAME AZURE_ACCOUNT_SAS AZURE_ACCOUNT_KEY`. It refuses to overwrite an existing file (`--force` keeps the old one beside the
    new one; new secrets would lock a running database out).
    - Then `sudo nano /opt/cousj/.env` and type the blank names: `DUCKDNS_TOKEN` (the new token of step 10),
      `EXPO_ACCESS_TOKEN` (the push-send token from Expo), `ACME_EMAIL` (the project account address) and the four
      backup names (`docs/runbooks/backups.md`): `RESTIC_REPOSITORY` (`azure:cousj-backups:/staging`),
      `AZURE_ACCOUNT_NAME`, and one of `AZURE_ACCOUNT_SAS` (a container SAS, preferred) or `AZURE_ACCOUNT_KEY`
      (the fallback; leave the other one blank). `RESTIC_PASSWORD` is already filled: copy it to the password
      manager. No Azure sign-in value is set, and no Google key file is needed for the VM itself.
    - One value per line; a value with spaces goes in single quotes, no comment after a value, no backslash (the
      script already quotes `JWT_KEYS`, `JWT_JWKS` and every plain value that needs it; `preflight.sh` refuses any
      other shape and says which line).
    - Copy every value of the file into the password manager now: nothing else keeps them.
    - `sudo infra/scripts/preflight.sh` must print `preflight: OK` before step 12. To change a plain value later,
      change `infra/compose/staging.plain.env` in a pull request and edit the host's file by hand to match.
12. **The name.** From a checkout of the commit, `sudo infra/scripts/dns-update.sh` once the token is in the file,
    and again whenever the VM's address changes.
13. **The host keeps its own scripts current.** After a release's smoke test passes, `deploy.sh` copies the release's
    host scripts (`deploy.sh`, `lib/`, `dns-update.sh`, `backup.sh`, `restore.sh`, `restore-drill.sh`,
    `demo-reset.sh`, and nothing else) into a new folder `/opt/cousj/bin-releases/<sha>` and makes `/opt/cousj/bin` a
    link to it with one rename; the folder you copied in step 8 is kept as `bin-releases/initial`, and the five
    newest folders stay for a rollback. It also installs the systemd units of `infra/systemd` (a `.service` and
    its `.timer`: `cousj-dns-update` every 5 minutes, `cousj-backup` at 00:30 UTC (02:30 in Beirut in winter, 03:30 in summer), `cousj-restore-drill` monthly) into `/etc/systemd/system`,
    reloads systemd and enables the timers; a unit is installed only once its script exists in the release. A
    file outside those lists, a link, a script with a syntax error or a service without its timer refuses the
    deploy before anything changes; a failure after the swap puts the previous scripts and units back, with the
    release. A new copy runs from the _next_ deploy, and the installed copy decides what a release may carry: a new
    script, lib file or unit name goes into the lists of `lib/host-install.sh` in one commit, and the file itself in
    a later one. A commit from before this change (no `lib/host-install.sh`) can no longer be deployed. If a bad
    `deploy.sh` ever blocks every deploy, run `sudo rm /opt/cousj/bin` (it is only a link) and repeat step 8 from a
    good commit.
14. **The console is built on the host, by the deploy.** The host has no Node, so after its preflight and before it
    touches the database or the stack, `deploy.sh` copies the release to `/opt/cousj/console-build` and builds the
    console in two `docker run` containers of the node image pinned in the release's `infra/compose/images.lock`
    (ADR 0023): an install (network, the package store `/opt/cousj/cache/pnpm-store`, no dependency script) and a
    build (no network, no store). Each has no host value and no Docker socket, drops every capability, has a
    read-only root, 2.5 GB of memory and swap, Node's heap capped at 1.5 GB and 20 minutes at most; the deploy is
    refused before anything changes when `MemAvailable` is under 2.5 GB, and a container left by a timeout is removed
    by name. Nothing is uploaded: the deploy key carries a commit name only. The result (a plain folder tree with an
    `index.html`, no link, no setuid bit) waits in `/opt/cousj/console-incoming` and goes live after the smoke test:
    the contents of `/opt/cousj/data/console` (the folder Caddy mounts, never renamed) are saved in
    `/opt/cousj/console-previous`, then replaced. A failed build refuses the deploy with nothing changed; a failed
    copy, or a failure after it, puts the saved contents back and rolls the release back. `ssh deploy@<host>
console-rollback` swaps the live and previous console (again to go forward). The host's `config.js` is kept over
    the build's stub. A crash between the two renames that end an install can lose the rollback copy (the live
    console is fine); a failed install that could not restore the old console leaves it in
    `/opt/cousj/console-previous.new` for a hand copy, to be done before any further deploy or `console-rollback`.
    The host needs `registry-1.docker.io` (the node image, once) and `registry.npmjs.org` (the packages, by the
    lockfile's hashes) and some 1 GB of disk for the store and the build. The first deploy after a change to this step
    runs the previous `deploy.sh` (step 13); the console is built from the deploy after it.

## Verification

- `sudo infra/scripts/preflight.sh` (from a checkout of the commit) prints `preflight: OK`, or the names of
  the variables to fix, never a value.
- After the first deploy (B16c): `sudo infra/scripts/host-audit.sh` prints `host-audit: OK`, and the deploy
  run's `smoke.sh` lines all read PASS.
- After the first deploy of a commit with `infra/scripts/lib/host-install.sh`: `ls -l /opt/cousj/bin` shows a link
  into `bin-releases/`, and `systemctl list-timers 'cousj-*'` lists the DNS timer (the backup and drill timers once
  their scripts exist).

## Rollback

Nothing here changes data. A wrong value: fix the file and deploy the same commit again. A lost or leaked key:
remove its `authorized_keys` line, make a new pair (step 4) and replace the GitHub secret. The trial VM can be
stopped and its data kept; do not delete it without the student's yes.
