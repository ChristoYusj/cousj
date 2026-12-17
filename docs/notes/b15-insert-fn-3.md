# b15-insert-fn-3

trip-quote's insert mode, the handler (B15 part 5b, last of three parts). B15's status line moves in a later note,
once the insert-quote database note is folded (two notes may not set one step field).

## CHANGELOG

### Added

- B15: `POST {mode: "insert", request_id}` in the trip-quote Edge Function: the driver's quote for accepting one
  pending request, checked by `begin_insert_quote` with the member's token, computed on `svc.insert_quote_context`
  and stored through `svc.store_route_quote` with its detour, campus arrival, promise check and shifts.

## AI-USAGE

| Date            | Step | What was done                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B15  | Cloud thread (Claude Opus): the insert mode's Edge Function, part 3, the handler and its tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Source           |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B15 | Decided by Claude (technical, easy to undo; B15 part 5b, `trip-quote` `insert`, the handler). (1) A context refusal after a race (`PT404` or `PT409` from `svc.insert_quote_context` itself, never PostgREST's own 404) goes back as `begin_insert_quote`'s would; the store's `stale` route version becomes `route_changed`, a request no longer pending `invalid_state`, any other refusal a 500. (2) The answer adds `route` and `stops [{seq, kind, stop_id, eta_at}]` to 03 §4.3's list for 05 M29; no traffic hint (X2 `none`), no price (X3 off). | 03 §4.3 as built |
