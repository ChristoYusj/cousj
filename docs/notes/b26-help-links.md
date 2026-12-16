# b26-help-links

B26: "Get help" on every error screen opens M67 (S-ERR's `onHelp`, required since 05 §4.1's note of Fri 27 Nov 2026).

## CHANGELOG

### Added

- B26: every error state with nothing loaded has "Get help", which opens Help & contact (M67): the inbox, the
  charter, the legal viewer, the Requests tab, the restricted page, search results and its Find page, the trip
  page and Edit trip, My trips, the person card, Profile and Edit profile (and its faculty list), the chat list and
  a conversation, the blocked members and My reports screens, and the sign-in page (the help page is public, so it
  opens signed out too).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                      |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Wed 16 Dec 2026 | B26  | Cloud thread (Claude Sonnet): carried the B26 help links onto main and wired `onHelp` on the 14 error screens main gained since (tests first, 14 red, then green). |
