# b32-m28-sheet

B32 / M28 part P3: the driver's Find passengers screen, read only.

As built: The map draws the badge as a circle with the time only in the sheet row, until B14b's chip module lands (see `b32-m28-map`); the route passes one memoized `requestAreas` array. A row's a11y label reads name, "Verified", area and time, detour and "Invited" in one sentence; the first row is selected by default and again when the chosen pin disappears after a read. The peek shows the summary and the best match only; the trip line of 05 M28 is not drawn yet (the trip is already on the map and the page behind it). A trip no longer scheduled goes back to the trip page, and Back opens the trip page when there is no history. A failed pin read keeps the sheet's own Try again (one more read, rate-limited); it never reads again on focus.

## CHANGELOG

### Added

- B32 (M28 part P3): the driver can open "Find passengers" for a trip and see, over the map, the areas where members are looking for a ride along the route, with a sheet that lists them: how many match, each person's full name, the area and the time they need, and about how many minutes the stop adds. Tapping a row or a badge selects it. Inviting comes in the next part.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B32  | Cloud thread (Claude Sonnet): tests first (rows, areas, route), then `find-passengers.ts`, `PassengerPinRow`, `FindPassengersScreen`, `FindPassengersRoute`, the route file and `TripRouteMap`'s areas. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source                          |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Fri 18 Dec 2026 | B32 | Decided by Claude (product; M28 part P3). Until the Invite action (part P4), the bar holds only "Back to my trip" (a disabled or hidden Invite is a dead control, 05 M12), and that line is also the empty state's action (07 §5.11) instead of a second button in the sheet. The pin search starts only once the trip is read as the caller's own (the call is rate-limited, 08 §14.2); another relation, an unknown trip or a pin search that says not_found goes to the trip page, as the trip day does. The best match shows at the peek, the others at half, and the notes at full height only. | 05 M28, M12; 07 §5.11; 08 §14.2 |
| Fri 18 Dec 2026 | B32 | Student decision 18 Dec 2026 (S0-104's open point, answered on the student's instruction): the late-risk warning ("n min after your promise") shows only at Invite time, from the invite quote, and never on a search row; the rows show the cheap estimate ("about n min") only. This closes the 18 Dec coordinator decision logged in b32-m28-pins-read.                                                                                                                                                                                                                                           | 05 M28; S0-104, S0-109          |
