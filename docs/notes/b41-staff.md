# b41-staff

B41 part 2: `admin_list_staff`, the step-up of the two role RPCs reading `wallet.step_up_max_age`, and the `staff.admin_granted` event.

## CHANGELOG

### Added

- B41 part 2: `admin_list_staff()`, the Staff page's list (06 §9.6): every member who holds a staff role, with the roles
  and who granted them and when, the last console sign-in and whether MFA is enrolled. Admin only; no e-mail.
- B41 part 2: granting an admin tells every other admin in good standing (`staff.admin_granted`).

### Changed

- B41 part 2: `admin_grant_role` and `admin_revoke_role` read their step-up window from the setting
  `wallet.step_up_max_age` (minutes) instead of a fixed 10 minutes.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                          |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B41  | Cloud thread (Claude Sonnet): `admin_list_staff`, the two role RPCs on the step-up setting and the admin-granted event, tests first; critique by an Opus subagent, round 2 and /security-review (critical, migration). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source                                                                         |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B41 | Decided by Claude (technical; B41 part 2; 06 §9.6 leaves the row's shape open). `admin_list_staff()` returns one JSON array, one object per member who holds a role, in name order: `user_id`, `display_name`, `account_status`, `roles` (each `role`, `granted_at`, `granted_by` as a `{user_id, display_name}` chip or null for the bootstrap admin, in grant order), `last_sign_in_at` (the member's latest `console.session_start` audit row, null if none) and `mfa_enrolled` (a verified TOTP factor). A suspended staff member stays listed with the status. No e-mail, reason or member role; not audited (06 §10 lists no action). No new table or column. | `20261217110000_b41_staff.sql`; `51-console-staff-list.test.sql`; 06 §9.6, §10 |
| Thu 17 Dec 2026 | B41 | Decided by Claude (technical; B41's carried follow-up of Mon 16 Nov 2026). `admin_grant_role` and `admin_revoke_role` call `private.assert_recent_sso(make_interval(mins => wallet.step_up_max_age))`; no new helper, since only these two read it today. An unreadable value raises, so the check fails closed. B19's bodies are otherwise unchanged. Proven with the setting at 5 minutes (a session signed in 6 minutes ago is refused, 4 minutes ago passes) and at 20 (the 11-minute session passes).                                                                                                                                                          | `20261217110000_b41_staff.sql`; `51-console-staff-list.test.sql`; 08 §5.9      |
| Thu 17 Dec 2026 | B41 | Decided by Claude (technical; B41 part 2; the decisions-log row of Fri 27 Nov 2026 made `staff.admin_granted` B41's). Granting `admin` emits `staff.admin_granted` to every other admin in good standing (`private.has_role`), not the granter and not the new admin; `ctx` is the new admin's id only. The dedupe key ends with the grant's clock time in microseconds, so a member granted again after a revoke is a new event. A moderator grant, a revoke and a refused grant emit nothing.                                                                                                                                                                     | `20261217110000_b41_staff.sql`; `51-console-staff-list.test.sql`; 06 §9.6, §12 |
