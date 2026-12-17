# b38a-live-switch-race

B38a audit low L3: a live start cannot race the kill switch, and the expiry boundary is pinned.

## CHANGELOG

### Fixed

- B38a (03 §3.16, 08 L-3; live re-review L3): starting a live session now locks the privacy kill switch's row first,
  so a switch-off that lands at the same moment waits for the start and then ends the new session. Before, such a
  session could stay open with the switch off until its time cap.

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): the start's kill-switch lock and the expiry boundary tests (16 pgTAP, 6 mutants). |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Source                              |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Thu 17 Dec 2026 | B38a | Decided by Claude (technical, B38a audit low L3). `start_live_session` takes `FOR SHARE` on the `features.live_location` row before it reads the flag, rather than adding a fifth `live_session_while_switched_off` invariant to B47: the lock closes the race (a switch-off UPDATE waits, then `live_ends_switch` sees the committed session), while an invariant would only report the leak a day later. Proved on a real two-session run (the switch-off waited 4 s for the start to commit and ended the session; without the lock the session stayed open with the switch off) and in pgTAP by reading the row's lock mode with `pgrowlocks` (a contrib extension created and rolled back inside the test; `xmax` cannot tell, a foreign-key check marks the row too, and `pg_locks` lists no row locks). The expiry boundary (`now() < expires_at`, the start's `>` and `<=`) is pinned for `rls_can_watch_live`, `rls_can_send_live` and `start_live_session`. | 03 §3.16, 08 L-3, live re-review L3 |
