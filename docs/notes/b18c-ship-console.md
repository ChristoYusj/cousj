# b18c-ship-console

`deploy.sh console <sha>` puts the built console on the staging host (B18c, part RK-1), and two small leftovers.

## CHANGELOG

### Added

- B18c: `deploy.sh console <sha>` and `deploy.sh console-rollback` install the built console (a plain tar on standard input) into the folder Caddy serves, with a size cap, a safe unpack and a saved previous copy; the deploy-staging step that sends it follows as RK-2.

### Fixed

- Every `python3` call of `deploy.sh` and `smoke.sh` runs as `python3 -I`, so nothing in the working directory is imported as root.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                           |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B18c | Cloud thread (Claude Sonnet): tests first, then the `console` and `console-rollback` requests of `deploy.sh`, `python3 -I`, runbook step 14; the workflow step is RK-2. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Recorded in full |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B18c | Decided by Claude (technical), B18c RK-1: the host has no Node, so the console reaches it as a plain tar on the standard input of the same forced command (`console <sha>`), not through a registry (no new account, no public package click). It is trusted as much as the deploy key already is (that key can deploy any commit of main); the checks guard a mistake or a hostile archive: a commit of main, 50 MB, the `ustar` magic (no gzip), plain file names, no links or devices, `index.html` present, unpack with `--no-same-owner --no-same-permissions` and a second check of the result. Caddy mounts the folder itself, so the live folder is emptied and refilled in place, never renamed (a rename would leave Caddy on the old inode); a failed copy puts the saved contents back, and `console-rollback` swaps the live and previous contents. The host's `config.js` (#494) stays over the build's stub so a deploy and a console install may come in either order. | 08 §23.1; 06 §7  |
| Thu 17 Dec 2026 | B16b | Dated correction to the B16b self-update row of Thu 17 Dec 2026: the first by-hand copy of the host scripts is runbook step 8, not step 5 (the runbook was renumbered by #481); the comment in `lib/host-install.sh` now says step 8.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |                  |
