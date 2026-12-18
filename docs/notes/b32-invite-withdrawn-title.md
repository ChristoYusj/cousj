# b32-invite-withdrawn-title

B32 part 3b3: a withdrawn invite shows the passenger "Invite withdrawn" in the inbox.

## CHANGELOG

### Added

- B32 (part 3b): when a driver takes back an invite, its passenger's inbox says "Invite withdrawn" instead of "Request withdrawn".

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                         |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): `withdraw_ride_request` names the invite's kind in the notice, the inbox maps it to "Invite withdrawn"; pgTAP and the inbox test first, db suite green. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Source                 |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (technical; B32 part 3b3). The notice for a withdrawn invite is still `request.withdrawn` (03 §3.20's catalogue and the push catalogue are unchanged), but its ctx now carries `kind` = `invite`; a seat request's notice to its driver has no `kind`. The app cannot tell the two otherwise (the ctx held only ids, campus and direction, and a per-row lookup of the request from the inbox would cost a read for each row). The inbox titles `kind` = `invite` "Invite withdrawn"; any other or missing `kind` stays "Request withdrawn". | 03 §3.20, RQ-4; 05 M43 |
