# b38-trip-page-topic

B38 part 1e: the trip's page (M26) reads the trip again when the trip topic says it changed.

## CHANGELOG

### Added

- B38 (05 M26, §8): the trip's page refreshes without a pull. For the trip's driver and a booked passenger it joins the trip's private topic while in view and reads the trip again on each change, each time the topic joins and when it comes back into view, as the trip day does.

## AI-USAGE

| Date            | Step | What was done                                                                                                             |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38  | Cloud thread (Claude Sonnet): M26's route joins the trip topic through `useTripTopic` (a `join` flag added), tests first. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38 | Decided by Claude (technical, easy to undo; B38 part 1e). M26's `TripRoute` uses `useTripTopic` from part 1d in place of its own focus effect, so one hook owns both the topic and the read on coming back into view. The hook takes a third argument `join` (default true); M26 passes true only for the `driver` and `passenger` relations (05 §8 names the driver and a booked passenger), so a requester or a prospect never tries a join the server refuses (08 §6.8) and realtime-js never retries it; their page still reads again on coming back into view. A `join` that turns true after the first read is not a return into view, so it makes no read of its own: the join reads. The server already admits a booked, active, unblocked passenger to `trip:<id>` (B33 part 1b, #536 widened `private.rls_trip_participant`), so a passenger's join works here and on the trip day (part 1d). No api-client or schemas change: part 1d's `subscribeTrip` and `parseTripTopicUpdated` are used as they are. | `apps/mobile/src/features/trip/useTripTopic.ts` |
