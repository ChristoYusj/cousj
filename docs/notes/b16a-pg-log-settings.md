# b16a-pg-log-settings

Postgres logs slow queries and DDL statements, without writing a password or a bind value (01 §14.1; B16a).

## CHANGELOG

### Security

- B16a: the staging and production database now logs queries slower than one second (`log_min_duration_statement=1000`) and DDL statements of its sessions, as 01 §14.1 asks. The Postgres image preloads `auto_explain`, which prints bind values on its own setting: `auto_explain.log_parameter_max_length=0` closes that. The db command keeps upstream's `log_min_messages=fatal`, so the image's init scripts, which set the database password with `ALTER USER`, are never logged; `deploy.sh` raises it to `log` for the `postgres` database after the init. `compose-guard` fails on a missing or different setting, and on a YAML merge key, an alias (except the shared `logging` block), `extends`, `include`, a second document or a service that is not a mapping, which Compose follows and the guard cannot read. `smoke.sh` reads the settings from the running server as `postgres` and checks that nothing else overrides them per role or database.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B16a | Cloud thread (Claude Sonnet): the log settings, compose-guard rules (settings, merge keys, aliases, `extends`), the smoke check, deploy step. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Recorded in full |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Fri 18 Dec 2026 | B16a | Decided by Claude: `log_statement=ddl` is the image's own value; only upstream's `log_min_messages=fatal` hid it. On the pinned image a command-line `log_min_messages=log` writes `ALTER USER ... WITH PASSWORD '<db password>'` of the init scripts (run as `postgres`) to the log, found in review. So the command keeps `fatal` and `deploy.sh` runs `alter database postgres set log_min_messages = 'log'` after the init: sessions then log slow queries and DDL, and the server's own lines stay off. ERROR lines stay unlogged. `auto_explain.log_parameter_max_length=0` is a flag, since auto_explain printed bind values at any level below fatal. DDL run as `postgres` after the init is logged in full, so a migration never holds a password (none does today). |                  |
