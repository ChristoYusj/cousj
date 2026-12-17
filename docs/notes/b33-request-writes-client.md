# b33-request-writes-client

The typed calls for the driver's answer to a request (B33): `acceptRideRequest` and `declineRideRequest`, with their
parsed answers. Nothing calls them yet; M29's route comes after the reads and the Requests tab.

## CHANGELOG

### Added

- B33: `acceptRideRequest` and `declineRideRequest` in `@cousj/api-client`, with `parseRideRequestAccepted` and
  `parseRideRequestDeclined` in `@cousj/schemas`. Accept sends the request, the shown quote, the late-risk answer and
  a key, and no price; an expired request or an unavailable passenger is an outcome, `route_changed` and
  `quote_expired` are error codes.

## AI-USAGE

| Date            | Step | What was done                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B33  | Cloud thread (Claude Sonnet): the typed accept and decline calls, tests first, critical. |
