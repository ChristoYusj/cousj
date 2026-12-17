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
4. **Make two key pairs on the student's PC.** One for `deploy` (GitHub Actions) and one for `admin` (you):
   in Git Bash or WSL: `ssh-keygen -t ed25519 -N '' -f cousj-deploy -C cousj-deploy` and `ssh-keygen -t ed25519 -f cousj-admin -C cousj-admin`
   (a passphrase for this one). Upload only the two public files, `cousj-deploy.pub` and `cousj-admin.pub`, with the SSH
   window's "Upload file" button. The deploy private file goes into GitHub later (the GitHub secrets part of your Friday list) and is
   then deleted from the PC; never add either key through `gcloud compute ssh` or the instance's SSH-key metadata
   (Google's guest agent would add an unrestricted key and extra groups to `deploy` or `admin`).
5. **Run the bootstrap** (steps 5 to 9 in one run, as root; it can be run again and changes nothing already right):

   ```
   cd ~/cousj && sudo infra/scripts/bootstrap-host.sh --deploy-key-file ~/cousj-deploy.pub --admin-key-file ~/cousj-admin.pub
   ```

   It works on any checkout of `main`. Once `infra/scripts/lib/host-install.sh` is on `main` (B16b), the first deploy
   makes `bin` a link to its own copy and keeps it and the timers current, and running the script again leaves `bin`
   alone; until then, run the script again after a change to the host scripts. The script never writes `/opt/cousj/.env` and prints no value. It stops before it changes SSH if `admin` would
   have no key, so always pass `--admin-key-file` (the console's "SSH in browser" keys expire, and the script ignores
   them). **Keep the browser window open** until you have signed in as `admin` from a second terminal
   (`ssh -i cousj-admin admin@<external IP of step 1>`). If you are locked out, use that button's gear menu, "Change Linux username",
   and enter `admin` (never `deploy`), then delete the key it adds. Keep both `.pub` files: a re-run needs them again.
   In order it does: packages (6), users (7), layout and deploy key (9), the DuckDNS timer (12), and SSH last (8).
   **From here on, work as `admin`** (the browser window's own user can no longer sign in): sign in from the PC, then
   `git clone https://github.com/christoyaz/cousj.git ~/cousj && cd ~/cousj` again, since steps 10 to 12 and the
   verification run scripts from a checkout.

6. **Packages** (done by the script). `ca-certificates curl gnupg git python3 postgresql-client fail2ban chrony
unattended-upgrades`, then Docker Engine and the Compose plugin from Docker's own apt repository (its key is accepted
   only with Docker's published fingerprint and as a single key). `docker compose version` must be 2.24.4 or later
   (`include:` with a list of paths, the `!override` and `!reset` tags); the script and `deploy.sh` refuse an older one
   (that floor is UNVERIFIED). It also mounts `/proc` with `hidepid=2` (a line in `/etc/fstab`, applied at once), so
   other accounts cannot read a secret that is briefly on a command line.
7. **Users** (done by the script). `admin` (the `sudo` group, key only, `sudo` without a password since it has none) and
   `deploy` (`adduser --disabled-password --gecos '' deploy`, no privileged group: not `sudo`, not `docker`; the script
   stops if it finds one; Ubuntu's own `users` group, which grants nothing, is accepted).
8. **SSH** (done by the script: `/etc/ssh/sshd_config.d/10-cousj.conf`): `PasswordAuthentication no`,
   `KbdInteractiveAuthentication no`, `PermitRootLogin no`, `AllowUsers deploy admin`; tested with `sshd -t` (the old
   settings come back if it fails), then `systemctl reload ssh`. It is the last thing the script does.
9. **The layout and the deploy key** (done by the script). `/opt/cousj/bin`, `/opt/cousj/data` and `/opt/cousj/releases`
   (01 §5.4.2); `deploy.sh`, `dns-update.sh` and `lib/` of the checkout copied into `bin`, root-owned and read-only for
   others. The public part of the deploy key goes on one line of `/home/deploy/.ssh/authorized_keys` (owned by
   `deploy`, mode 0600), its comment dropped:
   `command="sudo -n /opt/cousj/bin/deploy.sh \"$SSH_ORIGINAL_COMMAND\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 <public key>`
   and one sudoers file, `/etc/sudoers.d/cousj-deploy` (checked with `visudo -cf`):
   `deploy ALL=(root) NOPASSWD: /opt/cousj/bin/deploy.sh`. The private part goes only into GitHub (the GitHub secrets part of
   your Friday list), then is deleted from the PC.
10. **The DuckDNS name.** The student makes a new DuckDNS token (the old one was shown once) and points
    `cousj-staging` at the VM's external IP on duckdns.org.
11. **The values.** Create `/opt/cousj/.env` with `sudo`, then `sudo chown root:root /opt/cousj/.env && sudo chmod 600 /opt/cousj/.env`.
    Every name is listed in `infra/compose/.env.example` (names only). Fill it in as follows:
    - **Plain settings, no secret:** `APP_ENV=staging`, `PUBLIC_BASE_DOMAIN=cousj-staging.duckdns.org`,
      `PUBLIC_HOST_MODE=subdomains`, `COMPOSE_PROFILES=core,pooler,studio,edge,idp-dev`, `CADDY_IDP_SITE=on`,
      `COUSJ_DATA_DIR=/opt/cousj/data`, `AUTH_PROVIDER=keycloak`, `KEYCLOAK_ENABLED=true`, `AZURE_ENABLED=false`,
      the `https://api.<domain>` URLs, `KEYCLOAK_ISSUER_URL` ending `/realms/usj-dev`, `TRUSTED_PROXY_CIDRS` empty
      (nothing in front of Caddy), `EXPO_PUSH_URL=https://exp.host/--/api/v2`, and the Postgres and pooler names
      (`POSTGRES_HOST`, `POSTGRES_DB`, `POSTGRES_PORT`, the `POOLER_*` names, `DASHBOARD_USERNAME`, `JWT_EXPIRY`,
      `PGRST_DB_SCHEMAS`) that the stack needs for this host.
    - **Generated secrets:** `infra/scripts/gen-secrets.sh` prints fresh random values on the terminal for the names
      it lists.
    - **The Supabase key set** (`JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEY`,
      `SUPABASE_SECRET_KEY`, `JWT_KEYS`, `JWT_JWKS`, `ANON_KEY_ASYMMETRIC`, `SERVICE_ROLE_KEY_ASYMMETRIC`): run
      upstream's `utils/generate-keys.sh`, then `utils/add-new-auth-keys.sh`, in a scratch copy of
      `infra/supabase-docker` on the host (`/root/keys-scratch`; they need node 16 or later, or Docker), copy the
      values over, then delete the copy.
    - **Typed by the student:** `DUCKDNS_TOKEN`, `EXPO_ACCESS_TOKEN` (the push-send token from Expo) and
      `ACME_EMAIL`. Every value goes into the password manager too.
    - **Backups:** the backup names (the restic repository and password, and the Azure storage account name with a
      container-scoped SAS or account key) come with the backup change (B17). No Azure sign-in value is set.
    - **Google Cloud:** no key file and no `GOOGLE_*` secret is needed for the VM itself.
12. **The name stays current.** The script installed `cousj-dns-update.timer`: every 5 minutes, as root, it runs
    `dns-update.sh`, which reads the token from `/opt/cousj/.env` itself (no token on any command line) and does
    nothing until that file exists. Run `sudo infra/scripts/dns-update.sh` once by hand after the token is in the file,
    to see its answer; `journalctl -u cousj-dns-update` shows the last timer run.
13. **Later changes to `deploy.sh`, `dns-update.sh` or `lib/`** reach the host with the next deploy once B16b is on
    `main` (until then, run the script again from a checkout of the new commit); run it again also to repeat steps 5 to
    9 on a rebuilt host.

## Verification

- `sudo infra/scripts/host-audit.sh` right after the bootstrap checks the SSH settings, the sudo line and `bin/`. Expect one
  FAIL line until step 11 is done: the environment file.
- `sudo infra/scripts/preflight.sh` (from a checkout of the commit) prints `preflight: OK`, or the names of
  the variables to fix, never a value.
- After the first deploy (B16c): `sudo infra/scripts/host-audit.sh` prints `host-audit: OK`, and the deploy
  run's `smoke.sh` lines all read PASS.

## Rollback

Nothing here changes data. Running the script again puts every file it owns back as it should be (not `bin`, once deploys keep it). A wrong value: fix the file and deploy the same commit again. A lost or leaked key:
remove its `authorized_keys` line, make a new pair (step 4) and replace the GitHub secret. The trial VM can be
stopped and its data kept; do not delete it without the student's yes.
