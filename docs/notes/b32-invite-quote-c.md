# b32-invite-quote-c

B32 part 4C: trip-quote's `invite` mode in the Edge Function handler, in both forms, and the app's `quoteInvite` calls.

## CHANGELOG

### Added

- B32 (part 4): a driver can ask for the quote of an invite and the invited passenger can re-quote before accepting; the app's API client has `quoteInvite` and `quoteInviteForRequest`.

## AI-USAGE

| Date            | Step | What was done                                                                                                                  |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): the handler's invite mode in both forms and the two api-client calls; tests first, suites green. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Source  |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; B32 part 4C). The handler's `invite` mode takes `{mode, trip_id, passenger_request_id}` (the trip's driver, or the pin's owner) or `{mode, request_id}` (the invite's passenger), the mode picking the keys; for the first form it checks that the ids `begin_invite_quote` answered are the ones asked, and a context answered for other ids is a fault. A store that finds the route moved is 409 `route_changed` (`field: trip_id`), one that finds the pin no longer open 404 `not_found` (`field: passenger_request_id`), any other refusal a bare 500, so no refusal tells the driver more than `begin_invite_quote` did. Recorded in full | 03 §4.3 |
