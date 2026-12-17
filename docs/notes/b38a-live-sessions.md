# b38a-live-sessions

B38a part 1: the live session table, who reads it, and start and stop.

## CHANGELOG

### Added

- B38a (part 1, 02 §6.10.1, 03 §3.16): `public.live_sessions`, the metadata of the driver's live share (start, stop,
  reason; never a position), the enum `live_end_reason`, `trips.driver_started_at`, the policy helper
  `private.rls_can_watch_live`, and the RPCs `start_live_session` and `stop_live_session`. The kill switch
  `features.live_location` is still off, so nothing starts yet.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                          |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): the live session table, its read policy and the start and stop RPCs on main, tests first (89 pgTAP tests); Opus critique, review rounds. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B38a | Decided by Claude (B38a part 1, technical): `private.rls_can_watch_live` is made here, since 02 §6.10.1's policy uses it (`rls_can_send_live` and the `live:` topic branch stay with part 2). `trips.driver_started_at` is added here (nothing on main had it); `start_trip` still does not set it, so no session can start until part 2 re-creates it (T-START-1). The consent is checked before the trip's state, so a published trip not yet started answers `live_consent_required` (T-START-2). The kill switch off is `invalid_input` (`not_available`), as the other gated features. `stop_live_session` also needs no live seat (confirmed or boarded) on the trip, the most restrictive reading of "the last drop-off"; a stale active session is ended with `cap` by the next start, and a start after the arrival + 30 min is `invalid_state`; the 2 h cap is per session, so a restart is still bounded by the arrival + 30 min. `live_end_reason` has the nine values of 02 §4, `switched_off` included (08 §8.2 lists eight; 02 wins). `live.started` (in-app) is left for part 2. | 02 §6.10.1, 03 §3.16 |

## steps-status

```yaml
steps:
  B38a:
    status: in-progress
    notes: 'part 1 built: live_sessions, live_end_reason, trips.driver_started_at, rls_can_watch_live, start_live_session and stop_live_session (features.live_location still off); the live: topic policies, rls_can_send_live, the stop jobs and rules, start_trip setting driver_started_at, the app, and turning the flag on follow'
```
