# b38-trip-topic

B38 part 1d: the trip day (M36) reads the trip again when the trip topic says it changed.

## CHANGELOG

### Added

- B38 (05 M36, §8): the trip day refreshes without a pull. While it is in view, the driver's and the booked passenger's day join the trip's private topic and read the trip again on each change (a booking, a cancel, an edit, a start, an arrival), each time the topic joins (a change between the first read and the join is never sent), and when the screen comes back into view. Typed `subscribeTrip` call and `parseTripTopicUpdated` parser.

## AI-USAGE

| Date            | Step | What was done                                                                                                 |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the trip topic client, its parser and the trip day's live refresh, tests first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38 | Decided by Claude (technical, easy to undo; B38 part 1d). The trip: topic is its own `subscribeTrip` in `@cousj/api-client` (a copy of `subscribeConversation`'s join and removal order, so chat.ts is untouched), and it hands on only an event whose trip id is the topic's. The parser is `parseTripTopicUpdated`, because `parseTripUpdated` already names edit_trip's answer. The only event the server sends on `trip:` today is `trip.updated` (private.broadcast); `roster.changed` and `eta.updated` of 02 §7.2 are not sent yet, so the screen listens to one event and reads `get_trip` again on it. The refetch also runs when the screen comes back into view, since the channel is removed on blur (05 §8: subscribe on focus). M26's page (TripRoute) already reads again on focus and does not join the topic yet. | `packages/api-client/src/trip-topic.ts` |
