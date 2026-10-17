# 13 · Quality and testing

> Sources: design 09 §4, §5.10, the CI artifacts, B101. Written at: B02a (the first CI measurements), B51 (core), B101 (the load test), B102 (the accessibility results table), B105 (complete). This chapter is the TD's CI chapter that 09 §5.10 names: the CI minutes measured at B02, B06 and B21 are recorded here.

TODO(docs): design 09's testing strategy in short, then the results (test counts, coverage, compatibility results, E2E pass rates, the load test).

## CI measurements

GitHub bills each job rounded up to the next whole minute (Linux runners, GitHub Pro's 3,000 minutes a month, 09 §5.10). The wall time runs from the first job's start to the last job's end.

| Measured                                                                                           | Run                                | Jobs (seconds)                                          | Wall time | Billed minutes |
| -------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------- | --------- | -------------- |
| B02a, Sat 17 Oct 2026, warm pnpm cache                                                             | `pr-checks` 39052941695, attempt 1 | `static` 38, `unit` 28, `db` 3 (placeholder), `ci-ok` 3 | 43 s      | 4              |
| B02a, same run after GitHub's SHA-pinning setting was turned on                                    | attempt 2                          | `static` 38, `unit` 23, `db` 3, `ci-ok` 4               | 44 s      | 4              |
| B02b, Sat 17 Oct 2026, with Semgrep, osv-scanner and `pnpm audit`                                  | `pr-checks` 39068635537, attempt 1 | `static` 71, `unit` 29, `db` 4, `ci-ok` 2               | 75 s      | 5              |
| B02c, Sun 18 Oct 2026, with the licence check and the coverage floor                               | `pr-checks` 39073233620, attempt 1 | `static` 72, `unit` 41, `db` 4, `ci-ok` 4               | 78 s      | 5              |
| B03a, Sun 18 Oct 2026, with the real `db` job (the Supabase CLI stack, pgTAP, `db:lint`, splinter) | `pr-checks` 39078279326, attempt 1 | `static` 70, `unit` 38, `db` 180, `ci-ok` 3             | 185 s     | 7              |

The scanners add about 33 s to `static`, which takes it past one billed minute. The coverage floor adds about 12 s to `unit`; the licence check about 1 s to `static`. The `db` job (B03a) takes 3 minutes, most of it pulling and starting the stack, under 09 §5.2's 8-minute target.

TODO(docs): the cold-cache figure, and the figures after B03b, B06 and B21.
