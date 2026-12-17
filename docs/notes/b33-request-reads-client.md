# b33-request-reads-client

The typed reads of the request boxes and of one request (B33; 05 M13, M29), for the Requests tab and M29's route.
No screen yet: those come in the next parts.

## CHANGELOG

### Added

- B33: `listRideRequests` and `getRideRequest` in `@cousj/api-client`, with `parseRideRequestList` and
  `parseRideRequest` in `@cousj/schemas`: the boxes of the Requests tab and one request for M29, each answer parsed
  before the app sees it.

## AI-USAGE

| Date            | Step | What was done                                                                          |
| --------------- | ---- | -------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B33  | Cloud thread (Claude Sonnet): the typed reads of the request boxes and of one request. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source           |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B33 | Decided by Claude (technical, easy to undo; B33's request reads in the client). (1) The parsed rows carry no role, faculty, e-mail, passenger or driver id and no price; another member is the id, the full name and `verified`, or null when the server hides them. (2) A row that cannot belong to the box asked for (another side, an invite in `to_answer`, a closed row in `sent`), a pending row already decided, a closed row with no decision time, or more than 50 rows is a malformed answer, as `listMyTrips` refuses a row outside its range. (3) As the other typed reads, the caller owns the 10 s limit and passes its abort signal. | 03 §4.5 as built |
