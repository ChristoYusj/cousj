# b39-reports-db

B39 part 2: the reports table, `create_report` and `list_my_reports`.

## CHANGELOG

### Added

- B39 (part 2, reports, 02 §6.7.2, 03 §4.9): `public.reports` with frozen server-built evidence (06 §9.3 v1),
  `create_report` and `list_my_reports`; a block, either way, never stops a report (the student, 15 Dec).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                       |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B39  | Lane L16 (Claude Sonnet): the reports table, create_report, list_my_reports and pgTAP 39-reports, tests first; two review rounds and /security-review by Opus.                                                      |
| Wed 16 Dec 2026 | B39  | Cloud thread (Claude Opus): rebuilt part 2 on main (own commits only), renumbered the migration, restored `trip.edit` in the re-created audit catalogue, the 08 amendments, regenerated files, review and critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recorded in full |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Tue 15 Dec 2026 | B39 | Decided by Claude (technical; B39 part 2): `p_target_id` is text; the evidence CHECK is strict (schema must be 1); evidence is frozen by a trigger for every role; `report.received` is written directly (emit never notifies the actor); the dedupe key is reporter + target + category, and a repeat that adds the conversation is a new report; report history is a request (any state) or a conversation; faculty only when the reporter saw the person card. The student answered "reports ignore blocks" on a card (15 Dec 18:05 UTC).               | 02 §5.3, 03 §4.9 |
| Wed 16 Dec 2026 | B39 | Decided by Claude (B39 part 2, open items): (1) the audit code `report.create` {target_kind} joins 08 §13.4's catalogue; (2) the categories that ship are 02 §4's `report_category` (02 is the higher source), 08 §13.2 amended; (3) a suspended or banned member stays refused as a reporter: 03 §4.9's ride context is 02 §5.3's, which needs an active viewer, so the code follows the design; (4) releasing `legal_hold` belongs to B40 (`admin_dismiss_report`) and B43 (held threads), with the test that closing one of two reports keeps the hold. | 08 §13.2, §13.4  |
| Wed 16 Dec 2026 | B39 | Decided by Claude (B39 part 2, Opus critique): the dedupe holds per thread (a newer thread with the yes makes a new report) and a message report repeated with the yes is new when the first one lacks its neighbours; `conversations_touch` now skips an update that changes only `legal_hold`, so the reported member cannot see a hold through `updated_at` (08 :587).                                                                                                                                                                                  | 03 §4.9          |

## steps-status

```yaml
steps:
  B39:
    status: in-progress
    notes: 'part 2 merged: public.reports, create_report, list_my_reports; part 1 (block_user) and part 3 (screens) next'
```
