# b28-publish-flow

Moved from the logs by `pnpm docs:adopt`.

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Tue 15 Dec 2026 | B28 | Decided by Claude (technical; B28 part 3, the publish pages). (1) M16 mirrors the defaults of `trip.publish_min_lead`, `trip.local_time_window` and `trip.max_promise_span`: they are `staff` settings the app cannot read, and `publish_trip` checks again. (2) `getTrip` parses the driver relation only; B31 adds the requester's. (3) `listCampuses` reads `campuses` (`campuses_select`) with the picker's seven columns, through the real client (a narrow interface hit TS2589). (4) M38 grants the version of the published `live_location_notice` it shows; the sheet stays out of the publish index, so the find screens never load the legal and boot features. (5) M21 draws no Find passengers now until M28 exists; its disc is 64 dp (no 72 dp token). (6) M17 hands the point back through `lib/pin-result.ts` and the quote is B15's `quotePublish`, as agreed with those lanes. | B28 part 3 PRs   |

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                         |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B28  | Cloud lane L2: the publish calls (campuses, publish, the driver's trip page, the live-location grant) and M20, M38 and M21, tests first, two Sonnet review rounds and /security-review for the calls. |

## CHANGELOG

### Added

- B28 (part 3a, the typed calls): `listCampuses` (the active campuses by `sort`, the picker's columns only),
  `publishTrip` (one-off; no price, car, instant booking, notes or repeat is sent), `getTrip` (the driver's
  page) and `recordConsent` (a grant at the text version shown), each answer parsed by `@cousj/schemas`.
- B28 (part 3b, the last publish pages), fed by props: M20, the review ("3 of 3", the facts as rows, the
  visibility notice, Publish busy while it runs), M38, the live-location consent sheet (the published notice in
  full in a scrolling box, Share my location only once it has come, Not now records nothing) and M21, the
  Published page (Find passengers now and Add the return trip only where their screens exist). `ConfirmSheet`
  takes a content slot and a disabled action.
