# b38b-eta-live

B38b part 1a: the pure logic of the `eta-live` Edge Function (04 §5.6) and OSRM's `legs` call. The function's HTTP shell is part 1b; the client's range, the observed pace and M23, M26, M11 and M36 are part 2.

## CHANGELOG

### Added

- B38b: the logic of `eta-live` (the request's shape, the driver and active-session gate, the stops to route) and OSRM's `legs` call, ahead of the function's HTTP shell.

## AI-USAGE

| Date            | Step | What was done                                                                                                      |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B38b | Cloud thread (Claude Sonnet): the pure plan of `eta-live` and `OsrmLegs`; Opus critique, Round 2, security review. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source         |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| Thu 17 Dec 2026 | B38b | Decided by Claude (technical): no migration. `eta-live` (shell in part 1b) takes `{session_id, pos: {lat, lng}, remaining_seqs}` and answers `{legs_s, seqs}`: `legs_s[i]` is the drive time in seconds from the stop before it (the position for the first) to the stop `seqs[i]`, `null` being the campus; `traffic_ratio` is left out while `traffic.provider = none` (04 §5.6 step 3, B64). It holds no service key: it reads `live_sessions` (RLS) and calls `get_navigation_stops` with the member's own token, so PostgREST is the one check of the token, and it compares the token's `sub` with the session's `driver_id` only after that read succeeded (a booked passenger sees the session and gets `not_found`). An ended or expired session is `invalid_state` (`state: ended`). The stops are the server's pending ones in route order; the campus always, any other only if its seq is in `remaining_seqs`, so the device cannot add a stop the server does not have. At most 12 seqs. OSRM down or without a route is `503 unavailable` and the device counts its last legs down (04 §5.6). A call for one session within 5 s of the last routed one is `rate_limited` (best effort, per runtime instance: it keeps a runaway device off OSRM, it is no quota; the device asks every 60 s). | 04 §5.6, D4-17 |

## steps-status

```yaml
steps:
  B38b:
    status: in-progress
    notes: 'part 1a built: the pure plan of eta-live and OSRM legs; open: the eta-live HTTP shell and its config entry (part 1b), the observed pace and eta.stops in the live task, the pickup range and the status line on M23, M11, M26 and M36'
```
