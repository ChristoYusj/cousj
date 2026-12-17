# b32-pin-search

B32 part 2: a driver finds the open request pins along a scheduled trip (03 §4.4, 04 §2.6, 08 V-3 as amended by S0-96).

## CHANGELOG

### Added

- B32 (part 2, finding pins): a driver sees the open pins along a scheduled trip, as approximate areas with the passenger's name, the needed time and the note; never the exact point.

## AI-USAGE

| Date            | Step | What was done                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B32  | Cloud thread (Claude Sonnet): rebuilt the Opus lane's `search_passenger_requests` on main, tests first (2). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source                        |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| Thu 17 Dec 2026 | B32 | Decided by Claude (technical; B32 part 2, `search_passenger_requests`). Each pin is one row: V-9's `area` cell of its point (never merged across people), the name and verified, the needed time, the note; never the point, the label (04 §2.6 yields to S0-96: the area's locality) or the passenger's id. `est_detour_s` is in whole `match.detour_bucket_s` buckets. Not the driver's trip: `not_found`; not scheduled: `invalid_state`; past the cut-off: `[]`. Residual, the student's: part 4's `refine` gives the real detour from the real point (S0-96), so a driver with several trips on different lines could narrow a pin down; part 4 will propose buckets there too. | 03 §4.4; 04 §2.6; 08 V-3, V-9 |

## steps-status

```yaml
steps:
  B32:
    status: in-progress
    notes: 'parts 1a (table), 1b (pin RPCs), 1c (expiry, recent) and 2 (the area search for drivers) built; the invites (3) and the screens follow'
```
