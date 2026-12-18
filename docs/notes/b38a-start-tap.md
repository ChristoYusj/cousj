# b38a-start-tap

B38a client part 5b: the Start trip tap shares the driver's position, and the driver's trip page ends sharing when the trip is over (04 §5.1 to §5.3, 08 L-1, L-5, L-6).

## CHANGELOG

### Added

- B38a: the Start trip tap now shares the driver's position. After `start_trip` worked, the app checks the phone's location setup, starts a live session and the sharing task, and listens for a restart. The driver is told, in a sentence, when sharing did not start or stopped by itself, and the trip runs either way. Sharing ends when the driver's trip page reads a finished trip.

## AI-USAGE

| Date            | Step | What was done                                                                      |
| --------------- | ---- | ---------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): Start trip begins live sharing, notices, with tests. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Recorded in full             |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Fri 18 Dec 2026 | B38a | Decided by Claude (technical; B38a client part 5b): `beginLiveSharing(tripId, onStopped)` runs only after `start_trip` answered, from the tap, so a refused start shares nothing. A refusal to share leaves the trip running with a sentence and no penalty (04 §5.1): five `live.notShared.*` keys. A stop by itself (`expired`, `restart_failed`, and the new `ended` of the session check, #558) shows `live.ended.cap` or `live.ended.stopped`. The driver's trip page calls `endLiveSharing(tripId)` once `driverDay` reads `over` (arrived, completed, cancelled), whichever screen started sharing. Not built here: the stop notice reaches only the screen instance that started sharing (a driver who left and came back is not told), a `live.ended` listener on the live topic, `realtime.setAuth()` after an end, and sharing again after an app restart (no Start trip button once the trip has started). | 04 §5.1 to §5.3, 08 L-5, L-6 |
