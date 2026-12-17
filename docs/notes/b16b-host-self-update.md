# b16b-host-self-update

The host scripts and timers update themselves on deploy (B16b).

## CHANGELOG

### Added

- B16b: after a release's smoke test passes, `deploy.sh` installs that release's host scripts into a new folder under
  `/opt/cousj/bin-releases`, swaps `/opt/cousj/bin` to it with one rename and installs the systemd units of
  `infra/systemd` (DNS every 5 minutes, backup at 00:30 UTC, restore drill monthly), so nothing on the host needs
  the student's hands after the first copy. A file outside the allowlists, a link, a syntax error or a lone unit
  refuses the deploy before anything changes; a later failure puts the previous scripts and units back.

### Changed

- B16b: `host-audit.sh` follows the `bin` link when it checks that nobody else can write there.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16b | Cloud thread (Claude Sonnet): host scripts and timers installed by deploy.sh, the units, tests, runbook. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Recorded in full |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Thu 17 Dec 2026 | B16b | Decided by Claude (technical), carrying out the student's ask that nothing needs them on the server after Fri 18 Dec: `deploy.sh` self-installs its release's host scripts and timers. The release is a commit of main, `ci-ok`-gated, and `deploy.sh` already runs as root through the forced command, so self-update adds no new principal (08 §23.1). The folders are swapped by renaming a link (`/opt/cousj/bin` -> `bin-releases/<sha>`), so the running copy is never edited; only the listed names are copied, and unit pairs are installed once their script exists. The backup timer is `*-*-* 00:30:00 UTC` with `TimeoutStartSec=3h`, the drill the 1st of each month at 05:00 UTC. A new copy runs from the next deploy, and the first copy is still made by hand (runbook step 5). |                  |
