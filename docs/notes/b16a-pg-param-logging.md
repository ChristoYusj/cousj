# b16a-pg-param-logging

Postgres keeps query parameters out of its logs (01 §14.1, AR-7; B16a).

## CHANGELOG

### Security

- B16a: the staging and production `db` service now starts with `log_parameter_max_length=0` and `log_parameter_max_length_on_error=0`, so a slow-query or error line never prints a bind value (a coordinate, a name). `compose-guard` fails when either is missing or not 0, and `smoke.sh` reads both from the running server after a deploy and checks that no role or database overrides them.

### Fixed

- B17: `docs/runbooks/backups.md` no longer tells the operator to delete a stored access policy that a portal-made SAS does not have; it says to sign the new SAS with the other key and rotate the old one.

## AI-USAGE

| Date            | Step | What was done                                                                                                                  |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B16a | Cloud thread (Claude Sonnet): the two parameter-logging flags on `db`, the compose-guard rule, the smoke check, two doc fixes. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                             | Recorded in full |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Fri 18 Dec 2026 | B16a | Decided by Claude: the two limits are `-c` flags of the `db` command in `docker-compose.cousj.yml`, not a step of `deploy.sh` (design 01 §3 said `deploy.sh`; the design row is amended). A flag holds from the first start and survives a restart, and Compose replaces a command rather than merging it, so the override repeats upstream's `config_file` and `log_min_messages=fatal`; compose-guard reads the effective command. |                  |
