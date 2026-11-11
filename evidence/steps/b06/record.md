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

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `8212efbeb3ba46664a35e4050781d7c5985c51c0` (`fix(ci): test the iOS runner's Maestro install and analytics opt-out`, the last fix of the review; before the review it was `fe0b3b7`)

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

The allowed checks again after the review fixes, on `8212efb` (Wed 11 Nov 2026, real runs, every one exit 0):

```text
$ pnpm lint                      $ eslint . --max-warnings 0          (no finding)
$ pnpm typecheck                 $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit   (no error)
$ pnpm format:check              All matched files use Prettier code style!
$ pnpm test
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/mobile test: Tests:       29 passed, 29 total
tools test:  Test Files  39 passed (39)
tools test:       Tests  614 passed (614)
tools test: Branches     : 91.12% ( 1109/1217 )
tools test: Lines        : 96.39% ( 1525/1582 )
$ pnpm docs:gen                  docs:gen: wrote 34 files   (no change to the tree)
$ pnpm docs:check                docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 399 TODO(docs) stubs)
$ pnpm i18n:check                i18n: OK (6 keys, 9 source files)
$ pnpm env:check                 env:check: OK (5 example files, 131 names, no values)
$ pnpm tokens:check              tokens: OK (dist/ is what tokens.json builds)
$ pnpm cleartext-guard           cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
$ pnpm native-guard              native-guard: OK (…; ios skipped: Expo generates it on macOS and Linux only)
$ pnpm profile-guard             profile-guard: OK (5 example files)
$ pnpm rcm-check                 (exit 0)
$ pnpm licences                  licences: OK (813 packages, 496 shipped in the app or the console)
no-skipped-tests: OK (54 test files)
sql-conventions: OK (3 migrations)
stack-parity: OK (supabase/postgres:17.11.0.006 in the CLI and images.lock)
$ actionlint                     (exit 0, no finding)
$ zizmor --no-progress .github   No findings to report. Good job! (1 ignored, 10 suppressed)
```

The one ignored zizmor finding: `self-repository` on `weekly.yml`'s `uses: ./.github/workflows/ios-sim.yml`. zizmor asks for GitHub's `$/` syntax; with it, actionlint 1.7.12 failed (`reusable workflow call "$/.github/workflows/ios-sim.yml" at "uses" is not following the format "owner/repo/path/to/workflow.yml@ref" nor "./path/to/workflow.yml"`, exit 1, run in this session). The call keeps `./`, and the finding is ignored on that line alone, with the reason in a comment. The test (`expect(job?.uses).toBe('./.github/workflows/ios-sim.yml')`) is the one committed red, unchanged.

## Pass log

- [x] Pass 1 build: tests red → green (red above; 107 tests green in the three files, 605 in `tools/`)
- [x] Pass 2 review, round 1: the independent Claude reviewer (S0-162) on `4a55cd9`; two findings, both proven and fixed test-first (review record below)
- [x] Pass 2 review, round 2 on the fixed diff: a fresh look at the whole `origin/main...HEAD` diff, required because the step is security-critical by path (`.github/**`, `tools/ci/**`, `codemagic.yaml`) and by 09 §3.4 (a workflow that holds a secret), and round 1 changed code; two findings fixed test-first, four candidates refuted or recorded (below). No third round (at most two).
- [x] Pass 2 `/security-review` with the cross-check: done in round 2 (below); round 1's reviewer covered the same paths from the other side
- [ ] Pass 3 verify: `pnpm verify` is not allowed in this build session (VERIFY_PENDING); the other allowed checks are green (above)
- [x] Pass 4 document and evidence: ADR 0003 and its index row; 09 §5.5 and §5.12 amended; `docs/decisions-log.md` (S0-166, B06); `docs/steps-status.yaml` and the regenerated `docs/steps.md`; `CHANGELOG.md`; `docs/AI-USAGE.md`; this record
- Review record (one round, or two; never more): two rounds, below

## Review record

