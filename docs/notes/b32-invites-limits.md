# b32-invites-limits

B32 part 3a, B1b2: the create_invite limit tests, and the pin search no longer lists a pin whose owner already rides that day.

## CHANGELOG

### Changed

- B32 (part 3a): the driver's pin search leaves out a pin whose owner already holds a seat for the same need, so a driver cannot learn that a member rides that day.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                        |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): the 40 create_invite limit and branch tests, two weak assertions strengthened, the live-seat filter in the pin search. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source                      |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| Fri 18 Dec 2026 | B32 | Decided by the coordinator (technical; B32), 18 Dec 2026. `search_passenger_requests` applies `create_invite`'s live-seat rule (03 §4.5 step 8): a pin whose owner holds a confirmed or boarded seat on the same direction and Beirut date, or on a trip whose window meets the searched trip's, is not listed. Before, the pin was listed and `create_invite` answered not_found, so the driver learned that the member rides that day. `create_invite` is unchanged. Left as accepted: its per-trip pending cap counts an expired, not yet swept invite, as the passenger's cap does not (low, from #560). | 03 §4.4, §4.5; 08 §9.2, V-3 |
