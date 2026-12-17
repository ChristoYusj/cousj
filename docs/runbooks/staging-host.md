# Runbook: set up the staging host (B16a, B16c)

- **Purpose:** turn the bare Ubuntu 24.04 VM of ADR 0017 into the staging host, ready for the first deploy.
- **Trigger:** once, before B16c's first deploy; again after a rebuild or a move to another host.
- **Who:** the student, signed in to the VM as the administrator. Claude never signs in to the host, never
  sees a value and never runs these steps (01 §6.4; CLAUDE.md hard rules).
- **Sources:** design 01 §5.4.1 to §5.4.5, §6.3, §6.4, §7.1; ADR 0017.

## Run the bootstrap (steps 1, 2, 3, 5 and the DuckDNS timer)

One script, `infra/scripts/bootstrap-host.sh`, does steps 1, 2, 3 and 5 below, and the DuckDNS timer of step 8, in one
run as root. It can be run again: it changes nothing that is already right. It never writes `/opt/cousj/.env` and
prints no value. The host is the Google Cloud VM of ADR 0017 (Ubuntu 24.04, x86_64). Before it, check step 4 (Google's
firewall) and make two key pairs on your PC (step 6): one for `deploy`, one for `admin`. Then, signed in to the VM
(the console's "SSH in browser" is fine), put the two public halves in files and run:

```
nano /tmp/deploy.pub   # paste the one line of deploy.pub, save; then the same for /tmp/admin.pub
git clone https://github.com/christoyaz/cousj.git && cd cousj   # any checkout of main
sudo infra/scripts/bootstrap-host.sh --deploy-key-file /tmp/deploy.pub --admin-key-file /tmp/admin.pub
```

- `--deploy-key-file` is the public half of the deploy key: one `ssh-ed25519 ...` line. Anything else is refused.
- `--admin-key-file` holds the public keys `admin` signs in with. Always pass it here: the console's "SSH in browser" keys
  expire and you hold no private half, so the script ignores them, and with no usable key it stops before it changes SSH,
  because SSH is then locked to `deploy` and `admin`.
- **Keep your current session open** until you have signed in as `admin` from a second terminal
  (`ssh -i admin admin@<host>`). The script tests the new SSH settings (`sshd -t`) before it reloads them, and puts the
  old ones back if the test fails.
- Never add keys for `deploy` or `admin` with `gcloud compute ssh` or the instance's SSH-key metadata: Google's guest
  agent would add an unrestricted key and extra groups, undoing the deploy restriction.
- After the script, "SSH in browser" no longer signs you in as your own Google user. If you are locked out, use that
  button's gear menu, "Change Linux username", and enter `admin` (never `deploy`); delete the key it adds afterwards.
- Keep `deploy.pub` and `admin.pub`: running the script again (step 9) needs both files again.

## Steps

1. **Packages** (done by the script). `ca-certificates curl gnupg git python3 postgresql-client fail2ban chrony
unattended-upgrades`, then Docker Engine and the Compose plugin from Docker's own apt repository
   (docs.docker.com, "Install Docker Engine on Ubuntu"). `docker compose version` must be 2.24.4 or later
   (`include:` with a list of paths, the `!override` and `!reset` tags); the script and `deploy.sh` refuse an older
   one (that floor is UNVERIFIED).
   The script also mounts `/proc` with `hidepid=2` (a line in `/etc/fstab`, applied at once), so other accounts cannot
   read a secret that is briefly on a command line.
2. **Users** (done by the script). One administrator account (`admin`, in the `sudo` group, key only, `sudo`
   without a password since it has none) and one deploy account (`adduser --disabled-password --gecos '' deploy`).
   `deploy` joins no privileged group: not `sudo`, not `docker`; the script stops if it finds one (Ubuntu's own
   `users` group, which grants nothing, is accepted).
3. **SSH** (done by the script: `/etc/ssh/sshd_config.d/10-cousj.conf`): `PasswordAuthentication no`,
   `KbdInteractiveAuthentication no`, `PermitRootLogin no`, `AllowUsers deploy admin`; tested with `sshd -t`, then
   `systemctl reload ssh`. Keep a second session open until a new sign-in works.
4. **Firewall: Google's, by hand, before the script.** The VPC firewall rules of the VM's network allow inbound TCP 22, 80
   and 443 and nothing else (the VM needs no rule of its own). Check it in the Google Cloud console: the VM was created with "Allow HTTP traffic" and "Allow HTTPS traffic" ticked
   (without them the certificate check fails), and `default-allow-rdp` is deleted.
5. **The layout** (done by the script). `/opt/cousj/bin`, `/opt/cousj/data` and `/opt/cousj/releases` (01 §5.4.2), and
   `deploy.sh`, `dns-update.sh` and `lib/` of the checkout copied into `bin`, root-owned and read-only for others. Use a checkout of `main` that has `infra/scripts/lib/host-install.sh` (B16b): from the first deploy on, `deploy.sh` keeps
   `bin` and the timers current itself, `bin` becomes a link to its copy, and running the script again leaves it alone.
6. **The deploy key.**
   - By hand, on the student's own PC: make an Ed25519 key pair for GitHub Actions
     (`ssh-keygen -t ed25519 -N '' -C cousj-deploy -f deploy`), and a second pair for yourself as `admin`
     (`ssh-keygen -t ed25519 -C cousj-admin -f admin`, with a passphrase); the public halves go to the host (see above).
   - Done by the script: its public part goes on one line of `/home/deploy/.ssh/authorized_keys` (owned by `deploy`,
     mode 0600), with its comment dropped:
     `command="sudo -n /opt/cousj/bin/deploy.sh \"$SSH_ORIGINAL_COMMAND\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 <public key>`
     and one sudoers file, `/etc/sudoers.d/cousj-deploy` (checked with `visudo -cf`):
     `deploy ALL=(root) NOPASSWD: /opt/cousj/bin/deploy.sh`.
   - By hand: the private part goes only into GitHub (B16b's secret names), then is deleted from the PC.
7. **The values.** Copy `infra/compose/.env.example` to `/opt/cousj/.env`, then
   `sudo chown root:root /opt/cousj/.env && sudo chmod 600 /opt/cousj/.env`. Fill it in by hand:
   - `infra/scripts/gen-secrets.sh` prints fresh random values on the terminal for the names it lists.
   - The Supabase key set (`JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEY`,
     `SUPABASE_SECRET_KEY`, `JWT_KEYS`, `JWT_JWKS`, `ANON_KEY_ASYMMETRIC`, `SERVICE_ROLE_KEY_ASYMMETRIC`):
     run upstream's `utils/generate-keys.sh`, then `utils/add-new-auth-keys.sh`, in a scratch copy of
     `infra/supabase-docker` on the host (`/root/keys-scratch`), copy the values over, then delete the copy.
   - Staging's plain settings: `APP_ENV=staging`, `PUBLIC_BASE_DOMAIN=cousj-staging.duckdns.org`,
     `PUBLIC_HOST_MODE=subdomains`, `COMPOSE_PROFILES=core,pooler,studio,edge,idp-dev`,
     `CADDY_IDP_SITE=on`, `COUSJ_DATA_DIR=/opt/cousj/data`, `AUTH_PROVIDER=keycloak`,
     `KEYCLOAK_ENABLED=true`, the `https://api.<domain>` URLs, `KEYCLOAK_ISSUER_URL` ending
     `/realms/usj-dev`, `TRUSTED_PROXY_CIDRS` empty (nothing in front of Caddy), `EXPO_PUSH_URL=https://exp.host/--/api/v2` (push sends; `EXPO_ACCESS_TOKEN` is a secret).
   - Every value goes into the password manager too. `DUCKDNS_TOKEN`: a new token (the old one was shown
     once).
8. **The name.** The script installed the timer `cousj-dns-update.timer`: every 5 minutes it runs
   `/opt/cousj/bin/dns-update.sh` as root, which reads the token from `/opt/cousj/.env` itself (no token on any
   command line), and it does nothing until that file exists. Run `sudo infra/scripts/dns-update.sh` once by hand
   after the token is in the file, to see its answer; the timer then follows the VM's address by itself.
   `journalctl -u cousj-dns-update` shows the last run.
9. **Later changes to `deploy.sh`, `dns-update.sh` or `lib/`** reach the host with the next deploy (B16b); run the
   script again only to repeat steps 1 to 3 or 6, not for the scripts.

## Verification

- `sudo infra/scripts/host-audit.sh` right after the bootstrap checks the SSH settings, the sudo line and `bin/`. Expect one FAIL line until step 7 is done: the
  environment file.
- `sudo infra/scripts/preflight.sh` (from a checkout of the commit) prints `preflight: OK`, or the names of
  the variables to fix, never a value.
- After the first deploy (B16c): `sudo infra/scripts/host-audit.sh` prints `host-audit: OK`, and the deploy
  run's `smoke.sh` lines all read PASS.

## Rollback

Nothing here changes data. Running the script again puts every file it owns back as it should be. A wrong value: fix the file and deploy the same commit again. A lost or leaked key:
remove its `authorized_keys` line, make a new pair (step 6) and replace the GitHub secret.
