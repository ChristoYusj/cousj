# b41-user-history

B41 part 3 (06 §9.5): `admin_get_user` returns the member's report links and moderation rows, database only. The console's Sanctions and Reports blocks (not built yet) read them.

## CHANGELOG

### Added

- B41 (part 3): the member detail the console reads now carries the 20 newest reports against the member and the 20 newest they filed (id, category, status, date), and the 50 newest moderation rows against them (action, dates, lifted, who decided, reason; the last two hidden on a member's own page), so the page can show its Sanctions and Reports blocks.

## AI-USAGE

| Date            | Step | What was done                                                                                                            |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): tests first, then the keys; Opus critique, Round 2 and /security-review on the exact head. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Source                                                                  |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41 | Decided by Claude (product; B41 part 3; 06 §9.5). No new RPC and no new `admin_list_reports` filter: `admin_get_user` carries `reports.received_recent` and `reports.filed_recent` (20 newest each: id, category, status, created_at; no note, evidence or people) and `sanctions` (50 newest `moderation_actions` rows against the member: id, action, suspend_days, starts_at, ends_at, created_at, lifts_action_id, lifted, actor chip, reason; no user_message, report_ids, content_ref, trip_id). A report the caller is a party to is left out of the links, as of the counts. The reason and the actor (staff-visible by 06 §9.5) are both null on the caller's own page (a member never reads the internal reason or the moderator, 02 §6.7.3) and when the decision closed a report the caller is a party to, so neither learns anything from them. Same audit row (`user.view`), no new fields. | migration `20261221130000_b41_user_history.sql`, 69-user-member-history |
