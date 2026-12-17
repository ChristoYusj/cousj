# b38a-driver-started-reads

B38a: `get_trip` and `get_home` return `driver_started_at`.

## CHANGELOG

### Added

- B38a (02 §7.1; 03 TR-3, T-START-1): the trip page of the driver and of a booked passenger, and Home's next ride,
  now say when the driver tapped Start trip, or nothing until they do. The app can then show "Ride hasn't started yet".

## AI-USAGE

| Date            | Step | What was done                                                                                          |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): driver_started_at on get_trip and get_home, tests first, mutants caught. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Source                  |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Thu 17 Dec 2026 | B38a | Decided by Claude (technical): `get_trip` returns `driver_started_at` to the driver and to a booked passenger, not to a requester (a pending request is not a seat; 02 §7.1 lists it for the driver and passengers). `get_home` adds it to `next_occurrence` by reading the trip the row names, so `list_my_trips` (My trips) is unchanged. The value is the driver's own tap, never the clock's `started_at`. The typed parsers (`@cousj/schemas` trip and home) are not changed here: they drop an unknown key, and the app part adds `driverStartedAt` with its first reader. | 02 §7.1, 03 TR-3, S0-58 |
