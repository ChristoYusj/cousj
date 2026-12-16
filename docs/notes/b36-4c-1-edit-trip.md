# b36-4c-1-edit-trip

The driver's Edit trip (M30), B36 part 4c-1.

## CHANGELOG

### Added

- B36 (part 4c-1, Edit trip): the driver's trip page has Edit trip while the trip is scheduled; the page changes the
  seats (never below the seats booked) and the note, shows the time and the start as they are, says how many
  passengers will be told, and reloads the trip when another edit was made meanwhile.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                      |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B36  | Lane L12 (Opus): B36 part 4c, the driver's Edit trip (part 4c-1) and Cancel trip (part 4c-2) screens, tests first; split at the 600-line rule; a Sonnet review round and critique. |
| Wed 16 Dec 2026 | B36  | Main thread (Claude Opus): parts 4c-1 and 4c-2 rebuilt on part 4b by cherry-picking the lane's commits.                                                                            |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Recorded in full |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Tue 15 Dec 2026 | B36 | Decided by Claude (technical; B36 part 4c-1, lane L12). (5) M30 edits the seats and the note only until trip-quote's `edit` mode lands (B15): the departure, the promise and the start are shown as they are, not edited. Save changes sends only the fields that changed (an emptied note as none) with the `edit_seq` the driver saw and no quote; `version_conflict` reads the trip again and the form takes the new version (05 S-STALE). (6) SeatStepper takes a `min`, the seats booked. (7) M26 reads `get_trip` again when it comes back into view, not on its first focus, as the Trips tab does. Notes as built: M30's top bar copies PublishTopBar (07's AppTopBar is not built); the weekly scope waits for B29. |                  |
