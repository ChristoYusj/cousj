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

Step: B02a · CI skeleton, follow-up: local CI parity (this file; B02a's own record predates S0-163)
Issue: none (this lane is named by its record, as the realign lane, #99, was)
Design: 09 §2.8 (the PR title is the squash subject), §5.1, §5.2, §5.11 (tools by version and SHA-256); 08 §18.1 (Semgrep, osv-scanner)
Lanes on the pull request: none (no app, no flow, no native change)

## Goal and scope

Three checks ran only in the static job of `pr-checks.yml`, so they turned pull requests red after they were
opened: Semgrep (#76, #80), osv-scanner (#69) and the PR title's 72-character limit with " (#N)" (#94).
`pnpm verify` now runs the same scripts, with the same pins and arguments, in the static job's order:

- `node tools/ci/pr-title.ts --local`, after `pnpm typecheck`, before `pnpm docs:check`: the title comes from the
  argument or `PR_TITLE` (it refuses, with a hint, without one). With no PR number yet it counts " (#999)", or as
  many nines as the widest " (#N)" on main's history, at least three; `PR_NUMBER` gives the real one. It also checks
  every commit of the branch (`merge-base` with `origin/main`, else `main`) with the commit-msg hook's rules, as a
  warning only since round 1 (CI has no commit check), and prints where the title and the number came from.
- `node tools/ci/semgrep.ts` and `node tools/ci/osv.ts`, after gitleaks, before `pnpm audit`.
- Semgrep first asks the pinned image (by digest) for its version with `--network=none` and refuses anything
  but `versions.json`'s `1.179.0`, with one message for each cause (since round 1). The scan itself is unchanged (`dockerRunArgs` is
  the old inline argument list, moved into a tested function).
- osv-scanner uses `fetch-tool`'s install when there is one (else the PATH, as before), refuses any version
  but the pin `2.6.0`, and is now pinned for `win32-x64` too. Since round 2 it looks in the folder fetch-tool
  writes to (`RUNNER_TEMP`'s in CI) and refuses that install unless its SHA-256 is the pin.

Left out: actionlint, zizmor and the JUnit skip gate stay CI only (CONTRIBUTING says why). `.github/workflows` is
not changed: the static job already calls these scripts, and a gate-wiring test pins that it still passes the live
title without `--local`. `CLAUDE.md` changes in one line (round 1, finding 6): its `pnpm verify` row now reads
"(with `PR_TITLE`, before the PR is opened; …)". The student confirms that edit (decisions log, Mon 16 Nov 2026).

## Brief and concept rows

None (process).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): b1da7648d77344871c84df4749e3a34cfcf90923 (before the rebase; `4cd54a8` after it, "Pass 3", below)

Red output of that commit (trimmed to the failing assertions; `npx vitest run` of the five test files in `tools/`, with the change stashed):

```text
 FAIL  ci/fetch-tool.test.ts > container images in versions.json (design 09 §5.11: images by digest) > reads the Semgrep image's pinned version
TypeError: imageVersion is not a function
 FAIL  ci/fetch-tool.test.ts > checkVersions and the lookups, malformed input (B02c coverage) > throws for an image or a tool that is not pinned
AssertionError: expected [Function] to throw error including 'versions.json pins no image semgrep' but got '(0 , __vite_ssr_import_7__.imageVersi…'
 FAIL  ci/gate-wiring.test.ts > pnpm verify runs the checks that were CI only (B02a local-ci) > checks the would-be PR title and the branch commits after typecheck, before docs:check
AssertionError: expected -1 to be greater than 2
 FAIL  ci/gate-wiring.test.ts > pnpm verify runs the checks that were CI only (B02a local-ci) > runs Semgrep, then osv-scanner, after gitleaks and before pnpm audit, as static does
AssertionError: expected -1 to be greater than 11
 FAIL  ci/osv.test.ts > the local osv-scanner run (B02a local-ci) > uses fetch-tool’s local binary when it exists, else the one on the PATH
TypeError: osvBinary is not a function
 FAIL  ci/osv.test.ts > the local osv-scanner run (B02a local-ci) > accepts only the pinned version
TypeError: osvVersionMatches is not a function
 FAIL  ci/osv.test.ts > the local osv-scanner run (B02a local-ci) > scans pnpm-lock.yaml alone, as CI does (the design-time tools never ship, B02b)
TypeError: osvArgs is not a function
 FAIL  ci/osv.test.ts > the local osv-scanner run (B02a local-ci) > pins osv-scanner for the Linux runner and the Windows PC, from the same release
AssertionError: expected [ 'linux-x64' ] to deeply equal [ 'linux-x64', 'win32-x64' ]
 FAIL  ci/pr-title.test.ts > the local title check (B02a local-ci) > takes the title from the argument first, then PR_TITLE, and the number from PR_NUMBER
TypeError: parseArgs is not a function
 FAIL  ci/pr-title.test.ts > the local title check (B02a local-ci) > assumes the widest PR number main's history suggests, at least three digits
TypeError: assumedPrNumber is not a function
 FAIL  ci/pr-title.test.ts > the local title check (B02a local-ci) > counts the assumed " (#999)" when no number is given, and the real one when it is
TypeError: checkLocalTitle is not a function
 FAIL  ci/pr-title.test.ts > the local title check (B02a local-ci) > reads git log records: the full SHA, then the whole message
TypeError: parseLog is not a function
 FAIL  ci/pr-title.test.ts > the local title check (B02a local-ci) > checks every commit of the branch with the commit-msg hook's rules
TypeError: checkCommits is not a function
 FAIL  ci/semgrep.test.ts > the local Semgrep run (B02a local-ci) > mounts the repository read-only and the report folder apart, then runs the pinned image
TypeError: dockerRunArgs is not a function
 FAIL  ci/semgrep.test.ts > the local Semgrep run (B02a local-ci) > asks the pinned image for its version with no network and no version check
TypeError: semgrepVersionArgs is not a function
 FAIL  ci/semgrep.test.ts > the local Semgrep run (B02a local-ci) > accepts only the pinned version
TypeError: semgrepVersionMatches is not a function
 Test Files  5 failed (5)
      Tests  16 failed | 174 passed (190)
```

A first red run of the same files counted 17 failed (only its tail was kept, so the extra one is not named here);
the run above is the one recorded.

**A test changed after it was written** (CLAUDE.md: stop and ask; recorded here for the student). The red test
`uses fetch-tool’s local binary when it exists` wrote `[\/]` in its two regular expressions. Inside a character
class `\/` is just `/`, so the test could pass only on Linux, where `join()` gives `/`. With the change in place,
on this Windows PC:

```text
 FAIL  ci/osv.test.ts > the local osv-scanner run (B02a local-ci) > uses fetch-tool’s local binary when it exists, else the one on the PATH
AssertionError: expected 'C:\dev\cousj-wt-localci\node_modules\…' to match /node_modules[\/]\.cache[\/]…/]\.cache[\
      Tests  1 failed | 6 passed (7)
```

The fix is `[\\/]` (either separator); the path it checks, and every other assertion, is unchanged. The fix was
meant as its own `test(ci)` commit, but the pre-commit hook refused that commit (an unstaged `package.json`), the
staged test file stayed staged and went into the next commit, 9a64084 (`ci(ci): …`). Its diff in that commit is
these two lines only. The commit was not rewritten (CLAUDE.md: ask before rewriting history). Round 1 of the review
found that nobody had decided this; the decision is now in the decisions log (round 1, finding 1).

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): ce89473a255f2c2b7e7200a83568f989f2b1e94d, after the rebase on `f46f0ca` ("Pass 3", below); before the rebases it was 91366244388b81f1ea1a0e8b6dd83ff00c417a1b, the round 1 fix, then `95b9e3f` (round 2). Before round 1 it was 9a64084cdd77d8cb83e83288a4990e0fd1827971.

Green output of the five test files on 9a64084 (`npx vitest run` in `tools/`):

```text
 Test Files  5 passed (5)
      Tests  190 passed (190)
```

The same five files on 9136624, after round 1 (8 new tests):

```text
 ✓ ci/osv.test.ts (7 tests)
 ✓ ci/semgrep.test.ts (14 tests)
 ✓ ci/pr-title.test.ts (16 tests)
 ✓ ci/fetch-tool.test.ts (29 tests)
 ✓ ci/gate-wiring.test.ts (132 tests)
 Test Files  5 passed (5)
      Tests  198 passed (198)
```

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
Not run by this lane (it may not use the shared local database stack); `pnpm verify` ran in pass 3, after the
rebase on main ("Pass 3", below). It needs PR_TITLE set (and Docker up for Semgrep).
```

The checks this lane may run, on the working tree of 9a64084 plus the pass 4 docs:

```text
$ prettier --check .
All matched files use Prettier code style!
$ eslint . --max-warnings 0
lint exit 0
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
typecheck exit 0
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
env:check: OK (5 example files, 128 names, no values)
i18n: OK (46 keys, 60 source files)
```

`pnpm --filter @cousj/tools test` (with coverage) ran twice while other lanes ran tests on this PC. First run:
`Tests  1 failed | 990 passed (991)`, the one failure `checks/i18n.test.ts > checkRepo … > is clean`, "Test timed
out in 5000ms". Second run: `Tests  3 failed | 988 passed (991)`, all three timeouts (`doctor.test.ts` at
120000 ms, `ci/eslint-config.test.ts` and `checks/i18n.test.ts` at 5000 ms). None of those files is touched by
this change. The three files run together then gave `Tests  1 failed | 268 passed (269)` (the failing one's name
was cut from the kept output); each file run alone passed: `checks/i18n.test.ts` `Tests  58 passed (58)`,
`ci/eslint-config.test.ts` `Tests  206 passed (206)`, `doctor.test.ts` `Tests  5 passed (5)`. The coverage floor was not
reached in either run (vitest stops at the failed tests), so it is not claimed here; pass 3's `pnpm verify` checks it.

The local runs of the three new gates:

```text
$ node tools/ci/fetch-tool.ts osv-scanner
fetch-tool: osv-scanner 2.6.0 verified and installed at C:\dev\cousj-wt-localci\node_modules\.cache\tools\bin\osv-scanner.exe
$ node tools/ci/osv.ts
Scanned C:\dev\cousj-wt-localci\pnpm-lock.yaml file and found 1036 packages
Filtered 4 vulnerabilities from output
No issues found
osv: OK (no known vulnerability in pnpm-lock.yaml)
exit 0
$ node tools/ci/osv.ts        (the pinned binary moved away, none on the PATH)
osv: osv-scanner 2.6.0 is needed (node tools/ci/fetch-tool.ts osv-scanner); found none
exit 1
$ docker run --rm --network=none --env=SEMGREP_SEND_METRICS=off --env=SEMGREP_ENABLE_VERSION_CHECK=0 docker.io/semgrep/semgrep@sha256:93963d9295a366f59e4850127b1550400ee7b388f04fe144e4a1f6325d96e01b semgrep --version
1.179.0
exit 0
$ node tools/ci/pr-title.ts --local
pr-title: no title. Give the pull request's title before gh pr create: node tools/ci/pr-title.ts --local "<title>", or set PR_TITLE for pnpm verify (PowerShell: $env:PR_TITLE = '<title>')
exit 2
$ node tools/ci/pr-title.ts --local "ci(ci): run Semgrep, osv-scanner and the PR-title rule in pnpm verify"
pr-title: no PR number yet, so the squash subject counts " (#999)" (PR_NUMBER gives the real one)
pr-title: refused (design 09 §2.8: the PR title is the squash subject)
  - the squash subject "<title> (#999)" is 76 characters; the limit is 72
exit 1
$ node tools/ci/pr-title.ts --local "ci(ci): B02a, run Semgrep, osv-scanner and the title rule locally"
pr-title: no PR number yet, so the squash subject counts " (#999)" (PR_NUMBER gives the real one)
pr-title: OK (ci(ci): B02a, run Semgrep, osv-scanner and the title rule locally)
exit 0
```

The first refused title is the second commit's own subject: the 72-character limit with " (#999)" is what #94
missed. The whole Semgrep scan (`node tools/ci/semgrep.ts`) was not run by this lane: it fetches the rule packs
(`p/typescript`, …) from Semgrep's registry, and this lane was allowed no network but the pull of the pinned
image (already on this PC). Pass 3's `pnpm verify` runs it.

The `win32-x64` sha256 comes from the release's checksum file
(`https://github.com/google/osv-scanner/releases/download/v2.6.0/osv-scanner_SHA256SUMS`), which also holds the
`linux-x64` pin already in `versions.json`:

```text
ca69b3d3cd08f889a49dc0a383122f71cc528b83803671df5fd874d97485b108  osv-scanner_linux_amd64
e0ed7644118b717b028c249ee9d3515024e55e8510747ca08906eb96765354d6  osv-scanner_windows_amd64.exe
$ sha256sum node_modules/.cache/tools/bin/osv-scanner.exe
e0ed7644118b717b028c249ee9d3515024e55e8510747ca08906eb96765354d6 *node_modules/.cache/tools/bin/osv-scanner.exe
$ osv-scanner.exe --version
osv-scanner version: 2.6.0
```

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: Claude `/code-review high` on the diff and an independent Claude reviewer's second review (S0-162): 10 findings confirmed, 3 candidates refuted; fixed test-first in a2e7bbe (red) and 9136624 (green), the docs in the next commit (section "Round 1" below)
- [x] Pass 2 review, round 2 on the fixed diff: required, the step is security-critical by path (`tools/ci/**`, below), and round 1 changed code. 3 findings confirmed, 0 candidates refuted; fixed test-first in adee9b8 (red) and 95b9e3f (green), the docs in the next commit (section "Round 2" below). This is the last round (at most two, S0-163)
- [x] Pass 2 `/security-review` with the independent cross-check: required, security-critical by path. Its one finding (the osv-scanner SHA-256) is round 2's finding 1, confirmed by the independent reviewer
- [x] Pass 3 verify: rebased on `main` (`f46f0ca`), `pnpm verify` with `PR_TITLE` set, green on `ce89473` ("Pass 3", below)
- [x] Pass 4 document and evidence: CHANGELOG, CONTRIBUTING, AI-USAGE, the decisions log and this record
- Review record: round 1 and round 2 (with `/security-review`) in the sections below

Security-critical by path (`.github/labeler.yml`, checked with minimatch, `dot: true`): `tools/ci/fetch-tool.ts`,
`tools/ci/fetch-tool.test.ts`, `tools/ci/gate-wiring.test.ts`, `tools/ci/osv.ts`, `tools/ci/osv.test.ts`,
`tools/ci/pr-title.ts`, `tools/ci/pr-title.test.ts`, `tools/ci/semgrep.ts`, `tools/ci/semgrep.test.ts`,
`tools/ci/versions.json`, all by `tools/ci/**`. No other path of the diff matches.

## Round 1, /code-review high and the independent review

`/code-review high` on the diff (main..2512c7d), then an independent Claude reviewer who tried to refute each
candidate. 10 findings were confirmed (each proof below is the reviewer's, rerun or reproduced where it says so),
3 candidates were refuted. Every real run below was made outside the repository or changed nothing in it.

Red test commit of round 1: a2e7bbed08a583a8484fbd7e64652199b80c2a2c (`test(ci): add failing tests for the round 1
review of the local checks`). Red output, `npx vitest run ci/pr-title.test.ts ci/semgrep.test.ts` in `tools/`:

```text
 FAIL  ci/pr-title.test.ts > the local title check, round 1 review (B02a local-ci) > keeps an empty PR_TITLE in CI, so it is refused there, and treats it as missing only with --local
AssertionError: expected { Object (local, title, ...) } to deeply equal { local: false, title: '', …(1) }
 FAIL  ci/pr-title.test.ts > the local title check, round 1 review (B02a local-ci) > looks up the next base only when the one before it is missing
TypeError: findBase is not a function
 FAIL  ci/pr-title.test.ts > the local title check, round 1 review (B02a local-ci) > refuses on the title only; a commit that breaks the hook rules is a warning (CI has no commit check)
TypeError: checkLocal is not a function
 FAIL  ci/pr-title.test.ts > the local title check, round 1 review (B02a local-ci) > says where the title and the number came from, so a PR_TITLE or PR_NUMBER left in the shell shows
TypeError: localNotes is not a function
 FAIL  ci/semgrep.test.ts > the Semgrep version check, round 1 review (B02a local-ci) > passes when the image answers the pinned version
TypeError: versionProblem is not a function
 FAIL  ci/semgrep.test.ts > the Semgrep version check, round 1 review (B02a local-ci) > says Docker was not found only when docker could not be started
TypeError: versionProblem is not a function
 FAIL  ci/semgrep.test.ts > the Semgrep version check, round 1 review (B02a local-ci) > says docker could not run the image, with what docker said, when docker fails
TypeError: versionProblem is not a function
 FAIL  ci/semgrep.test.ts > the Semgrep version check, round 1 review (B02a local-ci) > names both versions when the image answers another one, and does not blame Docker
TypeError: versionProblem is not a function
 Test Files  2 failed (2)
      Tests  8 failed | 22 passed (30)
```

Fix commit: 91366244388b81f1ea1a0e8b6dd83ff00c417a1b (`fix(ci): the round 1 review of the local title and Semgrep
checks`). Green output: the five files above, `Tests  198 passed (198)`. The docs fixes (findings 1, 6 and 10, and the
docs of the others) are in the next commit, with this section.

### Findings

1. **A test changed after it was written, and nobody decided it** (medium, `evidence/steps/b02a/local-ci.md`, the
   paragraph "A test changed after it was written"). Proof: `git diff b1da764 9a64084 -- tools/ci/osv.test.ts` shows
   the two regular expressions going from `[\/]` to `[\\/]` inside the `ci(ci)` commit; the reviewer ran b1da764's
   expression on `path.win32.join(...)` and it gave `false`. The CLAUDE.md rule says stop and ask; the lane only wrote
   it down, and the decisions log had no row for it (B04b, B11a and B13b each have one). Fix (docs only, no test can
   show it): a decisions-log row of Mon 16 Nov 2026 decides it under the student's delegation of technical choices
   (Thu 12 Nov 2026, as B11a did): the change is accepted (the same assertion, now on both systems); the student
   confirmed it on Mon 16 Nov 2026. **Not fixed:** the commit placement. Moving the test change into a `test(ci)` commit means
   rewriting the branch's history, which needs the student's go-ahead; the squash merge folds it away anyway.
2. **The local commit check is a gate CI does not have** (low, `tools/ci/pr-title.ts` `checkCommits`). Proof:
   `pr-checks.yml`'s static job runs `node tools/ci/pr-title.ts` with no commit check; the reviewer's
   `checkCommits([{ sha, message: 'wip\n' }])` gave two refusals while `checkPrTitle('ci(ci): x', 97)` gave none.
   Fix, together with finding 7: the commit findings are now a warning, not a refusal (`checkLocal`). Test: "refuses
   on the title only; a commit that breaks the hook rules is a warning" (red above, green in 9136624).
3. **The Semgrep version container is redundant, and its message misleads** (low, `tools/ci/semgrep.ts`). Proof: the
   image is pulled by digest, so `--version` can only answer 1.179.0; with `versions.json` set to 1.178.0 and Docker
   up, the old code printed "start Docker Desktop and run again". Fix: the message part, as finding 9. **Not fixed:**
   the container itself stays. It is the only thing that ties the `version` string in `versions.json` to the
   digest (`checkVersions` checks only the x.y.z shape), and removing it would also delete the tests written for it,
   which needs the student. Recorded in the decisions log.
4. **The base lookup asks both refs and lets git's error through** (low, `tools/ci/pr-title.ts` main). Proof (the
   reviewer's clone, rerun here): with `origin/main` and no local `main`, the old code printed
   `fatal: Not a valid object name main` and then `pr-title: OK`. Fix: `findBase` asks one ref at a time and stops at
   the first base; `merge-base` runs with git's stderr hidden. Test: "looks up the next base only when the one before
   it is missing" (red above). The hidden stderr has no unit test (it lives in `main`, which talks to git); the real
   run below shows it.
5. **An empty PR_TITLE in CI fell back to the event's older title** (low, `tools/ci/pr-title.ts` `parseArgs`).
   Proof: with `PR_TITLE=''` and an event file titled "feat(db): stale title from the event", the old code printed
   `pr-title: OK (feat(db): stale title from the event)`; main's code refused "". Fix: an empty `PR_TITLE` counts as
   missing only with `--local`; in CI it is checked and refused, as before the lane. Test: "keeps an empty PR_TITLE in
   CI" (red above). The existing test `parseArgs(['--local'], { PR_TITLE: '' })` is unchanged and still passes.
6. **A PR_TITLE or PR_NUMBER left in the shell is used, and the docs do not say verify needs PR_TITLE** (low,
   `tools/ci/pr-title.ts` and `CLAUDE.md`). Proof: `PR_TITLE='ci(ci): an old title' PR_NUMBER=97 node
tools/ci/pr-title.ts --local` printed only `pr-title: OK (ci(ci): an old title)`; `grep PR_TITLE` finds nothing in
   CLAUDE.md. Fix: the local run prints where the title came from when it is `PR_TITLE`, and the number it counted
   (`localNotes`; test "says where the title and the number came from", red above). `CLAUDE.md`'s `pnpm verify` row
   now says "with `PR_TITLE`"; CONTRIBUTING says to unset a value left from an earlier step. Design 09's Commands
   table is an earlier copy of CLAUDE.md that already differs from it (no `pnpm mobile:bundle`), so it is left as it
   is. **Not fixed:** nothing can tie `PR_TITLE` to the title later typed into `gh pr create`; the printed source is
   what the reader checks, and CI's own check still runs on the live title.
7. **The local commit check refuses Dependabot and GitHub-made commits, so their PRs can never meet the merge rule
   locally** (medium, `tools/ci/pr-title.ts`). Proof (the reviewer's clone, rerun here): on Dependabot's branch
   `dependabot/docker_compose/infra/compose/keycloak/keycloak-26.8.2` (commit c537833), the old code refused
   `commit c5378337: the footer "Step: <id>" is missing or malformed`. Fix: as finding 2, the commit findings are a
   warning; the title rule still refuses. Same test (its example is a Dependabot message with `Signed-off-by:` and no
   `Step:` footer).
8. **A PR_NUMBER left in the shell under-counts the squash subject without a word** (low, `tools/ci/pr-title.ts`).
   Proof: a 66-character title passed with `PR_NUMBER=98 … --local` and was refused in CI mode with `PR_NUMBER=105`
   (73 characters). Fix: the local run always prints the number it counted and that it came from `PR_NUMBER`
   (`localNotes`, same test as finding 6). The count itself is unchanged: using the wider of `PR_NUMBER` and the
   assumed number would refuse a real older PR (#99 open while main has #101).
9. **Every failure of the Semgrep version check says "start Docker Desktop"** (low, `tools/ci/semgrep.ts`). Proof:
   the reviewer's scratch copy with `version` 1.178.0 and Docker up printed that line, then `1.179.0` with no label.
   Fix: `versionProblem` gives one message for each cause: docker not found, docker could not run the image (Docker
   down or the pull failed, with docker's output), or the image answered another version than `versions.json`. Tests:
   the four tests of "the Semgrep version check, round 1 review" (red above).
10. **The full local Semgrep scan is still unproven** (info, this record). Proof: the reviewer ran the pinned image
    with `--network=none`, the worktree read-only and the 8.3 temp folder at `/out`, with a local rule and
    `semgrepArgs()`'s flags: `Scan completed successfully … Targets scanned: 238`, exit 0, `errors []`, after
    `fatal: not a git repository: /src/C:/dev/cousj/.git/worktrees/cousj-wt-localci` (the worktree's `.git` file
    points to a Windows path). Fix (docs only, no test): the note for the reviewer below says to expect that line in
    a worktree run. The registry-pack scan still runs in pass 3.

### Refuted candidates

- `osvBinary` copies fetch-tool's bin folder and binary name: both resolve to the same path today (the reviewer
  compared them for win32 and linux), and a later mismatch would stop with "found none", not pass in silence.
- The assumed " (#999)" refuses a valid #99 title: #99 and #100 are already taken (one counter for issues and PRs),
  so the next PR has three digits and the local count equals CI's.
- `pnpm verify` stops at exit 2 with no title, so no later check runs: intended and written down (decisions log,
  CONTRIBUTING, this record), and no documented flow runs `pnpm verify` without a PR title.

### Real runs after the fix (9136624)

In the worktree (T is `ci(ci): ` and 58 x's, 66 characters; `event.json` is in the scratchpad and holds the title
"feat(db): stale title from the event"):

```text
$ PR_NUMBER=98 node tools/ci/pr-title.ts --local "$T"
pr-title: the squash subject counts " (#98)", from PR_NUMBER (unset it if it is not this pull request's number)
pr-title: OK (ci(ci): xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx)
exit 0
$ PR_TITLE="ci(ci): an old title" PR_NUMBER=97 node tools/ci/pr-title.ts --local
pr-title: the title comes from PR_TITLE (unset it if it is not this pull request's title)
pr-title: the squash subject counts " (#97)", from PR_NUMBER (unset it if it is not this pull request's number)
pr-title: OK (ci(ci): an old title)
exit 0
$ PR_TITLE= PR_NUMBER=5 GITHUB_EVENT_PATH=event.json node tools/ci/pr-title.ts
pr-title: refused (design 09 §2.8: the PR title is the squash subject)
  - the title must read "type(scope): subject", got ""
exit 1
$ env -u PR_TITLE PR_NUMBER=5 GITHUB_EVENT_PATH=event.json node tools/ci/pr-title.ts
pr-title: OK (feat(db): stale title from the event)
exit 0
```

In a throwaway clone in the scratchpad (`git clone --single-branch -b step/b02a-local-ci`, then
`git fetch origin main:refs/remotes/origin/main`, so there is `origin/main` and no local `main`):

```text
$ node tools/ci/pr-title.ts --local "ci(ci): x"   (the code before the fix)
fatal: Not a valid object name main
pr-title: no PR number yet, so the squash subject counts " (#999)" (PR_NUMBER gives the real one)
pr-title: OK (ci(ci): x)
exit 0
$ node tools/ci/pr-title.ts --local "ci(ci): x"   (the fixed script)
pr-title: no PR number yet, so the squash subject counts " (#999)" (PR_NUMBER gives the real one)
pr-title: OK (ci(ci): x)
exit 0
```

The same clone on Dependabot's commit c537833 (`dependabot[bot]`, `build(deps): bump keycloak/keycloak in
/infra/compose`), with the lane's `pr-title.ts`, `commit-msg.ts` and `lib/repo.ts` laid on top:

```text
$ node tools/ci/pr-title.ts --local "build(deps): bump keycloak/keycloak in /infra/compose"   (the fixed script)
pr-title: no PR number yet, so the squash subject counts " (#999)" (PR_NUMBER gives the real one)
pr-title: warning, not refused (CI has no commit check; the squash commit takes the title):
  - commit c5378337: the footer "Step: <id>" is missing or malformed (for example "Step: B01a")
pr-title: OK (build(deps): bump keycloak/keycloak in /infra/compose)
exit 0
$ the same command, with the script before the fix
fatal: Not a valid object name main
pr-title: no PR number yet, so the squash subject counts " (#999)" (PR_NUMBER gives the real one)
pr-title: refused (design 09 §2.8: the PR title is the squash subject)
  - commit c5378337: the footer "Step: <id>" is missing or malformed (for example "Step: B01a")
exit 1
```

Semgrep, from a copy of `semgrep.ts`, `fetch-tool.ts`, `versions.json`, `tools/checks/lib/` and `package.json` in the
scratchpad (the repository is not changed):

```text
$ docker version --format 'docker server {{.Server.Version}} is up'
docker server 29.6.2 is up
$ node tools/ci/semgrep.ts   (the copy's versions.json says 1.178.0, the digest unchanged)
semgrep: the image answered "1.179.0", but tools/ci/versions.json pins Semgrep 1.178.0 beside its digest: the version and the digest disagree (docker.io/semgrep/semgrep@sha256:93963d9295a366f59e4850127b1550400ee7b388f04fe144e4a1f6325d96e01b)
exit 1
$ node tools/ci/semgrep.ts   (versions.json as in the repo; PATH holds only the node folder, so there is no docker)
semgrep: docker was not found (spawnSync docker ENOENT). Semgrep 1.179.0 (docker.io/semgrep/semgrep@sha256:93963d9295a366f59e4850127b1550400ee7b388f04fe144e4a1f6325d96e01b) runs through Docker: install or start Docker Desktop (pnpm dev:doctor checks Docker)
exit 1
```

The "docker could not run the image" message (Docker down, or a failed pull) is shown by its unit test only: Docker
was not stopped, since other lanes use it on this PC.

The checks this lane may run, on 9136624 plus the round 1 docs (this section, before it was committed):

```text
$ prettier --check .
All matched files use Prettier code style!
$ eslint . --max-warnings 0
lint exit 0
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
typecheck exit 0
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
env:check: OK (5 example files, 128 names, no values)
i18n: OK (46 keys, 60 source files)
```

## Round 2, independent review and /security-review

The second round, on the fixed diff (round 1's fixes included), then an independent Claude reviewer who tried to
refute each candidate and reproduced it outside the repository. 3 findings were confirmed, 0 candidates were
refuted. `/security-review` gave finding 1; the independent review gave findings 2 and 3. This is the last round
(at most two, S0-163).

Red test commit of round 2: adee9b8f402843b81a1574a28a787909db922286 (`test(ci): add failing tests for the
osv-scanner SHA-256 check`). Red output, `npx vitest run ci/osv.test.ts ci/fetch-tool.test.ts` in `tools/`:

```text
 FAIL  ci/fetch-tool.test.ts > toolsBinDir (B02a local-ci, round 2) > is node_modules/.cache/tools/bin on the PC, and RUNNER_TEMP/cousj-tools in CI
TypeError: toolsBinDir is not a function
 FAIL  ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > passes the binary whose SHA-256 is the pin
TypeError: osvPinFindings is not a function
 FAIL  ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > refuses a binary whose SHA-256 is not the pin, even one that answers the pinned version
TypeError: osvPinFindings is not a function
 FAIL  ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > refuses when versions.json pins no osv-scanner for this platform
TypeError: osvPinFindings is not a function
 FAIL  ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > does not read a binary found only on the PATH (CI always has fetch-tool’s file)
TypeError: osvPinFindings is not a function
 FAIL  ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > in CI, looks in the RUNNER_TEMP folder fetch-tool wrote to, not node_modules
TypeError: toolsBinDir is not a function
 Test Files  2 failed (2)
      Tests  6 failed | 36 passed (42)
```

Fix commit: 95b9e3f550599c02b53a491400432f1f1d4d9076 (`fix(ci): check the SHA-256 of the osv-scanner binary before
it runs`). Green output, the same two files:

```text
 ✓ ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > passes the binary whose SHA-256 is the pin
 ✓ ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > refuses a binary whose SHA-256 is not the pin, even one that answers the pinned version
 ✓ ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > refuses when versions.json pins no osv-scanner for this platform
 ✓ ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > does not read a binary found only on the PATH (CI always has fetch-tool’s file)
 ✓ ci/osv.test.ts > the osv-scanner binary’s SHA-256, round 2 review (B02a local-ci) > in CI, looks in the RUNNER_TEMP folder fetch-tool wrote to, not node_modules
 ✓ ci/fetch-tool.test.ts > toolsBinDir (B02a local-ci, round 2) > is node_modules/.cache/tools/bin on the PC, and RUNNER_TEMP/cousj-tools in CI
 Test Files  2 passed (2)
      Tests  42 passed (42)
```

And the five test files of the lane (`ci/pr-title.test.ts ci/semgrep.test.ts ci/osv.test.ts ci/fetch-tool.test.ts
ci/gate-wiring.test.ts`): `Test Files  5 passed (5)`, `Tests  204 passed (204)`.

### Findings

1. **osv.ts runs fetch-tool's binary without checking its SHA-256 again** (low, `tools/ci/osv.ts`; from
   `/security-review`). Design 09 §5.11 pins tools "by version and SHA-256". fetch-tool checks the hash once, when it
   downloads, but osv.ts then ran whatever file sat in `node_modules/.cache/tools/bin`, checking only the
   `--version` line. `tools/checks/advisors.ts` (`fetchPinned`) already hashes its cache file each time; osv.ts did
   not. Proof (the reviewer's scratch mirror outside the repository: the branch's unchanged `osv.ts`, `fetch-tool.ts`,
   `versions.json`, `lib/repo.ts` and `package.json`, a one-line `pnpm-lock.yaml`, and a fake `osv-scanner.exe`
   built with Windows' `csc.exe` that answers "osv-scanner version: 2.6.0" and exits 0 with an empty stderr; rerun
   here, the scratchpad path shortened to `<scratchpad>`):

   ```text
   sha256 of the fake: fbaee061fbfb188ee9f0576220641de03699ef28b293b5e473ee4534e5c709e8   (pin: e0ed7644118b717b028c249ee9d3515024e55e8510747ca08906eb96765354d6)
   $ node tools/ci/osv.ts   (before the fix)
   fake scanner: scanned nothing
   osv: OK (no known vulnerability in pnpm-lock.yaml)
   exit=0
   ```

   Fix (95b9e3f): `osvPinFindings` hashes the file osv.ts is about to run and refuses it unless the SHA-256 is
   `selectAsset(versions, 'osv-scanner', platform).sha256`, before `--version` runs. fetch-tool's folder now comes
   from one function, `toolsBinDir` (`RUNNER_TEMP/cousj-tools` in CI, else `node_modules/.cache/tools/bin`), and
   `osvBinary` takes `RUNNER_TEMP`, so in CI osv.ts finds and hashes the very file fetch-tool wrote (the reviewer had
   found that CI ran it through the PATH, never through the `node_modules` folder, so CI was not affected; it is now
   checked too). Tests: the six tests of "the osv-scanner binary’s SHA-256, round 2 review" and "toolsBinDir" (red
   and green above). The same mirror with the fixed `osv.ts` and `fetch-tool.ts`:

   ```text
   $ node tools/ci/osv.ts   (the fixed osv.ts and fetch-tool.ts, the same fake binary)
   osv: <scratchpad>\osvmirror\node_modules\.cache\tools\bin\osv-scanner.exe has the SHA-256 fbaee061fbfb188ee9f0576220641de03699ef28b293b5e473ee4534e5c709e8, but tools/ci/versions.json pins e0ed7644118b717b028c249ee9d3515024e55e8510747ca08906eb96765354d6 for win32-x64: refused (reinstall it: node tools/ci/fetch-tool.ts osv-scanner)
   exit=1
   $ RUNNER_TEMP=<empty folder> node tools/ci/osv.ts   (CI layout, nothing under RUNNER_TEMP, no osv-scanner on the PATH)
   osv: no fetch-tool install, so the osv-scanner on the PATH runs (its version is checked)
   osv: osv-scanner 2.6.0 is needed (node tools/ci/fetch-tool.ts osv-scanner); found none
   exit=1
   ```

   And a second mirror with the real pinned binary (copied from this worktree's fetch-tool install) and the
   branch's `pnpm-lock.yaml` and `osv-scanner.toml` (the four "filtered out because" lines of the accepted
   advisories and the timing line are cut here):

   ```text
   sha256 of the real binary: e0ed7644118b717b028c249ee9d3515024e55e8510747ca08906eb96765354d6
   $ node tools/ci/osv.ts   (the fixed osv.ts, the pinned binary, the branch pnpm-lock.yaml)
   Starting filesystem walk for root: C:\
   Scanned <scratchpad>\osvmirror-real\pnpm-lock.yaml file and found 1036 packages
   Loaded filter from: <scratchpad>\osvmirror-real\osv-scanner.toml
   Filtered 4 vulnerabilities from output

   No issues found
   osv: OK (no known vulnerability in pnpm-lock.yaml)
   exit=0
   ```

   **Not fixed:** an osv-scanner found only on the PATH (no fetch-tool install) still runs with its version
   checked only, and osv.ts now says so in one line. CI never takes that path (fetch-tool's file is always there in
   both jobs that run osv.ts), and refusing it would change how `pnpm verify` works for a developer who installed
   osv-scanner another way: left to the student (decisions log, round 2). As the reviewer noted, anyone who can
   write into `node_modules` can also change osv.ts itself, so the check mainly catches a stale or hand-copied
   binary.

2. **The record said `CLAUDE.md` is not changed** (low, this record, "Goal and scope"). Proof:
   `git diff origin/main...HEAD -- CLAUDE.md` shows the `pnpm verify` row changed to "(with `PR_TITLE`, before the
   PR is opened; …)" in 4469dde, while "Goal and scope" said "`CLAUDE.md` is not changed", and A2 did not name the
   file. Fix (docs only, no test can show it): "Goal and scope" and A2 now name the `CLAUDE.md` change, and the
   student is asked to confirm it (decisions log, round 2). The first B02a row of the decisions log, which also says
   "`CLAUDE.md` is unchanged", is left as it is: the round 1 row after it records the change, and the round 2 row
   says the later row holds.
3. **The decisions log recorded the test change as `[\/]` to `[\/]`** (low, `docs/decisions-log.md`, the round 1
   row). Proof: the row's backtick spans gave `[\/]` twice; the record (round 1, finding 1) and
   `git diff b1da764 9a64084 -- tools/ci/osv.test.ts` show `[\/]` becoming `[\\/]`. Fix (docs only, no test can
   show it): the second one now reads `[\\/]`. The row is not merged yet, so it may still be corrected.

### Refuted candidates

None: the reviewer refuted no candidate of round 2. Parts it found weaker than stated are written under each
finding (CI was not affected by finding 1; the round 1 section already named the `CLAUDE.md` change).

### Checks after the fix (95b9e3f plus the round 2 docs)

The checks this lane may run, on 95b9e3f plus the round 2 docs (this section, before it was committed):

```text
$ pnpm format:check
All matched files use Prettier code style!
$ pnpm lint
lint exit 0
$ pnpm typecheck
typecheck exit 0
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm env:check
env:check: OK (5 example files, 128 names, no values)
$ pnpm i18n:check
i18n: OK (46 keys, 60 source files)
```

`pnpm verify` is not run in this lane (one database on this PC); it runs in pass 3.

## Pass 3 (Tue 17 Nov 2026)

The branch was rebased three times, each time `main` moved: on `cc89199` (#99), on `60eb16d` (#101, the flaky-test
lane) and on `f46f0ca` (#102, the Realtime cold-start fix). What each rebase needed:

- **#99:** `CHANGELOG.md`, `docs/AI-USAGE.md` and `docs/decisions-log.md` only, both sides kept.
- **#101:** `tools/ci/gate-wiring.test.ts`, where both lanes add a `describe` at the end, so both are kept, each
  closed. `tools/ci/fetch-tool.ts` was a real code merge: this lane's `toolsBinDir` export (round 2) sits above #101's
  `install()`, which takes its `.tar.gz` extractor. Both are kept unchanged, and the five lane test files passed on the
  result (`Tests 206 passed (206)`), as did `pnpm typecheck`.
- **#102:** the three logs only.

Twice, Prettier's re-padding of a table made the merge keep `docs/AI-USAGE.md`'s whole table again. Each time, the file
was rebuilt as `main`'s plus this lane's three rows (commits `docs(ci): the local-ci rows of AI-USAGE once, after the
rebase on #101` and `… on #102`). A check of the final branch compared what the lane adds with what it added before:
the same lines in every file.

`pnpm verify` ran green on the branch before #101 and before #102, and again on the final head (below). The commit SHAs
above are the ones from before the first rebase, and they map one to one, by subject:

| Before    | After     | Subject                                                                |
| --------- | --------- | ---------------------------------------------------------------------- |
| `9a64084` | `87b9966` | ci(ci): run Semgrep, osv-scanner and the PR-title rule in pnpm verify  |
| `4469dde` | `7121486` | docs(ci): record round 1 of the local-ci review and its decisions      |
| `a60d89d` | `b05cabb` | docs(ci): record round 2 of the local-ci review and its fixes          |
| `2512c7d` | `add662b` | docs(ci): record the local CI parity change and how to give the title  |
| `8cb83e4` | `e8b7696` | docs(ci): the student confirms the osv test change of round 1          |
| `95b9e3f` | `3e65c35` | fix(ci): check the SHA-256 of the osv-scanner binary before it runs    |
| `9136624` | `3cfab25` | fix(ci): the round 1 review of the local title and Semgrep checks      |
| `b1da764` | `4cd54a8` | test(ci): add failing tests for the local CI-only checks               |
| `adee9b8` | `1561074` | test(ci): add failing tests for the osv-scanner SHA-256 check          |
| `a2e7bbe` | `0e92f41` | test(ci): add failing tests for the round 1 review of the local checks |

The red test commits after the rebase are `4cd54a8`, `0e92f41` and `1561074`. The verified commit is
`ce89473a255f2c2b7e7200a83568f989f2b1e94d`; the last code commit is `3e65c35` (it was `95b9e3f`, round 2).

The green output of `pnpm verify` on that commit, with `PR_TITLE` set to this pull request's title, on a fresh stack
with nothing else on it (trimmed to the gate lines and the summary lines):

```text
pr-title: OK (ci(ci): B02a local CI parity, Semgrep, osv and the title checks)
semgrep: OK (6 findings, none blocking)
osv: OK (no known vulnerability in pnpm-lock.yaml)
Tests  7 passed (7)
Tests  465 passed (465)
Tests  5 passed (5)
Tests  11 passed (11)
Tests  71 passed (71)
Tests:       331 passed, 331 total
Tests  1042 passed (1042)
Result: PASS
Tests  24 passed (24)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
Tests  69 passed (69)
verify-exit=0
```

The second `Result: FAIL` is the canary run, which must fail; `canary: OK` follows it. The three checks of this lane
ran inside `pnpm verify` for the first time: the title rule, Semgrep (the pinned image, 6 findings, none blocking) and
osv-scanner (the pinned binary, its SHA-256 checked first). `pnpm security:all` does not exist until B50.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 N/A: no issue; this lane is named by its record, as the realign lane (#99) was
- [x] A2 Only files this change needs: the three gate scripts, `fetch-tool.ts`'s image-version lookup and its `toolsBinDir` (round 2), `versions.json`'s Windows pin, `package.json`'s `verify`, their tests, the docs, and one row of `CLAUDE.md` (the `pnpm verify` row names `PR_TITLE`, round 1, to be confirmed by the student)
- [x] A3 No new dependency (Docker and the osv-scanner binary were already the CI tools; the Windows binary is the same release)
- [x] A4 Design followed (09 §2.8, §5.11); CONTRIBUTING's CI paragraph amended; no design doc names these checks as CI only except the S0-163 history paragraph, left as it was

### B. Tests

- [x] B1 Unit tests: `tools/ci/pr-title.test.ts`, `semgrep.test.ts`, `osv.test.ts`, `fetch-tool.test.ts`, `gate-wiring.test.ts` (red first, above)
- [x] B2 N/A: no database change
- [x] B3 N/A: no RPC
- [x] B4 N/A: no user-visible flow
- [x] B5 Negative tests: a too-long title with the assumed number, a bad header, a bad commit, a wrong or near-miss version (`2.6.01`, `1.179.01`), an empty version output, an unpinned image, an osv-scanner binary whose SHA-256 is not the pin (round 2), a platform with no pin
- [x] B6 No golden data changed

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit `ce89473` ("Pass 3", below)
- [x] C2 Latest nightly on main green: run 43797878529, Mon 16 Nov 2026, success
- [x] C3 No test deleted, skipped or weakened. One new test was corrected after it was written (the path separator, above): it is not weaker, it now runs on both systems (decided in the decisions log, round 1). Round 1 changed no existing test; it added 8. Round 2 changed no existing test; it added 6

### D. Compatibility (tier: T-min)

- [x] D1 N/A: no app change
- [x] D2 N/A: no flow change
- [x] D3 N/A: T-min
- [x] D4 N/A: no network flow in the app
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 N/A: no UI
- [x] X2 N/A: no UI
- [x] X3 N/A: no UI
- [x] X4 N/A: no console change

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist until B50
- [x] F2 Section 08 §23.1 checklist (below)
- [x] F3 N/A: no row of 08 §23 for a CI tooling change
- [x] F4 Security-critical by path: the second review round and `/security-review` with the independent cross-check (section "Round 2")

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] N/A: no table or column
- [x] N/A: no function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs
- [x] N/A: no log or notification (the gates print only versions, titles, commit SHAs and findings)
- [x] N/A: no dossier section changes

### G. Docs

- [x] G1 CONTRIBUTING's CI paragraph; `docs:check: OK`
- [x] G2 N/A: no rcm row and no step status change; CHANGELOG "Unreleased" has its line
- [x] G3 N/A: no string

### H. Evidence

- [x] H1 N/A: no UI
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no app change.

## Notes for the reviewer

- `pnpm verify` now refuses without `PR_TITLE` (or `PR_NUMBER` and `PR_TITLE` once the PR exists). Set it before
  pass 3: `$env:PR_TITLE = '<title>'` in PowerShell.
- The assumed " (#999)" is one character stricter than CI below #1000 (a title that fits with " (#98)" can be
  refused locally). `PR_NUMBER` lifts it once the number is known.
- In CI an empty `PR_TITLE` is checked and refused, as before this lane (round 1, finding 5); only `--local` treats
  it as missing.
- The commit check runs locally only (CI has no such step) and, since round 1, only warns: a commit that never met
  the hook (Dependabot's, one made on GitHub) has no `Step:` footer, and the squash commit takes the title anyway.
- The local run prints where the title and the PR number came from, so a value left in the shell shows.
- Semgrep through Docker on Windows is slow, as CONTRIBUTING already said. In a git worktree, Semgrep prints
  `fatal: not a git repository: /src/C:/dev/cousj/.git/worktrees/…` and a `safe.directory` error (the worktree's
  `.git` file points to a Windows path), then scans and exits 0 (round 1, finding 10).
