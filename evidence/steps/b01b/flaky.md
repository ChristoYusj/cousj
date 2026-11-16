# Step record

<!--
Made from evidence/steps/TEMPLATE.md. This is another pull request that carries `Step: B01b` (the engineering
hygiene step), so it uses evidence/steps/b01b/<short-slug>.md (design 09 §2.4). Every output here is pasted from
a real run on the Windows PC, Mon 16 Nov 2026, while other lanes ran their own tests on the same PC. No local
database was used: no `pnpm dev:up`, `db:reset`, `db:test`, `int:test`, `functions:test` or `verify` in this lane.
-->

## Step

Step: B01b · Engineering hygiene: the load-dependent unit-test timeouts and the Jest worker warning
Issue: #100 (Refs #100)
Design: 09 §4.11 (flaky tests: find the cause, never weaken), 09 §2.3 (the doctor), 09 §5.11 (fetch-tool), 05 §13.2 (the i18n check), 09 §2.6 (the ESLint config)
Security-critical: yes. The diff touches `tools/ci/**` (`tools/ci/fetch-tool.ts`, `tools/ci/fetch-tool.test.ts`, `tools/ci/eslint-config.test.ts`) and `tools/checks/**` (`tools/checks/i18n.test.ts`) of `.github/labeler.yml`. `tools/doctor.ts`, `tools/doctor.test.ts` and this record match no labeler path. No Vitest or Jest config is touched.
Lanes on the pull request: none (no screen, no native change)

## Goal and scope

Make each test of #100 independent of machine load without weakening any assertion, and find the cause of the
Jest warning "A worker process has failed to exit gracefully". For each test the real cause was found first:

| Test                                                                                                                                             | Cause                                                                                                                                                                                                                                     | Fix                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tools/doctor.test.ts` "runs its eight checks and reports a detail for each"                                                                     | ran eight real commands (`pnpm exec supabase`, `docker version`, `gitleaks`, git): 18.7 to 75.4 s under load                                                                                                                              | `checks()` takes its command runner (`run()` by default, so `pnpm dev:doctor` is unchanged); the test hands it a machine that answers every command and one that answers none, and asserts the command lines asked. A new test checks the checks pass and fail rightly; a new test runs `run()` itself on two shell built-ins, with its own limit (its job is to start a shell) |
| `tools/ci/fetch-tool.test.ts` "installs the binary from a pinned .tar.gz"                                                                        | two `tar` processes: one to make the fixture, one inside `install()`                                                                                                                                                                      | the fixture is built in the test (`tarGzOf`: one ustar block, gzip); `install()` takes its `.tar.gz` extractor (`extractTarGz` by default) and the test gives a fake one and asserts the bytes, member and folder it got                                                                                                                                                        |
| `tools/ci/fetch-tool.test.ts` "extracts one member from a .tar.gz, with relative paths only"                                                     | two `tar` processes, the same way                                                                                                                                                                                                         | the fixture is built in the test; the one real `tar` stays, since running it is this test's job (B02a review), and the test gets its own 60 s limit with the reason                                                                                                                                                                                                             |
| `tools/checks/i18n.test.ts` "checkRepo: the repository as it stands > is clean"                                                                  | parses all 60 app and Edge Function source files with the TypeScript compiler; under v8 coverage the parser is slow (0.7 s without coverage, 2.8 s with it, alone)                                                                        | the whole-repository run is the test's job, and it grows with the app, so the test gets its own 60 s limit with the reason; the check and its assertion are unchanged                                                                                                                                                                                                           |
| `tools/ci/eslint-config.test.ts` (the test of #100 was not named in the audit; the run below shows it is "the app rules > refuses raw JSX text") | the first lint of a TSX file loads the TypeScript parser and every rule; that cold load fell in the first test of "the app rules", which has the 5 s default                                                                              | a file-level `beforeAll` lints one fixture once, with its own 60 s limit and the reason; it asserts nothing; no test changes                                                                                                                                                                                                                                                    |
| `apps/mobile` Jest "A worker process has failed to exit gracefully"                                                                              | no open handle in any suite (below): each worker's JavaScript ends within 41 ms of Jest's end message, but Windows takes 326 to 560 ms to end the 15 large worker processes, and Jest force-exits any worker not gone in its fixed 500 ms | not changed in this PR: the fix is a choice for the student (Notes)                                                                                                                                                                                                                                                                                                             |

Left out: the B09 test "asks the local database itself by default, without throwing" in `tools/doctor.test.ts` (it
already has a 60 s limit; it took up to 30.1 s with every core busy, below); no Vitest or Jest config; no
`package.json` script.

## Brief and concept rows

None (engineering hygiene; no product row).

## Tests first (pass 1)

Red test commits (not yet rebased on `main`; `main` moved to `357c260`, #98, which touches none of these files):

- `8cc4c81e939ca7bceccc61754e606cdad3ed5b1c` `test(ci): run the doctor's checks against a fake command runner`
- `b7610e63cf861b9357d2c4f8bb8adfcdef303271` `test(ci): build the .tar.gz fixture in-test and fake the extractor`
- `e691dd86f3a168661e41d6d0b6d37c5549cf7cd5` and `ee7fa5f7293e91df594f1857f6208515c822d29f` change tests only (a limit, a warm-up); their red is the stress run before the change (below)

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
`Response` takes; `tsc` refused the `Buffer`), with no assertion changed. `897ded7` gave the new `run()` test its
own limit after the stress run showed it starts two shells (0.2 to 0.9 s with every core busy).

