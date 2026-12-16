# b35-chat-reads-plan-count

Why `37-chat-reads.test.sql` printed "planned 55 tests but ran 51" in a green db job, and the fix (B35 part 2b).

## CHANGELOG

### Fixed

- B35: `37-chat-reads.test.sql` no longer ends with a `rollback to savepoint`, so pgTAP's `finish()` stops reporting
  "planned 55 tests but ran 51" on a run that passes. The plan stays 55; no assertion changed.

## AI-USAGE

| Date            | Step | What was done                                                                                                                             |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B35  | Cloud thread (Claude Sonnet): found why the 55-versus-51 line never failed the db job, and removed its cause in the test; no plan change. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Recorded in full                                 |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Wed 16 Dec 2026 | B35 | Decided by Claude (technical): the line "Looks like you planned 55 tests but ran 51" in `37-chat-reads.test.sql` is not a miscount. The file holds 55 assertions and prints 55 results. pgTAP keeps its running test number (`curr_test`) in a table, so the closing `rollback to savepoint r2` after the last four assertions rewound it to 51, and `finish()` read that. `pg_prove` judges the printed TAP lines, whose numbers come from a sequence a rollback does not undo, so it said ok. The plan stays 55 (51 would fail); the last rollback is dropped, since the file's final `rollback` undoes everything. | `supabase/tests/database/37-chat-reads.test.sql` |
