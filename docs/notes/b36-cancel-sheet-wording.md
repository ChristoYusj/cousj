# b36-cancel-sheet-wording

The driver's cancel sheet no longer promises a refund while the wallet is off (B36; 05 M31, copy-notes conflict 21), and Home's map waits for its card's first measure so the credit line never starts low (B30 M11, owed from #559).

## CHANGELOG

### Fixed

- B36: the driver's cancel sheet says "{{n}} passengers will be told." and adds "and fully refunded" only when the wallet is on (X6).
- B30: Home draws its map, credit line and zoom buttons only after the card is measured, so the credit line is never one frame low.

## AI-USAGE

| Date            | Step | What was done                                                                                                |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B36  | Cloud thread (Claude Sonnet): tests first, cancel sheet wording without the refund, Home map waits for card. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source                                            |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Fri 18 Dec 2026 | B36 | Decided by Claude: the sheet follows copy-notes conflict 21 (S0-58: refunds exist only with X6). The Core line is "{{n}} passengers will be told." (key `trip.cancel.driver.notice`); the refund line (`trip.cancel.driver.refund`, now "told and fully refunded") shows only with the new prop `walletOn`, off by default. No member-readable flag reader exists in the app yet, so the page does not pass `walletOn`; whoever builds it (X6) wires it. 05 M31's driver line is amended to say so. | DriverCancelSheet.test, copy-notes.md conflict 21 |
| Fri 18 Dec 2026 | B30 | Decided by Claude: Home's map, its credit line and its zoom buttons wait for the card's first `onLayout` (height above 0), since the credit sits 8 dp above the card and had no height to sit on for one frame. Not checked on a device.                                                                                                                                                                                                                                                            | HomeScreen.test                                   |
