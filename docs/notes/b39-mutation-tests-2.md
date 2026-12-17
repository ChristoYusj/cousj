# b39-mutation-tests-2

B39, B40 and B38a tests added after the 17 Dec 2026 mutation run (items 9 to 17, 19 to 21 and 23 to 25 of `audits/mutation-17dec.md`).

## CHANGELOG

### Changed

- B39, B40, B38a: new pgTAP tests pin the report inputs and the rule each refusal names, the faculty and sender labels
  of the evidence, the repeat of a message report, the report rate window, the report helpers (banned and deleting
  members out of every context), the queue's filter and cursor shapes, the 12-month count, the lifted sanctions, the
  20-row caps, a staff member who drives the reported trip, and the instant a live session expires. Tests only: no
  migration.

## AI-USAGE

| Date            | Step | What was done                                                                                                                      |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B39  | Cloud thread (Claude Sonnet): report and live-location tests from the mutation run, each proved by rerunning the mutants it kills. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source                             |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Thu 17 Dec 2026 | B39 | Decided by Claude: tests only, no function changes. Left untested on purpose: the `for update` locks (equivalent in serial pgTAP, item 18), and two `or` to `and` mutants in `report_context`'s null guard (equivalent: a null viewer or subject makes every later comparison false). Seen while testing: in a trip report `v_request_note` is never set (only the member path sets it), so the `or v_request_note is not null` part of the evidence faculty rule can never matter; no test pins it. | 17 Dec mutation run, items 9 to 25 |
