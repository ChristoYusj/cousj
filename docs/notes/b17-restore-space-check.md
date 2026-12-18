# b17-restore-space-check

B17: `restore.sh --storage` checks the free space before it restores anything.

## CHANGELOG

### Fixed

- B17: `restore.sh <snapshot> --storage [--live]` asks restic for the size of the snapshot and refuses, with nothing changed, when the disk of `data/` lacks that size (a tenth more, a block per file, 1 GiB) or enough inodes. A big or planted snapshot could otherwise fill the disk that holds the live database.

## AI-USAGE

| Date            | Step | What was done                                                                                     |
| --------------- | ---- | ------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B17  | Cloud thread (Claude Sonnet): the free-space check of `restore.sh --storage`, its tests, runbook. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                              | Recorded in full |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B17 | Decided by Claude (technical): the check takes restic's restore size of the snapshot plus a tenth, 4 KiB for each file and 1 GiB, and one free inode for each entry; `latest` is resolved once to a full id so the measured snapshot is the restored one; only the storage restore asks; a database restore unpacks one dump file and is not checked. | ADR 0021         |
