# b28-trip-page

The trip route and the driver's trip page (M26), and My trips' way in (B28 part 4).

## CHANGELOG

### Added

- B28 (part 4, the trip page and the way in): `(app)/trip/[tripId]` reads `get_trip`; the driver sees M26's
  sheet (the day and campus, the time line and promise, the seats left, the requests waiting), anyone else B31's
  passenger page. My trips' empty state now offers Find a ride and Offer a ride.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                         |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B28  | Lane L2 (Claude Opus): part 4, the trip route, the driver's trip sheet and My trips' empty-state buttons, tests first, with a Sonnet review round.    |
| Wed 16 Dec 2026 | B28  | Main thread (Claude Opus): part 4 rebuilt on B30's find wiring and B31's trip page by cherry-picking the lane's commits, no conflict, diff identical. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Recorded in full |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Tue 15 Dec 2026 | B28 | Decided by Claude (technical; B28 part 4, the trip page). (1) M26's driver sheet shows the title, a cancelled or completed strip, the time line, the seats left and the requests waiting (a row to the Requests tab); its passenger rows wait for B33's bookings, Edit and Cancel for B36, Find passengers for B32, the map and stop list for B14b. (2) The trip route hands every relation but the driver's to B31's PassengerTrip, with not_found as no page. (3) My trips' empty state gains Find a ride and Offer a ride now that both screens exist. | B28 part 4 PR    |
