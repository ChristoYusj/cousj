# b32-invite-passenger-screen

B32 part 4a: the passenger answers a driver's invite on M29 (05 M29; 03 §4.5, DL-13).

Notes as built: `RequestRoute` now opens a pending invite to me in `InviteAnswer` instead of the closed state. The pickup range (4 minutes centred on the quoted stop time, 03 §3.7) comes only from the passenger's own invite quote (`quoteInvite`, trip-quote's `invite` mode with the invite id); until it is in the line says "Working out your pickup time" and Accept waits, Decline does not. Accept sends the shown quote's id with `ackLateRisk: false` always (03 §4.5 step 16: the driver acknowledged when inviting), and route_changed or quote_expired asks for a new quote with the S-STALE line, as the driver's screen does. `accept_ride_request`'s new `invite_stale` outcome (DL-13, migration 20261221100000) was refused by `parseRideRequestAccepted` as a malformed answer; it is now read and shows a closed state with its own words ("The trip changed, so this invite is no longer open. The driver can invite you again."). Left: M29's map for a passenger (their teal pin and the dashed route; not built), the X3 price line, and the passenger's side of the Requests tab's Sent card for an accepted invite. A driver who opens their own invite on this route (only by a hand-made link; To answer cards and invite.created pushes go to the passenger) sees the screen but cannot answer: the invite quote is refused so Accept stays off, and Decline answers not_found, which shows the closed state.

## CHANGELOG

### Added

- B32: a passenger can see a driver's invite with its pickup time and accept or decline it, and an invite that went stale says so.

## AI-USAGE

| Date            | Step | What was done                                                                           |
| --------------- | ---- | --------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): the passenger's invite screen on M29, accept and decline. |
