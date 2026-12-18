# b16b-host-self-update

The host scripts and timers update themselves on deploy (B16b).

## CHANGELOG

### Added

- B16b: after a release's smoke test passes, `deploy.sh` installs that release's host scripts into a new folder under
  `/opt/cousj/bin-releases`, swaps `/opt/cousj/bin` to it with one rename and installs the systemd units of
  `infra/systemd` that the release has (the units themselves come in the next part), so nothing on the host needs
  the student's hands after the first copy. A file outside the allowlists, a link, a syntax error or a lone unit
  refuses the deploy before anything changes; a later failure puts the previous scripts and units back.

### Changed

- B16b: `host-audit.sh` follows the `bin` link when it checks that nobody else can write there.

## AI-USAGE

| Date            | Step | What was done                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16b | Cloud thread (Claude Sonnet): deploy.sh installs the release's host scripts and units (part 1). |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Recorded in full |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B16b | Decided by Claude (technical), carrying out the student's ask that nothing needs them on the server after Fri 18 Dec: `deploy.sh` self-installs its release's host scripts and timers. The release is a commit of main, `ci-ok`-gated, and `deploy.sh` already runs as root through the forced command, so self-update adds no new principal (08 §23.1). The folders are swapped by renaming a link (`/opt/cousj/bin` -> `bin-releases/<sha>`), so the running copy is never edited; only the listed names are copied, and unit pairs are installed once their script exists. Part 1 is the mechanism and its tests; part 2 adds the three unit pairs. A new copy runs from the next deploy, and the first copy is still made by hand (runbook step 5). |                  |
