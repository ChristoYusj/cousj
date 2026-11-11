# Step record

<!--
The step record (S0-163; design 09 §3.2). Copy this file to evidence/steps/<step id, lower case>/record.md on
the step branch, for example evidence/steps/b33/record.md, and fill it in while the step is built. It holds
what the pull request body held before S0-163: the red and the green output, the pass log, the review record
and the Definition of Done. The pull request body only names this file, so nothing is pasted or ticked there.
Every output here is pasted from a real run. Fictitious data only.

record.md is the record of the step's own pull request. Another pull request that carries the same Step: id
uses evidence/steps/<step id, lower case>/<short-slug>.md, and the grouped dependency pass uses
evidence/deps/<gate, lower case>.md (design 09 §2.4). Items that do not apply are marked N/A with a reason.

Rebase the branch on main before pass 3's pnpm verify, and write both SHAs below after that rebase: they are
commits of the branch as it is pushed. If the branch is rebased or rewritten later (main moved, a rewrite),
run pnpm verify again and update both SHAs and the green output before the pull request is opened or the fix
is pushed; the red output stays, only its SHA changes. After the merge a record is never rewritten: a later
correction is appended at its end as a dated line, with the reason.
-->

## Step

Step: B06 · iOS simulator build lane
Issue: #74
Design: 01 AR-9, §16, ARCH-11 (build part); 05 §17, §18; 08 §23 P1.8; 09 §5.1, §5.4, §5.5, §5.10, §5.12; `BUILD-STEPS.md` B06 (with the S0-144 PrivacyInfo addition); index S0-166
Lanes on the pull request: `ios-lane`, once the student's Codemagic token exists (see "Waiting for the student"); until then the PR cannot be merged under 09 §2.9, since the lane cannot run

**Out of the cards' order (S0-166).** B06 starts in its own lane while B05b waits for the UD-READY signature, by the student's decision of Wed 11 Nov 2026: "full, never will change, just keep working at night all day, in parallel". B06 depends on B05 only by the card order: it draws no screen and reads no token. Recorded in `docs/decisions-log.md` (the B06 row of Wed 11 Nov 2026).

## Goal and scope

The app builds for the iOS simulator on Codemagic, boots on iPhone 17 and the small device of 05 §17, and is filmed with its commit SHA. In plain words: a cloud Mac builds the iPhone app without any Apple account, starts two simulated iPhones, opens the app on its About page (which shows the commit), records a video and a screenshot, and names every file with that commit; GitHub starts it by hand, every Sunday, or when a pull request gets the `ios-lane` label.

Built: `codemagic.yaml` (workflow `ios-sim-lane`, Xcode 26.6 asserted first); `tools/ci/ios-sim-run.ts` (the PrivacyInfo check, the runtime and device choice, the `simctl ui content_size` check, the video, the screenshot, Maestro 2.11.0 checked by its SHA-256); `.github/workflows/ios-sim.yml` with `tools/ci/codemagic-trigger.ts`; the `ios-sim` job of `weekly.yml`; `e2e/maestro/ios-about.yaml` (the first `ios-evidence` flow); `codemagic.yaml` labelled security-critical; ADR 0003; the 09 §5.5 and §5.12 amendments.

Left out, each needing the student (proposed as B06b, a split along the natural seam of 09 §1.3; not decided):

