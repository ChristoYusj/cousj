# b15-mapdata-host

The monthly map files reach the staging host over the deploy key (B15, RD). As built: fonts and sprites are swapped by two separate renames, so a request between them can see new fonts
with old sprites for a moment (accepted: the run is monthly).

## CHANGELOG

### Added

- B15: `deploy.sh mapdata tiles <yyyymmdd> <sha256>` installs the map tiles archive, glyphs and sprite that a tiles
  build writes, sent as one tar on standard input over the deploy SSH key. The host keeps no registry login, token or
  download tool. Only the exact names of a tiles build for that date are accepted, as a complete set, with the digest
  asked for and under 256 MiB; a link, a device, an absolute or `..` name, a repeated, missing or extra member, a
  compressed tar or a bad PMTiles header is refused before the served folder changes. This archive, the one the previous run installed and the newest other one stay; a sparse member, or the same date with other bytes, is refused.

## AI-USAGE

| Date            | Step | What was done                                                                                |
| --------------- | ---- | -------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B15  | Cloud thread (Claude Sonnet): the host side of map data delivery, `deploy.sh mapdata tiles`. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Recorded in full     |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Thu 17 Dec 2026 | B15 | Decided by Claude (technical), carrying out the student's ask that nothing needs an account or login on the host: map data reaches the host as a tar over the deploy SSH key (`deploy.sh mapdata`), not as a ghcr.io image. A public ghcr package would need the student's click and a new digest pin each month, and a Release asset is the student's alone. The host's reader accepts only the exact names of a tiles build, a complete set, PMTiles v3, at most 256 MiB, the digest asked for. The sender is the workflow from main in the `staging` environment, the principal that already deploys (08 §23.1). The workflow itself is a second part (a workflow file: the student merges). | ADR 0016 (amendment) |
| Fri 18 Dec 2026 | B15 | Size of the map data PR (771 hand-written lines, over the 600 rule) accepted as one PR: the student delegated the call to Claude, 18 Dec 2026. The forced command stays data-only: `deploy.sh mapdata` takes one tar of map files and checks it name by name, never runs or installs code from it.                                                                                                                                                                                                                                                                                                                                                                                              | ADR 0016 (amendment) |
