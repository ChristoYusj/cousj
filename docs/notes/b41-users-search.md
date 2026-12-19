# b41-users-search

B41 (C05): the console's member search page, `/users` (design 06 §9.5), part 1 of 2.

## CHANGELOG

### Added

- B41: the console's Users page searches members by name or e-mail address; each hit shows the account state, the staff roles and the month the member joined.

## AI-USAGE

| Date            | Step | What was done                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): the typed admin_search_users read, its parser and the /users search page. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                               | Recorded in full             |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Fri 18 Dec 2026 | B41 | Decided by Claude: the Users pages are two pull requests (the search, then the detail page `/users/:id`) because together they pass 600 hand-written lines; the search has its own typed call and parser (staff roles and member since), apart from the sanctions page's narrower one. | apps/console/src/pages/users |

## steps-status

```yaml
steps:
  B41:
    status: in-progress
```
