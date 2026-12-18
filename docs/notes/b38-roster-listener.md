# b38-roster-listener

B38 part 1e, the app half: the app listens for roster.changed on the trip topic (05 §8, 02 §7.2).

Notes as built: `parseRosterChanged` (schemas) accepts `{trip_id}` and Realtime's own optional `id`, and refuses any other field. `subscribeTrip` takes an optional `onRosterChanged`; `useTripTopic` passes one that reads the trip again, as for trip.updated. The int test on the real stack shows the handler is called for a plain booking insert, and that the delivered payload carries `id`.

## CHANGELOG

### Added

- B38: the trip page reads the trip again as soon as a seat is booked, boarded, cancelled or dropped off, from the trip channel's roster message.

## AI-USAGE

| Date            | Step | What was done                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the roster.changed parser, subscribeTrip handler and useTripTopic wiring. |
