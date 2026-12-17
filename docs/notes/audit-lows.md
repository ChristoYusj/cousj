# audit-lows

Four low findings (L2, L4, L8, L9) of the 17 Dec 2026 security audit of merged security code.

## CHANGELOG

### Fixed

- B19, B42: a staff member who is a party to a contest (contester, other side, the trip's driver or a passenger of
  the trip) no longer sees it in the contests queue, and gets `not_found` (and no audit row) from its detail, as for
  reports (06 R-11).
- B36: `update_trip` answers a number the database cannot hold (a latitude of 1e400) with `invalid_input`, not a raw 22003.
- B19, B41: `admin_grant_role` takes the same lock on the admin rows as `admin_revoke_role` and checks the caller's
  admin role again under it, so a concurrent revoke of the granting admin cannot let one grant through.
- B31: `create_ride_request` answers a blocked caller from an unlocked read, so a blocked member never holds the
  driver's trip lock.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B47  | Cloud thread (Claude Sonnet): pgTAP first (red output saved), then one migration re-creating five functions; critique and review as the PR says. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source                                                   |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Thu 17 Dec 2026 | B47 | Decided by Claude: audit lows L2, L4, L8, L9 fixed in one migration. L2 uses a new owner-only `private.is_dispute_party`, mirroring `is_report_party` (a party gets not_found, no audit row; `admin_resolve_dispute` keeps its own check and `self_action_forbidden`, not touched here). L4 is a guard in `public.update_trip` (catch `numeric_value_out_of_range` around the core, rule `number_range`), not a copy of the 300-line core; its only caller is `update_trip`. L8 locks the admin rows, then calls `require_staff('admin')` again under the lock. L9 reads the trip unlocked and answers `not_found` only for a block; every other check stays under the lock. L1, L3, L5 to L7 are left to their own steps. | migration `20261218090000_audit_lows.sql`, 53-audit-lows |
