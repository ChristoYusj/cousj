# b29-publish-repeat-app

B29, the app side of a repeating commute (DS-02): "Every week" in Offer a ride. M16 gets the switch under the times (05 S0-101: one weekday, the day chosen), M20 and M21 say "then every Monday", and Publish sends the repeat through `publishSeries` of `@cousj/api-client` (landed in #455).

Notes as built: the client sends `p_repeat` with one weekday, the two local times and the first date, and no one-off instant, date list or price (`PublishRepeat`, `seriesInput`). The quote is the draft's, for the first day at the same time of day, so the server finds its first stop leaving at the repeat's time (P3b's `quote_mismatch` rule). `publish_trip`'s answer for a repeat may hold no trip and no first departure (the series starts later, or every date is skipped), so `PublishedTrip.tripIds` may be empty and `firstDepartureAt` null; the schema still refuses a one-off answer that lacks its one trip and its departure, and `publishSeries` refuses an answer with no series. M21's Done opens the first trip, or My trips when there is none. The switch is a new `SwitchRow` in `src/ui`, read as one switch. Not built: a weekly trip's first-day min-lead error is still the one-off's (the first date is the chosen day), and a series whose first date is skipped as a holiday is not announced on M21.

## CHANGELOG

### Added

- B29: "Every week" in Offer a ride: the driver repeats a trip on its weekday, holidays skipped, and the published page says "then every Monday".

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                   |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B29  | Cloud thread (Claude Sonnet): the "Every week" switch, publishSeries and the weekly lines on M20 and M21 (HC part 2; the typed client and the 08 §14.2 wording landed in #455). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                        | Source                     |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Thu 17 Dec 2026 | B29 | Decided by Claude (technical, easy to undo; B29 app side, HC part 2). The app sends one weekday and no instant for a repeat, and the published page says "then every Monday"; a series with no trip yet sends Done to My trips. | 05 S0-101, S0-103; 03 §4.2 |
