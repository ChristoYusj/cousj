# b02a-edit-wait

An edit of a pull request's title or description no longer turns `ci-ok` red while the code run on the same head
is still going (#300).

## CHANGELOG

### Fixed

- CI (B02a): a title or description edit made while the code run on the same head was still going no longer leaves
  a red `ci-ok` that holds the pull request out of the merge queue. The edit's run now waits for that code run (up
  to 40 minutes) and decides on its result; it still passes only when every job succeeded on that head (#300).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                     |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B02a | Cloud thread (Claude Opus): tests first, `ci-ok` in an edit-only run waits for the code run on the same head instead of failing at once (#300's stuck queue); ci-ok's time limit 5 to 45 minutes. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Recorded in full    |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Wed 16 Dec 2026 | ci  | Decided by Claude (technical; the student asked for the fix, Wed 16 Dec 2026). Cause of #300's 20-minute wait: a title edit 9 s after the push started an edit-only run whose `ci-ok` failed at once ("still in_progress"); its check suite was the newest on the head, and GitHub read that red `ci-ok`, not the code run's later green one (#276, whose edit run came 1 s before its code run, was not held). Fix: in an edit-only run, `tools/ci/ci-ok.ts` reads the head's earlier runs every 30 s and decides once the newest run of each job has ended (limit 40 minutes; 3 minutes while no run of the head is listed), and a job waiting for a runner with no start time now counts as unfinished instead of missing. Not taken: skipping `ci-ok` on edits (a skipped required check counts as a pass, and the title check runs in `ci-ok`). | `tools/ci/ci-ok.ts` |
