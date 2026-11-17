# Step record

<!--
Made from evidence/steps/TEMPLATE.md. This is another pull request that carries `Step: B01b` (the engineering
hygiene step), so it uses evidence/steps/b01b/<short-slug>.md (design 09 §2.4). Every output here is pasted from
a real run on the Windows PC, Mon 16 Nov 2026, while other lanes ran their own tests on the same PC. No local
database was used: no `pnpm dev:up`, `db:reset`, `db:test`, `int:test`, `functions:test` or `verify` in this lane.
-->

## Step

Step: B01b · Engineering hygiene: the load-dependent unit-test timeouts and the Jest worker warning
Issue: #100 (`Refs #100`, not `Closes #100`: #100 stays open for the Jest choice and the Realtime flake; round 1, R1-8)
Design: 09 §4.11 (flaky tests: find the cause, never weaken), 09 §2.3 (the doctor), 09 §5.11 (fetch-tool), 05 §13.2 (the i18n check), 09 §2.6 (the ESLint config)
Security-critical: yes. The diff touches `tools/ci/**` (`tools/ci/fetch-tool.ts`, `tools/ci/fetch-tool.test.ts`, `tools/ci/eslint-config.test.ts`) and `tools/checks/**` (`tools/checks/i18n.test.ts`) of `.github/labeler.yml`. `tools/doctor.ts`, `tools/doctor.test.ts` and this record match no labeler path. No Vitest or Jest config is touched.
Lanes on the pull request: none (no screen, no native change)

## Goal and scope

Make each test of #100 independent of machine load without weakening any assertion, and find the cause of the
Jest warning "A worker process has failed to exit gracefully". For each test the real cause was found first:

| Test                                                                                                                                                                                                    | Cause                                                                                                                                                                                                                                                  | Fix                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tools/doctor.test.ts` "runs its eight checks and reports a detail for each"                                                                                                                            | ran eight real commands (`pnpm exec supabase`, `docker version`, `gitleaks`, git): 18.7 to 75.4 s under load                                                                                                                                           | `checks()` takes its command runner (`run()` by default, so `pnpm dev:doctor` is unchanged); the test hands it a machine that answers every command and one that answers none, and asserts the command lines asked. A new test checks the checks pass and fail rightly; a new test runs `run()` itself on two shell built-ins, with its own limit (its job is to start a shell) |
| `tools/ci/fetch-tool.test.ts` "installs the binary from a pinned .tar.gz"                                                                                                                               | two `tar` processes: one to make the fixture, one inside `install()`                                                                                                                                                                                   | the fixture is built in the test (`tarGzOf`: one ustar block, gzip); `install()` takes its `.tar.gz` extractor (`extractTarGz` by default) and the test gives a fake one and asserts the bytes, member and folder it got                                                                                                                                                        |
| `tools/ci/fetch-tool.test.ts` "extracts one member from a .tar.gz, with relative paths only"                                                                                                            | two `tar` processes, the same way                                                                                                                                                                                                                      | the fixture is built in the test; the one real `tar` stays, since running it is this test's job (B02a review), and the test gets its own 60 s limit with the reason                                                                                                                                                                                                             |
| `tools/checks/i18n.test.ts` "checkRepo: the repository as it stands > is clean"                                                                                                                         | parses all 60 app and Edge Function source files with the TypeScript compiler; under v8 coverage the parser is slow (0.7 s without coverage, 2.8 s with it, alone)                                                                                     | the whole-repository run is the test's job, and it grows with the app, so the test gets its own 60 s limit with the reason; the check and its assertion are unchanged                                                                                                                                                                                                           |
| `tools/ci/eslint-config.test.ts` (the audit did not name the test, and no run here failed; the target, "the app rules > refuses raw JSX text", is inferred: it was the slowest 5 s test below, 4474 ms) | the first lint of a TSX file loads the TypeScript parser and every rule; that cold load fell in the first test of "the app rules", which has the 5 s default                                                                                           | a file-level `beforeAll` lints one fixture once, with its own 60 s limit and the reason; it asserts nothing; no test changes                                                                                                                                                                                                                                                    |
| `apps/mobile` Jest "A worker process has failed to exit gracefully"                                                                                                                                     | no open handle in any suite (below): each worker's JavaScript ends 1 to 13 ms after it receives Jest's end message, but Windows takes 326 to 560 ms to end the 15 large worker processes, and Jest force-exits any worker not gone in its fixed 500 ms | not changed in this PR: the fix is a choice for the student (Notes)                                                                                                                                                                                                                                                                                                             |

Left out: the B09 test "asks the local database itself by default, without throwing" in `tools/doctor.test.ts` (it
already has a 60 s limit; it took up to 30.1 s with every core busy, below); no Vitest or Jest config; no
`package.json` script.

## Brief and concept rows

None (engineering hygiene; no product row).

## Tests first (pass 1)

Red test commits (not yet rebased on `main`; `main` moved to `357c260`, #98, which touches none of the six `tools/`
files, but adds its own row to `docs/decisions-log.md` where round 1 adds this lane's row, so the rebase stops
there with a conflict; round 2, R2-1):

- `8cc4c81e939ca7bceccc61754e606cdad3ed5b1c` `test(ci): run the doctor's checks against a fake command runner`
- `b7610e63cf861b9357d2c4f8bb8adfcdef303271` `test(ci): build the .tar.gz fixture in-test and fake the extractor`
- `e691dd86f3a168661e41d6d0b6d37c5549cf7cd5` changes a test only (a limit); its red is the stress run before the change (below: the i18n test failed 3 of 5 runs at 5 s)
- `ee7fa5f7293e91df594f1857f6208515c822d29f` changes a test only (a warm-up). It has no red: the ESLint file passed 4 of 4 runs before the change (below), and the audit's failure was not reproduced. The test it targets is inferred from the slowest 5 s test of that run (round 1, R1-6)

Red output of the doctor's test on its red commit (`tools/doctor.ts` of `8cc4c81`, `pnpm exec vitest run doctor.test.ts` in `tools`):

```text
     × runs its eight checks and reports a detail for each 54409ms
     × passes the checks a command answers rightly, and fails them when it does not answer 43739ms
     × runs a command line through the shell: its trimmed output, or undefined when it fails 4ms
 FAIL  doctor.test.ts > the doctor (design 01 §5.2.1, 09 §2.3) > runs its eight checks and reports a detail for each
AssertionError: expected [] to deeply equal [ 'pnpm --version', …(5) ]
 FAIL  doctor.test.ts > the doctor (design 01 §5.2.1, 09 §2.3) > passes the checks a command answers rightly, and fails them when it does not answer
AssertionError: expected [ true, true, false, true, true, …(2) ] to deeply equal [ true, true, true, true, true, …(2) ]
 FAIL  doctor.test.ts > the doctor (design 01 §5.2.1, 09 §2.3) > runs a command line through the shell: its trimmed output, or undefined when it fails
TypeError: run is not a function
 Test Files  1 failed (1)
      Tests  3 failed | 4 passed (7)
```

