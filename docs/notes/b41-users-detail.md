# b41-users-detail

B41 (C05): the console's member detail page, `/users/:id` (design 06 §9.5), part 2 of 2 of the Users pages.

## CHANGELOG

### Added

- B41: the console's member page shows one member's identity, Verified date, attestations, report counts, reliability counts, block count and staff roles, with a link to the Sanctions page for that member.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): the typed admin_get_user read, its parser, and the /users/:id member page. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                | Recorded in full             |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Fri 18 Dec 2026 | B41 | Decided by Claude: the member page reads once per visit (no refetch on refocus or reconnect, even after a refusal), because each admin_get_user call is rate limited and audited as user.view; the Sanctions block waits for a DB part. | apps/console/src/pages/users |

## steps-status

```yaml
steps:
  B41:
    status: in-progress
```
