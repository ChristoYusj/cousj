# b27-pin-extras

## CHANGELOG

### Added

- B27 (part 2b, M17 finished): the `location_pin` consent is recorded on the first location grant; the privacy tip
  opens in full the first 3 times for a purpose, then the "About this point" row; a failed check offers Try again;
  `returnTo`, when it is one of the app's own paths, is where Confirm goes; the picker opens on a confirmed point a
  caller held.

## AI-USAGE

| Date            | Step | What was done                                                                                              |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B27  | Cloud thread (Claude Sonnet): the pin picker's consent, tip count, start point, retry and returnTo (2b-2). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Source          |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| Thu 17 Dec 2026 | B27 | Decided by Claude (technical, easy to undo; B27 part 2b-2). The `location_pin@v1` consent is recorded once per picker: at the first OS grant, or at the first use that gives a position (a permission given earlier, or in the OS settings), and again at a later use if the call failed; a failure is not shown, and the server ignores a repeated grant. The tip's count is one number per purpose in AsyncStorage (not personal data, never sent): open for the first 3 opens, then the row; a storage that fails shows the tip. The start point is a confirmed point a caller hands over (`setPinStart`, memory only, taken once), else Beirut; the newest recent pin joins when M17's lists land (W2c-2). Try again is offered for a network, timeout or unknown failure, never for a refused point. `returnTo` is followed only as the app's own path (one slash, plain characters, no `//`, no `..`, not `/pin`), through `router.dismissTo`; anything else goes back. The callers (M16, M22) do not yet call `setPinStart` or send `returnTo`. | 05 M17 as built |
