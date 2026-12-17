# b19-staff-calls

The console's typed staff calls (B19 part 2): `adminWhoami` and `adminSessionStart` with their parsers.

## CHANGELOG

### Added

- B19 part 2: the console's typed staff calls in `@cousj/api-client` (`adminWhoami`, `adminSessionStart`), their
  answers parsed by `@cousj/schemas` (`parseStaffWhoami`, `parseSessionStart`).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B19  | Cloud thread (Claude Opus): rebuilt the console lane's typed staff calls on main, tests first; two review rounds, a security review and a Sonnet critique on the PR. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                | Source       |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Thu 17 Dec 2026 | B19 | Decided by Claude (technical; B19 part 2). The console routes only on a whoami answer that parses in full: an unknown role, account status or `aal`, a missing `mfa` object, or a null account status (a member with no `profile_private` row) is the `unknown` error, never a staff member, so a fault fails closed. The flags keep the server's keys, without the `features.` prefix. | 06 §4.2, §10 |

## steps-status

```yaml
steps:
  B19:
    status: in-progress
```
