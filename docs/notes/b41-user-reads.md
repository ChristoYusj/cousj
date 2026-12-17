# b41-user-reads

The console's user reads (B41 part 1): admin_search_users and admin_get_user.

## CHANGELOG

### Added

- B41 part 1: the database reads of the console's users page: `admin_search_users` (an exact e-mail or a name fragment
  of three or more characters, at most 20 rows, 30 calls in 10 minutes, audited with the result ids) and
  `admin_get_user` (the member detail, audited; the e-mail for an admin only; the staff-only date of the Verified mark).

## AI-USAGE

| Date            | Step | What was done                                                                                                          |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B41  | Cloud thread (Claude Sonnet): the two user reads, tests first, with the rate limit, the audit and the DTO's key rules. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source  |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Thu 17 Dec 2026 | B41 | Decided by Claude (technical; B41 part 1). The DTO of `admin_get_user` leaves out, for now: the sanctions (they wait for B40's `moderation_actions`), the late arrivals (B38c adds the kind), the vehicle (X1), the ratings (X4) and the wallet button (the page). The e-mail search compares `private.identity_links.email` in lower case; the name search is a substring of the unaccented full name with its `LIKE` characters escaped. | 06 §9.5 |
