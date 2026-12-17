# b18b-console-e2e-ci

The console's Playwright run in CI (B18b part 3, third of three parts; the runner and its specs landed in #353).

## CHANGELOG

### Added

- B18b part 3: CI runs `pnpm e2e:console` as the last steps of the `db` job, on its local stack: Chromium on a pull
  request and in the merge queue, Chromium, Firefox and WebKit on the nightly. The browsers' cache is restored on every
  run and saved only on `main`.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                   |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B18b | Cloud thread (Claude Sonnet): B18b part 3c, the console-e2e steps in `pr-checks.yml`'s `db` job and their wiring tests in `gate-wiring.test.ts` (tests first), design 09's row. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Recorded in full |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B18b | Decided by Claude (technical; B18b part 3c). console-e2e runs as steps at the end of `db`, not as a fifth job: a second job would start a second Supabase stack (about 140 s, measured), and `ci-ok` keeps needing `static`, `unit` and `db`. It runs on every pull request, not only when `apps/console/**` or `supabase/**` moved (09 §5.2's path rule): `db` already runs on every pull request, so the run is one more check, never a weaker one. The browsers' cache key is the same on every event (the lockfile's hash), so a pull request reads the nightly's copy of all three. | 09 §5.2          |