Every mutant below was run in a scratch copy of the branch (the repository's files with its `node_modules` linked in), never in the worktree; "killed" means the named test went red, "survived" means the whole file stayed green.

### Round 1 (the independent Claude reviewer, on `4a55cd9`)

**R1-1 (medium, `.github/workflows/ios-sim.yml`): the trigger job's gate, branch and suite were not pinned by any test.**

- Proof: `gate-wiring.test.ts` checked two substrings of the `if` and never read `BRANCH` or `SUITE`. Three mutants survived the whole suite: the label's `&&` turned to `||` (every label added to a PR would start Codemagic and spend the 500 free minutes); `github.head_ref` turned to `github.ref_name` (a PR would send `<n>/merge`, which passes `codemagic-trigger.ts`'s branch check since `/` is allowed); `github.event_name != 'pull_request'` turned to `==` (the weekly and manual runs would be skipped).
- Fix (test only; the workflow was right): `1d2739f` adds `gates on exactly the ios-lane label and always runs by hand or weekly` and `sends the PR's head branch (never <n>/merge) or the input branch and suite`, which pin the `if`, `BRANCH` and `SUITE` whole. The old substring assertions stay. Green on the workflow; each mutant now red:

```text
MUTANT s/'labeled' && github.event.label.name/'labeled' || github.event.label.name/
     × gates on exactly the ios-lane label and always runs by hand or weekly (B06 review R1-1) 17ms
MUTANT s/github.event_name == 'pull_request' && github.head_ref/github.event_name == 'pull_request' && github.ref_name/
     × sends the PR's head branch (never <n>/merge) or the input branch and suite (B06 review R1-1) 21ms
MUTANT s/github.event_name != 'pull_request' \|\|/github.event_name == 'pull_request' ||/
     × gates on exactly the ios-lane label and always runs by hand or weekly (B06 review R1-1) 15ms
```

**R1-2 (low, `codemagic.yaml`): `GIT_COMMIT` was set on the prebuild only, not where the commit is embedded.**

- Proof: `node_modules/expo-constants/ios/EXConstants.podspec` adds the script phase `Generate app.config for prebuilt Constants.manifest` (`:execution_position => :before_compile`), which runs `get-app-config-ios.sh` and evaluates `app.config.ts` again during `xcodebuild`. The build step set no `GIT_COMMIT`, so `commit()` fell back to `git rev-parse --short=7 HEAD`, which returns more than seven characters when seven are ambiguous, while `ios-sim-run.ts` always passes seven as `COMMIT` to `ios-about.yaml`. ADR 0003 and the 09 §5.5 amendment said the commit came from `GIT_COMMIT`, which was not true for that run.
- Fix: red test `1d2739f` (`sets GIT_COMMIT for xcodebuild, where expo-constants embeds the config`), then `5bc968d` prefixes the `xcodebuild` line with `GIT_COMMIT="$CM_COMMIT"` and corrects ADR 0003 and the 09 §5.5 amendment.

```text
red  (1d2739f)  × sets GIT_COMMIT for xcodebuild, where expo-constants embeds the config (B06 review R1-2) 13ms
                AssertionError: expected 'cd apps/mobile/ios\nxcodebuild -works…' to match /(?:^|\n)\s*GIT_COMMIT="\$CM_COMMIT" x…/
                Tests  1 failed | 53 passed (54)
green (5bc968d) Tests  110 passed (110)   (the three B06 test files)
```

Round 1's other mutants, all killed by the suite as built: the exit code forced to 0, the privacy check disabled, the `content_size` check removed, `simctl delete` removed, the SHA-256 check disabled in `verifySha256`, `bootstatus` removed, `slice(0, 8)`, Maestro forced to passed, the several-`.app` check, the Xcode prefix match, the branch `..` check, the app id pattern, the non-2xx check and the `SUITE` payload; and `persist-credentials` removed and `pull_request_target`.

### Round 2 (a fresh look at the whole diff, with `/security-review`, on `5bc968d`)

**R2-1 (medium, `tools/ci/ios-sim-run.ts`): the lane's exit code was never tested with one device passing and the other failing.**

