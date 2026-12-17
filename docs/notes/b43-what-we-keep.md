# b43-what-we-keep

The list page behind M58's first row, "What CoUSJ keeps about you" (B43, 05 M58; S0-126). The consents, export and
deletion pages (M59 to M61) and the retention jobs come in later parts. The lane's draft privacy notice
(`docs/legal/privacy-notice.md`) is not in this pull request: it is a legal text, for the student's legal batch, and
nothing here needs it.

## CHANGELOG

### Added

- B43: "What CoUSJ keeps about you" (`/privacy/what-we-keep`): each kind of data with how long it is kept, as plain
  text: the profile while the account exists, trips and bookings kept without the member's name after 12 months, chats
  read-only 7 days after the trip and deleted after 30 days unless a report holds them, and live position never stored.

## AI-USAGE

| Date            | Step | What was done                                                                                       |
| --------------- | ---- | --------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B43  | Cloud thread (Claude Sonnet): rebuilt the lane's M58 list page on main by cherry-pick of its files. |
