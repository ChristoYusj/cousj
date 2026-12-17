# b16a-env-lint

The staging host's environment file is read one way by preflight and Docker Compose (B16a, QG).

## CHANGELOG

### Fixed

- B16a: `preflight.sh` and `deploy.sh` refuse an environment file line that Compose could read differently from the checks (a trailing comment or space, a quote closed on a later line, `${B:-x}`, a repeated name, `export`).

## AI-USAGE

| Date            | Step | What was done                                                                                                    |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16a | Cloud thread (Claude Sonnet): `env_lint` in `lib/common.sh`, run first by `preflight.sh` and `deploy.sh`, tests. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Recorded in full |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Thu 17 Dec 2026 | B16a | Decided by Claude (the coordinator's brief QG, 17 Dec): the host's `.env` must be in one strict subset (blank, full-line comment, `NAME=value` with a printable-ASCII value and no space, `#`, `$`, quote or backslash, `NAME='value'`, `NAME="value"` with no `$`, backslash or backtick), upper-case names, each once, no CR, NUL, indent, `export` or space around `=`. `env_lint` refuses anything else, naming the line number and variable, never the value; `preflight.sh` runs it first and `deploy.sh` before its first read. Consequence for the student: a value with spaces (`TRUSTED_PROXY_CIDRS` with several entries) and the JSON of `JWT_KEYS` and `JWT_JWKS` go in single quotes; the runbook says so. |                  |
