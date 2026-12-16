# b36-4b-my-trips

The Trips tab (M12) wired to `list_my_trips` (B36 part 4b).

## CHANGELOG

### Added

- B36 (part 4b, the Trips tab): My trips shows the member's trips from the server, Upcoming for the next 31 days and
  Past for the last 30, filtered by Driving or Riding, each with its state (Open, On the way, Changed · review, You
  cancelled, and the rest of the status table); a trip still running stays in Upcoming, and the tab reads again when
  it comes back into view.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B36  | Lane L12 (Opus): B36 parts 4a and 4b, the typed calls for the B36 RPCs and the Trips tab wired to `list_my_trips`, tests first; Sonnet reviews and a security review for the calls.                       |
| Wed 16 Dec 2026 | B36  | Main thread (Claude Opus): part 4b rebuilt on B28 part 4 by cherry-picking the lane's commits; the routes test's fake client conflict with B35 3b's merged by hand (one helper answers both lists empty). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Tue 15 Dec 2026 | B36 | Decided by Claude (technical; B36 parts 4a and 4b, lane L12). (1) The app's B36 calls send `occurrence` only (B29, B37 bring the weekly scopes) and never a fee; an answer about another booking or trip, an older `edit_seq` or a list row outside the range or of the other side is `unknown`. A change's field the app does not know is left out, not shown raw. (2) My trips reads two ranges, Upcoming the next 31 days (the server's longest) and Past the last 30 (05 M12); a trip or seat still running stays in Upcoming after its departure; Past shows the latest first; the tab reads again each time it comes back into view. |                  |
| Tue 15 Dec 2026 | B36 | Decided by Claude (technical; B36 part 4b, lane L12). (3) A seat whose driver the server hides (a sanction) is left out of the list, as PassengerTrip shows no page for it. (4) Each row's state is 07 §5.7's; 05 M12's "Changed · review" (a confirmed seat with a change not yet kept) has no row there, so it takes the `edit` icon in the warning ink. (5) A seat to a campus whose stop is gone (a cancelled seat) shows its departure ("Leaves 07:30") instead of a pickup range.                                                                                                                                                    |                  |
