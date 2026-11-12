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

Step: B05a · Token package
Issue: #66
Design: 07 §3, §3.1, §3.2.5, §3.3, §10, §11.1; 05 §4.6; 09 §4.12, §5.2; index S0-164
Lanes on the pull request: none

## Goal and scope

`packages/design-tokens` becomes the workspace package `@cousj/design-tokens`: one generator (`scripts/build.ts`) turns the locked `tokens.json` into the committed `dist/` (`tokens.ts` for the app, `tokens.css` for the console, `map-colors.json` for the map), the contrast check becomes a tested function (`scripts/contrast.ts`, replacing `scripts/contrast-check.mjs`), and `tokens:build`, `tokens:test`, `tokens:check` are wired into `verify`, `verify:fast` and the CI `static` job. In plain words: the colours, fonts and spacing live in one checked file, a script writes the versions each part of the product uses, and a test fails if two colours become hard to read together or if someone edits a generated file by hand.

Left out (B05b, which waits for the signed UD-READY): the Paper theme, the icon map `icons.ts` with `AppIcon`, the `src/ui` wrappers, the state components, the gallery and the spikes. No screen or component is drawn.

## Brief and concept rows

None: no row of `docs/rcm.yaml` names B05 or B05a.

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): `ab0392a4fa382664ab37b4497a8da9a4a36fe8a9` (`test(tokens): the contrast and build tests, and the gate wiring`)

Red output of that commit (trimmed to the failing assertions; run before the rebase, when the same commit was `e548c96`):

```text
=== 1. pnpm --filter @cousj/design-tokens test ===
 FAIL  scripts/build.test.ts [ scripts/build.test.ts ]
Error: Cannot find module '../dist/tokens.ts' imported from C:/dev/cousj-wt-b05a/packages/design-tokens/scripts/build.test.ts
 FAIL  scripts/contrast.test.ts [ scripts/contrast.test.ts ]
Error: Cannot find module './contrast.ts' imported from C:/dev/cousj-wt-b05a/packages/design-tokens/scripts/contrast.test.ts
 Test Files  2 failed (2)
      Tests  no tests

=== 2. pnpm --filter @cousj/tools exec vitest run ci/gate-wiring.test.ts ===
     × has the three commands of 07 §3.1: the build, the drift check and the contrast test
     × runs pnpm tokens:check in static, after stack-parity (design 09 §5.2)
     × runs pnpm tokens:check in pnpm verify
     × runs pnpm tokens:check in pnpm verify:fast
AssertionError: expected undefined to be 'node packages/design-tokens/scripts/b…' // Object.is equality
AssertionError: expected -1 to be greater than 12
AssertionError: expected [ 'pnpm lint', …(20) ] to include 'pnpm tokens:check'
AssertionError: expected [ 'pnpm lint', 'pnpm typecheck', …(5) ] to include 'pnpm tokens:check'
      Tests  4 failed | 29 passed (33)

=== 3. pnpm --filter @cousj/tools exec vitest run ci/eslint-config.test.ts ===
     × packages/design-tokens/scripts/build.ts gets the strict, type-checked rules
     × packages/design-tokens/scripts/contrast.test.ts gets the strict, type-checked rules
AssertionError: expected [] to deeply equal ArrayContaining{…}
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `f4e28d6f1b1bf8a1508d49b6c7eb97973b5c27b0` (`fix(tokens): refuse what round 2 slipped through`)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
`pnpm verify` on e2d954f (Wed 11 Nov 2026), the branch after its rebase on main 90e446f; the verified commit's
code is unchanged in it. The first run stopped at the local stack, which had not started (leftovers of an earlier,
stopped run); the stack was started again and the steps from `pnpm mobile:bundle` on were re-run:
tokens: OK (dist/ is what tokens.json builds)
licences: OK (813 packages, 496 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/mobile test: Tests:       29 passed, 29 total
tools test:       Tests  533 passed (533)
mobile:bundle OK
Files=4, Tests=133 ... Result: PASS    (pnpm db:test, exit 0)
No schema errors found                 (pnpm db:lint, exit 0)
db:advisors: OK (splinter fccca4b, 8 lints, none blocking)
      Tests  52 passed (52)            (pnpm idp:test)
```

Proofs the step card asks for (real runs, trimmed):

