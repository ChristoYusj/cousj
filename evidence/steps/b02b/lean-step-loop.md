# Step record

## Step

Step: B02b · Scanners (a pull request that is not the step's own: the process decision S0-163)
Issue: none (a process change; index S0-163)
Design: 09 §1.2, §1.3, §2.4, §2.9, §2.10, §3.1 to §3.4, §4.14, §8, §9.5, §10; 08 §18.1, §18.2, §23.1
Lanes on the pull request: none

## Goal and scope

The lean step loop (S0-163). A step keeps its evidence in a step record in the repository, its pull request is short
and opened last, pass 2 is one review round by default, and Dependabot opens no pull request for a routine version
update: those are taken in one grouped pass per milestone. Every check of `pnpm verify` and CI stays, and so does one
pull request per step, merged by hand.

In plain words: less paperwork around each pull request, the same tests and reviews.

Left out on purpose: auto-merge. It was examined in both review rounds and not adopted, by the student's decision of
Tue 10 Nov 2026.

## Brief and concept rows

None (process).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): 0923c70d1b82f95f1db40e580f7e4ea8e76b97e6

Red output of that commit (trimmed to the failing assertions):

```text
     × opens no pull request for a routine version update, on any ecosystem (S0-163) 14ms
 FAIL  ci/gate-wiring.test.ts > dependabot.yml > opens no pull request for a routine version update, on any ecosystem (S0-163)
AssertionError: expected [ 'npm', 'github-actions', …(1) ] to deeply equal []
 Test Files  1 failed (1)
      Tests  1 failed | 28 passed (29)
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): 79e15054f25f750015f646084cb84d8e06788a58

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
packages/i18n test:       Tests  5 passed (5)
apps/mobile test: Tests:       29 passed, 29 total
tools test:  Test Files  37 passed (37)
tools test:       Tests  515 passed (515)
db:advisors: OK (splinter fccca4b, 8 lints, none blocking)
      Tests  52 passed (52)
verify-exit=0
```

An earlier `pnpm verify` on the same commit failed on one tools test that ran out of time: a `git push` hook of
another branch ran the test suite on the same PC at the same moment. The tools tests alone then passed (515 of 515),
and the full run above was made with nothing else running.

