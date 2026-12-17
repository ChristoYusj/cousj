# b47-core-invariants

B47 part: the nightly `core-invariants` job (03 §6, RC-23, T-INV-1). It only reports; the other B47 parts (limits, deep links, offline, multi-campus) are still open.

Notes as built: 03 §6 lists five checks; three are built. "One open hold per booking" waits for X6's holds (no table holds them yet) and "no live session past `expires_at`" waits for `public.live_sessions` (B38a, not on main); the part that adds each re-creates `private.job_core_invariants` with its check. The catch-up of a missed daily slot (`job_catch_up_daily`, B34) is not on main either, so a slot missed while the host is down is not replayed yet. The job recipients are the active admins, as 06 §12 gives `staff.wallet_invariants_red`.

## CHANGELOG

### Added

- B47 (part core-invariants): `private.job_core_invariants(p_now)` runs nightly at 02:15 UTC and checks each trip's seat counter against its live bookings, that every live booking keeps a pending stop, and that no live booking sits on a cancelled or lapsed trip. It changes no data. Each kind of drift raises one `staff.core_invariants_red` alert per active admin per Beirut day, carrying the check and the row count only.

## AI-USAGE

| Date            | Step | What was done                                                                           |
| --------------- | ---- | --------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B47  | Cloud thread (Claude Sonnet): the nightly core-invariants job, its alert type and test. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source                                                                  |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B47 | Decided by Claude (technical, easy to undo; B47 core-invariants). The console alert is a new staff event, `staff.core_invariants_red`, beside `staff.wallet_invariants_red` (06 §12, 03 §3.20 amended; the catalogue, the mobile inbox sentence and `notifications.staff.core_invariants_red.title` carry it). A live booking is `confirmed` or `boarded`, and its stop is any pending stop with its `booking_id`. The hold and live-session checks wait for their tables. | 03 §6, RC-23, T-INV-1; 06 §12; `20261217090000_b47_core_invariants.sql` |

## steps-status

```yaml
steps:
  B47:
    status: in-progress
    notes: 'core-invariants job landed; limits, deep links, offline and multi-campus hardening still open'
```
