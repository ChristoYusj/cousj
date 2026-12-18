# b38a-live-switch

B38a client part 1b, third half (HF part B3): the sharing task moves to a new topic when the roster changes (04 §5.2, 08 L-6).

## CHANGELOG

### Added

- B38a: the driver's sharing task can move to a new session's topic (`switchLiveTopic`) when a passenger leaves the roster, keeping the updates, the start zone and the message count.

## AI-USAGE

| Date            | Step | What was done                                                                    |
| --------------- | ---- | -------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): `switchLiveTopic` and its race guards, with tests. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full       |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Fri 18 Dec 2026 | B38a | Decided by Claude (technical; B38a client part B3): `switchLiveTopic(session)` joins the new topic first and closes the old channel only after, so a failed join rejects and the old channel stays (its session is already ended on the server, so the caller must then stop or retry and stop; an earlier overlapping call returns without error, only the latest call's rejection counts); a switch to the session already in use is a no-op (joining it again would never settle); a start that fails after a switch leaves the switched channel too; a stop during the join wins; of two overlapping switches the last call wins; a rejoin or a failed send that ends after a switch closes only its own channel. Nothing calls it yet: what tells the driver's app to switch (the `roster_changed` status, a call to `start_live_session`) is the next part. | 04 §5.2, 08 L-6, AC-09 |
