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

Step: B02a · CI skeleton, follow-up: `tools/checks/migrations-immutable.ts` (this file; plan item C9 of the audit of Mon 23 Nov 2026, finding M8 / INFRA-7)
Issue: none (this lane is named by its record, as the local-ci lane, #103, was)
Design: 09 §5.2 (the `static` job's order names `tools/checks/migrations-immutable.ts`, after no-skipped-tests and before the licence check), 09 §6.2 item 2 ("a merged migration file never changes"), 02 §13.1 rule 2 (forward-only), 01 §5.4.5 step 4 (`supabase db push` on staging); CLAUDE.md "Migrations are forward-only ... never edited after merge"
Lanes on the pull request: none (no app, no flow, no native change)

## Goal and scope

Design 09 lists the check in `static` and states the rule, but the check did not exist and no card owned it. Once
B16 deploys with `supabase db push`, an edited merged migration would be skipped on staging silently (push applies
a version once). `tools/checks/migrations-immutable.ts [base] [head]` now refuses any change to a `.sql` file under
`supabase/migrations` that exists at the merge base: its content, its mode, its type, a deletion or a rename. A
file added on the branch may still change on the branch.

- It compares the merge base of the base and the head (`git merge-base`) with the head, with
  `git diff --raw -z --no-renames --no-color --no-ext-diff --end-of-options`. Default: the merge base with
  `origin/main` and `HEAD`; with no head argument it reads the working tree, staged or not.
- `static` runs it right after no-skipped-tests with the PR's base and head SHAs (through `env`, as gitleaks);
  the checkout already has the full history. `pnpm verify` runs it with no argument, after no-skipped-tests and
  before gitleaks. `verify:fast` is unchanged.
- CONTRIBUTING's migration line names the check.

Left out: an out-of-order rule (a new migration timestamped before the newest merged one). 01 §5.4.5, 02 §13.1 and
09 §6.2 state forward-only and the 14-digit name, not an order, so it is not built (decisions log, Mon 23 Nov 2026).
No `docs/rcm.yaml` row names this check (searched: no row mentions a migration rule), so no evidence path changes.
`docs/steps-status.yaml` has no `notes` field for B02a, and #103 left it unchanged, so it is unchanged here. No line
of 09 or TD 13 said the check was missing (09 l.1010 and l.1201 name it as if it existed), so neither changes.

## Brief and concept rows

None (process).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): 2beea62f9074b5976c31b83bfe781aeb47c5bc48 (before any rebase; the branch is cut from `e10f150`, today's `main`). The gate-wiring cases are a second red commit, 2f3c3ca6ad5e76ae749826fe65c21006b8fb5e01, made before the wiring.

Red output of that commit (`npx vitest run checks/migrations-immutable.test.ts` in `tools/`): the module does not exist yet.

```text
 FAIL  checks/migrations-immutable.test.ts [ checks/migrations-immutable.test.ts ]
Error: Cannot find module './migrations-immutable.ts' imported from C:/dev/cousj-wt-mig/tools/checks/migrations-immutable.test.ts
 ❯ checks/migrations-immutable.test.ts:8:1
 Test Files  1 failed (1)
      Tests  no tests
```

To show each case fails for the right reason, the same 16 tests ran against an uncommitted placeholder that exports
the two functions and checks nothing (today's state: no check). The two "accepts" cases that need no merge base pass;
every refusal fails on its assertion:

```text
 ❯ checks/migrations-immutable.test.ts (16 tests | 14 failed) 11938ms
     × accepts a new migration added on the branch 705ms
     × refuses a change to the content of a merged migration 635ms
     × refuses the deletion of a merged migration 686ms
     × refuses a rename, even when git would pair the two names up (-M is never used) 868ms
     × refuses a mode change alone (the content is the same) 583ms
     × refuses a type change: the file replaced by a symbolic link 724ms
     ✓ accepts a file added on the branch and then edited on the branch: it is not merged yet 1005ms
     ✓ accepts a repository with no migrations folder 1079ms
     × checks every .sql file under the folder, at any depth and in any case, and nothing else 1029ms
     × compares from the merge base: a migration merged on main after the branch was cut is no deletion 2101ms
     × with no head, also reads the working tree: a staged or unstaged edit counts 534ms
     × with no head, a merged migration deleted from the disk only counts too 464ms
     × reports every changed file, in path order 779ms
     × throws, naming the base, when there is no merge base to compare with 454ms
     × names each file and the rule when it refuses 142ms
     × says how many merged migrations it checked when it accepts 146ms
 FAIL  ... > accepts a new migration added on the branch
AssertionError: expected +0 to be 2 // Object.is equality
 FAIL  ... > refuses a change to the content of a merged migration
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  ... > refuses the deletion of a merged migration
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  ... > refuses a rename, even when git would pair the two names up (-M is never used)
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  ... > refuses a mode change alone (the content is the same)
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  ... > refuses a type change: the file replaced by a symbolic link
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  ... > checks every .sql file under the folder, at any depth and in any case, and nothing else
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  ... > compares from the merge base: a migration merged on main after the branch was cut is no deletion
AssertionError: expected '9f63af86109098fd65a604c970ed010beaa0c…' not to be '9f63af86109098fd65a604c970ed010beaa0c…' // Object.is equality
 FAIL  ... > with no head, also reads the working tree: a staged or unstaged edit counts
AssertionError: expected [] to deeply equal [ …(2) ]
 FAIL  ... > with no head, a merged migration deleted from the disk only counts too
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  ... > reports every changed file, in path order
AssertionError: expected [] to deeply equal [ …(2) ]
 FAIL  ... > throws, naming the base, when there is no merge base to compare with
AssertionError: expected [Function] to throw an error
 FAIL  ... > report > names each file and the rule when it refuses
AssertionError: expected '' to contain 'migrations-immutable: refused.'
 FAIL  ... > report > says how many merged migrations it checked when it accepts
AssertionError: expected '' to be 'migrations-immutable: ok, the 2 merge…' // Object.is equality
 Test Files  1 failed (1)
      Tests  14 failed | 2 passed (16)
```

Red output of the gate-wiring cases at 2f3c3ca (`npx vitest run ci/gate-wiring.test.ts`; no existing assertion
changed):

```text
 ❯ ci/gate-wiring.test.ts (144 tests | 6 failed) 185ms
     × static: runs it after node tools/checks/no-skipped-tests.ts 6ms
     × static: runs it before node tools/checks/licences.ts 1ms
     × static: runs it before node tools/checks/gitleaks-branch.ts 0ms
     × static: a step that can fail, with the PR base and head SHAs through env 4ms
     × pnpm verify: runs it with no argument, after node tools/checks/no-skipped-tests.ts 0ms
     × pnpm verify: runs it with no argument, before node tools/checks/gitleaks-branch.ts 0ms
 FAIL  ... > static: runs it after node tools/checks/no-skipped-tests.ts
 FAIL  ... > static: runs it before node tools/checks/licences.ts
 FAIL  ... > static: runs it before node tools/checks/gitleaks-branch.ts
AssertionError: expected -1 to be greater than or equal to 0
 FAIL  ... > static: a step that can fail, with the PR base and head SHAs through env
AssertionError: expected [] to have a length of 1 but got +0
 FAIL  ... > pnpm verify: runs it with no argument, after node tools/checks/no-skipped-tests.ts
 FAIL  ... > pnpm verify: runs it with no argument, before node tools/checks/gitleaks-branch.ts
AssertionError: expected -1 to be greater than or equal to 0
 Test Files  1 failed (1)
      Tests  6 failed | 138 passed (144)
```

The full-history checkout case and the two labeler cases passed at red: they pin what already holds.

**Tests added or changed after red** (CLAUDE.md: a test that has to change after it was written is a stop-and-ask;
recorded here for the student). No assertion of the red commit changed. While making it green, two cases were added
in 9a8e1fc: an unresolved merge conflict in the working tree (git reports it as `M`, so the check's fallback for any
other status was removed and the case expects `modified`), and a base or head that starts with `-`
(`--output=<file>`) is a revision, never an option, and writes no file. In fcf5acc the case group got a 30 s timeout
(`GIT_CASE_MS`): each case starts 10 to 20 git processes, and in a full `pnpm test` on this PC one case passed
Vitest's 5 s default ("Error: Test timed out in 5000ms" on "accepts a file added on the branch and then edited on the
branch"). Prettier re-indented the group, which is why that commit's test diff is large. The same commit also carries
the pass 4 docs (CHANGELOG, CONTRIBUTING, AI-USAGE, the decisions log): its first try was refused by the commit-msg
hook (a 76-character header) while the docs were already staged, and the retry committed both. It was not rewritten
(CLAUDE.md: ask before rewriting history); the squash merge folds it.

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): not yet; pass 3 (`pnpm verify`) is not run in this lane (the PC's memory is held by another job). The candidate is fcf5acc01ea7372fdfcfbf9125a00bce14353f9a.

Green output of the check's tests on fcf5acc, inside the full tools suite (`corepack pnpm test` in `tools/`, from
Git Bash so the pinned gitleaks is on the PATH):

```text
 ✓ checks/migrations-immutable.test.ts (18 tests) 33208ms
 Test Files  55 passed (55)
      Tests  1247 passed (1247)
Statements   : 96.7% ( 2378/2459 )
Branches     : 92.64% ( 1524/1645 )
Functions    : 92.98% ( 477/513 )
Lines        : 97.16% ( 2128/2190 )
```

The new file alone (`npx vitest run checks/migrations-immutable.test.ts --coverage --coverage.include=checks/migrations-immutable.ts`):
statements 100 % (31/31), branches 92 % (23/25), functions 100 % (6/6), lines 100 % (27/27). The two uncovered
branches are `?? ''` defaults of array reads.

The other local checks of this lane on fcf5acc (the record not yet written):

```text
$ eslint . --max-warnings 0
lint=0
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
typecheck=0
$ prettier --check .
All matched files use Prettier code style!
$ node tools/docs/check.ts
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
actionlint .github/workflows/pr-checks.yml   -> exit 0
zizmor .github/workflows/pr-checks.yml       -> No findings to report. Good job! (6 suppressed)   (zizmor 1.32.0, the PATH copy)
```

The check on this branch itself, its three forms:

```text
> node tools/checks/migrations-immutable.ts
migrations-immutable: ok, the 9 merged migration files are unchanged since the merge base e10f150dd475
exit=0
> node tools/checks/migrations-immutable.ts e10f150 HEAD
migrations-immutable: ok, the 9 merged migration files are unchanged since the merge base e10f150dd475
exit=0
> node tools/checks/migrations-immutable.ts nope HEAD
fatal: Not a valid object name nope
migrations-immutable: no merge base between nope and HEAD (fetch the base, or pass it: [base] [head])
exit=1
```

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
not run in this lane: pass 3 runs it (CLAUDE.md step 7), after the rebase on main
```

### Planted-failure proof (a local run in a scratch clone, S0-163)

A `git clone` of this branch at 8c5abfd into the session's scratch folder (its `origin/main` is the main checkout's
`main`, 15523dd). Nothing of it is pushed or kept.

```text
--- before the plant, no argument:
migrations-immutable: ok, the 9 merged migration files are unchanged since the merge base 15523dd2cdc8
exit=0
--- uncommitted edit, no argument (pnpm verify's form):
migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
`supabase db push` would skip the edit on staging; a fix is a new migration
(supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base 15523dd2cdc8:
  - supabase/migrations/20261018013000_b03a_baseline.sql: modified
exit=1
c33fc5f fix(db): planted edit of the merged baseline
--- committed edit, CI's form (base e10f150, head HEAD):
migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
`supabase db push` would skip the edit on staging; a fix is a new migration
(supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base e10f150dd475:
  - supabase/migrations/20261018013000_b03a_baseline.sql: modified
exit=1
--- plus a rename, CI's form:
migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
`supabase db push` would skip the edit on staging; a fix is a new migration
(supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base e10f150dd475:
  - supabase/migrations/20261018013000_b03a_baseline.sql: modified
  - supabase/migrations/20261112100000_b10_revoke_service_role_admin.sql: deleted (a rename shows as this deletion and a new file)
exit=1
--- after git reset --hard 8c5abfd (the plants gone):
migrations-immutable: ok, the 9 merged migration files are unchanged since the merge base e10f150dd475
exit=0
```

The plant appended a line with PowerShell's `Add-Content` (CRLF) on a PC where git converts line endings; the
"before" run shows that a checked-out file's CRLF alone is no change.

### Security-critical paths (`.github/labeler.yml`, minimatch with `dot: true`, as actions/labeler)

`git diff --name-only e10f150...HEAD` plus this record, matched against the `security-critical` globs with the
repository's minimatch (a scratch script, not committed):

```text
security-critical  .github/workflows/pr-checks.yml  <- .github/**
not matched       CHANGELOG.md
not matched       CONTRIBUTING.md
not matched       docs/AI-USAGE.md
not matched       docs/decisions-log.md
not matched       package.json
security-critical  tools/checks/migrations-immutable.test.ts  <- tools/checks/**
security-critical  tools/checks/migrations-immutable.ts  <- tools/checks/**
security-critical  tools/ci/gate-wiring.test.ts  <- tools/ci/**
not matched       evidence/steps/b02a/migrations-immutable.md
```

The lane is security-critical: two review rounds and `/security-review` with the independent cross-check.

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [ ] Pass 2 review, round 1: Claude `/code-review high` on the diff and an independent Claude reviewer's second review (S0-162): not done in this lane
- [ ] Pass 2 review, round 2 on the fixed diff: required (security-critical: `tools/checks/**`, `.github/**`): not done in this lane
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical): not done in this lane
- [ ] Pass 3 verify: not done in this lane (`pnpm verify` needs the local stack; another job holds the PC's memory)
- [x] Pass 4 document and evidence: this record, CHANGELOG, CONTRIBUTING, docs/AI-USAGE.md, three decisions-log rows (the verified SHA and the green `pnpm verify` are filled in at pass 3)
- Review record (one round, or two; never more): none yet

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card: N/A, no issue; the lane is named by this record (as #103) and by plan item C9 of the audit of Mon 23 Nov 2026
- [x] A2 Only files this step needs; no drive-by refactor (9 files plus this record; the CONTRIBUTING line is the migration rule this check enforces)
- [x] A3 No new dependency (node:child_process and git, which every check already uses)
- [x] A4 Design followed: the place 09 §5.2 names; the decisions taken where the design is silent are in the decisions log (Mon 23 Nov 2026, three rows)

### B. Tests

- [x] B1 Unit tests (Vitest): 18 cases on real temporary repositories, and 9 gate-wiring cases
- [x] B2 pgTAP: N/A, no table, policy, grant, RPC, trigger or job
- [x] B3 Integration test: N/A, no RPC path
- [x] B4 Maestro flow: N/A, no user-visible flow
- [x] B5 Negative tests: modify, delete, rename, mode, type, nested and upper-case `.sql`, the working tree, an unresolved conflict, no merge base, a dash-led argument
- [x] B6 Golden data: N/A, none changed

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit: pass 3, not run in this lane
- [x] C2 Latest nightly on main: N/A for this lane's evidence; no E2E lane is needed (no app change)
- [x] C3 No test deleted, skipped or weakened (new cases only; see "Tests added or changed after red")

### D. Compatibility (tier: T-min / T-std / T-full)

- [x] D1 Borrowed Android phone: N/A, no screen
- [x] D2 Emulator: N/A, no flow
- [x] D3 T-std: N/A, no app change
- [x] D4 Offline / poor network: N/A, no flow
- [x] D5 Backend change compatible: N/A, no backend change (a CI check only)

### E. Accessibility

- [x] X1 Role + accessible name: N/A, no UI
- [x] X2 Targets and contrast: N/A, no UI
- [x] X3 TalkBack: N/A, no UI
- [x] X4 Console axe and CSP: N/A, no console change

### F. Security and privacy

- [ ] F1 `pnpm security:all`: pass 3, not run in this lane
- [x] F2 Section 08 §23.1 checklist (below)
- [x] F3 This step's row of section 08 §23: N/A, no 08 §23 row names this check; it enforces 02 §13.1 rule 2 and 09 §6.2
- [ ] F4 Security-critical: the second review round and `/security-review` with the cross-check: not done in this lane

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate of a real home (the test repositories use "Maya Test", `maya@example.test`)
- [x] Logs and notifications checked for personal data: the check prints file paths and a commit SHA only
- [x] Dossier section and the 08 §2 matrix evidence path: N/A, no row names this check

### G. Docs

- [x] G1 Docs per 09 §3.6: CONTRIBUTING's migration line; no generated doc changes (`docs:check` green)
- [x] G2 rcm.yaml: N/A, no row names the check; docs/steps-status.yaml: unchanged (B02a is `done` with no `notes`, as #103 left it); CHANGELOG "Unreleased" (Added)
- [x] G3 i18n: N/A, no visible string

### H. Evidence

- [x] H1 Demo clip: N/A, no UI (a CI check)
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no app change.

## Notes for the reviewer

- The base in CI is `github.event.pull_request.base.sha`, the tip of `main` when the event fired, not the branch
  point; the check takes the merge base itself, so a migration merged on `main` after the branch was cut never
  shows as a deletion (a test pins it). A plain `git diff BASE HEAD` would have turned every such PR red.
- Only `.sql` files are covered (any depth, any case). A `.sql.bak` or a move out of the folder is a deletion of the
  merged name and is refused; a README edit is not. A copy of a merged migration is a new file and passes: the `db`
  job's reset replays it.
- The check trusts git's view: with `core.autocrlf` a checked-out file's CRLF is no change (the planted proof's
  "before" run). It is no barrier against a PR that edits the check itself; that is what the `security-critical`
  label on `tools/checks/**` is for.
- Left for the next passes: rounds 1 and 2 of the review, `/security-review` with the cross-check, the rebase on
  `main`, `pnpm verify` and `pnpm security:all`, then the verified SHA and the green output above.
