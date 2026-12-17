# b38a-fgs-permissions

B38a: the native-permissions check accepts exactly `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_LOCATION` (08 §16.2).

## CHANGELOG

### Changed

- B38a: the native-permissions check (`cleartext-guard`, used by `native-guard`) now accepts the Android foreground-service permissions that live car sharing needs; background location is still refused.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                      |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): added the two foreground-service permissions to `ALLOWED_PERMISSIONS`, tests first; critique by Opus (critical bar). |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                      | Source                                        |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Student decision 17 Dec 2026: allow FOREGROUND_SERVICE and FOREGROUND_SERVICE_LOCATION for live car sharing (a visible notification while the driver shares); background location stays banned (08 L-2). Only these two names join `ALLOWED_PERMISSIONS`; any other foreground-service type is still refused. | cleartext-guard.test.ts, native-guard.test.ts |