Verified commit: `897ded7460b050afb1836cfd1b10a7afe2ecc355` (`test(ci): give the doctor's shell test its own limit`). `pnpm verify` was not run in this lane (it uses the one local database; Claude runs it later, one lane at a time). What ran green on `897ded7`:

```text
$ pnpm --filter @cousj/tools test
 Test Files  51 passed (51)
      Tests  977 passed (977)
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
were not changed.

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
- [ ] Pass 2 review, round 1: not done in this lane (the orchestrator's next step)
- [ ] Pass 2 review, round 2: required, since the diff touches `tools/ci/**` and `tools/checks/**` (security-critical) and round 1 will review a code change (`tools/doctor.ts`, `tools/ci/fetch-tool.ts`)
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical paths)
- [ ] Pass 3 verify: `pnpm verify` not run in this lane (the one local database); lint, typecheck and the tools package's unit tests are green (above)
- [ ] Pass 4 document and evidence: this record; `CHANGELOG.md`, `docs/AI-USAGE.md` and `docs/decisions-log.md` not touched in this lane
- Review record: none yet

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card: #100 (the flaky-test issue of B01b's hygiene work)
- [x] A2 Only files this step needs: six files under `tools/`, plus this record
- [x] A3 No new dependency
- [x] A4 Design followed (09 §4.11: cause found, no assertion weakened, no test skipped or deleted)

### B. Tests

- [x] B1 Unit tests: two new doctor tests, the changed fetch-tool tests (above)
- [ ] B2 N/A: no table, policy, grant or RPC
- [ ] B3 N/A: no RPC path
- [ ] B4 N/A: no user-visible flow
- [x] B5 Negative tests: the doctor's checks against a machine that answers no command (every check but Node fails)
- [ ] B6 N/A: no golden data

### C. Regression

- [ ] C1 `pnpm verify`: not run in this lane (above)
- [ ] C2 Latest nightly on main: not checked in this lane
- [x] C3 No test deleted, skipped or weakened: every old assertion is kept; the doctor test asserts more (the command lines asked, and a machine that answers none); three tests gained their own limit, each with its reason in a comment

### D. Compatibility

- [ ] D1–D5 N/A: no app, console or backend change

### E. Accessibility

- [ ] X1–X4 N/A: no screen

### F. Security and privacy

- [ ] F1 `pnpm security:all`: not run in this lane
- [ ] F2 Section 08 §23.1 checklist: below
- [ ] F3 N/A: no row of 08 §23 for this hygiene work
- [ ] F4 Security-critical: yes; the second round and `/security-review` are still to do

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

N/A: no app change.

## Notes for the reviewer

- The Jest warning needs the student's choice; no option is in this PR. (a) `--maxWorkers=50%` on the app's `test`
  script in `apps/mobile/package.json` (0 of 2 runs warned, and the suite ran faster on this PC; the exit times still
  came within 33 ms of the 500 ms window in one run, so it lowers the odds, it does not remove them). (b) Leave it:
  it is a warning, it fails nothing, and no handle leaks. `apps/mobile/jest.config.js` is a `security-critical`
  path (`**/jest.config.*`); option (a) does not touch it.
- `renderRouter` leaves Jest's fake timers on at the end of `src/__tests__/router.test.tsx`; it holds no real handle
  and is not the cause above, so nothing was changed.
- Three tests now carry their own 60 s limit, each because its job is the real external thing: the real `tar`
  (`extractTarGz`), the real shell (`run()`), and the whole-repository i18n check. The ESLint warm-up hook also has
  60 s, like the file's first `describe`.
- The B09 test "asks the local database itself by default" took up to 30.1 s with every core busy; its 60 s limit
  holds, so it is left as it is.
- The branch is on `15523dd`; `main` is at `357c260` (#98, which touches none of these files). Rebase before pass 3.
