# b33-quote-columns

A request's insert-quote numbers leave the table grant (B33, issue #216).

## CHANGELOG

### Added

- B33 (the request's quote numbers, issue #216): a request's detour, pickup and arrival estimates are no longer
  readable from the table by its passenger, since they are measured over the other riders' stops; only an insert
  quote the trip's driver asked for can be accepted.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B33  | Lane L4 (Claude Opus): issue #216, a request's quote numbers leave the table grant and the insert quote's asker is checked, tests first, with Sonnet review rounds 1 and 2 and a /security-review pass. |
| Wed 16 Dec 2026 | B33  | Main thread (Claude Opus): #216's fix rebuilt on main by cherry-picking the lane's commits, migration 20261216021000, pgTAP re-run on the local stack.                                                  |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Recorded in full                                              |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Tue 15 Dec 2026 | B33 | Decided by Claude (technical; issue #216, from #205's security review; the main thread's request). The latest insert quote's numbers on `ride_requests` (`latest_quote_id`, `detour_m`, `detour_s`, `pickup_eta_at`, `campus_eta_at`, `breaks_promise`) are computed over the trip's live stops, so the request's passenger could trace other riders' pickups by asking, reading and withdrawing. The table's select becomes a column grant without them, for every member, as `trips.route_line`'s; the driver reads them through a definer RPC's DTO (M29's data layer). 02 §6.4.3's grant line and the data inventory narrow to match the design's "shown to the driver". `private.check_insert_quote` also refuses an insert quote that its trip's driver did not ask for. | `20261216021000_b33_quote_columns.sql`; 02 §6.4.3; rls-matrix |
