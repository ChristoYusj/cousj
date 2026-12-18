# b17-restore-space-check

B17: `restore.sh --storage` checks the free space before it restores anything.

## CHANGELOG

### Fixed

- B17: `restore.sh <snapshot> --storage [--live]` asks restic for the size of the snapshot and refuses, with nothing changed, when the disk of `data/` lacks that size, a tenth more and 1 GiB. A big or planted snapshot could otherwise fill the disk that holds the live database.

## AI-USAGE

| Date            | Step | What was done                                                                                     |
| --------------- | ---- | ------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B17  | Cloud thread (Claude Sonnet): the free-space check of `restore.sh --storage`, its tests, runbook. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                            | Recorded in full |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B17 | Decided by Claude (technical): the check takes restic's restore size of the whole snapshot (an upper bound) plus a tenth and 1 GiB, and only the storage restore asks; a database restore unpacks one dump file and is not checked. | ADR 0021         |
