# b32-invite-quote-a

B32 part 4, part A: the database side of trip-quote's `invite` mode, the quote that `create_invite` and the passenger's acceptance both check.

## CHANGELOG

### Added

- B32 (part 4, database): the route quote for an invite can be started. The trip's driver, and the invite's passenger, can ask for one; the Edge Function and the app follow.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): the database side of trip-quote's invite mode (`begin_invite_quote`, `begin_invite_quote_for_request`, `svc.invite_quote_context`); tests first, db suite green. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Recorded in full                        |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; B32 part 4). trip-quote's `invite` mode: `public.begin_invite_quote(trip, pin)` takes two askers, the trip's driver for an open pin that matches the trip (the same match `create_invite` requires, so a quote never prices a pin the driver could not invite) and the pin's owner for the pending invite on it; everyone else, a block either way and a pin an invite could not go to are `not_found`. `svc.invite_quote_context` reads the pin as the new stop with the area's locality as its label (S0-96: the typed label never reaches a quote) and `match.detour_bucket_s`. The passenger, who holds the invite's request id and not the pin's (`get_ride_request` does not return it), sends `{mode: 'invite', request_id}` (a later part): `begin_invite_quote_for_request` resolves the trip and the pin from the invite, the caller being its pending passenger (coordinator's request, 18 Dec). | 03 §4.3, §4.5; 02 §6.4.2; 08 V-3, S0-96 |
