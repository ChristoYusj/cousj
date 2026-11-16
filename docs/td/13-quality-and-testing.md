# 13 · Quality and testing

> Sources: design 09 §4, §5.10, the CI artifacts, B101. Written at: B02a (the first CI measurements), B51 (core), B101 (the load test), B102 (the accessibility results table), B105 (complete). This chapter is the TD's CI chapter that 09 §5.10 names: the CI minutes measured at B02, B06 and B21 are recorded here.

TODO(docs): design 09's testing strategy in short, then the results (test counts, coverage, compatibility results, E2E pass rates, the load test).

## CI measurements

GitHub bills each job rounded up to the next whole minute (Linux runners, GitHub Pro's 3,000 minutes a month, 09 §5.10). The wall time runs from the first job's start to the last job's end.

| Measured                                                                                           | Run                                | Jobs (seconds)                                                         | Wall time | Billed minutes |
| -------------------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------- | --------- | -------------- |
| B02a, Sat 17 Oct 2026, warm pnpm cache                                                             | `pr-checks` 39052941695, attempt 1 | `static` 38, `unit` 28, `db` 3 (placeholder), `ci-ok` 3                | 43 s      | 4              |
| B02a, same run after GitHub's SHA-pinning setting was turned on                                    | attempt 2                          | `static` 38, `unit` 23, `db` 3, `ci-ok` 4                              | 44 s      | 4              |
| B02b, Sat 17 Oct 2026, with Semgrep, osv-scanner and `pnpm audit`                                  | `pr-checks` 39068635537, attempt 1 | `static` 71, `unit` 29, `db` 4, `ci-ok` 2                              | 75 s      | 5              |
| B02c, Sun 18 Oct 2026, with the licence check and the coverage floor                               | `pr-checks` 39073233620, attempt 1 | `static` 72, `unit` 41, `db` 4, `ci-ok` 4                              | 78 s      | 5              |
| B03a, Sun 18 Oct 2026, with the real `db` job (the Supabase CLI stack, pgTAP, `db:lint`, splinter) | `pr-checks` 39078279326, attempt 1 | `static` 70, `unit` 38, `db` 180, `ci-ok` 3                            | 185 s     | 7              |
| B18 part 1, Thu 12 Nov 2026, with `native-guard` and the `idp` job                                 | `pr-checks` 43127033734, attempt 1 | `static` 645, `unit` 172, `db` 197, `idp` 216, `ci-ok` 5               | 653 s     | 23             |
| B13b, Fri 13 Nov 2026, with the `canary` job and `functions:test`                                  | `pr-checks` 43409152876, attempt 1 | `static` 564, `unit` 174, `db` 349, `idp` 215, `canary` 205, `ci-ok` 2 | 568 s     | 28             |

The scanners add about 33 s to `static`, which takes it past one billed minute. The coverage floor adds about 12 s to `unit`; the licence check about 1 s to `static`. The `db` job (B03a) takes 3 minutes, most of it pulling and starting the stack, under 09 §5.2's 8-minute target.

Measured Mon 16 Nov 2026 (B01b realign, audit of Fri 13 Nov 2026; `gh run list` and `gh run view`): 8 of the 45 `pr-checks` runs from Tue 10 to Fri 13 Nov 2026 took over 600 s from creation to last update, over 09 §5.2's 10-minute target. Three of the eight are re-runs (attempt 2, 895, 6,426 and 892 s), whose times include the wait before the re-run. The other five are 5 of the 42 first attempts (613, 656, 604, 630 and 623 s, oldest first). In those five, `static` alone took 587 to 645 s (602, 645, 587, 620 and 614 s, in the same order; the audit wrote 602 to 645 s). Its `native-guard` step (the generated Android and iOS files) takes most of `static`: 372 of its 564 s in run 43409152876. No card owns the fix yet; moving `native-guard` to its own job is one option.

TODO(docs): the cold-cache figure, and the figures after B03b, B06 and B21.
