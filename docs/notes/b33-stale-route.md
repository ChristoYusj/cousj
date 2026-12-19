# b33-stale-route

B33 follow-up to part 1b: a passenger is given neither the stale route line nor the stop rows around a hidden rider who has left the car (02 §7.1, §6.3.4; 03 §3.7; 08 V-4, V-9, DM-7).

## CHANGELOG

### Fixed

- B33: after a rider you cannot see leaves the car (a cancelled seat or a no-show), the trip page no longer gives you the old route line, and the stops table no longer gives you the stop legs, until the route is recomputed, and never on a trip that is over.

## AI-USAGE

| Date            | Step | What was done                                                                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B33  | Cloud thread (Claude Sonnet): get_trip's passenger route and the stops helper count a removed stop while the route is stale, with tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full                                          |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Fri 18 Dec 2026 | B33 | Decided by Claude (technical; the Opus round 2 medium of #536, older than it). `private.release_booking` removes a cancelled seat's pickup and leaves the route stale until the recompute, so the stored line and the legs after it still run through that rider's exact pickup. For a passenger who may not see that rider (`private.person` null: a block either way, a suspended, banned or deleting rider), `get_trip` now returns no `route` and `private.rls_trip_stops_shown` shows no stop row while a removed stop of such a rider exists and the route is stale or the trip is no longer scheduled, boarding or in progress (an interrupted trip is cancelled before its seats are released, so its route stays ready with the old line); a rider they may see, or a recomputed route, changes nothing. | `20261220210000_b33_stale_route.sql`; 65-trip-stale-route |
