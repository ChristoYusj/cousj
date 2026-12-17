# b42-dispute-reads

B42 part 1: the contests' two staff reads, `admin_list_disputes` and `admin_get_dispute` (06 §9.4, §10).

## CHANGELOG

### Added

- B42 (part 1, 06 §9.4): `admin_list_disputes` (the contests queue: filters subject, status and decision, keyset pages
  of at most 50, oldest first, an overdue flag) and `admin_get_dispute` (one contest with its timeline, whether
  « I'm here » came before « Absent », the parties' 12-month history and the related contests on the booking). A
  moderator or an admin with MFA only. The detail is audited as `dispute.view`. No e-mail, member role or coordinate in
  either answer: the evidence keeps only its three buckets.

## AI-USAGE

| Date            | Step | What was done                                                                                |
| --------------- | ---- | -------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B42  | Cloud thread (Claude Sonnet): the contests' two staff reads, tests first (part 1, database). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Source            |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Thu 17 Dec 2026 | B42 | Decided by Claude (technical, easy to undo; B42 part 1). The queue refuses the filter key `money_held` (and any unknown key) until X6's wallet exists; the queue is oldest first on (opened_at, id) with a cursor, the limit is moved into 1 to 50 (default 20). The overdue flag reads `moderation.contest_target_h` and uses 120 h until that setting is registered. A party's history counts, over 12 months and without the contest being read, the contests they opened and received, and the decisions `void` and `uphold` for or against them; the conflicting no-show outcomes count for neither side. A user's chip is `{id, display_name}` and is null when the profile is gone (the page shows "Deleted member").                                                                                                                                                                                                                                                                                                     | 06 §9.4 as built  |
| Thu 17 Dec 2026 | B42 | Decided by Claude (technical; B42 part 1). `dispute.view` joins the audit catalogue with the one field `subject` (06 §17 already names the code); `private.audit_catalogue()` is replaced whole, main's list plus that entry. The timeline carries the booking's and the trip's own arrival events with the side that tapped (driver, passenger, system), never an actor id, and keeps only `dist_bucket`, `acc_bucket` and `dwell_s` of the evidence. The booking block shows only its status and times (the design's accepted and promised-pickup rows; the inventory gains `staff` for those four columns), never the pickup place. The inventory's `visible_to` for the other columns the detail reads (the contested mark, the trip and the party names) still lacks a staff entry: a follow-up in part 2, since 06 §9.4 asks for them. The measured lateness waits for B38c's `late_arrival`; the money block waits for X6. `staff.contest_new` already comes from `open_contest` (B38), so this part adds nothing for it. | 06 §9.4, 02 DM-10 |

## steps-status

```yaml
steps:
  B42:
    status: in-progress
    notes: 'part 1: admin_list_disputes and admin_get_dispute (database); admin_resolve_dispute and the C04 page next'
```