(red for the right reason: `checks()` ignored the runner, ran the real commands for 54 s, and `run` was not exported)

Red output of `b7610e6` (`pnpm exec vitest run ci/fetch-tool.test.ts` in `tools`):

```text
 FAIL  ci/fetch-tool.test.ts > checkVersions, values of the wrong type (B02c coverage) > installs the binary from a pinned .tar.gz
AssertionError: expected [] to deeply equal [ { …(3) } ]
- Expected
+ Received
+ []
    346|       expect(extracted).toEqual([{ archive: new Uint8Array(archive), m…
 Test Files  1 failed (1)
      Tests  1 failed | 27 passed (28)
```

(red for the right reason: `install()` took no extractor and ran the real `tar`; the first assertion, the file's
content `binary`, passed, which also shows that the archive built by `tarGzOf` is one that the real `tar` reads)

The fix commit `896f12d` also changed the test's fixture type (`tarGzOf` returns a `Uint8Array`, which `fetch`'s
`Response` takes; `tsc` refused the `Buffer`). That changed the text of the red test's assertion: its expected value
was `archive: new Uint8Array(archive)` and is now `archive`. It checks the same bytes, so it is not weaker, but the
assertion line did change (the commit message of `896f12d` says "no assertion changed"; that is wrong, and is
corrected here, with no history rewrite). `897ded7` gave the new `run()` test its own limit after the stress run
showed it starts two shells (0.2 to 0.9 s with every core busy). Both are tests changed after they were written;
round 1, R1-1, records them and the decision.

Verified commit before the addendum: `62689394102b90d5fd240c2d0e7d4e0e0984421c` (`test(ci): correct the comments on the i18n and ESLint limits`, the last commit of round 1; the addendum's code commit `12284b8` comes after it, so pass 3 names the new verified commit after the rebase; before round 1 it was `897ded7`, with 977 tests). `pnpm verify` was not run in this lane (it uses the one local database; Claude runs it later, one lane at a time). What ran green on `6268939`:

```text
$ pnpm --filter @cousj/tools test
 Test Files  51 passed (51)
      Tests  979 passed (979)
Statements   : 96.71% ( 2237/2313 )
Branches     : 92.58% ( 1424/1538 )
Functions    : 93.14% ( 435/467 )
Lines        : 97.09% ( 2003/2063 )
$ pnpm typecheck
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
typecheck exit 0
$ pnpm lint
$ eslint . --max-warnings 0
lint exit 0
```

Coverage of the two changed sources did not drop (`vitest run doctor.test.ts ci/fetch-tool.test.ts --coverage`, the
same files on `main` `15523dd` and on this branch):

```text
== branch
  doctor.ts     |     100 |    85.29 |     100 |     100 | 36-42,87,135
  fetch-tool.ts |   96.66 |    95.32 |   93.33 |   98.48 | 122,207
== main
  doctor.ts     |   96.87 |    66.66 |     100 |   96.55 | 26
  fetch-tool.ts |   96.66 |    95.28 |   93.33 |   98.48 | 122,207
```

### Stress runs, before and after

Each line is one Vitest file run N times in a row with `--coverage` (as `pnpm test` runs it), while 16 CPU burners
(`node -e 'for(;;){}'`, one per core) spin, and while other lanes ran their own tests on the PC. The script is a
scratch tool, not committed. "ms per run" is the test's own duration in each run.

```text
BEFORE (main's tests)
file zz-doctor-old.test.ts (main's tools/doctor.test.ts): 3 runs, 16 CPU burners: 3 passed, 0 failed
  "runs its eight checks": ms per run [75430, 31972, 18729], max 75430
file ci/fetch-tool.test.ts: 5 runs, 16 CPU burners: 5 passed, 0 failed
  "installs the binary from a pinned .tar.gz": ms per run [1563, 588, 893, 1554, 789], max 1563
  "extracts one member from a .tar.gz": ms per run [604, 1239, 499, 3883, 2660], max 3883
file checks/i18n.test.ts: 5 runs, 16 CPU burners: 2 passed, 3 failed
  "is clean": ms per run [350, 453, 8934, 7638, 9768], max 9768
  run 3: checkRepo: the repository as it stands is clean: Error: Test timed out in 5000ms.
  run 4: checkRepo: the repository as it stands is clean: Error: Test timed out in 5000ms.
  run 5: checkRepo: the repository as it stands is clean: Error: Test timed out in 5000ms.
file ci/eslint-config.test.ts: 4 runs, 16 CPU burners: 4 passed, 0 failed
  "eslint.config.js gets the shared rules": ms per run [7123, 7475, 21275, 14525], max 21275
  "licences.ts gets the shared rules": ms per run [2958, 12107, 12483, 8845], max 12483
  "refuses raw JSX text": ms per run [2428, 8, 4375, 81, 3547, 51, 4474, 79], max 4474

AFTER (this branch)
file doctor.test.ts: 5 runs, 16 CPU burners: 5 passed, 0 failed
  "runs its eight checks": ms per run [17, 17, 16, 13, 18], max 18
  "passes the checks a command answers": ms per run [4, 3, 3, 2, 4], max 4
  "runs a command line through the shell": ms per run [911, 314, 249, 292, 352], max 911
  over 1.5 s: the doctor: the local sign-in allow-lists (B09 review R1-3) asks the local database itself by default, without throwing: max 30142 ms
file ci/fetch-tool.test.ts: 5 runs, 16 CPU burners: 5 passed, 0 failed
  "installs the binary from a pinned .tar.gz": ms per run [6, 8, 9, 8, 59], max 59
  "extracts one member from a .tar.gz": ms per run [827, 239, 203, 251, 221], max 827
file checks/i18n.test.ts: 5 runs, 16 CPU burners: 5 passed, 0 failed
  "is clean": ms per run [5179, 6341, 5516, 6802, 6073], max 6802
file ci/eslint-config.test.ts: 4 runs, 16 CPU burners: 4 passed, 0 failed
  "eslint.config.js gets the shared rules": ms per run [415, 175, 271, 190], max 415
  "licences.ts gets the shared rules": ms per run [3970, 1001, 1930, 2092], max 3970
  "refuses raw JSX text": ms per run [1534, 248, 360, 86, 739, 70, 518, 36], max 1534
```

Reading them: the doctor's test and the install test no longer start a process (75 s and 1.5 s down to 18 ms and
59 ms). The extract test starts one `tar` in place of two. The i18n test does the same work and failed 3 of 5 times
at 5 s; with its own limit it passes 5 of 5 (5.2 to 6.8 s). In the ESLint file the cold load moved out of the 5 s
tests: "refuses raw JSX text" went from 4.5 s to 1.5 s at most. In the after run, 12 other ESLint tests took 1.5
to 3.0 s with every core busy (the stress script lists each test over 1.5 s); they are under the 5 s default and
were not changed. That run's list was not kept, so the 12 are not named here; round 1, R1-5, has a new run.

