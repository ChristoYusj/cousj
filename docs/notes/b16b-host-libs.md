# b16b-host-libs

The host-install allowlist missed two files of `infra/scripts/lib` that main already has (B16b fix).

## CHANGELOG

### Fixed

- B16b: `lib/host-install.sh` allows `lib/backup.sh` (copied to the host, `backup.sh` sources it) and `lib/gen-values.sh` (checkout-only: syntax-checked, never copied). Before this, the first staging deploy would have refused the release.

## AI-USAGE

| Date            | Step | What was done                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B16b | Cloud thread (Claude Sonnet): HOST_LIBS fix and a test that stages the real lib and units tree. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B16b | Decided by Claude (technical): a lib file only a checkout script uses goes into `HOST_LIBS_CHECKOUT` (allowed, checked, not copied into the host's `bin`), so root-readable host files stay limited to what a host script sources. As built: a host bootstrapped from a commit before this fix refuses every later release that carries these files (it fails closed; re-copy the host scripts from a commit with this fix), and a release older than `lib/backup.sh` is refused by the new copy. |                  |
