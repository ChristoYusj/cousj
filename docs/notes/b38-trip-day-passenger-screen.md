# b38-trip-day-passenger-screen

B38, Trip day (M36), the booked passenger's view, part B: the screen, the route and the strings, on the passenger page's parser.

## CHANGELOG

### Added

- B38: a booked passenger now stays on the trip day instead of the trip page. The peek holds the pickup range and the driver's promise (or "Leaves CST 17:30" from a campus), the driver and the ride status ("Ride hasn't started yet", "On the way · live"); the sheet holds my pickup, I'm on board, Driver didn't come (greyed with the server's time until it opens) and the quick replies; the bar is I've arrived once it opens, else Message the driver.

## AI-USAGE

| Date            | Step | What was done                                                                                                                             |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38  | Cloud thread (Claude Sonnet): the passenger's trip-day screen and route on `parsePassengerTrip`, tests first; critique by an Opus review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B38 | Decided by Claude (brief JC1 part B, as built): the route keeps a booked passenger on M36 (the passenger page) and sends anyone else to M26 as before; the screen reads `PassengerTrip` whole and shows only what get_trip gives (the driver's name and the passenger's own pickup, no other rider's stop or name); the live line is "Ride hasn't started yet" or "On the way · live" from the trip's status, the moving car and the live range are JB2; co-riders, Report trip at full height and the wrap-up (M40) stay owed. |                  |

## steps-status

```yaml
steps:
  B38:
    status: in-progress
    notes: 'built: the Navigate URL builders; the trip-day columns, reliability and arrival events, disputes; the trip clock, start trip, I am here and boarding; the no-shows, contests, arrival taps, auto-close and completion; the reads, the driver trip day and the booked passenger trip day (M36); left: M39 to M41, the pickup code, the wrap-up and the live car'
```
