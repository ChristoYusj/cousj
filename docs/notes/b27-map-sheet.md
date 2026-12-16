# b27-map-sheet

B27 part 1a: the map screens' bottom sheet and CousjMap's camera handle.

## CHANGELOG

### Added

- B27 part 1a: `AppBottomSheet`, the map screens' three-height sheet with its handle button and the ActionBar
  pinned under it; CousjMap gains a camera handle (centre on a point, zoom kept inside 5 to 20) and tells the
  screen where the map came to rest.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B27  | Cloud thread (Claude Opus): carried the B27 lane's map sheet and CousjMap camera handle (written Tue 15 Dec, Opus) onto main, split from the pin picker screen (1b). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Tue 15 Dec 2026 | B27 | Decided by Claude (B27 part 1a, the map sheet; the open points of B27's S0-66 bullet). (1) `AppBottomSheet` keeps three snap points with `enableDynamicSizing` off: the peek is the 48 dp handle row + the measured peek + the measured bar, the half puts the sheet's top at mid-screen, the full at the status bar + 96 (120 of 800 on Android); (2) the ActionBar is drawn outside the sheet, pinned at the bottom and above it in z-order (not the sheet's footer), and the list pads its end by the bar's height, so the content scrolls under the bar and no part of the sheet covers it; (3) the handle is our own 48 dp button inside the sheet (`handleComponent` null), named "Show more", or "Show less" at full (S0-93). |                  |
| Tue 15 Dec 2026 | B27 | (Continued.) (4) The map's credit and buttons follow the sheet's resting height, not each frame of a drag (they jump, not slide); (5) the jest mock of `@gorhom/bottom-sheet` is an ES module, so a default import is the sheet. Open: the iPhone's 34 pt corners and the sheet's upward shadow (no token yet).                                                                                                                                                                                                                                                                                                                                                                                                                      |                  |

## steps-status

```yaml
steps:
  B27:
    status: in-progress
    notes: 'part built: the location guard, a lint rule that refuses requestBackgroundPermissionsAsync, useBackgroundPermissions and startGeofencingAsync in every app TypeScript file (08 L-2); the database reads list_places and get_my_recent_pins; the map sheet AppBottomSheet and the CousjMap camera handle; the pin picker M17 to come'
```