- `ios-fallback.yml` (`eas-sim-build`, `maestro-ios`, `ios-older-runtime`): it needs an Expo account and `eas init` (the EAS project id), `EXPO_TOKEN`, and the EAS CLI, a new dependency that needs its own ADR, licence line and cost row. Done-when items (3) and (4) wait for it.
- The `push` trigger of 09 §5.1 (merges to `main` touching `apps/mobile`, at most once every two days): the cap needs the time of the last real Codemagic start (a skipped GitHub run also ends green, so GitHub's run list cannot tell), which the Codemagic builds list can give once the token exists. Until then the lane runs weekly, by hand and by label.

## Brief and concept rows

C-05 (the brief's « au minimum Android et iOS », the iOS part; `steps: [B06, B21, B49, AT-2]`). B06 builds its lane; the row stays `planned` with no evidence path until the first Codemagic video exists (B21 and B49 complete it).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): `e7d62ff32185439135baa10b19a8635c3c2aa514` (`test(ci): the iOS simulator lane's runner, trigger and wiring`; the branch is on main 20c3b8a, no rebase yet)

Red output of that commit (trimmed to the failing assertions):

```text
$ cd tools && npx vitest run ci/ios-sim-run.test.ts ci/codemagic-trigger.test.ts ci/gate-wiring.test.ts
     × reads the B06 lane among them 44ms
     × starts by hand (branch, suite), from another workflow, and on the ios-lane label 3ms
     × has one job, trigger, with read-only contents, in the ios-lane environment (08 P1.8) 4ms
     × calls the Codemagic API through the tested script, the token only in its env 3ms
     × is called by the weekly run for main with the ios-evidence suite (09 §5.4) 19ms
     × labels codemagic.yaml security-critical: it runs CI code on a Codemagic machine 25ms
     × is the one workflow, on the M2 Mac mini, within 60 minutes, never started by a push 4ms
     × selects Xcode 26.6 and asserts it before anything else (BUILD-STEPS B06) 1ms
     × prebuilds the e2e profile, builds for the simulator unsigned, then boots, tests and records 5ms
     × keeps the videos, the screenshots, the summary, the JUnit reports and the .app 11ms
 FAIL  ci/codemagic-trigger.test.ts [ ci/codemagic-trigger.test.ts ]
Error: Cannot find module './codemagic-trigger.ts' imported from C:/dev/cousj-wt-b06/tools/ci/codemagic-trigger.test.ts
 FAIL  ci/ios-sim-run.test.ts [ ci/ios-sim-run.test.ts ]
Error: Cannot find module './ios-sim-run.ts' imported from C:/dev/cousj-wt-b06/tools/ci/ios-sim-run.test.ts
 FAIL  ci/gate-wiring.test.ts > every workflow keeps the hardening of 08 §18.2 and 09 §5.1 (B06) > reads the B06 lane among them
AssertionError: expected [ 'labeler.yml', 'nightly.yml', …(2) ] to include 'ios-sim.yml'
 FAIL  ci/gate-wiring.test.ts > the B06 iOS simulator lane (design 09 §5.1, §5.5; ADR 0003) > starts by hand (branch, suite), from another workflow, and on the ios-lane label
Error: ENOENT: no such file or directory, open 'C:\dev\cousj-wt-b06\.github\workflows\ios-sim.yml'
 FAIL  ci/gate-wiring.test.ts > the B06 iOS simulator lane (design 09 §5.1, §5.5; ADR 0003) > is called by the weekly run for main with the ios-evidence suite (09 §5.4)
AssertionError: expected undefined to be './.github/workflows/ios-sim.yml' // Object.is equality
 FAIL  ci/gate-wiring.test.ts > the B06 iOS simulator lane (design 09 §5.1, §5.5; ADR 0003) > labels codemagic.yaml security-critical: it runs CI code on a Codemagic machine
AssertionError: expected false to be true // Object.is equality
 FAIL  ci/gate-wiring.test.ts > codemagic.yaml, the workflow ios-sim-lane (design 09 §5.5; ADR 0003) > is the one workflow, on the M2 Mac mini, within 60 minutes, never started by a push
Error: ENOENT: no such file or directory, open 'C:\dev\cousj-wt-b06\codemagic.yaml'
 Test Files  3 failed (3)
      Tests  10 failed | 40 passed (50)
```

The 40 that passed are the earlier gate-wiring tests and the new per-workflow hardening test on the four existing workflows (`labeler`, `nightly`, `pr-checks`, `weekly` already pin every action by SHA, start from `contents: read` and check out with `persist-credentials: false`).

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `fe0b3b729350f058f075bc54f6e9b2e5837d41e0` (`feat(ci): the iOS simulator lane on Codemagic`)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
VERIFY_PENDING
```

The allowed checks of this build session, run on the working tree of `fe0b3b7` plus the docs of pass 4 (Wed 11 Nov 2026, real runs):

```text
$ cd tools && npx vitest run ci/ios-sim-run.test.ts ci/codemagic-trigger.test.ts ci/gate-wiring.test.ts
 Test Files  3 passed (3)
      Tests  107 passed (107)
$ pnpm lint                      $ eslint . --max-warnings 0          (no finding)
$ pnpm typecheck                 $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit   (no error)
$ pnpm format:check              All matched files use Prettier code style!
$ pnpm test
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/mobile test: Tests:       29 passed, 29 total
tools test:  Test Files  39 passed (39)
tools test:       Tests  605 passed (605)
tools test: Branches     : 91.05% ( 1100/1208 )
tools test: Lines        : 96.36% ( 1513/1570 )
$ pnpm docs:check                docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 399 TODO(docs) stubs)
$ pnpm i18n:check                i18n: OK (6 keys, 9 source files)
$ pnpm env:check                 env:check: OK (5 example files, 131 names, no values)
$ actionlint                     (exit 0, no finding)
$ zizmor --no-progress .github   No findings to report. Good job! (1 ignored, 10 suppressed)
no-skipped-tests: OK (54 test files)
profile-guard: OK (5 example files)
cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
native-guard: OK (staging and production native files and merged release manifests; ios skipped: Expo generates it on macOS and Linux only)
tokens: OK (dist/ is what tokens.json builds)
licences: OK (813 packages, 496 shipped in the app or the console)
sql-conventions: OK (3 migrations)
stack-parity: OK (supabase/postgres:17.11.0.006 in the CLI and images.lock)
gitleaks-branch: no leaks found
```

The one ignored zizmor finding: `self-repository` on `weekly.yml`'s `uses: ./.github/workflows/ios-sim.yml`. zizmor asks for GitHub's `$/` syntax; with it, actionlint 1.7.12 failed (`reusable workflow call "$/.github/workflows/ios-sim.yml" at "uses" is not following the format "owner/repo/path/to/workflow.yml@ref" nor "./path/to/workflow.yml"`, exit 1, run in this session). The call keeps `./`, and the finding is ignored on that line alone, with the reason in a comment. The test (`expect(job?.uses).toBe('./.github/workflows/ios-sim.yml')`) is the one committed red, unchanged.

## Pass log

- [x] Pass 1 build: tests red → green (red above; 107 tests green in the three files, 605 in `tools/`)
- [ ] Pass 2 review, round 1: not run in this build session; the next step of the workflow (`/code-review high` and the independent Claude reviewer, S0-162)
- [ ] Pass 2 review, round 2 on the fixed diff: required: the step is security-critical by path (`.github/**`, `tools/ci/**`, `codemagic.yaml`) and by 09 §3.4 (a workflow that holds a secret)
- [ ] Pass 2 `/security-review` with the independent cross-check: required, for the same reason
- [ ] Pass 3 verify: `pnpm verify` is not allowed in this build session (VERIFY_PENDING); the other allowed checks are green (above)
- [x] Pass 4 document and evidence: ADR 0003 and its index row; 09 §5.5 and §5.12 amended; `docs/decisions-log.md` (S0-166, B06); `docs/steps-status.yaml` and the regenerated `docs/steps.md`; `CHANGELOG.md`; `docs/AI-USAGE.md`; this record
- Review record (one round, or two; never more): none yet (pass 2 pending)

## Waiting for the student

Nothing here needs a secret in the repository, and Claude neither created nor read one.

1. The personal Codemagic account (no card, personal plan, not a Team: free minutes exist only there, 09 §5.5), with the GitHub repository connected.
2. A Codemagic API token stored as `CODEMAGIC_API_TOKEN` in a GitHub environment named `ios-lane` (no reviewer, every branch; GitHub creates the environment on the first run if it does not exist). A repository secret of that name also works, but the environment keeps it to the one job (08 P1.8).
3. The repository variable `CODEMAGIC_APP_ID` (the Codemagic app id, which is not a secret).
4. Then the first run: `ios-sim` by hand on this branch, or the `ios-lane` label on the PR. It confirms or corrects every [I] of ADR 0003 (the `CoUSJE2E` workspace and scheme, the build page URL, the runtimes and device types on the Xcode 26.6 image, Java for Maestro) and gives done-when items (1) and (2).
5. Whether to split `ios-fallback.yml` and the push trigger into B06b (proposed above), and, for B06b, the Expo account and `EXPO_TOKEN`.

Until items 2 and 3 exist, the weekly `ios-sim` job fails at the trigger with `codemagic-trigger: CODEMAGIC_API_TOKEN is not set: the student creates it (design 09 §5.12, ADR 0003)`.

### The card's done-when items

- [ ] (1) a Codemagic run produces a video and a screenshot showing the SHA (link): waits for the student's token (items 1 to 4)
- [ ] (2) cold and warm minutes recorded: waits for the first two runs
- [ ] (3) the EAS simulator build succeeds once, or the reason is recorded: not built here; `ios-fallback.yml` needs an Expo account, `EXPO_TOKEN` and the EAS CLI (item 5)
- [ ] (4) the older-runtime attempt recorded: same as (3)
- [x] S0-144: the lane fails when the built `.app` has no `PrivacyInfo.xcprivacy`: `checkPrivacyManifest`, run before anything boots (`stops before booting anything when the .app has no privacy manifest`, green)

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#74)
- [x] A2 Only files this step needs; no drive-by refactor (the lane's files, its tests, the weekly job, one labeler path, the docs of pass 4)
- [x] A3 No new dependency: the runner and the trigger use Node's own modules; Maestro 2.11.0 is ADR 0007's; Codemagic is the free service already in 01 §16 (`pnpm-lock.yaml` unchanged)
- [x] A4 Design followed; the deviations are recorded in ADR 0003, the dated 09 §5.5 and §5.12 amendments and this record: Xcode 26.6 (the card) over 09 §5.5's sample 26.4; the token read in an environment (08 P1.8) where 09 §5.12 said repository; no variable group yet; the push trigger and `ios-fallback.yml` not built

### B. Tests

- [x] B1 Unit tests (Vitest): `tools/ci/ios-sim-run.test.ts`, `tools/ci/codemagic-trigger.test.ts`, the B06 blocks of `tools/ci/gate-wiring.test.ts`
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 N/A: no RPC
- [x] B4 The `ios-evidence` flow `e2e/maestro/ios-about.yaml` (the About stub with the commit); it runs only on the iOS lane, so it waits for the student's token like done-when (1)
- [x] B5 Negative tests: refused arguments, a wrong Xcode, a missing privacy manifest, a missing runtime or device type, a text size that did not take, a failing suite, a simulator that cannot be created, a wrong Maestro digest, a missing token or app id, an unsafe branch name, a non-2xx or malformed API answer, no token in any error
- [x] B6 N/A: no golden data

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit: VERIFY_PENDING (not allowed in this build session)
- [x] C2 N/A: no app code changes, so no Android E2E lane is needed; the lane this step needs is `ios-lane` (D3)
- [x] C3 No test deleted, skipped or weakened (`no-skipped-tests: OK`)

### D. Compatibility (tier: T-std, the step is build config)

- [x] D1 N/A: the Android app is unchanged (no file under `apps/mobile` changes)
- [x] D2 N/A: no Android flow changed
- [ ] D3 The iOS simulator lane on the PR (`ios-lane`): waits for the student's token; it is the step itself
- [x] D4 N/A: no network behaviour of the app changes
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 N/A: no control added
- [x] X2 N/A: no screen; the lane itself runs the small device at the largest text size when iPhone SE (3rd generation) is not offered
- [x] X3 N/A: no screen changed
- [x] X4 N/A: no console change

### F. Security and privacy

- [ ] F1 `pnpm security:all`: not run in this build session (not on its allowed list); pass 3
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [x] F3 08 §23 P1.8 (build credentials only in the protected environment; workflow review with zizmor): the `trigger` job reads the token in the `ios-lane` environment, with `contents: read` only, the token in one step's `env` and never in a script (gate-wiring test), and zizmor clean
- [ ] F4 Security-critical (by path: `.github/**`, `tools/ci/**`, `codemagic.yaml`; and a workflow that holds a secret): the second round and `/security-review` with the independent cross-check are pass 2, pending

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → N/A: none
- [x] New function → N/A: no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency without an ADR (licence, cost, trackers): none added; Maestro runs with `MAESTRO_CLI_NO_ANALYTICS=1` (ADR 0007)
- [x] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs (the test token is the literal `fake-token-for-tests`; gitleaks clean)
- [x] Logs and notifications checked for personal data: the trigger prints the branch, the suite and the build page; the runner prints device names, the runtime and the SHA
- [x] Dossier section and the 08 §2 matrix evidence path: N/A until the first run gives the evidence (the video and the run link)

### G. Docs

- [x] G1 Docs per 09 §3.6: ADR 0003 and its index row, 09 §5.5 and §5.12 amended; `pnpm docs:gen` run, `pnpm docs:check` OK
- [x] G2 rcm.yaml: C-05 keeps `evidence: []` until the first lane video exists (no evidence path yet to name); `docs/steps-status.yaml` B06 in progress; CHANGELOG "Unreleased"
- [x] G3 N/A: no visible string added (`i18n: OK`)

### H. Evidence

- [ ] H1 The iOS simulator video is the step's evidence: it waits for the first Codemagic run; it goes in the PR comment that records the lane run, and its `evidence/index.md` row in pass 4 of the next step (09 §2.9)
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: nothing on Android changes; iOS is checked only by the cloud lane (CLAUDE.md).

## Notes for the reviewer

- 09 §5.12 said the token is a repository secret, while 08 P1.8 and 09 §5.11 keep build credentials in a protected environment. The job names the environment `ios-lane`, which reads either; the design text is amended in this PR (CLAUDE.md: tell the student and propose the design fix in the same PR).
- On a labelled PR the job runs the PR's own copy of `codemagic-trigger.ts` with the token. Only same-repository branches receive secrets, and the repository is private and single-author, so this is the same trust as the PR's own workflow file, which GitHub already runs.
- Codemagic builds the branch head, which can be newer than the commit that triggered it; the video, the screenshot and the summary name the SHA actually built.