```text
PROOF 1: a planted failing pair turns the contrast check red.
$ pnpm --filter @cousj/design-tokens exec vitest run scripts/contrast.test.ts --reporter=verbose -t "a planted pair under its minimum"
 ✓ ... > names outlineVariant on surface at 4.5 with "1.36 < 4.5", in the whole spec
 ✓ ... > fails the same pair at 3, and passes it as decorative
 ✓ ... > resolves a reference before measuring: ext.link is USJ navy, 12.84 on white
Through checkContrast in memory (no file changed):
committed files: {"failures":[],"notes":[],"exempted":[]}
planted min 4.5 -> failures: ["sys.light.outlineVariant on sys.light.surface: 1.36 < 4.5"]
exit code: 1

PROOF 2: a hand-edited dist file turns `pnpm tokens:check` red, and a rebuild turns it green.
$ (hand edit: one byte of dist/tokens.css, --primary #232C69 -> #232C6A)
$ pnpm tokens:check
tokens: packages/design-tokens/dist/tokens.css differs from a fresh build: run pnpm tokens:build
exit code: 1
$ pnpm tokens:build
tokens: wrote packages/design-tokens/dist/tokens.ts
tokens: wrote packages/design-tokens/dist/tokens.css
tokens: wrote packages/design-tokens/dist/map-colors.json
$ pnpm tokens:check
tokens: OK (dist/ is what tokens.json builds)
exit code: 0
$ git status --short packages/design-tokens/dist
(empty: dist is clean)
```

## Pass log

- [x] Pass 1 build: tests red → green (red above; 465 tests in `@cousj/design-tokens` green after round 2)
- [x] Pass 2 review, round 1: four independent Claude reviewers (logic, tests, security, docs; S0-162), each finding checked by a second agent that tried to refute it: 21 confirmed, 4 refuted; all 21 fixed with tests that failed first (below)
- [x] Pass 2 review, round 2 on the fixed diff: required, the step is security-critical by path (`.github/workflows/pr-checks.yml`, `tools/ci/**`) and round 1 changed code: two independent Claude reviewers (fixes, regress), a verifier per finding: 8 confirmed, 3 refuted; all 8 fixed test-first (below)
- [x] Pass 2 `/security-review` with the independent cross-check: required (security-critical by path); done as round 1's security lens and round 2's regress lens, each finding cross-checked by a second agent (below)
- [x] Pass 3 verify: regression, compatibility, accessibility, security (below): `pnpm verify` green (above)
- [x] Pass 4 document and evidence: 07 §3.1, §3.3, §10, UI-12 amended; `BUILD-STEPS.md` B05 split; `docs/decisions-log.md` (the split, round 1, round 2); `docs/steps-status.yaml` and `docs/steps.md`; `CHANGELOG.md`; `docs/AI-USAGE.md`; this record
- Review record (one round, or two; never more):
  - Round 1 (21 confirmed, 4 refuted; each fixed with a test seen red first, sends the step back to pass 1):
    - `contrast.ts` now throws, naming the pair or token, on what it cannot measure: a `min` that is not a number above 1 or `"decorative"` (9 rows), an `rgb()`/`rgba()` value out of range (6 values), a derived tone without a usable alpha or over a surface that is not opaque; red: `expected [Function] to throw an error`.
    - `build.ts` refuses a dimension or duration not written as px/ms (14 values incl. `"0"`, `"16PX"`, `"0.1s"`), and the drift check reports a file or folder in `dist/` that the generator does not write (logic and security lenses); red: `expected [] to deeply equal [ 'extra.ts' ]`.
    - Tests that could not fail now pin the design: no `fontFamily` in any style, the exact iOS styles of 07 §3.3, `fontWeight` as a string, the key set of a `font.paper` style, each console variable from its own token, the base-map exemption's conditions and both tolerance edges (each checked red against a mutant, then restored).
    - Gate tests: the `tokens:check` step runs alone with no `if` or `continue-on-error`, and the strict ESLint rules are on as errors, not only listed.
    - Docs: who decided the B05 split (`tools/docs/steps.test.ts`), the UD-READY statements the split made false (5 tests), 07 §3.1's file tree names only what the package holds, and the contrast description says what the check does.
    - Not fixed in B05a: finding 21's code half (Paper's iOS letter spacing) belongs to B05b, recorded in 07 §3.3, §11.1, the S-UI-1 row and the split note.
  - Round 2 (8 confirmed, 3 refuted; each fixed with a test seen red first): the generator refuses an object or a list where a length or a duration is expected, a leaf token with a missing or unknown `$type`, and a colour token that is not a colour; the contrast check refuses a `documented` figure that is not a number and a pair listed twice; the `--card`/`--popover` source and the documented-figure tolerance edge are pinned.
  - Recorded, not fixed (no finding; the B05a round-2 row of `docs/decisions-log.md`): a known `$type` with a value of the wrong shape (a shadow written as a string) is not refused, and `color.ref.*` tokens that reach no output are not validated.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#66)