The "ms per run" of "refuses raw JSX text" holds two tests a run: the one in "the app rules" (the first value of
each pair, the one that took the cold load) and the one in "the console rules" (the second).

### The Jest worker warning: the search

1. `pnpm exec jest --ci --detectOpenHandles` in `apps/mobile` (in band, the whole suite): `Test Suites: 35 passed,
35 total`, `Tests: 331 passed, 331 total`, exit code 0, and no "open handle" in the output (`grep -c -i "open
handle"` gives `0`).
2. A setup file given on the command line (`--setupFilesAfterEnv`, not committed) listed `process._getActiveHandles()`
   after each suite: every suite ends with only the worker's IPC pipe and its stdout and stderr; no timer, socket
   or child process.
3. Halving the suites: the warning came with `src/__tests__/router.test.tsx` and `src/lib/buildInfo.test.ts` (1 of
   1 runs, then 0 of 3), never with `src/ui/` (233 tests) or the rest (59 tests). The router suite ends with 8 fake
   timers pending (expo-router's `renderRouter` calls `jest.useFakeTimers()` and never restores), but restoring
   real timers did not remove the warning (1 of 3 runs still had it), and fake timers hold no real handle.
4. A `--require` hook (not committed) in every worker and in the parent timed Jest's end message. The whole
   suite, default workers (15):

```text
A worker process has failed to exit gracefully and has been force exited. ...
Tests:       331 passed, 331 total
28720 exit event 0 null 326 ms after END sent
25008 exit event 0 null 380 ms after END sent
...
38888 exit event 0 null 491 ms after END sent
11416 exit event 0 null 507 ms after END sent
...
31332 exit event null SIGTERM 541 ms after END sent
15512 exit event 0 null 560 ms after END sent
(each worker's own log: "exit 0", 1 to 13 ms after it received END)
```

With `--maxWorkers=50%` (8 workers), two runs: no warning; the workers ended 349 to 467 ms and 137 to 190 ms
after the end message; the suite took 125.5 s and 128.7 s (170.2 s with 15 workers in the first run).

So no test leaks: Jest's `jest-worker` force-exits any worker whose process has not ended 500 ms after its end
message (`FORCE_EXIT_DELAY = 500`), and on this PC ending 15 large worker processes at once, with the machine busy,
takes 326 to 560 ms.

## Pass log

- [x] Pass 1 build: tests red → green (above)
- Tests changed after they were written (design 09 §4.2): the assertion text of "installs the binary from a pinned
  .tar.gz" (`896f12d`, `tsc` refused the `Buffer` fixture), the 60 s limit of the doctor's `run()` test (`897ded7`,
  it starts two real shells), and the comments of the i18n and ESLint limits (`6268939`, comments only). No
  assertion is weaker. Decided by Claude under the student's delegation of technical choices; confirmed by the
  student on Mon 16 Nov 2026 (round 1, R1-1; `docs/decisions-log.md`)
- [x] Pass 2 review, round 1: `/code-review high` and the independent review; 8 findings fixed (two new tests,
      comments, this record), 3 candidates refuted (round 1, below)
- [x] Pass 2 review, round 2: required, since the diff touches `tools/ci/**` and `tools/checks/**` (security-critical)
      and round 1 led to a code change (`tools/doctor.ts`, `tools/ci/fetch-tool.ts`); 2 findings, both in this record,
      fixed (round 2, below)
- [x] Pass 2 `/security-review` with the independent cross-check: ran with round 2 on `08b2839`; no finding beyond
      round 2's two (round 2, below)
