# b15-insert-quote-db

The database side of trip-quote's insert mode (B15 part 5a).

## CHANGELOG

### Added

- B15: `public.begin_insert_quote`, the trip-quote function's own-token check before an insert quote (the request
  pending on a trip the caller drives, never across a block, a free seat, the shared 30-a-minute limit), and
  `svc.insert_quote_context`, the function's read of the trip, its live stops and legs, the request's pin and label,
  the campus end, the settings and the holidays.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                  |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B15  | Cloud thread (Claude Opus): rebuilt the insert mode's database side on main (begin_insert_quote, svc.insert_quote_context), tests first, migration renumbered. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Source                      |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Tue 15 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 part 5a, `trip-quote` `insert`, database side). (1) A second client RPC, `public.begin_insert_quote(p_request_id)`, rather than more arguments on `begin_trip_quote`: the request names the trip, so the call takes one id. (2) Only the trip's driver, never across a block, as `accept_ride_request` (#216); the requester's and invitee's quotes wait for B32. (3) A full trip is refused with `seat_unavailable` (accept's code) before any routing, since accept keeps the request pending and the store takes at most six stops. (4) One limit counter with publish quotes. (5) `svc.insert_quote_context` reuses `svc.quote_context` for the campus end, settings and holidays, and returns the stored legs so the function can reuse them. | 03 §4.3 as built; 04 §3.3.2 |

## steps-status

```yaml
steps:
  B15:
    status: in-progress
    notes: "part merged: the database slice publish_trip needs (private.route_quotes, svc.store_route_quote for publish quotes, private.check_publish_quote); part 4a: private.route_cache, svc.store_route and svc.read_route; part 3b: @cousj/net (safeFetch) and the traffic adapter (none); part 3a: the ETA model (private.plan_stop_times and its helpers, the eta.* settings, _shared/eta-model.ts, the golden ETA-1 to ETA-8 in pgTAP and Deno); part 3c: trip-quote's database side (public.begin_trip_quote, svc.quote_context and five settings); part 3d: the trip-quote Edge Function, mode publish, and quotePublish in @cousj/api-client; part 5a: insert mode's database side (public.begin_insert_quote, svc.insert_quote_context); the function's insert mode, the other modes, the OSRM service and route-retry to come"
```