- [x] A2 Only files this step needs; no drive-by refactor (35 files: the package, its tests, the gate wiring, `pr-checks.yml`'s static step, the lint and tsconfig entries for the package, and the docs)
- [x] A3 No new dependency (Vitest is already in the workspace; `pnpm-lock.yaml` only links the new workspace package)
- [x] A4 Design followed; the deviations are recorded: the B05 split (S0-164, `BUILD-STEPS.md`, `docs/decisions-log.md`) and the 07 §3.1, §3.3, §10, UI-12 corrections

### B. Tests

- [x] B1 Unit tests (Vitest): 465 tests in `@cousj/design-tokens` (`scripts/build.test.ts`, `scripts/contrast.test.ts`), plus `tools/ci/gate-wiring.test.ts`, `tools/ci/eslint-config.test.ts`, `tools/docs/steps.test.ts`
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 N/A: no RPC
- [x] B4 N/A: no user-visible flow
- [x] B5 Negative tests: invalid input throws (a bad `min`, `documented`, colour, alpha, unit, `$type`, a repeated pair), a planted failing pair, a hand-edited or extra `dist/` file
- [x] B6 Golden data: no token value or contrast pair changed; only `color.map.baseHighContrast` removed (as 07 §3.2.4 planned), the version field set to 1.11, and description texts made true (`docs/decisions-log.md`)

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head commit is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: https://github.com/ChristoYusj/cousj/actions/runs/42980936625 (success, 2026-11-11, 90e446f, run by hand after the scheduled run of the same morning, 42952090232 on 7c40ca1, failed on node-forge 1.4.1, fixed by #70); no E2E lane needed (no app change)
- [x] C3 No test deleted, skipped or weakened (the diff removes no test line; the older loose tests are kept beside the exact ones)

### D. Compatibility (tier: N/A)

- [x] D1 N/A: no screen or UI
- [x] D2 N/A: no Maestro flow changed
- [x] D3 N/A: no screen or UI; no native change
- [x] D4 N/A: no flow
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 N/A: no control drawn
- [x] X2 The tokens contrast test is green (97 pairs; targets and colour-only rules: N/A, nothing drawn)
- [x] X3 N/A: no screen
- [x] X4 N/A: no console page

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist yet
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [x] F3 N/A: no row of 08 §23 covers the token package
- [x] F4 Security-critical by path (`.github/workflows/pr-checks.yml`, `tools/ci/**`): the second review round and the security review with each finding cross-checked, recorded above

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (no client or server code)
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs (token values, scripts and tests only)
- [x] Logs and notifications checked for personal data (the scripts print file, token and pair names only)
- [x] Dossier section and the 08 §2 matrix evidence path: N/A, no security control added

### G. Docs

- [x] G1 Docs per 09 §3.6 (07, `BUILD-STEPS.md`, the design index, 09, `CONTRIBUTING.md`); generated `docs/steps.md` regenerated
- [x] G2 `docs/rcm.yaml`: no row names the step; `docs/steps-status.yaml` (B05, B05a in progress; B05b waits), `docs/steps.md` regenerated; CHANGELOG "Unreleased"
- [x] G3 N/A: no visible string

### H. Evidence

- [x] H1 N/A: no UI, nothing drawn, no demo clip
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no app change.

## Notes for the reviewer

- The B05 split and B05a's start before the UD-READY signature were decided by Claude under the student's standing instruction; confirmed by the student on Wed 11 Nov 2026 (S0-164, `docs/decisions-log.md`).
- B05b brings the theme that strips Paper's letter spacing on iOS, with its failing test first (round 1, finding 21).
