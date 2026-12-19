# b32-m28-entry-points

B32 M28 part P5: the entry points into Find passengers, and the Maestro flows find-02 and find-03.

## CHANGELOG

### Added

- B32 (M28 part P5): a driver can open Find passengers from "Find passengers now" on the Published page and from a "Find passengers" row on a scheduled trip that still has a seat left. Two Maestro flows (find-02, find-03) are written for the driver's side; they have not been run.

## AI-USAGE

| Date            | Step | What was done                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------- |
| Sat 19 Dec 2026 | B32  | Cloud thread (Claude Sonnet): tests first, then the two entry points and the find-02 and find-03 flows. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source                     |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Sat 19 Dec 2026 | B32 | Decided by Claude (technical; M28 part P5). M26 shows Find passengers as the first row under the Passengers header (the sheet has no bar yet) and only while the trip is scheduled with a seat left; the "matching pin count" badge of 05 M26 is not drawn, since reading it would spend the rate-limited pin search on every visit to the trip (08 §14.2). "Find passengers now" on M21 replaces to the trip's page and pushes M28 on top, so Back should land on the trip (a jest mock shows the order of the two moves, not expo-router's result; unverified on a phone). | 05 M26, M21, M28; 08 §14.2 |

## steps-status

```yaml
steps:
  B32:
    status: in-progress
    notes: 'parts 1a (table), 1b (pin RPCs), 1c (expiry, recent), 2 (the area search for drivers), the invites (create, accept, decline, withdraw, the invite quote) and the driver screen M28 (pins, sheet, Invite, entry points from M21 and M26) landed, and the passenger answers an invite on M29; open: M24, the passenger posting a request pin (no client yet), the pin refine, the map chips (B14b), and find-02 and find-03 on a phone'
```
