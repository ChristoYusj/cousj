# b38a-realtime-id-live

The driver's live.ended and live.restart listeners never fired on a real Realtime server: it adds the message's own `id` to every payload it delivers, and the strict parsers refused that field (B38a part 6c).

## CHANGELOG

### Fixed

- B38a: `parseLiveEnded` and `parseLiveRestart` accept the `id` (a uuid) that Realtime adds to a delivered payload and keep nothing of it; any other extra field is still refused. Before this, the app's live.ended and live.restart handlers were never called outside the unit tests. A new integration test hands the real events of a block and of the kill switch to the app's own `openLiveChannel` and `subscribeLiveRestart`, and a mobile test runs the Start trip chain (task, restart watcher, live.ended listener) to show the listener stays on for the whole sharing time and is off after a stop.

## AI-USAGE

| Date | Step | What was done |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): live.ended end-to-end check; found and fixed the Realtime `id` field refused by two parsers. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                          | Recorded in full               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Fri 18 Dec 2026 | B38a | Decided by Claude: allow `id: uuid` (optional) in the live.ended and live.restart parsers instead of stripping fields before parsing; the same fault in the trip, chat and notification parsers is a separate PR. | live-ended.ts, live-session.ts |
