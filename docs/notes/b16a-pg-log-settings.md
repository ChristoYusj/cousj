# b16a-pg-log-settings

Postgres logs slow queries and DDL statements (01 §14.1; B16a).

## CHANGELOG

### Security

- B16a: the staging and production `db` service now logs queries slower than one second (`log_min_duration_statement=1000`) and DDL statements (`log_statement=ddl`), with the parameter limits already at 0. `log_min_messages` is `log`: upstream's `fatal` hides every LOG-level line, so the two settings would have written nothing. `compose-guard` fails on any of the five settings missing or different, and on a YAML merge key, an alias (except the shared `logging` block), `extends` or a service that is not a mapping, which Compose follows and the guard cannot read. `smoke.sh` reads the settings from the running server as `postgres` and checks that nothing overrides them per role or database.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B16a | Cloud thread (Claude Sonnet): the log settings on `db`, the compose-guard rules (settings, merge keys, aliases, `extends`), the smoke check. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Recorded in full |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Fri 18 Dec 2026 | B16a | Decided by Claude: `log_min_messages` goes from upstream's `fatal` to `log`. Shown on the pinned image in a container: at `fatal` no slow-query or DDL line is written; at `log` both are, and an ERROR line is still not (ERROR ranks below LOG for this setting, as at `fatal`). `error` was not taken: it would write failing statements with their literal text, a wider log than 01 §14.1 asks for. The image's `log_statement=none` on `supabase_admin`, `supabase_auth_admin` and `supabase_storage_admin` stays (their statements may hold a password), so DDL by those roles is not logged; the migrations run as `postgres`, which is. |                  |
