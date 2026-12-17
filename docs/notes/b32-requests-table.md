# b32-requests-table

B32 part 1a: the `passenger_requests` table of a passenger's request pin.

## CHANGELOG

### Added

- B32 (part 1a, 02 §6.4.1): the `passenger_requests` table of a passenger's request pin (one campus, one direction,
  one needed time), its enums `passenger_request_status` and `time_kind`, 02's keys, the owner-only read policy and
  no client write; the RPCs that post, cancel and read a pin follow in part 1b.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                              |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B32  | Cloud thread (Claude Opus): split the table out of lane L4's part 1 onto main, tests first (pgTAP 40-passenger-pins, generated RLS test), Sonnet critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                 | Recorded in full |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 1a): `passenger_requests` reads by its owner only until part 3 links invites; the inviting driver's branch then comes without `pin` and `pin_label` (S0-96, 08 V-3). Two CHECKs beyond 02 (`needed_at` is the Beirut wall clock of its date and time; `expires_at < needed_at`) and one key for the owner's list. | 02 §6.4.1        |

## steps-status

```yaml
steps:
  B32:
    status: in-progress
    notes: 'part 1a built: the passenger_requests table; the pin RPCs (1b), the expiry and recent campuses (1c), the area search (2), the invites (3) and the screens follow'
```
