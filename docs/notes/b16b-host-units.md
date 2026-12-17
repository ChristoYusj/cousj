# b16b-host-units

The three timer and service pairs the host installs itself (B16b, part 2).

## CHANGELOG

### Added

- B16b: `infra/systemd` holds `cousj-dns-update` (every 5 minutes), `cousj-backup` (00:30 UTC, `TimeoutStartSec=3h`)
  and `cousj-restore-drill` (the 1st of each month, 05:00 UTC); `deploy.sh` installs a pair once its script is in the
  release. `infra/systemd/**` is labelled security-critical.

## AI-USAGE

| Date            | Step | What was done                                                               |
| --------------- | ---- | --------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16b | Cloud thread (Claude Sonnet): the six unit files, their tests, the labeler. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                            | Recorded in full |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B16b | Decided by Claude (technical): the backup timer is `*-*-* 00:30:00 UTC` (02:30 in Beirut in winter, 03:30 in summer time) with `Persistent=true`; the drill runs the 1st of each month at 05:00 UTC, after the longest nightly run (3 h); each service is a hardened root one-shot. |                  |
