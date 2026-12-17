# b16a-compose-test-limit

The host-scripts test that compares `env_get` with `docker compose config` gets a 30 s limit (B16a).

## CHANGELOG

### Fixed

- B16a: the host-scripts test "agrees with docker compose" no longer times out at Vitest's 5 s default on a loaded CI runner (limit 30 s; its assertions are unchanged).

## AI-USAGE

| Date            | Step | What was done                                                                          |
| --------------- | ---- | -------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16a | Cloud thread (Claude Sonnet): 30 s limit on the compose agreement test, cause written. |
