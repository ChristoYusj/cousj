# b15-trip-quote-db

Moved from the logs by `pnpm docs:adopt`.

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Recorded in full              |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Tue 15 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 part 3c, `trip-quote` `publish`, database side). (1) The caller check is a client RPC, `public.begin_trip_quote`, called by the function with the member's own token, so PostgREST checks the token and the caller is `auth.uid()`, as `search-trips` calls `search_trips`; it answers only the caller's id. (2) Any active member may quote; `publish_trip` keeps the attestation check, so M16 can quote before M08 (agreed with the offer-a-ride lane). (3) Settings and holidays come through `svc.quote_context` with the service key, so no staff setting reaches a member. (4) Five staff settings: `limits.quotes_per_min` (30), `route.max_snap_m`, `route.min_distance_m`, `route.simplify_tolerance_m`, `route.osrm_dataset_version` ("unset" until the first OSRM build). (5) The driver end's label: the nearest place's locality within 5 km, else its district within 20 km, else Lebanon. | 03 §4.3 as built; 04 §3.3, §9 |

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                  |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tue 15 Dec 2026 | B15  | Lane L11: the holidays and ETA-model branches brought up to main and renumbered; trip-quote's database side (begin_trip_quote, svc.quote_context, five settings), tests first. |

## CHANGELOG

### Added

- B15 (part 3c, trip-quote's database side, 03 §4.3): `public.begin_trip_quote`, the member's own call before a
  quote (an active member, the mode, an active campus, the direction, the pin inside the area, 30 a minute; it
  answers only the caller's id), and `svc.quote_context`, the function's read of the campus end, the settings, the
  holidays around the departure and the label of the driver's end; the settings `route.max_snap_m`,
  `route.min_distance_m`, `route.simplify_tolerance_m`, `route.osrm_dataset_version` and `limits.quotes_per_min`.

## steps-status

```yaml
steps:
  B15:
    notes: "part merged: the database slice publish_trip needs
      (private.route_quotes, svc.store_route_quote for publish quotes,
      private.check_publish_quote); part 4a: private.route_cache,
      svc.store_route and svc.read_route; part 3b: @cousj/net (safeFetch) and
      the traffic adapter (none); part 3a: the ETA model
      (private.plan_stop_times and its helpers, the eta.* settings,
      _shared/eta-model.ts, the golden ETA-1 to ETA-8 in pgTAP and Deno); part
      3c: trip-quote's database side (public.begin_trip_quote, svc.quote_context
      and five settings); OSRM, the trip-quote Edge Function and route-retry to
      come"
```
