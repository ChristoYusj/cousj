# b36-4c-2-cancel-trip

The driver's Cancel trip (M31 as a sheet over M26), B36 part 4c-2.

## CHANGELOG

### Added

- B36 (part 4c-2, Cancel trip): the driver's trip page has Cancel trip, in red, while the trip is scheduled or
  boarding; the sheet shows the server's terms (how many passengers are notified and fully refunded, and on a late
  cancel the late line and a required reason), and the trip shows Cancelled afterwards.

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Recorded in full |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Tue 15 Dec 2026 | B36 | Decided by Claude (technical; B36 part 4c-2, lane L12). (8) M31 for the driver is a ConfirmSheet over M26 (S0-67, S0-110), drawn by the driver's page, not 05 §3.2's `trip/[tripId]/cancel.tsx` route; it reads `get_cancel_terms` each time it opens and cancels with `ack_late` = the terms' `counts_as_late`; `late_fee_not_acknowledged` reads the terms again. (9) With no passenger, the sheet says "No passenger has a seat on this trip." (10) AppButton and ConfirmSheet's action take an `accessibilityLabel`, so the destructive button repeats its consequence (05 M31 A11y). Notes as built: the weekly scope waits for B29; the reason's text is at most 140 characters (03 `cancel.driver_reason_max_chars`). |                  |
