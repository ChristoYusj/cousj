# b19-console-signin

The console's staff gate in the database (B19 part 1): `private.require_staff`, `admin_whoami`, `admin_session_start`.

## CHANGELOG

### Added

- B19 part 1: the console's staff gate in the database: `private.require_staff` (a staff role in good standing and
  MFA), `admin_whoami`, `admin_session_start`, and the MFA check on the role RPCs.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                                             |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B19  | Console lane: B19 part 1, the tests first (pgTAP and the matrix generator's `_aal1` persona), then `private.require_staff` with MFA, `admin_whoami` and `admin_session_start`; two Sonnet review rounds and a security review, all clean. |
| Thu 17 Dec 2026 | B19  | Cloud thread (Claude Opus): rebuilt B19 part 1 on main, tests first, renumbered; the audit catalogue keeps B36's and B39's entries.                                                                                                       |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Source                                |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Tue 15 Dec 2026 | B19 | Decided by Claude (the hand-over left the console MFA call to Claude at B19): staff MFA stays as design 06 AC-3 and §4.5 have it. Every staff RPC but `admin_whoami` refuses a session whose JWT `aal` is not `aal2` (`mfa_required`, PT403), through `private.require_staff`; the database setting `app.staff_mfa_required` turns it off only when it is exactly `off`, so a missing or any other value keeps it on. Supabase's TOTP is the factor; Keycloak needs no OTP of its own. Why: the demo realm has no MFA, USJ's Conditional Access cannot be assumed, and the check costs one enrolment per staff member. Easy to undo: one database setting, set only by the database owner.                            | 06 AC-3, §4.5, §5.2                   |
| Tue 15 Dec 2026 | B19 | Decided by Claude (technical; B19 part 1). (1) `mfa_required` joins 03 §1.3's table, `RPC_ERROR_CODES` and `en.json`, since the matrix check reads 03's table. (2) `console.access_denied` carries `{cause}` (`not_staff` or `account_inactive`), not 06's `detail.reason`, since `reason` is the audit row's own column; 06 §4.6 amended. (3) At most one denied row per member per 10 minutes, so a loop of `admin_whoami` calls cannot grow the append-only trail (review round 1). (4) The test personas MOD and ADM sign in with `aal2`; the matrix gains the pseudo persona `<code>_aal1` for their session before MFA, and 04's hand-built claims carry `aal2` so its role-RPC checks still reach their rules. | 06 §4.6, §10; 03 §1.3; tools/security |

## steps-status

```yaml
steps:
  B19:
    status: in-progress
    notes: 'part 1, the database: private.require_staff (role in good standing and MFA, app.staff_mfa_required fails closed), admin_whoami, admin_session_start, the MFA check on the role RPCs; open: the sign-in, callback, MFA and no-access pages, the timeouts and consoleAuthStorage'
```
