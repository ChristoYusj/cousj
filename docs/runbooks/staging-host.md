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
8. **The name.** From a checkout of the commit, `sudo infra/scripts/dns-update.sh` once the token is in the
   file, and again whenever the VM's address changes.
9. **Later changes to `deploy.sh` or `lib/`** are not picked up by themselves: after one lands, repeat step 5
   (the release notes of that change say so).

## Test push (B13c)

Sends one push to the phone from the staging host, with no login to the server. The host's `deploy.sh` (the copy
from step 5, from a commit that has `push-test`) takes the request `push-test <persona> <run>` over the same
forced-command key, and queues one `request.created` event for that persona. The persona is one of a fixed list in
the script (fictitious students of `packages/test-fixtures/personas.json`); the request holds no SQL.

1. On the phone, sign in as that persona (username in `infra/keycloak/personas.example.md`) in the staging build, and
   allow notifications. The host refuses with a clear message until the persona has signed in and has a push token.
2. GitHub, Actions, **push-test**, **Run workflow** on `main`, pick the same persona. It runs only on `main`, in the
   `staging` environment, and only once the repository variable `STAGING_DEPLOY` is `on`.
3. The lock screen shows the generic text "You have a new ride request" (no name, place or time). One run sends one
   push (its run number is the dedupe key), and leaves one `request.created` row in that persona's inbox; to send
   another, run it again. During a deploy the host refuses with "another deploy is running": wait, then run it again. The lock works both ways: a deploy that arrives in the few seconds a test push
   holds it is refused the same way, so re-run `deploy-staging` if one goes red with that message right after a test push.

## Verification

- `sudo infra/scripts/preflight.sh` (from a checkout of the commit) prints `preflight: OK`, or the names of
  the variables to fix, never a value.
- After the first deploy (B16c): `sudo infra/scripts/host-audit.sh` prints `host-audit: OK`, and the deploy
  run's `smoke.sh` lines all read PASS.

## Rollback

Nothing here changes data. A wrong value: fix the file and deploy the same commit again. A lost or leaked key:
remove its `authorized_keys` line, make a new pair (step 6) and replace the GitHub secret.