- Proof: `devices.every(` turned to `devices.some(` survived `ios-sim-run.test.ts` (`Tests  38 passed (38)`): every runLane test had all devices pass or all fail. With that mutant the lane would end green with the small device of 05 §17 failing.
- Fix (test only; the code was right): `6a866b2` adds `fails the lane when one device fails and the other passes`, which also checks the summary names the passed and the failed device. Green on the code; the mutant now red:

```text
MUTANT s/devices.every\(/devices.some(/
     × fails the lane when one device fails and the other passes (B06 review R2-1) 11ms
```

**R2-2 (medium, `tools/ci/ios-sim-run.ts`): the Maestro download's SHA-256 check and the analytics opt-out lived only in the `v8 ignore`d `main()`.**

- Proof: deleting the `verifySha256(data, MAESTRO.sha256)` call in `main()` survived (`Tests  38 passed (38)`), and so did `MAESTRO_CLI_NO_ANALYTICS: '0'`. `verifySha256` itself was tested, but nothing showed that the lane calls it before it runs the binary (ADR 0007's pin), or that Maestro's usage reports stay off.
- Fix: red tests `6a866b2` for two new helpers, then `8212efb` moves the download, check, write and unzip into `installMaestro(dir, io, pin = MAESTRO)` and the environment into `maestroEnv(env)`; `main()` calls both, and the behaviour is unchanged.

```text
red  (6a866b2)  × downloads the pinned release, checks its SHA-256, then writes and unzips it 9ms
                × refuses a download whose SHA-256 differs and writes nothing (the pin of main) 1ms
                × refuses a failed download and a failed unzip 1ms
                × uses the cached binary without downloading again 1ms
                × turns Maestro usage reports off whatever the environment says, and keeps the rest 1ms
                TypeError: installMaestro is not a function
                TypeError: maestroEnv is not a function
                Tests  5 failed | 39 passed (44)
green (8212efb) Tests  44 passed (44)
MUTANT s/  verifySha256\(response.data, pin.sha256\);\n//            × refuses a download whose SHA-256 differs and writes nothing (the pin of main)
MUTANT s/MAESTRO_CLI_NO_ANALYTICS: '1'/MAESTRO_CLI_NO_ANALYTICS: '0'/ × turns Maestro usage reports off whatever the environment says, and keeps the rest
MUTANT s/= MAESTRO,\n/= { url: MAESTRO.url, sha256: '0'.repeat(64) },\n/ × refuses a download whose SHA-256 differs and writes nothing (the pin of main)
MUTANT s/  if \(io.exists\(bin\)\) return bin;\n//                    × uses the cached binary without downloading again
```

Further round-2 mutants, killed by the suite as it was: `--include-tags` turned to `--exclude-tags`; the privacy check returning 0; the `x-auth-token` header renamed; `WORKFLOW_ID` changed; the builds API URL changed (a first try that changed only the header comment was not a mutant of the code and is not counted).

Round-2 candidates refuted or recorded, not fixed:

- Refuted: a Codemagic Node 24 older than 24.2 would leave `import.meta.main` undefined, so the scripts would exit 0 without running. `pnpm-workspace.yaml` sets `engineStrict: true` with `engines.node` `>=24.12 <25`, so the Install script fails loudly on such a Node before the build, the run or any evidence. Only the Xcode assertion runs before Install, and a lane that then fails at Install shows no green.
- Refuted: the weekly job passes the repository secret `CODEMAGIC_API_TOKEN`, while the student holds the token in the `ios-lane` environment. GitHub's reusable-workflow documentation says the environment secret wins in a called job that names the environment, so the weekly run reads it either way.
- Recorded, not fixed (low): the Maestro binary restored from Codemagic's cache (`$HOME/.cache/cousj-tools`) is trusted without its SHA-256 being checked again (`installMaestro` checks the download only). Only a build of this repository's own branches can write that cache, which is the trust of a push to the repository; Codemagic holds no secret for this workflow (no variable group). Whether Codemagic shares a workflow's cache across branches cannot be checked without the account. Revisit when the `ios_lane` variable group arrives (09 §5.5).
- Recorded, not fixed (low): `ios-sim.yml`'s top-level concurrency group holds a run whose job is then skipped by the `if`. With `cancel-in-progress: false`, a third run in the same PR's group can cancel a waiting real run. That needs three events within the seconds a trigger takes; the next push or the label starts it again.
- Recorded, not a defect: `ios-sim.yml` pins `actions/setup-node` v7.0.0 (`820762786026740c76f36085b0efc47a31fe5020`, which `git ls-remote https://github.com/actions/setup-node refs/tags/v7.0.0` confirms), while `nightly.yml` pins v7.1.0. Both are genuine and older than seven days; the grouped dependency pass aligns Action pins.

`/security-review` of the step (round 2):

- Workflow secrets and permissions: `permissions: contents: read` at the top and on the one job; the token is read only in the `ios-lane` environment and only in the env of the step that runs the tested script, with no `${{ }}` inside any `run` (gate-wiring test); `persist-credentials: false`; no `pull_request_target`, so a fork's PR gets no secret; `actionlint` and `zizmor` clean (the one ignore is justified above).
- Pinned SHAs: every `uses:` is a 40-character SHA with its version comment (the per-workflow hardening test); the setup-node SHA was checked against its tag (above). Maestro is pinned by version and SHA-256, now tested at the call site (R2-2).
- Untrusted input: `github.head_ref` and the dispatch inputs reach the script only through `env`, never a shell; the branch is refused unless it matches `^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$` with no `..`; the suite must be a Maestro tag; the request body is built with `JSON.stringify`; on Codemagic, `"$SUITE"` is quoted and checked again by `parseArgs`. A labelled same-repository PR runs its own `codemagic-trigger.ts` with the token: the same trust as its own workflow file (notes for the reviewer).
- Secrets in output: errors name a variable, never its value; the job summary holds the branch, the suite and the build page; a Codemagic error body is cut at 200 characters; the token travels only in the request header. gitleaks clean on every commit (the pre-commit hook).
- Dependency rules: no new dependency (`pnpm-lock.yaml` unchanged), so no ADR, licence line or 7-day age question; `licences: OK`.
- CSP and browser storage: N/A (no web page, no console change).
- Tests that can fail: the mutants above, rounds 1 and 2.

## Waiting for the student

Nothing here needs a secret in the repository, and Claude neither created nor read one.

1. The personal Codemagic account (no card, personal plan, not a Team: free minutes exist only there, 09 §5.5), with the GitHub repository connected.
2. A Codemagic API token stored as `CODEMAGIC_API_TOKEN` in a GitHub environment named `ios-lane` (no reviewer, every branch; GitHub creates the environment on the first run if it does not exist). A repository secret of that name also works, but the environment keeps it to the one job (08 P1.8).
3. The repository variable `CODEMAGIC_APP_ID` (the Codemagic app id, which is not a secret).
4. Then the first run: `ios-sim` by hand on this branch, or the `ios-lane` label on the PR. It confirms or corrects every [I] of ADR 0003 (the `CoUSJE2E` workspace and scheme, the build page URL, the runtimes and device types on the Xcode 26.6 image, Java for Maestro) and gives done-when items (1) and (2).
5. Whether to split `ios-fallback.yml` and the push trigger into B06b (proposed above), and, for B06b, the Expo account and `EXPO_TOKEN`.

**The PR cannot merge before its first real Codemagic run (D3, H1): the student will add `CODEMAGIC_API_TOKEN` to the GitHub environment `ios-lane` and the variable `CODEMAGIC_APP_ID`.** The `ios-fallback.yml` part (an Expo account, `EXPO_TOKEN`, the EAS CLI) stays out of this PR, waiting for the student (item 5).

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
- [x] F4 Security-critical (by path: `.github/**`, `tools/ci/**`, `codemagic.yaml`; and a workflow that holds a secret): two review rounds and `/security-review` done (review record above); the `security-critical` label goes on the PR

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
