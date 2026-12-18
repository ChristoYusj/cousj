# b40-involved-party

B40 part 3, L1 (06 §5.3, R-11): a staff member who is a party to a member does not sanction them. Database only.

## CHANGELOG

### Added

- B40 (L1): a moderator or admin can no longer warn, suspend or lift a suspension on a member they filed a report about in the
  last 90 days or shared a trip with in the last 30 days (or share one still to come). Another staff member acts instead.

## AI-USAGE

| Date            | Step | What was done                                                                                                                             |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the guard; critique by an Opus subagent, Round 2 and /security-review with a cross-check. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Source                                                                  |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (security; B40 part 3, L1; the main thread's call of 17 Dec, from the security audit's L1). The guard sits in `private.sanction_target`, so the preview, the warn, the suspend and the lift all take it, and it answers `involved_party` (403) like FB's report guard, not `forbidden` with a field. A staff member is a party to the target when (a) they filed a report naming them in the last `moderation.involved_report_days` days (90), whatever its status, or (b) they share a trip with them that departs no earlier than `moderation.involved_ride_days` days ago (30): as its driver or as a passenger with a live booking (not cancelled by anyone), on a trip that was not cancelled. A ride still to come counts, since a shared ride booked for tomorrow is as much a conflict as one that ended yesterday. Order: self-action, then unknown target (`not_found`), then the account state, then this, then the staff-target rule. Both windows are staff-editable settings (03 §1.6), not literals. | migration `20261220130000_b40_involved_party.sql`, 58-sanction-involved |
