# b39-evidence-test-flake

The report evidence test no longer mistakes a timestamp for a coordinate (B39, pgTAP 39-reports test 36).

## CHANGELOG

### Fixed

- B39 (tests): the "no coordinate in the evidence" check of the report test matched a timestamp whose second field
  was 33 or 34 with a fraction (about 1 run in 10 to 20). Timestamps are now stripped before the unchanged coordinate
  pattern runs, and two new assertions prove a timestamp passes and a coordinate beside one is still caught.

## AI-USAGE

| Date            | Step | What was done                                                                                                                           |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B39  | Cloud thread (Claude Sonnet): fixed the flaky coordinate check in pgTAP 39-reports test 36 (timestamps stripped first), plan 99 to 101. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                           | Recorded in full                              |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Wed 16 Dec 2026 | B39 | Decided by Claude (technical; flaky test): strip ISO timestamps from the evidence text before the coordinate pattern `3[3-4]\.[0-9]{3,}`, which stays unchanged, rather than pinning `now()` (the evidence takes `captured_at` and each `sent_at` from the clock). Not taken: loosening the pattern, which would weaken the check. | `supabase/tests/database/39-reports.test.sql` |
