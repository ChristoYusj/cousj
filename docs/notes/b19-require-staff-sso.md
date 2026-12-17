# b19-require-staff-sso

B19 follow-up: private.require_staff gains the 8-hour SSO check of design 08 §5 and §13.1.

## CHANGELOG

### Fixed

- B19: every console RPC now needs a sign-in (SSO) of the same session within 8 hours; an older one answers
  `reauth_required` (401), after the role and MFA checks. It had been left out of `private.require_staff`.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                              |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B19  | Cloud thread (Claude Sonnet): tests first, then the one-line check in `private.require_staff`; critique by an Opus subagent, Round 2 and /security-review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source                                                                 |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B19 | Decided by Claude: `private.require_staff` calls `private.assert_recent_sso(interval '8 hours')` after the role and MFA checks, as 08 §5 and §13.1 say; the setting `app.staff_mfa_required` relaxes MFA only, never the SSO age; a session with no SSO row fails closed. The older B19 text had the role and MFA checks only (found by the B40 part 1b critique). Follow-up, low: the `comment on function` texts of admin_list_staff, admin_search_users and admin_get_user, and B19's header comment, still say "MFA" without the SSO age; fix them in a later migration that re-creates those functions. | migration `20261217200000_b19_require_staff_sso.sql`, 46-console-staff |
