# b40-user-active-action

B40 part 6 (FC2d): `admin_get_user` returns the id of the sanction that stands against the member (06 §9.5), database only. The console's Decide panel (#523) passes it to `admin_lift_sanction`.

## CHANGELOG

### Added

- B40 (part 6): the member detail the console reads now says which sanction stands against the member (a ban, or the running suspension that ends last), so staff can lift it from the detail page.

## AI-USAGE

| Date            | Step | What was done                                                                                                     |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the key; critique by an Opus subagent, Round 2 on the staff read. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Source                                                                       |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (product; B40 part 6; 06 §9.3, §9.5). `admin_get_user` carries `active_action_id`: the unlifted ban, else the unlifted suspension still running that ends last (the action `account_status` reports), or null. One id, not a list: lifting a suspension that leaves another one running leaves the account suspended, and the next read returns the next id. A staff-only key on a staff read (the ids of moderation actions are not member data and appear in no member DTO); no column is added. The console keys its Lift button on `account_status` as well as on the id (a deleting account with a running suspension has an id but refuses a lift). | migration `20261220180000_b40_user_active_action.sql`, 63-user-active-action |
