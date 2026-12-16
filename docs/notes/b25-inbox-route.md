# b25-inbox-route

B25: the inbox route (M43), `(app)/notifications`.

## CHANGELOG

### Added

- B25 (M43's route, `(app)/notifications`): the inbox under its bar (Back and the title), read with `useInbox`;
  opening it asks for the mark, sent once the page answers or when the inbox closes first; a tapped row opens
  where `notificationRoute` leads, M68 under the bar for a row that leads nowhere valid (Back, Android's too,
  returns to the rows); older pages load as the list nears its end, one at a time, never after a failure or past
  the last page; a failed read shows Try again and Get help. No campus code on the second line until a campus
  read exists, and a row's M32 or M40 sheet waits for B36 and B39 (its trip's page opens).

## AI-USAGE

| Date            | Step | What was done                                                                                                                 |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B25  | Cloud thread (Claude Sonnet): carried the inbox route (M43) onto main, tests first (red 7 failed), then green; Opus critique. |
