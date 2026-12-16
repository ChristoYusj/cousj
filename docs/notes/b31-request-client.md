# b31-request-client

The typed request calls and the requester's trip page (B31, client part).

## CHANGELOG

### Added

- B31: the typed request calls (`createRideRequest`, `withdrawRideRequest`, idempotent by the caller's key) and
  `getTrip`'s requester page (`parseRequesterTrip`: the caller's own request, the trip's ends, the other riders' stops
  as the search shows them).

## AI-USAGE

| Date            | Step | What was done                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B31  | Cloud thread (Claude Sonnet): carried the request client onto main; the code was Opus's work. |
