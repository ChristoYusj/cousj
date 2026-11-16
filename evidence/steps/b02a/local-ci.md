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
Issue: # (TODO: the student opens it; this lane may not create an issue)
Design: 09 §2.8 (the PR title is the squash subject), §5.1, §5.2, §5.11 (tools by version and SHA-256); 08 §18.1 (Semgrep, osv-scanner)
Lanes on the pull request: none (no app, no flow, no native change)

## Goal and scope

Three checks ran only in the static job of `pr-checks.yml`, so they turned pull requests red after they were
opened: Semgrep (#76, #80), osv-scanner (#69) and the PR title's 72-character limit with " (#N)" (#94).
`pnpm verify` now runs the same scripts, with the same pins and arguments, in the static job's order:

- `node tools/ci/pr-title.ts --local`, after `pnpm typecheck`, before `pnpm docs:check`: the title comes from the
  argument or `PR_TITLE` (it refuses, with a hint, without one). With no PR number yet it counts " (#999)", or as
  many nines as the widest " (#N)" on main's history, at least three; `PR_NUMBER` gives the real one. It also checks
  every commit of the branch (`merge-base` with `origin/main`, else `main`) with the commit-msg hook's rules.
- `node tools/ci/semgrep.ts` and `node tools/ci/osv.ts`, after gitleaks, before `pnpm audit`.
- Semgrep first asks the pinned image (by digest) for its version with `--network=none` and refuses anything
  but `versions.json`'s `1.179.0`, with a hint to start Docker. The scan itself is unchanged (`dockerRunArgs` is
  the old inline argument list, moved into a tested function).
- osv-scanner uses `fetch-tool`'s local install when there is one (else the PATH, as before), refuses any version
  but the pin `2.6.0`, and is now pinned for `win32-x64` too.

Left out: actionlint, zizmor and the JUnit skip gate stay CI only (CONTRIBUTING says why). `.github/workflows` is
not changed: the static job already calls these scripts, and a gate-wiring test pins that it still passes the live
title without `--local`. `CLAUDE.md` is not changed: its `pnpm verify` row ("the whole required CI suite") is
truer now, and the title's refusal says how to give the title (decisions log, Mon 16 Nov 2026).

## Brief and concept rows

None (process).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): b1da7648d77344871c84df4749e3a34cfcf90923 (before the rebase; TODO: the rebased SHA in pass 3)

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
these two lines only. The commit was not rewritten (CLAUDE.md: ask before rewriting history).

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): 9a64084cdd77d8cb83e83288a4990e0fd1827971 (before the rebase; TODO: the rebased SHA in pass 3)

Green output of the five test files on that commit (`npx vitest run` in `tools/`):

```text
 Test Files  5 passed (5)
      Tests  190 passed (190)
```

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
TODO(pass 3): not run by this lane. The lane may not use the shared local database stack; pnpm verify runs
later, after the rebase on main, one lane at a time. It needs PR_TITLE set (and Docker up for Semgrep).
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
- [ ] Pass 2 review, round 1: Claude `/code-review high` on the diff and an independent Claude reviewer's second review (S0-162). TODO: not done by this lane
- [ ] Pass 2 review, round 2 on the fixed diff: required, the step is security-critical by path (`tools/ci/**`, below). TODO
- [ ] Pass 2 `/security-review` with the independent cross-check: required, security-critical by path. TODO
- [ ] Pass 3 verify: rebase on main (main has moved: 357c260, #98), then `pnpm verify` with `PR_TITLE` set. TODO
- [ ] Pass 4 document and evidence: CHANGELOG, CONTRIBUTING, AI-USAGE, the decisions log and this record are written; to finish after passes 2 and 3
- Review record: TODO (pass 2)

Security-critical by path (`.github/labeler.yml`, checked with minimatch, `dot: true`): `tools/ci/fetch-tool.ts`,
`tools/ci/fetch-tool.test.ts`, `tools/ci/gate-wiring.test.ts`, `tools/ci/osv.ts`, `tools/ci/osv.test.ts`,
`tools/ci/pr-title.ts`, `tools/ci/pr-title.test.ts`, `tools/ci/semgrep.ts`, `tools/ci/semgrep.test.ts`,
`tools/ci/versions.json`, all by `tools/ci/**`. No other path of the diff matches.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [ ] A1 Step issue carries the step card. TODO: the student opens the issue
- [x] A2 Only files this change needs: the three gate scripts, `fetch-tool.ts`'s image-version lookup, `versions.json`'s Windows pin, `package.json`'s `verify`, their tests and the docs
- [x] A3 No new dependency (Docker and the osv-scanner binary were already the CI tools; the Windows binary is the same release)
- [x] A4 Design followed (09 §2.8, §5.11); CONTRIBUTING's CI paragraph amended; no design doc names these checks as CI only except the S0-163 history paragraph, left as it was

### B. Tests

- [x] B1 Unit tests: `tools/ci/pr-title.test.ts`, `semgrep.test.ts`, `osv.test.ts`, `fetch-tool.test.ts`, `gate-wiring.test.ts` (red first, above)
- [x] B2 N/A: no database change
- [x] B3 N/A: no RPC
- [x] B4 N/A: no user-visible flow
- [x] B5 Negative tests: a too-long title with the assumed number, a bad header, a bad commit, a wrong or near-miss version (`2.6.01`, `1.179.01`), an empty version output, an unpinned image
- [x] B6 No golden data changed

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit. TODO (pass 3)
- [ ] C2 Latest nightly on main green (link). TODO (pass 3)
- [x] C3 No test deleted, skipped or weakened. One new test was corrected after it was written (the path separator, above): it is not weaker, it now runs on both systems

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

- [ ] F1 `pnpm security:all` green. TODO (pass 3)
- [ ] F2 Section 08 §23.1 checklist (below)
- [x] F3 N/A: no row of 08 §23 for a CI tooling change
- [ ] F4 Security-critical by path: the second review round and `/security-review` with the cross-check. TODO (pass 2)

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
- In CI the title script now treats an empty `PR_TITLE` as missing and falls back to the event payload, where it
  used to check the empty string (and refuse it). `gh pr view` always returns a title for an open PR.
- The commit check runs locally only (CI has no such step); it uses the commit-msg hook's own rules, so a commit
  that passed the hook passes it.
- Semgrep through Docker on Windows is slow, as CONTRIBUTING already said.