The branch was then rebased on `main` (the map-lab security update, #68, had merged): the two SHAs above are the
rebased commits, and `pnpm verify` was run again on the rebased branch, green with the same summary lines.

On Wed 11 Nov 2026 it was rebased again, on the node-forge security update (#70); the SHAs above are those of
that rebase. `pnpm verify:fast` was green on it (`Tests  515 passed (515)`, `docs:check: OK`) and CI runs the full
suite on the pushed head.

## Pass log

- [x] Pass 1 build: tests red → green
- [x] Pass 2 review, round 1: three independent Claude reviewers (the rules as instructions; the security of the config and test change; lost safeguards), every finding checked by a second agent that tried to refute it (S0-162). 17 confirmed, 1 refuted; all 17 fixed (below)
- [x] Pass 2 review, round 2 on the fixed diff: required, the step is security-critical by path (`.github/**`, `tools/ci/**`). Two reviewers, every finding checked by a second agent. 7 confirmed, 3 refuted; all 7 fixed or answered (below)
- [x] Pass 2 `/security-review` with the independent cross-check: the security lens of round 1 (the `dependabot.yml` change, the new test, what an automated agent may do without a person) with its second-agent check of each finding; round 2 re-read the fixes
- [x] Pass 3 verify: regression, compatibility, accessibility, security (below)
- [x] Pass 4 document and evidence
- Review record (two rounds):
  - **Round 1, fixed** (proof: the reviewer's and the verifier's reading of the files, kept outside the repository; each rule is now written once in design 09 and repeated elsewhere):
    1. The step could not write its own PR number once the PR is opened last: from B05 a step sets its `status`, not its own `pr:`.
    2. "Security-critical" was narrowed to the labeler paths: one definition in 09 §3.4 (a labeler path, the card's header, or §3.4's list).
    3. The label no longer cross-checked the classification before the merge: the labels are read once the PR is open, and again after any later push.
    4. The lanes that run only on GitHub (`e2e`, `ios-lane`) had no place in a loop where the PR comes last: they run on the PR, which is merged only once the lane is green; the run link goes in a PR comment.
    5. A rebase after the record was finished made its SHAs wrong: the branch is rebased before pass 3, and the SHAs are written after it.
    6. A merged record could be rewritten: it is not; a correction is appended as a dated line.
    7. Records had no path for a PR that is not the step's own, the grouped pass or a Dependabot security update: 09 §2.4.
    8. "Security updates still open their PRs" was written for every ecosystem. GitHub's documentation: the limit of 0 stops version updates only, security updates have their own fixed limit; but no security update exists for a container image or for an Action pinned by SHA. The wording is corrected and the monthly advisory review now checks those two.
    9. #58 was listed as routine; it is a security update (Dependabot alert 9, zod, high, `design/tools/map-lab` only). It is taken at once in our own pull request.
    10. The transition named #64, which Dependabot had closed itself and replaced by #65, and one text said the PRs "were closed" when they were open.
  - **Round 1, refuted:** the verified commit's definition was said to contradict itself; it does not.
  - **Round 2, fixed:** the label check after a later push; "no commit after the PR is opened" was absolute and is now only about the PR number; the decisions log said four rules and listed three; the iOS simulator video of a native step is linked in the PR comment and listed in `evidence/index.md` by the next step; this record did not exist (it does now).
  - **After round 2, the student's decision:** no auto-merge. Every sentence about it was removed and the merge rule is S0-148's, by hand. This removed text only; the checks after it are in pass 3.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 N/A: a process decision, recorded as index S0-163; no step card
- [x] A2 Only the rule files, the two templates, `dependabot.yml` and its test
- [x] A3 No new dependency
- [x] A4 The design docs are amended in the same change (09, 08, 01, 05, the index, BUILD-STEPS, APP-CONCEPT's process line)

### B. Tests

- [x] B1 `tools/ci/gate-wiring.test.ts`: every ecosystem of `dependabot.yml` sets the limit to 0 (red first, above)
- [x] B2 N/A: no database change
- [x] B3 N/A: no RPC
- [x] B4 N/A: no user-visible flow
- [x] B5 N/A: no input surface
- [x] B6 No golden data changed

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (output above); `ci-ok` on the pull request's head commit is the merge gate (S0-148), checked by GitHub at merge and not pasted here
- [x] C2 Latest nightly on main green: https://github.com/ChristoYusj/cousj/actions/runs/42758649592
- [x] C3 No test deleted, skipped or weakened: one test added, no other assertion changed

### D. Compatibility (tier: T-min)

- [x] D1 N/A: no app change
- [x] D2 N/A: no flow change
- [x] D3 N/A: T-min
- [x] D4 N/A: no network flow
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 N/A: no UI
- [x] X2 N/A: no UI
- [x] X3 N/A: no UI
- [x] X4 N/A: no console change

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist yet; the scanners of `pnpm verify` and of CI stand in
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [x] F3 N/A: no row of 08 §23 for a process change
- [x] F4 Security-critical (by path): the second review round and the security review with the independent cross-check, recorded above

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] N/A: no table or column
- [x] N/A: no function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs
- [x] N/A: no log or notification
- [x] N/A: no dossier section changes

### G. Docs

- [x] G1 Design 09, 08, 01, 05, the index, BUILD-STEPS, CONTRIBUTING, CLAUDE.md, the ADRs; `docs:check: OK`
- [x] G2 N/A: no rcm row and no step status change; CHANGELOG "Unreleased" has its line
- [x] G3 N/A: no string

### H. Evidence

- [x] H1 N/A: no UI
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no app change.

## Notes for the reviewer

After the merge: the routine Dependabot PRs open on Tue 10 Nov 2026 (#62, #63, #65) are closed with a comment and
their updates are taken in the grouped pass before G-F. #58's change is in its own pull request.