- [x] The addendum (the student's Jest choice and the hook, after round 2): an independent review and
      `/security-review` on `dcc1e39..e8d83c2`, each finding sent to a refutation pass; 3 findings, all in this
      record, fixed; 2 refuted; no security finding ("Review of the addendum", below)
- [x] Pass 3 verify: rebased on `main` (`cc89199`, #99), `pnpm verify` green on `7d11729` on a fresh stack ("Pass 3", below);
      `pnpm security:all` does not exist until B50
- [x] Pass 4 document and evidence: this record, `docs/decisions-log.md` (the R1-1 row, now confirmed, and the
      Jest and hook rows of the addendum), `CHANGELOG.md` and `docs/AI-USAGE.md`
- Review record: rounds 1 and 2, below

## Round 1, /code-review high and the independent review

Both reviews ran on the branch at `8835914`. A third pass tried to refute each candidate. 11 findings were
confirmed; with the duplicates merged they are 8 defects (R1-1 to R1-8). 3 candidates were refuted. Each finding
was proven first (the proof is with it), then fixed. Fix commits:

- `f84bc85b0c3984bc0c84a58177c5c7cc60c5d398` `test(ci): check that the doctor's checks run through run() by default` (R1-3)
- `557fc1e3ba1032a9baee8671deb62550dbc3f344` `test(ci): check that install() uses extractTarGz by default` (R1-2)
- `62689394102b90d5fd240c2d0e7d4e0e0984421c` `test(ci): correct the comments on the i18n and ESLint limits` (R1-4, R1-5)
- the record commit after these, `docs(ci): round 1 of the flaky-test lane's review` (R1-1, R1-5, R1-6, R1-7, R1-8, and the `docs/decisions-log.md` row)

### R1-1 (medium; two findings): tests changed after they were written, with no question asked

Finding: the fix commit `896f12d` changed the text of the assertion that red commit `b7610e6` had added, and
`897ded7` added a 60 s limit to the doctor's `run()` test after its green commit `768e442`. The record said "with no
assertion changed". CLAUDE.md lists "a test would have to change after it was written" under "Stop and ask", and
design 09 §4.2 asks for the change and its reason in the pass log. Neither was done.

Proof: `git diff b7610e6 896f12d -- tools/ci/fetch-tool.test.ts` shows
`-      expect(extracted).toEqual([{ archive: new Uint8Array(archive), member: 'tool', dir: out }]);` and
`+      expect(extracted).toEqual([{ archive, member: 'tool', dir: out }]);`. `git show 897ded7 -- tools/doctor.test.ts`
adds `}, 60_000);` to "runs a command line through the shell". The pass log listed neither.

Not weaker: `install()` hands its extractor `new Uint8Array(await response.arrayBuffer())`, and the fixture is now a
`Uint8Array` too, so both sides are a `Uint8Array` with the same bytes. A time limit is not an assertion.

Fix: no test (a process gap, with no code to test). The sentence under "Tests first" is corrected. The pass log now
lists both changes, the comment changes of R1-4 and R1-5, and their reasons. `docs/decisions-log.md` gains a row.
The decision is to keep both changes: going back to the old assertion text would be one more test change, and `tsc`
refuses the `Buffer` fixture. Claude decided it, since the student delegated technical choices (Thu 12 Nov 2026),
as in B11a and B13b for their test changes. It is marked for the student to confirm. The commit message of
`896f12d` ("no assertion changed") is not reworded, since that would rewrite history; this record corrects it.

### R1-2 (low; two findings): no test covered install()'s default extractor

Finding: every `.tar.gz` call of `install()` in the tests passed a fake extractor, so a wrong default
(`extractTar = () => {}`) passed every test. CI's fetch-tool step uses the default. On `main`, the old install test
ran the real `tar` through `install()`.

Proof and red: the new test, with the default planted as `() => {}` in `tools/ci/fetch-tool.ts` (not committed),
`pnpm exec vitest run ci/fetch-tool.test.ts` in `tools` (the temp folder is shortened to `<temp>`):

```text
-  extractTar: typeof extractTarGz = extractTarGz,
+  extractTar: typeof extractTarGz = () => {},
 ❯ ci/fetch-tool.test.ts (29 tests | 1 failed) 175ms
     × installs a pinned .tar.gz with the real extractTarGz when it is given no extractor 8ms
 FAIL  ci/fetch-tool.test.ts > checkVersions, values of the wrong type (B02c coverage) > installs a pinned .tar.gz with the real extractTarGz when it is given no extractor
Error: ENOENT: no such file or directory, chmod '<temp>\install-CC07hI\tool'
 ❯ install ci/fetch-tool.ts:246:3
 Test Files  1 failed (1)
      Tests  1 failed | 28 passed (29)
```

Fix (`557fc1e`): a test that runs `install()` on a `.tar.gz` with no extractor, so the real `extractTarGz` and one
real `tar` run. That process is the test's job, so it has its own 60 s limit with the reason, like the
`extractTarGz` test. The code was right, so the fix is the test alone. Green, with the default restored
(`--reporter=verbose`):

```text
 ✓ ci/fetch-tool.test.ts > extractTarGz (B02a review: the tar call must not break on Windows paths) > extracts one member from a .tar.gz, with relative paths only 54ms
 ✓ ci/fetch-tool.test.ts > checkVersions, values of the wrong type (B02c coverage) > installs the binary from a pinned .tar.gz 4ms
 ✓ ci/fetch-tool.test.ts > checkVersions, values of the wrong type (B02c coverage) > installs a pinned .tar.gz with the real extractTarGz when it is given no extractor 49ms
 Test Files  1 passed (1)
      Tests  29 passed (29)
```

### R1-3 (low; two findings): no test covered the doctor's default runner

Finding: both doctor tests that call `checks()` pass a fake runner, and the one caller that uses the default is the
`import.meta.main` block, which coverage ignores. A wrong default (`runner: Runner = () => undefined`) passed every
test, while `pnpm dev:doctor` would then report every command check FAIL.

Proof and red: the new test, with the default planted as `() => undefined` in `tools/doctor.ts` (not committed),
`pnpm exec vitest run doctor.test.ts` in `tools`:

```text
-export function checks(runner: Runner = run): Check[] {
+export function checks(runner: Runner = () => undefined): Check[] {
 ❯ doctor.test.ts (8 tests | 1 failed) 370ms
     × runs its commands through run() when it is given no runner 19ms
 FAIL  doctor.test.ts > the doctor (design 01 §5.2.1, 09 §2.3) > runs its commands through run() when it is given no runner
AssertionError: expected [] to deeply equal [ 'pnpm --version', …(5) ]
- Expected
+ Received
- [
-   "pnpm --version",
-   "git rev-parse --show-toplevel",
-   "git config --get core.hooksPath",
-   "gitleaks version",
-   "docker version --format \"{{.Server.Version}}\"",
-   "pnpm exec supabase --version",
- ]
+ []
 Test Files  1 failed (1)
      Tests  1 failed | 7 passed (8)
```

Fix (`f84bc85`): `doctor.test.ts` wraps the real `execSync` in a `vi.fn` (`vi.mock('node:child_process')`; the rest
of the module is the real one). The new test answers `execSync` for the six command lines, calls `checks()` with no
runner, and asserts that the six lines went through `execSync` and that the checks pass. It then resets the wrapper
to the real `execSync`. No process starts. The `run()` test runs after it and still starts the real shells and
passes, which shows the reset works. The code was right, so the fix is the test alone. Green, with the default
restored (`--reporter=verbose`):

```text
 ✓ doctor.test.ts > the doctor (design 01 §5.2.1, 09 §2.3) > runs its eight checks and reports a detail for each 10ms
 ✓ doctor.test.ts > the doctor (design 01 §5.2.1, 09 §2.3) > passes the checks a command answers rightly, and fails them when it does not answer 2ms
 ✓ doctor.test.ts > the doctor (design 01 §5.2.1, 09 §2.3) > runs its commands through run() when it is given no runner 3ms
 ✓ doctor.test.ts > the doctor (design 01 §5.2.1, 09 §2.3) > runs a command line through the shell: its trimmed output, or undefined when it fails 85ms
 ✓ doctor.test.ts > the doctor: the local sign-in allow-lists (B09 review R1-3) > fails with the fix when the database answers and a list is unset 1ms
 ✓ doctor.test.ts > the doctor: the local sign-in allow-lists (B09 review R1-3) > passes when the three lists are set 1ms
 ✓ doctor.test.ts > the doctor: the local sign-in allow-lists (B09 review R1-3) > reports nothing when the local database does not answer 0ms
 ✓ doctor.test.ts > the doctor: the local sign-in allow-lists (B09 review R1-3) > asks the local database itself by default, without throwing 123ms
 Test Files  1 passed (1)
      Tests  8 passed (8)
```

### R1-4 (low; two findings): the i18n comment's figure did not match the record

Finding: the comment said "Under coverage that takes up to two seconds alone", but the record measured 2.8 s with
coverage, alone. Its "60 files today" would also go stale.

Proof: the comment in `tools/checks/i18n.test.ts` against the i18n row of the Goal table ("2.8 s with it, alone").

Fix (`6268939`): a comment only, so no test. It now says "about three seconds alone" and "more files with each
step", with no count. The limit and the assertion are unchanged.

### R1-5 (low): the ESLint comments were stale, and the record did not name the 12 slower tests

Finding: the first `describe`'s comment still said that the first config ESLint builds loads every plugin and
parser, but the new file-level `beforeAll` now does that load. The `beforeAll` comment said "each test below
lints", but the first `describe`'s tests build configs and do not lint. The record did not name the 12 ESLint tests
it said took 1.5 to 3.0 s.

Proof: the reviewer's probe, a cold config build against one after the warm-up lint: `eslint.config.js` took
3860 ms and 3168 ms cold, 48 ms and 19 ms after the warm-up. The record's after run agrees (at most 415 ms).

Fix (`6268939`): comments only, so no test. The `describe` comment now says that its tests build configs, that the
cold load falls in the `beforeAll`, and that it keeps its 60 s limit because one config (`licences.ts`) still took
up to 4 s under load. The `beforeAll` comment says the tests below start with the parser, plugins and rules loaded.
The 12 tests: the first after run's list of tests over 1.5 s was not kept, so they cannot be named from it. A new run
of the same stress script on `6268939`, 4 runs with 16 CPU burners, found no test over 1.5 s (the script prints a
line for each one, and printed none):

```text
file ci/eslint-config.test.ts: 4 runs, 16 CPU burners: 4 passed, 0 failed
  "eslint.config.js gets the shared rules": ms per run [99, 97, 194, 129], max 194
  "licences.ts gets the shared rules": ms per run [644, 881, 899, 783], max 899
  "refuses raw JSX text": ms per run [248, 54, 393, 51, 371, 69, 324, 41], max 393
```

The load from other lanes was lighter than in the first run. Whether those tests have enough headroom under a full
`pnpm verify` is not shown either way. The reviewer did not show a test near 5 s, and this lane does not use the
shared stack.

### R1-6 (medium): the ESLint warm-up had no red, and its target was inferred

Finding: the record said the red of `ee7fa5f` is the stress run before the change, but in that run the ESLint file
passed 4 of 4 times (its slowest 5 s test, "refuses raw JSX text", took 4474 ms). It also said the run "shows" which
test failed in the audit, but it only shows which test was slowest. #100 names only "the eslint-config test".

Proof: the BEFORE block above (`ci/eslint-config.test.ts: 4 runs, 16 CPU burners: 4 passed, 0 failed`) and
`gh issue view 100` (no test name).

Fix: the record only, so no test. The Goal table row and "Tests first" now say that the failure was not reproduced,
that `ee7fa5f` has no red, and that its target is inferred from the slowest 5 s test. The file's other describes
keep the 5 s default. If the audit's failure was in one of them, the warm-up still takes the cold load out of it,
but no red shows this.

### R1-7 (low): "41 ms" in the Goal table had no run behind it

Finding: the Jest row said each worker's JavaScript ends "within 41 ms of Jest's end message". The pasted evidence
says "1 to 13 ms after it received END", and no pasted output shows 41 ms.

Proof: `grep -n "41 ms" evidence/steps/b01b/flaky.md` found it only in the table.

Fix: the record only, so no test. The row now says "1 to 13 ms after it receives Jest's end message", as the
evidence does.

### R1-8 (low): the record did not say what happens to #100

Finding: #100 asks for two fixes, the load-dependent timeouts and the Jest open handle, and this PR leaves the Jest
choice to the student. CLAUDE.md step 9 and the PR template use `Closes #<issue>`, which would close #100 with the
Jest item still open. #100 also has a comment about a Realtime integration flake in CI
(`realtime/user-topic.int.test.ts`, PR #98), which this lane does not touch.

Proof: `gh issue view 100 --comments`.

Fix: the record only, so no test. The PR body is to use `Refs #100`, not `Closes #100`, so #100 stays open for the
Jest choice (Notes, options a and b) and the Realtime flake. The Step header says so. No new issue was opened (the
student opens issues).

### Refuted candidates

- "`run()` is now exported and runs `execSync` through a shell, an injection risk": refuted. Every call site in
  `tools/doctor.ts` passes a fixed command line, `tools/` is not a published package, and any module could already
  import `execSync`. The one new importer is the test.
- "The doctor test works out its expected pins with the same logic as the code, so it cannot catch a wrong pin
  read": refuted. A wrong regex, a wrong devDependency or an `unknown` answer in `doctor.ts` alone each turned 2
  tests red (mutation runs). Only the same edit in both files stays green.
- "The record calls `897ded7` the Verified commit, but `pnpm verify` did not run on it": refuted. The label is
  TEMPLATE.md's own term (the last commit that changes anything but the record), and the same line says that
  `pnpm verify` was not run. The SHA is updated after the rebase in pass 3.

## Round 2, independent review and /security-review

Both ran on the branch at `08b2839` (after round 1), `main` at `357c260`. A third pass tried to refute each
candidate. 2 findings were confirmed (R2-1, R2-2), both in this record; no candidate was refuted, and the two runs
raised no other candidate. Both findings are doc-only: no test can show them, so they have no
red or green test run. Their proof before the fix and the check after it are pasted. Fix commit: the record commit
after round 1, `docs(ci): round 2 of the flaky-test lane's review` (R2-1, R2-2). No code or test changes.

### R2-1 (low): the record said the rebase on `main` would be clean, and it is not

Finding: "Tests first" and the Notes said `main` `357c260` (#98) "touches none of these files". Round 1 added a
row to `docs/decisions-log.md`, and #98 added its own row at the same place (after the second Thu 12 Nov B05b row),
so the pass-3 rebase stops with a conflict in `docs/decisions-log.md`.

Proof (before the fix):

```text
$ git merge-tree --name-only --write-tree origin/main HEAD; echo "exit $?"
c17d34d76f72855f6593edf926cc5432821662f8
docs/decisions-log.md

Auto-merging docs/decisions-log.md
CONFLICT (content): Merge conflict in docs/decisions-log.md
exit 1
$ git merge-base origin/main HEAD
15523dd2cdc871b8a8a3b916c8b92ad4b40708aa
$ git diff --name-only 15523dd origin/main | grep -F -x -f <(git diff --name-only 15523dd HEAD)
docs/decisions-log.md
```

`git diff 15523dd origin/main -- docs/decisions-log.md` adds the `| Mon 16 Nov 2026 | deps |` row in hunk
`@@ -217,6 +217,7 @@`; `git diff 15523dd HEAD -- docs/decisions-log.md` adds the `| Mon 16 Nov 2026 | B01b |` row
in the same hunk, at the same line. The one file both sides change is `docs/decisions-log.md`.

Fix: "Tests first" and the Notes now say that #98 touches none of the six `tools/` files but conflicts in
`docs/decisions-log.md`, and how to resolve it: keep both rows (#98's `deps` row first, as on `main`, then this
lane's `B01b` row), then rerun the checks and update the SHAs, as pass 3 requires. The rebase itself is not done
here: it is pass 3, with `pnpm verify`, which runs later, one lane at a time.

### R2-2 (low): the record contradicted itself on the files the lane touches

Finding: after round 1, the pass log line for pass 4 still said `docs/decisions-log.md` was "not touched in this
lane", and A2 still said "six files under `tools/`, plus this record", while round 1 (R1-1) added a
`docs/decisions-log.md` row and the record points to it. The pass log line for round 2 still said "round 1 will
review a code change", and F4 still said the second round was "still to do".

Proof (before the fix):

```text
$ git diff --stat origin/main...HEAD | tail -1
 8 files changed, 711 insertions(+), 46 deletions(-)
$ grep -n "touches none\|six files under\|not touched in this lane\|round 1 will\|still to do" evidence/steps/b01b/flaky.md
42:Red test commits (not yet rebased on `main`; `main` moved to `357c260`, #98, which touches none of these files):
217:- [ ] Pass 2 review, round 2: required, since the diff touches `tools/ci/**` and `tools/checks/**` (security-critical) and round 1 will review a code change (`tools/doctor.ts`, `tools/ci/fetch-tool.ts`)
220:- [ ] Pass 4 document and evidence: this record; `CHANGELOG.md`, `docs/AI-USAGE.md` and `docs/decisions-log.md` not touched in this lane
433:- [x] A2 Only files this step needs: six files under `tools/`, plus this record
465:- [ ] F4 Security-critical: yes; the second round and `/security-review` are still to do
479:- [ ] G2 `CHANGELOG.md`, `docs/steps-status.yaml`: not touched in this lane
507:- The branch is on `15523dd`; `main` is at `357c260` (#98, which touches none of these files). Rebase before pass 3.
```

The 8 files are the six `tools/` files, this record and `docs/decisions-log.md` (`git diff --stat origin/main...HEAD`).
Line 479 (G2) is right and is not changed.

Fix: the pass 4 line and A2 now name the `docs/decisions-log.md` row; the round 2 line says round 1 led to a code
change and that round 2 is done; F4 says the second round and `/security-review` ran. After the fix, before this
section was added:

```text
$ grep -n "touches none\|six files under\|not touched in this lane\|round 1 will\|still to do\|decisions-log" evidence/steps/b01b/flaky.md
42:Red test commits (not yet rebased on `main`; `main` moved to `357c260`, #98, which touches none of the six `tools/`
43:files, but adds its own row to `docs/decisions-log.md` where round 1 adds this lane's row, so the rebase stops
216:  confirm (round 1, R1-1; `docs/decisions-log.md`)
225:- [ ] Pass 4 document and evidence: this record and one `docs/decisions-log.md` row (round 1, R1-1); `CHANGELOG.md`
226:      and `docs/AI-USAGE.md` not touched in this lane
238:- the record commit after these, `docs(ci): round 1 of the flaky-test lane's review` (R1-1, R1-5, R1-6, R1-7, R1-8, and the `docs/decisions-log.md` row)
256:lists both changes, the comment changes of R1-4 and R1-5, and their reasons. `docs/decisions-log.md` gains a row.
439:- [x] A2 Only files this step needs: six files under `tools/`, one row of `docs/decisions-log.md` (round 1, R1-1),
486:- [ ] G2 `CHANGELOG.md`, `docs/steps-status.yaml`: not touched in this lane
514:- The branch is on `15523dd`; `main` is at `357c260` (#98). #98 touches none of the six `tools/` files, but the
515:  rebase stops with a conflict in `docs/decisions-log.md`: #98 and round 1 each add a Mon 16 Nov 2026 row after the
```

Checks on the fixed record (before the commit):

```text
$ pnpm format:check
$ prettier --check .
Checking formatting...
All matched files use Prettier code style!
format:check exit 0
$ pnpm docs:check
$ node tools/docs/check.ts
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
docs:check exit 0
```

### Refuted candidates

None: round 2 confirmed both of its candidates.

No third round: CLAUDE.md allows at most two rounds, and round 2 changed only this record. The addendum below is
not a third round of this diff: it is new work the student asked for after round 2, and its own review is
recorded with it.

## The student's answers and the hook (Mon 16 Nov 2026)

The student confirmed R1-1 (the tests changed after they were written) and chose option (a) for the Jest warning:
`--maxWorkers=50%` on the app's `test` script. Both are rows of `docs/decisions-log.md`.

The same day, pass 3 of the realign lane (#99) could not push: the pre-push hook failed four times in a row. Each time
the console's Vitest refused its workers ("Timeout waiting for worker to respond", Vitest 5.0.5's fixed 60 s start
limit), and the tools suite timed out on the tests this lane fixes. Another project's test suite, with its Playwright
browsers, was running on the same PC, which had 1.8 to 2.6 GB of 15.7 GB free and 4 GB in the page file. Alone, the
console suite passed (`Tests 71 passed (71)`). `pnpm test` starts four workspace packages at once, and each suite
starts its own workers, so they ran short of memory together. With `pnpm_config_workspace_concurrency=1` the same
hook passed (`push-exit=0`, every package's tests green). The hook now sets it. It is local only and skips
nothing; CI's `unit` job still runs `pnpm test` on a runner that does nothing else. (`npm_config_workspace_concurrency`
does nothing in pnpm 11: `pnpm config get workspace-concurrency` printed `undefined` with it and `1` with the
`pnpm_config_` name.)

Tests first: `aca2c33` (the pin) and `65d48fd` (the hook), both in `tools/ci/gate-wiring.test.ts`. Red, on `65d48fd`:

```text
     × pins the apps/mobile/package.json script test, since CI runs it as a check 29ms
     × ends with pnpm verify:fast, one workspace package at a time 3ms
Expected: "jest --ci --coverage --maxWorkers=50%"
Received: "jest --ci --coverage"
Expected: "pnpm_config_workspace_concurrency=1 pnpm verify:fast"
Received: "pnpm verify:fast"
 Test Files  1 failed (1)
```

Fix: `12284b8` (`apps/mobile/package.json` and `.githooks/pre-push`; `sh -n` passes on the hook). Green:

```text
 Test Files  1 passed (1)
      Tests  130 passed (130)
```

`pnpm test` in `apps/mobile` after the fix: `Test Suites: 35 passed, 35 total`, `Tests: 331 passed, 331 total`, and no
"failed to exit gracefully" line.

### Review of the addendum

The addendum changes `.githooks/pre-push`, a `security-critical` path (`.github/labeler.yml`, `.githooks/**`), after
round 2. So it had its own review on `dcc1e39..e8d83c2`: an independent Claude reviewer and `/security-review` by
another, then a refutation pass (one more subagent per finding). `/security-review` found nothing: the hook still
refuses `main` and tags and a dirty tree, and still runs every step of `verify:fast`; the variable only orders the
packages. The code review found 5 candidates: 3 confirmed, 2 refuted.

1. **Medium, this record:** the review of the hook change was not recorded, and the pass log and F4 read as if
   round 2 covered it. Fixed: this section, the pass log line, the "No third round" note and F4.
2. **Low, this record:** A2, the pass 4 line, D1 to D5 and the phone check did not name the new files. Fixed.
3. **Low, this record:** the verified commit still named `6268939`, before the addendum's code commit `12284b8`,
   and the `push-exit=0` above came from the realign lane's branch with the variable set by hand. Fixed: the
   verified-commit line says pass 3 names the new commit after the rebase, and pass 3 runs `pnpm verify` and this
   branch's own push.

Refuted: (a) "the Jest row hides that CI changes too": CI's `unit` job does run it, but on this private repo's
2-vCPU runner Jest uses 1 worker with or without `--maxWorkers=50%` (`jest-config`'s `getMaxWorkers`), and the pin
test's name says CI runs the script; (b) "design 09 §2 and CONTRIBUTING still say the hook runs `pnpm verify:fast`":
it still does, only one package at a time, so neither text is wrong.

## Pass 3

Rebased on `cc89199` (#99) on Mon 16 Nov 2026. The rebase stopped on `docs/decisions-log.md` alone (round 2, R2-1, said
it would): #99's rows are kept first, as on `main`, then this lane's; the two B05b rows of Thu 12 Nov 2026 that #99
removed as duplicates stay removed, and the R1-1 row is kept once, in its confirmed form (`7d11729`).

The rebase gave every commit a new SHA. The SHAs above are the ones before it; they map one to one, by subject:

| Before    | After     | Subject                                                                  |
| --------- | --------- | ------------------------------------------------------------------------ |
| `8cc4c81` | `7034ac7` | test(ci): run the doctor's checks against a fake command runner (red)    |
| `768e442` | `9542662` | fix(ci): let the doctor's checks take their command runner               |
| `b7610e6` | `3deeaf3` | test(ci): build the .tar.gz fixture in-test and fake the extractor (red) |
| `896f12d` | `89143f0` | fix(ci): let install() take its .tar.gz extractor                        |
| `e691dd8` | `6bd01b2` | test(ci): give the whole-repository i18n check its own limit             |
| `ee7fa5f` | `32cab62` | test(ci): load ESLint's parser and rules once                            |
| `897ded7` | `dfffacc` | test(ci): give the doctor's shell test its own limit                     |
| `8835914` | `8c40a30` | docs(ci): the record of the flaky-test lane                              |
| `f84bc85` | `6153381` | test(ci): the doctor's checks run through run() by default (R1-3)        |
| `557fc1e` | `7166c00` | test(ci): install() uses extractTarGz by default (R1-2)                  |
| `6268939` | `82826b4` | test(ci): correct the comments on the i18n and ESLint limits             |
| `08b2839` | `75c9b47` | docs(ci): round 1                                                        |
| `dcc1e39` | `4751027` | docs(ci): round 2                                                        |
| `aca2c33` | `48af0b8` | test(ci): pin the app's Jest to half the cores (red)                     |
| `65d48fd` | `26050ec` | test(ci): the pre-push hook runs one package's tests at a time (red)     |
| `12284b8` | `9bb2dcf` | fix(ci): Jest on half the cores, the hook's tests one package at a time  |
| `e8d83c2` | `1163d48` | docs(ci): the student's answers and the hook                             |
| `800f0e3` | `5da7edf` | docs(ci): the review of the addendum                                     |
| (new)     | `7d11729` | docs(ci): one R1-1 row after the rebase on #99                           |

Red test commits after the rebase: `7034ac7`, `3deeaf3`, `48af0b8`, `26050ec` (and round 1's `6153381`, `7166c00`, red on
a planted broken default). Verified commit: `7d117299a2da0be7475249aa3ad2f3ac94361a8b`; the last code commit is `9bb2dcf`.

Green output of `pnpm verify` on that commit (a fresh stack: `pnpm dev:up`, `pnpm db:reset`, the auth GUCs; with
`pnpm_config_workspace_concurrency=1`, as the new hook runs it; trimmed to the summary lines):

```text
Tests  7 passed (7)
      Tests  465 passed (465)
      Tests  5 passed (5)
      Tests  11 passed (11)
      Tests  71 passed (71)
Tests:       331 passed, 331 total
      Tests  992 passed (992)
Result: PASS
ok | 38 passed | 0 failed (2s)
      Tests  21 passed (21)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
      Tests  69 passed (69)
verify-exit=0
```

The second `Result: FAIL` is the canary run, which must fail; `canary: OK` follows it. No "failed to exit gracefully"
line appears in the app's Jest output. Two earlier runs on `7d11729` were not green, and neither failed on this
lane's files: the local stack did not start (`cousj-dev-keycloak-1 is unhealthy`, then `supabase_rest_cousj
unexpected status 503`), with 0.5 GB of 16 GB free while other work ran on the PC, so the database tests ran on an
empty database; a third run's log was lost to a helper script's bug (the lock and the log shared a variable). The
green run followed with nothing else on the stack.

## After the pull request opened (Tue 17 Nov 2026)

CI's `static` job refused `190f4b8`: `semgrep: refused`, with `scan error: Syntax error at line tools/doctor.test.ts:9`
(`>()` was unexpected). Semgrep's TypeScript parser cannot read `typeof import('...')` as a type argument, and a scan
error blocks (08 §18.1), as B08a found (`evidence/steps/b08a/record.md` l.333). Round 1's `vi.mock` of
`node:child_process` (R1-3) wrote `importOriginal<typeof import('node:child_process')>()`. Local `pnpm verify` does not
run Semgrep yet; the local-ci lane (B02a) adds it.

Fix: the type comes from `import type * as ChildProcess from 'node:child_process'`, and the call is
`importOriginal<typeof ChildProcess>()`. Only the type changes; no assertion and no test body. It is a test changed
after it was written: decided by Claude under the student's delegation, for the student to confirm
(`docs/decisions-log.md`).

Proof, the pinned image (`semgrep/semgrep@sha256:93963d92…`, `p/typescript`) on the file before and after:

```text
== old
results: 0 errors: 1 Syntax error at line doctor.test.ts:9:
 `>()` was unexpected
== new
results: 0 errors: 0
```

`npx vitest run doctor.test.ts` in `tools/`: `Tests  8 passed (8)`; `eslint` and `tsc` clean. `pnpm verify` runs
again on the new head before the merge.

Verified commit after this push: `0a1a441dd7a4212e65434c00d0665aa91a4472bd`. `pnpm verify` on a fresh stack, nothing else on it (trimmed):

```text
Tests  7 passed (7)
Tests  465 passed (465)
Tests  5 passed (5)
Tests  11 passed (11)
Tests  71 passed (71)
Tests:       331 passed, 331 total
Tests  992 passed (992)
Result: PASS
ok | 38 passed | 0 failed (3s)
Tests  21 passed (21)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
Tests  69 passed (69)
verify-exit=0
```

CI on `0a1a441`: `static` green (the Semgrep scan parses the file); `db` hit the Realtime cold-start flake of #100 on attempt 1 (run 43967929704; 6.9 s probe time, the root cause's signature; the fix is the B12 lane) and passed on its re-run; `ci-ok` green.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card: #100 (the flaky-test issue of B01b's hygiene work)
- [x] A2 Only files this step needs: seven files under `tools/` (the six above and `ci/gate-wiring.test.ts`),
      `.githooks/pre-push`, the `test` script of `apps/mobile/package.json`, three rows of `docs/decisions-log.md`
      (R1-1, the Jest choice, the hook), plus this record
- [x] A3 No new dependency
- [x] A4 Design followed (09 §4.11: cause found, no assertion weakened, no test skipped or deleted)

### B. Tests

- [x] B1 Unit tests: three new doctor tests, a new fetch-tool test and the changed fetch-tool tests (above and round 1)
- [ ] B2 N/A: no table, policy, grant or RPC
- [ ] B3 N/A: no RPC path
- [ ] B4 N/A: no user-visible flow
- [x] B5 Negative tests: the doctor's checks against a machine that answers no command (every check but Node fails)
- [ ] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit `7d11729` ("Pass 3", below), and again on `0a1a441` after the
      Semgrep fix ("After the pull request opened", below)
- [ ] C2 Latest nightly on main: not checked in this lane
- [x] C3 No test deleted, skipped or weakened: every old assertion still checks the same thing (one assertion's text changed, round 1, R1-1); the doctor test asserts more (the command lines asked, and a machine that answers none); four tests have their own limit (three from pass 1, one from round 1), each with its reason in a comment

### D. Compatibility

- [ ] D1–D5 N/A: no app, console or backend code changes; only the app's Jest command (`--maxWorkers=50%`), which
      runs the same 35 suites and 331 tests

### E. Accessibility

- [ ] X1–X4 N/A: no screen

### F. Security and privacy

- [ ] F1 `pnpm security:all`: not run in this lane
- [ ] F2 Section 08 §23.1 checklist: below
- [ ] F3 N/A: no row of 08 §23 for this hygiene work
- [x] F4 Security-critical: yes; the second round and `/security-review` with the cross-check ran (round 2); the
      addendum touches `.githooks/**` too, and had its own independent review and `/security-review`

- [x] Tests written first; the failing run and the passing run are pasted
- [ ] N/A New table or column
- [ ] N/A New function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures or logs (the fake doctor answers are a version string, `C:/dev/cousj` and `.githooks`)
- [x] Logs and notifications checked for personal data: none added
- [ ] N/A Dossier section

### G. Docs

- [ ] G1 Docs: none needed beyond this record and the comments in the tests
- [ ] G2 `CHANGELOG.md`, `docs/steps-status.yaml`: not touched in this lane
- [ ] G3 N/A: no string

### H. Evidence

- [ ] H1 N/A: no UI
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no app code changes (only the Jest command of its tests).

## Notes for the reviewer

- The Jest warning: the student chose (a) on Mon 16 Nov 2026, and it is in this PR (section "The student's
  answers" above). The two options were: (a) `--maxWorkers=50%` on the app's `test`
  script in `apps/mobile/package.json` (0 of 2 runs warned, and the suite ran faster on this PC; the exit times still
  came within 33 ms of the 500 ms window in one run, so it lowers the odds, it does not remove them). (b) Leave it:
  it is a warning, it fails nothing, and no handle leaks. `apps/mobile/jest.config.js` is a `security-critical`
  path (`**/jest.config.*`); option (a) does not touch it.
- `renderRouter` leaves Jest's fake timers on at the end of `src/__tests__/router.test.tsx`; it holds no real handle
  and is not the cause above, so nothing was changed.
- Four tests now carry their own 60 s limit, each because its job is the real external thing: the real `tar`
  (`extractTarGz`, and `install()`'s default from round 1, R1-2), the real shell (`run()`), and the
  whole-repository i18n check. The ESLint warm-up hook also has
  60 s, like the file's first `describe`.
- The B09 test "asks the local database itself by default" took up to 30.1 s with every core busy; its 60 s limit
  holds, so it is left as it is.
- The PR body is to say `Refs #100`, not `Closes #100` (round 1, R1-8).
- The branch is on `15523dd`; `main` is at `357c260` (#98). #98 touches none of the six `tools/` files, but the
  rebase stops with a conflict in `docs/decisions-log.md`: #98 and round 1 each add a Mon 16 Nov 2026 row after the
  second Thu 12 Nov B05b row. Keep both rows (#98's `deps` row first, as on `main`, then this lane's `B01b` row),
  then rerun the checks and update the SHAs, as pass 3 requires (round 2, R2-1). Rebase before pass 3.
