# b46-admin-overview

B46 part 1: `admin_overview`, the counts behind the console Overview and the sidebar badges (06 §9.2, §8.1, §10).

## CHANGELOG

### Added

- B46 (06 §9.2, database): `admin_overview(p_campus_id)`, the counts for the Overview's "Needs you" list, its
  "Campuses this week" table and the sidebar's count badges: reports (open and unassigned, assigned to me, escalated,
  oldest open, overdue, and the queue's size for the sidebar badge), contests (open, overdue) and, per active campus, the trips of the next 7 days, their booked
  seats and the open passenger pins. All campuses, or one. A moderator or an admin with MFA only. Counts and campus
  labels only: no id of a person, a report or a contest, no name, e-mail or coordinate. Not audited.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B46  | Cloud thread (Claude Sonnet): the Overview's counts, tests first (part 1, database). Opus critique, a fix round, Round 2 and /security-review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Source                                                               |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B46 | Decided by Claude (technical, easy to undo; B46 part 1). 06 §9.2's "open", "unassigned" and "overdue" on the Reports tile are read as: oldest age over the queue's three states (open, in_review, escalated); open unassigned = state open with no assignee; assigned to me = in_review or escalated with the caller as assignee; overdue = state open (no first action yet) and older than `moderation.first_action_target_h` (default 48 h, the setting is not registered yet). A report with no trip is counted only under all campuses, as 06 §9.2 says; a report or a contest the caller is a party to is never counted (06 R-11; `private.is_report_party`, `private.is_dispute_party`), so a count never shows that it exists and each badge matches its list. "Booked seats" and "trips in the next 7 days" count trips that are not cancelled or lapsed and depart from now to now + 7 days; "open pins" are passenger requests in state open that have not expired. The closed campus is accepted as a filter and not listed. The sidebar's Reports badge is `queue_total`, the size of the queue as `admin_list_reports` lists it for the caller (found by the critique); it matches the list under all campuses, which is what the sidebar asks for. Only the Core tiles exist: the X tiles (fuel, vehicle review, traffic, wallet) come with their steps, each re-creating this function behind its flag. | migration `20261220100000_b46_admin_overview.sql`, 56-admin-overview |

## steps-status

```yaml
steps:
  B46:
    status: in-progress
    notes: 'part 1: admin_overview (database); the C02 Overview page and the sidebar badges next'
```
