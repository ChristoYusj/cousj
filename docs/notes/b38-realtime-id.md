# b38-realtime-id

Realtime adds its own message id to each broadcast it delivers, and the strict parsers of the trip: and conversation: events refused it.

Notes as built: Supabase Realtime delivers a database send as `{"id": <realtime.messages row id, a UUID>, ...the sent fields}`. `parseTripTopicUpdated` and `parseMessageCreated` are strict objects, so on a real socket they returned null and `subscribeTrip` and `subscribeConversation` never fired their handlers. Both now accept an optional `id` (a UUID, an `id: z.uuid().optional()` field in each parser) and drop it; every other extra field is still refused, and the id itself must still be a UUID. The proof is two int tests in `tools/realtime/user-topic.int.test.ts` that call the app's own `subscribeTrip` and `subscribeConversation` on a real local stack and first check, from the socket's frames, that the delivered payload really has the `id`. Not touched: `live.ended` and `live.restart` (another thread). There is no parser yet for `notification.created` (the Inbox does not listen to it) or `roster.changed` (b38-roster-changed: the client never listened); whoever adds one must take the same `id`.

## CHANGELOG

### Fixed

- B35, B38: the chat and trip live updates now reach the app from a real Realtime server, as proven on the local stack (the parsers accept Realtime's own message id).

## AI-USAGE

| Date            | Step | What was done                                                                                      |
| --------------- | ---- | -------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the trip and chat parsers take Realtime's message id; two int tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                               | Recorded in full                |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Fri 18 Dec 2026 | B38 | Decided by Claude: a broadcast payload parser lets Realtime's own `id` (a UUID, optional) through and drops it; every other extra field stays refused (strict object). | `docs/notes/b38-realtime-id.md` |
