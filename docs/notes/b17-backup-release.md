# b17-backup-release

`backup.sh` run from the host's `bin` link finds its release (B17 fix).

## CHANGELOG

### Fixed

- B17: `lib/backup.sh` took the folder two levels above the script as the release. The timers run `/opt/cousj/bin/backup.sh`, a link into `bin-releases/<sha>` that holds the host scripts alone, so that folder was `/opt` and the nightly backup would have failed on the first night (no `images.lock`, no Compose files). When the script's own tree has no `images.lock`, the release is the one `/opt/cousj/current` names.

## AI-USAGE

| Date            | Step | What was done                                                                                                |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B17  | Cloud thread (Claude Sonnet): the release path of `lib/backup.sh` and a test that runs through the bin link. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                       | Recorded in full |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B17 | Decided by Claude (technical): the release of a host script run from `/opt/cousj/bin` is read from the `current` link, never from the script's own path; `restore.sh` and `restore-drill.sh` (the next part) use the same `lib/backup.sh`, so they get it too. |                  |
