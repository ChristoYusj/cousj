# b40-report-staff-target

B40 review finding M1: a moderator no longer takes or dismisses a report about a staff member (06 §2 R-11, §5.3), database only.

## CHANGELOG

### Fixed

- B40: a moderator can no longer take or dismiss a report whose target holds a staff role; an admin still can, and the
  moderator can still escalate it or release one they hold.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40  | Cloud thread (Claude Sonnet): the M1 fix from the Opus console review, tests first; critique by an Opus subagent, Round 2 and /security-review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Source                                                                         |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B40 | Decided by Claude (technical; it tightens a rule, 06 R-11 already says moderators do not act on another staff member). `admin_assign_report` (a moderator taking) and `admin_dismiss_report` answer `forbidden` when the report's target holds any `user_roles` row (a suspended moderator counts), after the party checks and before the state is read; an admin is not limited. Escalate stays open to the moderator and so does releasing a report they hold, so the moderator's path is to escalate to an admin; an admin may still assign such a report to a moderator, who can then only escalate or release it. | migration `20261219140001_b40_report_staff_target.sql`, 53-report-staff-target |

## steps-status

```yaml
steps:
  B40:
    notes: 'review M1 fixed: moderators take and dismiss no report about a staff member'
```
