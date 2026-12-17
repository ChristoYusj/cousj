# b29-publish-series-client

B29, the typed client for a repeating commute (DS-02): `publishSeries` in `@cousj/api-client` sends `publish_trip`'s weekly repeat (P3b, #437), and `parsePublishedTrip` reads its answer. Part 1 of the app side ("Every week" in Offer a ride); the screens follow in part 2 once this lands.

Notes as built: the client sends `p_repeat` with the weekdays, the two local times and the first date, and no one-off instant, date list or price (`PublishRepeat`). The quote must leave at the repeat's local departure time (P3b's `quote_mismatch` rule), which the app part 2 ensures. A repeat's answer may hold no trip and no first departure (the series starts later, or every date is skipped), so `PublishedTrip.tripIds` may be empty and `firstDepartureAt` null; the schema still refuses a one-off answer that lacks its one trip and its departure or that names a departure with no trip, and `publishSeries` refuses an answer with no series, as `publishTrip` refuses one with a series. `PublishRepeat` leaves out `ends_on` and `skip_holidays` (the server reads them as none and true); a screen that needs either adds them. Design 08 §14.2's publish limit now says "10 publishes per Beirut day, a series counting once".

## CHANGELOG

### Added

- B29: the typed client publishes a weekly repeat (`publishSeries`); a published answer may hold a series with no trip yet.

## AI-USAGE

| Date            | Step | What was done                                                                                                             |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B29  | Cloud thread (Claude Sonnet): publishSeries and the published answer's series shape (HC part 1), with 08 §14.2's wording. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                         | Source                       |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| Thu 17 Dec 2026 | B29 | Decided by Claude (technical, easy to undo; B29 app side). Design 08 §14.2's publish limit is reworded to "10 publishes per Beirut day, a series counting once", to match 03 §4.2 step 9 and the server as built (the higher document 03 wins, CLAUDE.md "Who wins"). The app side is split in two pull requests: the client (this one), then the screens, to stay under 600 hand-written lines. | 08 §14.2; 03 §4.2 steps 3, 9 |
