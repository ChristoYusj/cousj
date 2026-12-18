# b41-users-decide

B41 (C05): the Decide panel on the console's member page, `/users/:id` (design 06 §9.5), and a fix to the older Sanctions page's queries.

As built: unlike design 06 S0-137 (reason field and one confirm button inside the panel), every step asks for its reason in the console's ReasonDialog, as the Sanctions page already did; a change of the account, made on either page, makes the next view of the member page read it again. `DecideControls` (apps/console/src/pages/sanctions) holds the step choice, the preview, apply and lift with their dialogs; `MemberPanel` keeps the member read and header. On the member page the lift uses `active_action_id` from `admin_get_user` (now parsed by `parseAdminUserDetail`, a missing key reads as none). Still owed on the member page: the Sanctions block (needs a DB part: `admin_get_user` returns no `moderation_actions` rows), report links (needs report ids in the answer or a member filter on `admin_list_reports`), ban, Manage roles, the X blocks, sidebar link, late-arrivals count.

## CHANGELOG

### Added

- B41: the member page has a Decide panel (warn, suspend for 7 or 30 days, lift the suspension that stands) in a right-hand column, using the page's own read of the member instead of a second one.

### Fixed

- B41: the Sanctions page no longer sends its member read, step preview or member search again when the window regains focus after a refusal.

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): the Decide panel on /users/:id, shared with the Sanctions page, plus refocus fix. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                    | Recorded in full             |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Fri 18 Dec 2026 | B41 | Decided by Claude: the member page's Decide controls are the Sanctions page's own component (DecideControls), fed by the member page's one admin_get_user read, so a visit writes one user.view row, not two; the old link to the Sanctions page goes; report links wait for a DB part (the answer has counts, no report ids, and admin_list_reports has no member filter). | apps/console/src/pages/users |

## steps-status

```yaml
steps:
  B41:
    status: in-progress
```
