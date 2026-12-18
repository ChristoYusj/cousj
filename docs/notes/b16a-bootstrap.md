# b16a-bootstrap

The host bootstrap script and the runbook's one-run setup (B16a).

## CHANGELOG

### Added

- B16a: `infra/scripts/bootstrap-host.sh --deploy-key-file PATH --admin-key-file PATH`, one idempotent root script for the Google Cloud staging host's packages, accounts, SSH settings, deploy key, layout and `/proc` mounted with `hidepid=2` and a DuckDNS timer (every 5 minutes); `docs/runbooks/staging-host.md` now says "run the script".

### Fixed

- B16a: `host-audit.sh` compares the set of `AllowUsers` names, since `sshd -T` prints one line per name (the check failed on every real host).

## AI-USAGE

| Date            | Step | What was done                                                                                                                  |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B16a | Cloud thread (Claude Sonnet): `bootstrap-host.sh` with its tests in `host-scripts.test.ts`, and the runbook's steps 1 to 6, 8. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Recorded in full |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Thu 17 Dec 2026 | B16a | Decided by Claude (brief QA, 17 Dec; the host is ADR 0017's Google Cloud VM, so no provider flag and no iptables rule): the `admin` account has no password (key only), so it gets `/etc/sudoers.d/cousj-admin` with `admin ALL=(ALL) NOPASSWD:ALL`, the same as the cloud images' own default user; without it nobody could use sudo once SSH is locked to `deploy admin`. It takes the keys of --admin-key-file (or of the account that ran sudo, skipping Google's expiring browser keys), and the script stops before touching SSH when there is none (no lock-out). The deploy key must be one plain `ssh-ed25519` line (an options prefix or a second key is refused; its comment is dropped), and Docker's apt key is accepted only with Docker's published fingerprint. It also mounts `/proc` with `hidepid=2` (a line in `/etc/fstab`, replacing any other `/proc` line, applied at once) so that a secret briefly on a command line (upstream's key scripts) is not readable by other accounts; known side effect: polkit's `pkexec` fails for non-root callers, which nothing on this host uses (`admin` has `sudo`). The script's only test seam is `COUSJ_HOST_PREFIX` (a folder standing for `/etc` and `/home`) next to the existing `COUSJ_ROOT`. |                  |
