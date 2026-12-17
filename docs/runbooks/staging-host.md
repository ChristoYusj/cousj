# Runbook: set up the staging host (B16a, B16c)

- **Purpose:** turn the bare Ubuntu 24.04 VM of ADR 0017 into the staging host, ready for the first deploy.
- **Trigger:** once, before B16c's first deploy; again after a rebuild or a move to another host.
- **Who:** the student, signed in to the VM as the administrator. Claude never signs in to the host, never
  sees a value and never runs these steps (01 §6.4; CLAUDE.md hard rules).
- **Sources:** design 01 §5.4.1 to §5.4.5, §6.3, §6.4, §7.1; ADR 0017.

## Steps

1. **Packages.** `sudo apt-get update && sudo apt-get install -y ca-certificates curl git python3 postgresql-client
fail2ban chrony unattended-upgrades`, then Docker Engine and the Compose plugin from Docker's own apt
   repository (docs.docker.com, "Install Docker Engine on Ubuntu"). `docker compose version` must be 2.24.4 or
   later (`include:` with a list of paths, the `!override` and `!reset` tags); `deploy.sh` refuses an older one (that floor is UNVERIFIED).
2. **Users.** One administrator account (`admin`, in the `sudo` group) and one deploy account:
   `sudo adduser --disabled-password --gecos '' deploy`. `deploy` joins no group: not `sudo`, not `docker`.
3. **SSH** (`/etc/ssh/sshd_config.d/10-cousj.conf`): `PasswordAuthentication no`,
   `KbdInteractiveAuthentication no`, `PermitRootLogin no`, `AllowUsers deploy admin`; then
   `sudo systemctl reload ssh`. Keep a second session open until a new sign-in works.
4. **Firewall.** In the Google Cloud console, the VM's network allows inbound 22, 80 and 443 only.
5. **The layout.** `sudo mkdir -p /opt/cousj/bin /opt/cousj/data /opt/cousj/releases` (01 §5.4.2), then copy
   the host scripts of the commit being deployed, root-owned and read-only for others:
   `sudo cp -r infra/scripts/deploy.sh infra/scripts/lib /opt/cousj/bin/ && sudo chown -R root:root /opt/cousj/bin && sudo chmod -R go-w /opt/cousj/bin`.
6. **The deploy key.** On the student's own PC, make an Ed25519 key pair for GitHub Actions. Its public part
   goes on one line of `/home/deploy/.ssh/authorized_keys` (owned by `deploy`, mode 0600):
   `command="sudo -n /opt/cousj/bin/deploy.sh \"$SSH_ORIGINAL_COMMAND\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 <public key>`
   and one sudoers file, `sudo visudo -f /etc/sudoers.d/cousj-deploy`:
   `deploy ALL=(root) NOPASSWD: /opt/cousj/bin/deploy.sh`. The private part goes only into GitHub (B16b's
   secret names), then is deleted from the PC.
7. **The values.** First `sudo mount -o remount,hidepid=2 /proc` (skip it if the bootstrap script already did): while upstream's key scripts run (a few seconds)
   a secret is on their command line, and this hides other users' processes from `/proc` until the next reboot (the
   VM has one administrator, so it is a second line only; ADR 0022). Then, from a checkout of the commit, run
   `sudo infra/scripts/env-assemble.sh` once. It writes `/opt/cousj/.env` (root-owned, mode 0600) with every name of `infra/compose/.env.example`: the plain staging
   values of `infra/compose/staging.plain.env`, fresh random secrets, and the Supabase key set (upstream's
   `utils/generate-keys.sh` and `utils/add-new-auth-keys.sh`, run in a scratch folder with the pinned node image
   and no network, then deleted). It prints no value, only `filled N names; type these 3 by hand:
DUCKDNS_TOKEN EXPO_ACCESS_TOKEN ACME_EMAIL`. It refuses to overwrite an existing file (`--force` keeps the old
   one beside the new one; new secrets would lock a running database out).
   - Then `sudo nano /opt/cousj/.env` and type the three blank names: `DUCKDNS_TOKEN` (a new token; the old one was
     shown once), `EXPO_ACCESS_TOKEN` and `ACME_EMAIL` (the project account address). Later steps add theirs
     (the backup names, B17).
   - Copy every value of the file into the password manager now: nothing else keeps them.
   - `sudo infra/scripts/preflight.sh` must print `preflight: OK` before step 8. To change a plain value later,
     change `infra/compose/staging.plain.env` in a pull request and edit the host's file by hand to match.
8. **The name.** From a checkout of the commit, `sudo infra/scripts/dns-update.sh` once the token is in the
   file, and again whenever the VM's address changes.
9. **Later changes to `deploy.sh` or `lib/`** are not picked up by themselves: after one lands, repeat step 5
   (the release notes of that change say so).

## Verification

- `sudo infra/scripts/preflight.sh` (from a checkout of the commit) prints `preflight: OK`, or the names of
  the variables to fix, never a value.
- After the first deploy (B16c): `sudo infra/scripts/host-audit.sh` prints `host-audit: OK`, and the deploy
  run's `smoke.sh` lines all read PASS.

## Rollback

Nothing here changes data. A wrong value: fix the file and deploy the same commit again. A lost or leaked key:
remove its `authorized_keys` line, make a new pair (step 6) and replace the GitHub secret.
