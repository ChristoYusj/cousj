# b38a-live-send-typed

B38a: the driver sends only a typed, parsed position (live review 17 Dec, L4), and the throttle's 5 s spacing cannot be
bypassed by fix times that run backwards or by a caller that leaves out the wall clock (L5).

## CHANGELOG

### Fixed

- B38a: `LiveChannel.send` takes a `LivePos` and parses it with `@cousj/schemas` (`parseLivePos`, strict: no extra key,
  no free text, 4-decimal coordinates, 10 m accuracy steps, 15° heading steps, no coordinate while `starting`); the
  parsed copy is what goes out, and a payload that fails the parse is not sent (`live_payload_invalid`).
- B38a: the live throttle needs the wall clock (`wallMs`), drops a fix whose time is before the last send, and drops a
  fix whose timestamp or `wallMs` is not a finite number.

## AI-USAGE

| Date            | Step | What was done                                                                                                 |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): tests first, then the strict `pos` schema, the typed send and the throttle fix. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Source                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Thu 17 Dec 2026 | B38a | Decided by Claude (technical): the `pos` shape moves to `@cousj/schemas` (`LivePos`, `parseLivePos`) so the sender and the passenger's watcher parse one definition; `arrived` may carry a position like `moving`; `eta.stops` is cut to 4 in `buildPos`, so a longer list from the ETA port cannot make every send refuse. A fix time before the last send counts as no time passed and the fix is dropped; the one exception is a device clock set back (`lastSentAt` more than 30 s ahead of the wall clock, which fix times inside the 30 s window cannot cause): the last send is forgotten so sharing does not go dark until the clock catches up. `buildPos` cleans the ETA (whole seconds in 0..86399, a stop with no number left out, `seq` strictly rising) and rounds the fix time, so one bad ETA or an iOS fractional time never makes the schema refuse every message. Accepted and not fixed: a mock source with rising stamps can still make a short burst (about 6 to 13 sends) at one wall instant, since a wall-clock spacing would drop a legitimate batched iOS delivery; the long-run rate stays at most one per 5 s and nothing leaks (Opus critique, low). | 08 L-1, 04 §5.4, review |
