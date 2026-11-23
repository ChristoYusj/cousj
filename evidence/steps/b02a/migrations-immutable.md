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
  `origin/main` and `HEAD`; with no head argument it reads the index (`--cached`) and the working tree (round 1).
- `static` runs it right after no-skipped-tests with the base branch as the full-history checkout fetched it
  (`origin/$BASE_REF`) and the PR's head SHA, both through `env` (round 1: not the event's `base.sha`).
  `pnpm verify` runs it with no argument, after no-skipped-tests and before gitleaks. `verify:fast` is unchanged.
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

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): e5395738c596813918ae7c6a0a1b7bb9a32cca85. The branch was cut from `main` at `e10f150` and `main` has not moved since, so no rebase was needed and every SHA in this record is the pushed one. `pnpm verify` ran green on `9c12f2797eb06fe06eeb8ffaa923de3ac8348b8e`, whose only changes after `e539573` are this record, CHANGELOG, docs/AI-USAGE.md and docs/decisions-log.md (`git diff --stat e539573..9c12f27`: those 4 files). The red test commit of the lane is 2beea62f9074b5976c31b83bfe781aeb47c5bc48; the rounds' red commits are 20a4cc5 (round 1) and ead0cea (round 2).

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

Run by the orchestrating session on Mon 23 Nov 2026 (`PR_TITLE` set, `pnpm_config_workspace_concurrency=1`, the
local stack started, reset and stopped around it, nothing else running on it). A first run stopped at
`pr-title`: the squash subject was 74 characters (limit 72), so the title was shortened and the whole run
repeated. Summary lines of the second run, in order, with ANSI colours removed:

```text
9c12f2797eb06fe06eeb8ffaa923de3ac8348b8e
All matched files use Prettier code style!
pr-title: OK (ci(ci): B02a migrations-immutable, merged migrations never change)
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
env:check: OK (5 example files, 128 names, no values)
profile-guard: OK (5 example files)
tokens: OK (dist/ is what tokens.json builds)
i18n: OK (46 keys, 60 source files)
cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
native-guard: OK (staging and production native files and merged release manifests; ios skipped: Expo generates it on macOS and Linux only)
no-skipped-tests: OK (160 test files)
migrations-immutable: ok, the 9 merged migration files are unchanged since the merge base e10f150dd475
INF no leaks found
semgrep: OK (6 findings, none blocking)
osv: OK (no known vulnerability in pnpm-lock.yaml)
licences: OK (868 packages, 574 shipped in the app or the console)
sql-conventions: OK (9 migrations)
stack-parity: OK (supabase/postgres:17.11.0.006 in the CLI and images.lock)
rpc-coverage: OK
 Test Files  2 passed (2)        Tests  7 passed (7)
 Test Files  2 passed (2)        Tests  465 passed (465)
 Test Files  1 passed (1)        Tests  5 passed (5)
 Test Files  1 passed (1)        Tests  11 passed (11)
 Test Files  6 passed (6)        Tests  71 passed (71)
Test Suites: 35 passed, 35 total
Tests:       336 passed, 336 total
 ✓ checks/migrations-immutable.test.ts (23 tests) 44087ms
 Test Files  55 passed (55)      Tests  1255 passed (1255)
check-dist: OK (12 files, no inline script, no forbidden string)
rls:gen --check: OK (32 generated files up to date)
All tests successful.
Files=48, Tests=3061,  7 wallclock secs
Result: PASS
config-check: OK (10 migration and seed files; the local database: 23 schemas, ...)
matrix-coverage: OK (20 tables, 9 column restrictions, 9 public/svc functions, 1 topic prefixes)
inventory-check: OK (163 columns, each with its docs/data-inventory.yaml entry)
db:types: OK (packages/api-client/src/database.types.ts matches the database)
ok | 38 passed | 0 failed (2s)
 Test Files  3 passed (3)        Tests  24 passed (24)
erd: OK (docs/generated/erd.md matches the database)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 29 lints, none blocking)
 Test Files  3 passed (3)        Tests  69 passed (69)
verify-exit=0
```

(The paired `Test Files` and `Tests` lines are each package's two summary lines, joined here to save space. The
canary's own `Result: FAIL` is its planted failure, which `canary: OK` asserts.)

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
- [x] Pass 2 review, round 1: `/code-review high` on the diff and an independent Claude reviewer who tried to refute each candidate (S0-162): 6 findings confirmed (2 important, 4 nits), 3 candidates refuted; all 6 fixed (below)
- [x] Pass 2 review, round 2 on the fixed diff: required (security-critical: `tools/checks/**`, `.github/**`; and round 1 changed code that is not a test or a doc): 3 findings confirmed (one mechanism, the shadowed base, found twice as a nit and a low; one docs nit), 1 candidate refuted; all fixed (below). The last round (S0-163)
- [x] Pass 2 `/security-review` with the independent cross-check: required (security-critical). It ran in round 2 as its own reviewer, beside the independent reviewer, on the fixed diff `e10f150...4830b6c`. It raised 2 findings: the short base name `origin/$BASE_REF` and the `origin/main` default can be shadowed by a tag or a local branch of that name (low; reproduced in a throwaway repo, where `origin/main` gave no violation and `refs/remotes/origin/main` gave `b.sql: modified`), and the decisions-log row on a copied migration (nit). An independent Claude subagent tried to refute each one and confirmed both. Both are fixed test-first in round 2 (round 2 findings 1 and 2 are one mechanism, found by both reviewers; finding 3 is the docs nit). This line was filled in by the orchestrating session, Mon 23 Nov 2026
- [x] Pass 3 verify: no rebase needed (`main` is still `e10f150`); `pnpm verify` green on `9c12f27` (output above); verified commit `e539573`; `pnpm security:all` N/A (it does not exist until B50); the step's row of 08 §23: N/A (F3)
- [x] Pass 4 document and evidence: this record, CHANGELOG, CONTRIBUTING, docs/AI-USAGE.md, four decisions-log rows (two reworded in round 1 and again in round 2, plus the round 2 row; the verified SHA and the green `pnpm verify` are filled in at pass 3)
- Review record (one round, or two; never more): round 1 and round 2 below

## Round 1, /code-review high and the independent review (Mon 23 Nov 2026)

`/code-review high` on the diff (e10f150..5801c0e), then an independent Claude reviewer who tried to refute each
candidate. 6 findings were confirmed (the reviewer's proof is summarised with each; the runs marked "here" were made
again in this round), 3 candidates were refuted. Every run below was made in a temporary repository or a scratch
clone, or changed nothing in the worktree.

Red test commit of round 1: 20a4cc556e0d9efe5057818088438098aa492208 (`test(ci): failing cases for the
migrations-immutable round 1 review`). Red output, `npx vitest run checks/migrations-immutable.test.ts
ci/gate-wiring.test.ts` in `tools/` (the failing lines; the decoy's diff shortened to the lines that differ):

```text
 ❯ ci/gate-wiring.test.ts (145 tests | 2 failed) 229ms
     × static: a step that can fail, with the base branch as fetched and the PR head SHA through env 9ms
     × static: never takes the base from the event's base.sha 3ms
 ❯ checks/migrations-immutable.test.ts (22 tests | 2 failed) 11226ms
     × with no head, an edit staged and then undone on the disk counts too 420ms
     × works in its own repository even when GIT_DIR and the like point at another one 648ms
 FAIL  checks/migrations-immutable.test.ts > checkMigrations: a merged migration never changes (02 §13.1 rule 2) > with no head, an edit staged and then undone on the disk counts too
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  checks/migrations-immutable.test.ts > checkMigrations: a merged migration never changes (02 §13.1 rule 2) > works in its own repository even when GIT_DIR and the like point at another one
AssertionError: expected { …(3) } to deeply equal { …(3) }
+ 	autocrlf = false
-   "head": "c3b609fd2f17a2fa9d80a47ae9f02477697926a1
+   "head": "70f7ad5e3a34d390466f4c20d360207447522ba5
 FAIL  ci/gate-wiring.test.ts > the migrations-immutable check in static and pnpm verify (design 09 §5.2, §6.2) > static: a step that can fail, with the base branch as fetched and the PR head SHA through env
AssertionError: expected 'node tools/checks/migrations-immutabl…' to be 'node tools/checks/migrations-immutabl…' // Object.is equality
 FAIL  ci/gate-wiring.test.ts > the migrations-immutable check in static and pnpm verify (design 09 §5.2, §6.2) > static: never takes the base from the event's base.sha
AssertionError: expected '{"name":"Merged migrations unchanged …' not to contain 'pull_request.base.sha'
 Test Files  2 failed (2)
      Tests  4 failed | 163 passed (167)
```

The decoy failure is the finding itself, inside a temporary decoy: with `GIT_DIR` and the like pointing at it, the
test's `git config core.autocrlf false` wrote into the decoy's config and its commits moved the decoy's `main`.

Fix commit: 0ad956ee0c89af52b219bdec799a3c3a0cb24675 (`fix(ci): migrations-immutable round 1, CI base, index, git
env`). Then 995e60bf0bed30d4210cda108b176eb7b74a3aaa (`test(ci): the decoy case without a dead assignment,
comments`): lint's `no-useless-assignment` refused the decoy case's `try`/`finally`, which afterEach makes needless;
no assertion changed. The docs are in the next commit, with this section.

### Findings

1. **The tests' git inherits GIT_DIR and the like** (important, `tools/checks/migrations-immutable.test.ts`, the
   setup). Proof (the reviewer's scratch clone): with `GIT_DIR=<clone>/.git`, one case committed a tree that deletes
   1285 files onto the clone's checked-out branch, rewrote its index and set `core.autocrlf=false` in its config.
   githooks(5) says a hook exports `GIT_DIR` and the like, and `.githooks/pre-push` runs `pnpm verify:fast`, which
   runs this file; every lane is a linked worktree. Red: the decoy case above. Fix: the setup (`openRepo`) deletes
   every `GIT_*` variable of the process before git runs, for the tests' git and for the check's; afterEach puts the
   process's own back. Test: "works in its own repository even when GIT_DIR and the like point at another one"
   (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_OBJECT_DIRECTORY`, `GIT_COMMON_DIR` at a decoy; its `main`,
   config and index are unchanged, and the case's own repository gets the commits).
2. **The CI base can be older than a migration the head holds** (important, `.github/workflows/pr-checks.yml`).
   Proof: the check counts as merged what `git merge-base BASE HEAD` holds, and CI passed
   `github.event.pull_request.base.sha`, a payload snapshot (GitHub community discussion 59677). Reproduced here in
   a scratch clone (below): with an older base, an edited merged migration passes. Fix: `static` passes
   `origin/$BASE_REF` (`BASE_REF: ${{ github.base_ref }}`), the base branch as the checkout fetched it at job start.
   The static job's own log shows the checkout fetches every branch (`gh run view 45080154334 --log`, read only):
   `git -c protocol.version=2 fetch --no-tags --prune --no-recurse-submodules origin +refs/heads/*:refs/remotes/origin/* ...`.
   Tests: the gate-wiring cases "static: a step that can fail, with the base branch as fetched and the PR head SHA
   through env" and "static: never takes the base from the event's base.sha" (red above), and the unit case "counts
   as merged what the base holds: an older base lets an edit of a later merged migration through", which pins why.
   gitleaks keeps `base.sha`: an older base only makes it scan more commits.
3. **"Staged or not" was not true: an edit staged and then undone on the disk passed** (nit,
   `tools/checks/migrations-immutable.ts`). Proof (the reviewer's scratch clone): `git status` gave `MM`,
   `git diff --cached --stat` one insertion, and the check said ok. Fix: with no head the check also reads
   `git diff --cached <merge base>`, so the index (what a commit records) counts as well as the working tree; for a
   path in both, the working tree's line is kept. Test: "with no head, an edit staged and then undone on the disk
   counts too" (red above). The reviewer's assume-unchanged and skip-worktree variants are no gap: `git add` then
   stages nothing, so no commit carries the edit.
4. **The dash-led test did not prove `--end-of-options`** (nit, the test file; the review raised it twice, findings
   2 and 5 of the list). Proof: `git merge-base --output=<f> HEAD` exits 129 by itself, so the case passes with the
   guard removed (the reviewer's mutation run: 18 passed). Fix: a case with `--independent`, an option merge-base
   accepts and that would make HEAD the merge base, as base and as head, over a committed edit. Mutation run here
   (both `--end-of-options` taken out, `grep -c` gives 0, then restored with `git checkout --`):

   ```text
   end-of-options left: 0
        ✓ takes a base or a head that starts with "-" as a revision, never as a git option 399ms
        × takes "--independent" as a revision too, as base or as head 848ms
   AssertionError: expected [Function] to throw an error
         Tests  1 failed | 1 passed | 20 skipped (22)
   ```

   **Not testable:** the `git diff` call's own `--end-of-options`. `git merge-base` reads the same base and head
   first and refuses a dash-led one, so no value reaches the diff call; its guard stays as defence in depth. The
   decisions-log row now says so.

5. **The conflict case did not isolate the conflict** (nit, the test file). Proof (the reviewer's mutation run): with
   the `git merge` line taken out, the case still passed, since the branch had committed its own edit. Fix: the
   case now commits nothing to the file on the branch (an add/add conflict on a migration merged on `main`, with
   `main` as the base) and asserts first that the commits alone carry no change and that `git status` shows `AA`.
   Mutation run here (the conflicted merge and the status line taken out, then restored):

   ```text
        × with no head, a merged migration left unmerged by a conflict counts too 1130ms
   AssertionError: expected [] to deeply equal [ Array(1) ]
         Tests  1 failed | 21 skipped (22)
   ```

6. **The record's reviewer note called `base.sha` the tip of `main` when the event fired** (part of finding 2, the
   docs). Fix: the note below, the scope bullets, the CHANGELOG entry and the decisions-log row now say the base is
   the fetched base branch and why.

### Refuted candidates

- A stale `base.sha` as a likely event (plausible, unverified): refuted as a scenario by about 50 recent pr-checks
  logs, where every run after a push had a fresh `base.sha`; the wiring is changed anyway under finding 2, which
  does not depend on how often it happens.
- A new file reusing a merged 14-digit version passes the check: true, but not silent: the Supabase CLI 2.122.0
  loads both files and the `db` job's reset fails on the duplicate version, so it cannot pass the merge gate.
- A lane test changed after it was written without stopping (the 30 s bound in fcf5acc): no assertion changed, the
  record disclosed it, and the student has delegated such technical decisions to Claude since Thu 12 Nov 2026.

### Tests of this lane changed in round 1

None of these existed on `main`; no test of `main` changed. In `tools/ci/gate-wiring.test.ts`, the lane's case
"static: a step that can fail, with the PR base and head SHAs through env" pinned the wiring finding 2 shows to be
wrong; its run and `env` assertions now expect `origin/$BASE_REF` and `BASE_REF`, and its title says so. In
`tools/checks/migrations-immutable.test.ts`, the conflict case's body is rebuilt (finding 5), the setup moved into
`openRepo` (finding 1), and the decoy case lost its `try`/`finally` in 995e60b (lint).

### Real runs after the fix (995e60b)

The two changed test files (`npx vitest run checks/migrations-immutable.test.ts ci/gate-wiring.test.ts` on 0ad956e,
before the lint cleanup):

```text
 ✓ ci/gate-wiring.test.ts (145 tests) 114ms
 ✓ checks/migrations-immutable.test.ts (22 tests) 9831ms
 Test Files  2 passed (2)
      Tests  167 passed (167)
```

The full tools suite on 995e60b (`corepack pnpm test` in `tools/`, from Git Bash):

```text
 ✓ ci/gate-wiring.test.ts (145 tests) 1994ms
 ✓ checks/migrations-immutable.test.ts (22 tests) 35546ms
 Test Files  55 passed (55)
      Tests  1252 passed (1252)
Statements   : 96.71% ( 2382/2463 )
Branches     : 92.64% ( 1524/1645 )
Functions    : 93% ( 479/515 )
Lines        : 97.17% ( 2131/2193 )
```

The check alone (`--coverage.include=checks/migrations-immutable.ts`): statements 100 %, branches 92 %, functions
100 %, lines 100 %; the uncovered branches (lines 61 and 62) are the `?? ''` defaults of array reads.

The other local checks on 995e60b, then on the docs commit:

```text
$ eslint . --max-warnings 0
lint=0
$ prettier --check .
All matched files use Prettier code style!
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
typecheck=0
$ node tools/docs/check.ts
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
actionlint .github/workflows/pr-checks.yml   -> exit 0
zizmor --offline .github/workflows/pr-checks.yml -> No findings to report. Good job! (6 suppressed)   (zizmor 1.32.0)
```

### Planted-failure proof of round 1 (a scratch clone of 0ad956e)

A `git clone` of the branch at 0ad956e into the session's scratch folder; its `origin/main` is 15523dd, which holds
b13a's migration. Nothing of it is pushed or kept.

```text
b2aa3e3 fix(db): planted edit of a merged migration
0ad956e fix(ci): migrations-immutable round 1, CI base, index, git env
--- CI's new form (origin/main, HEAD):
migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
`supabase db push` would skip the edit on staging; a fix is a new migration
(supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base 15523dd2cdc8:
  - supabase/migrations/20261113120000_b13a_push_outbox.sql: modified
exit=1
--- an older base (3464b15~1, before b13a was merged; the stale base.sha case):
migrations-immutable: ok, the 8 merged migration files are unchanged since the merge base 789d34f0873f
exit=0
--- an edit staged, then undone on the disk:
MM supabase/migrations/20261113120000_b13a_push_outbox.sql
 supabase/migrations/20261113120000_b13a_push_outbox.sql | 1 +
 1 file changed, 1 insertion(+)
--- no argument (pnpm verify's form):
migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
`supabase db push` would skip the edit on staging; a fix is a new migration
(supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base 15523dd2cdc8:
  - supabase/migrations/20261113120000_b13a_push_outbox.sql: modified
exit=1
--- after git reset --hard:
migrations-immutable: ok, the 9 merged migration files are unchanged since the merge base 15523dd2cdc8
exit=0
```

The second run is the reason for finding 2: an older base makes b13a's migration an addition, so its edit passes.
The "staged" run reset the planted commit first (`git reset --hard HEAD~1`).

The security-critical paths are the same files as before round 1 (the table above): no new path.

## Round 2, the review of the fixed diff (Mon 23 Nov 2026)

The review of the fixed diff (e10f150..4830b6c) by the workflow's review jobs, each candidate then put to an
independent refutation pass. This fix pass took the confirmed findings and the refuted candidate as handed over;
their proofs are summarised with each, and the runs marked "here" were made again in this pass. It is the last round
(at most two, S0-163). Every run below was made in a temporary repository or a scratch clone, or changed nothing in
the worktree.

### Findings

1. **A tag or a branch named `origin/main` shadows the base** (found twice: a nit and a low,
   `.github/workflows/pr-checks.yml` line 120 and the default of `tools/checks/migrations-immutable.ts`). The base
   was the short name `origin/$BASE_REF` in `static` and `origin/main` with no argument. gitrevisions(7) looks a
   short name up as `refs/<name>`, `refs/tags/<name>`, `refs/heads/<name>`, and only then `refs/remotes/<name>`;
   git only warns that it is ambiguous. A full-history checkout (`fetch-depth: 0`) also fetches tags, so a pushed
   tag `origin/main` on an old commit (it needs `contents: write`), or a mistaken local branch of that name, gives an
   older merge base: the round 1 bypass again, through a ref name. The reviewers' proofs: a scratch clone with
   `git branch origin/main 3464b15~1` (the default and `origin/main HEAD` said ok, exit 0;
   `refs/remotes/origin/main HEAD` refused), and a throwaway repository where a tag `origin/main` on the first
   commit hid an edit with the short name and not with the full one. Proof here: a scratch clone of the branch at
   ead0cea (the red tests only; the check as round 1 left it), its `refs/remotes/origin/main` 15523dd, with a planted
   commit that appends a line to b13a's merged migration; the shadow is `git branch origin/main 3464b15~1`, made
   between the first and the second run:

   ```text
   583a1ca fix(db): planted edit of a merged migration
   --- no argument, before the shadow:
   migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
   `supabase db push` would skip the edit on staging; a fix is a new migration
   (supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base 15523dd2cdc8:
     - supabase/migrations/20261113120000_b13a_push_outbox.sql: modified
   exit=1
   --- git rev-parse origin/main:
   warning: refname 'origin/main' is ambiguous.
   789d34f
   --- no argument (pnpm verify's form):
   warning: refname 'origin/main' is ambiguous.
   migrations-immutable: ok, the 8 merged migration files are unchanged since the merge base 789d34f0873f
   exit=0
   --- CI's round 1 form (origin/main, HEAD):
   warning: refname 'origin/main' is ambiguous.
   migrations-immutable: ok, the 8 merged migration files are unchanged since the merge base 789d34f0873f
   exit=0
   --- the full refname (refs/remotes/origin/main, HEAD):
   migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
   `supabase db push` would skip the edit on staging; a fix is a new migration
   (supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base 15523dd2cdc8:
     - supabase/migrations/20261113120000_b13a_push_outbox.sql: modified
   exit=1
   ```

   The tag variant runs in the unit test below, in a temporary repository. Fix: `static` passes
   `"refs/remotes/origin/$BASE_REF"`, and the default base is `DEFAULT_BASE = 'refs/remotes/origin/main'`. Tests:
   the unit case "takes the default base by its full refname: a tag or a branch named origin/main cannot shadow it"
   (a tag, then a local branch, `origin/main` on the commit before a migration merged on main; the short name lets
   the edit through, `DEFAULT_BASE` refuses it, with a head and with none), and the gate-wiring cases "static: names
   the base by its full refname, which no tag or branch can shadow" and "pnpm verify: with no argument, the base is
   the full refname refs/remotes/origin/main". The tool's `main()` is not run by the tests (its `repoRoot` is this
   repository), so that case reads its source for `base ?? DEFAULT_BASE` and no `'origin/main'`.
   `tools/checks/gitleaks-branch.ts` keeps its own `origin/main` default: it is not this lane's file, and there an
   older base only makes gitleaks scan more commits.

2. **The copy row's reason was wrong** (nit, `docs/decisions-log.md` line 247). The row said a copy of a merged
   migration passes "(a replayed statement fails the `db` job's reset)". Not in general: a migration of revokes only
   replays with no error. Proof here:

   ```text
   $ grep -n "a replayed statement fails" docs/decisions-log.md | cut -c1-60
   247:| Mon 23 Nov 2026 | B02a        | Decided by Claude (del
   $ grep -vE '^\s*(--.*)?$' supabase/migrations/20261112100000_b10_revoke_service_role_admin.sql
   revoke execute on function public.get_public_config() from service_role;
   revoke execute on function public.admin_grant_role(uuid, public.staff_role, text) from service_role;
   revoke execute on function public.admin_revoke_role(uuid, public.staff_role, text) from service_role;
   alter default privileges for role postgres in schema public, private revoke execute on functions from service_role;
   ```

   A REVOKE of a privilege already gone, by the owner, does nothing and raises no error in PostgreSQL, and so does
   `ALTER DEFAULT PRIVILEGES ... REVOKE`; not run here (no database in this lane). This record's note ("the `db`
   job's reset replays it") claims no failure; it now adds that the replay need not fail. Fix: the row says a copy
   is a new migration, reviewed as any other, whose replay need not fail the reset, and a new round 2 row records
   the change. Not a way around the rule: a copy changes no merged file.

### Refuted candidate

- Tests of this lane changed after they were written without stopping to ask (CLAUDE.md "Stop and ask when"):
  refuted on its main claim. The student delegated purely technical choices of this kind to Claude on Thu 12 Nov
  2026 (decide, record in the decisions log, tell the student), and every such change is listed in this record.
  Round 2 changes one more such assertion (below), recorded in the decisions log's round 2 row.

### Tests of this lane changed in round 2

None of these existed on `main`; no test of `main` changed. In `tools/ci/gate-wiring.test.ts`, the lane's round 1
case "static: a step that can fail, with the base branch as fetched and the PR head SHA through env" pinned the short
name finding 1 shows to be shadowable; its run assertion now expects `"refs/remotes/origin/$BASE_REF"` (its `env`
assertion is unchanged). Two gate-wiring cases and one unit case are added; the unit file's import adds
`DEFAULT_BASE`.

### Red, fix and green

Red test commit of round 2: ead0cea95d65649301b9ca4c447fd565c688c8f3 (`test(ci): failing cases for the
migrations-immutable round 2 review`). Red output, `npx vitest run checks/migrations-immutable.test.ts
ci/gate-wiring.test.ts` in `tools/` (the failing lines):

```text
 ❯ ci/gate-wiring.test.ts (147 tests | 3 failed) 227ms
     × static: a step that can fail, with the base branch as fetched and the PR head SHA through env 9ms
     × static: names the base by its full refname, which no tag or branch can shadow 3ms
     × pnpm verify: with no argument, the base is the full refname refs/remotes/origin/main 8ms
 ❯ checks/migrations-immutable.test.ts (23 tests | 1 failed) 11750ms
     × takes the default base by its full refname: a tag or a branch named origin/main cannot shadow it 691ms
 FAIL  ci/gate-wiring.test.ts > the migrations-immutable check in static and pnpm verify (design 09 §5.2, §6.2) > static: a step that can fail, with the base branch as fetched and the PR head SHA through env
AssertionError: expected 'node tools/checks/migrations-immutabl…' to be 'node tools/checks/migrations-immutabl…' // Object.is equality
 FAIL  ci/gate-wiring.test.ts > the migrations-immutable check in static and pnpm verify (design 09 §5.2, §6.2) > static: names the base by its full refname, which no tag or branch can shadow
AssertionError: expected 'node tools/checks/migrations-immutabl…' to contain ' "refs/remotes/origin/$BASE_REF" '
 FAIL  ci/gate-wiring.test.ts > the migrations-immutable check in static and pnpm verify (design 09 §5.2, §6.2) > pnpm verify: with no argument, the base is the full refname refs/remotes/origin/main
AssertionError: expected '// A merged migration file never chan…' to contain 'export const DEFAULT_BASE = \'refs/re…'
 FAIL  checks/migrations-immutable.test.ts > checkMigrations: a merged migration never changes (02 §13.1 rule 2) > takes the default base by its full refname: a tag or a branch named origin/main cannot shadow it
AssertionError: expected undefined to be 'refs/remotes/origin/main' // Object.is equality
 Test Files  2 failed (2)
      Tests  4 failed | 166 passed (170)
```

Each fails for the reason the finding gives: the short name in `static`, and no full-refname default to use.

Fix commit: e5395738c596813918ae7c6a0a1b7bb9a32cca85 (`fix(ci): migrations-immutable round 2, the base by its full
refname`). The docs fix (finding 2) and this section are in the next commit.

The two test files on e539573:

```text
 ✓ ci/gate-wiring.test.ts (147 tests) 119ms
 ✓ checks/migrations-immutable.test.ts (23 tests) 10710ms
     ✓ takes the default base by its full refname: a tag or a branch named origin/main cannot shadow it 1364ms
 Test Files  2 passed (2)
      Tests  170 passed (170)
```

The full tools suite (`corepack pnpm test` in `tools/`, from Git Bash; e539573 with the docs edits in the working
tree):

```text
 ✓ ci/gate-wiring.test.ts (147 tests) 2573ms
 ✓ checks/migrations-immutable.test.ts (23 tests) 35802ms
 Test Files  55 passed (55)
      Tests  1255 passed (1255)
Statements   : 96.71% ( 2383/2464 )
Branches     : 92.64% ( 1524/1645 )
Functions    : 93% ( 479/515 )
Lines        : 97.17% ( 2132/2194 )
```

The other local checks, on the same tree, then again on the docs commit:

```text
$ corepack pnpm lint
lint=0
$ corepack pnpm typecheck
typecheck=0
$ corepack pnpm format:check
All matched files use Prettier code style!
$ corepack pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
```

actionlint and zizmor were not run again: neither is in this worktree's tool cache, and fetching them is a download
this pass did not make. The workflow change is one quoted argument of a `run` line; `static` runs both on the PR.

### Planted-failure proof of round 2 (a scratch clone of e539573)

A fresh `git clone` of the branch at e539573 into the session's scratch folder; its `refs/remotes/origin/main` is
15523dd, which holds b13a's migration. The same shadowing branch as in finding 1's proof. Nothing of it is pushed or
kept.

```text
e539573 fix(ci): migrations-immutable round 2, the base by its full refname
origin/main (remote-tracking): 15523dd
c682c81 fix(db): planted edit of a merged migration
--- git branch origin/main 3464b15~1; git rev-parse origin/main:
warning: refname 'origin/main' is ambiguous.
789d34f
--- no argument (pnpm verify's form):
migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
`supabase db push` would skip the edit on staging; a fix is a new migration
(supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base 15523dd2cdc8:
  - supabase/migrations/20261113120000_b13a_push_outbox.sql: modified
exit=1
--- CI's round 2 form (refs/remotes/origin/main, HEAD):
migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):
`supabase db push` would skip the edit on staging; a fix is a new migration
(supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base 15523dd2cdc8:
  - supabase/migrations/20261113120000_b13a_push_outbox.sql: modified
exit=1
--- after git branch -D origin/main and git reset --hard HEAD~1:
migrations-immutable: ok, the 9 merged migration files are unchanged since the merge base 15523dd2cdc8
exit=0
```

With the shadow that let the edit through before the fix, both forms now refuse it.

The security-critical paths are the same files as before (the table above; `git diff --name-only e10f150...HEAD`
lists the same ten paths): no new path.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card: N/A, no issue; the lane is named by this record (as #103) and by plan item C9 of the audit of Mon 23 Nov 2026
- [x] A2 Only files this step needs; no drive-by refactor (9 files plus this record; the CONTRIBUTING line is the migration rule this check enforces)
- [x] A3 No new dependency (node:child_process and git, which every check already uses)
- [x] A4 Design followed: the place 09 §5.2 names; the decisions taken where the design is silent are in the decisions log (Mon 23 Nov 2026, four rows)

### B. Tests

- [x] B1 Unit tests (Vitest): 23 cases on real temporary repositories (4 added in round 1, 1 in round 2), and 12 gate-wiring cases (1 added in round 1, 2 in round 2)
- [x] B2 pgTAP: N/A, no table, policy, grant, RPC, trigger or job
- [x] B3 Integration test: N/A, no RPC path
- [x] B4 Maestro flow: N/A, no user-visible flow
- [x] B5 Negative tests: modify, delete, rename, mode, type, nested and upper-case `.sql`, the working tree, the index (staged then undone), an unresolved conflict (isolated in round 1), an older base, no merge base, a dash-led argument (`--output`, and `--independent`, which merge-base accepts), a decoy `GIT_DIR`, a tag and a branch named `origin/main` that shadow the short name (round 2)
- [x] B6 Golden data: N/A, none changed

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit: green on `9c12f27`, whose code is `e539573`'s (pass 3, output above)
- [x] C2 Latest nightly on main: N/A for this lane's evidence; no E2E lane is needed (no app change)
- [x] C3 No test deleted, skipped or weakened (new cases; the lane's own changed cases are listed under "Tests added or changed after red", "Tests of this lane changed in round 1" and "... in round 2"; no test of `main` changed)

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

- [x] F1 N/A: `pnpm security:all` does not exist until B50
- [x] F2 Section 08 §23.1 checklist (below)
- [x] F3 This step's row of section 08 §23: N/A, no 08 §23 row names this check; it enforces 02 §13.1 rule 2 and 09 §6.2
- [x] F4 Security-critical: round 1 and round 2 done and fixed (above); `/security-review` with the cross-check: done in round 2, its 2 findings confirmed by the refutation pass and fixed (pass log above)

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

- The base in CI is the base branch as the full-history checkout fetched it at job start
  (`refs/remotes/origin/$BASE_REF`), not the event's `base.sha`, a payload snapshot that can be older than a
  migration the head already holds (round 1, finding 2). It is named by its full refname, as is the default
  `refs/remotes/origin/main`: a tag or a local branch named `origin/main` would win over the short name (round 2). The check takes the merge base itself, so a migration merged on `main` after the branch was cut
  never shows as a deletion (a test pins it). A plain `git diff BASE HEAD` would have turned every such PR red.
- Only `.sql` files are covered (any depth, any case). A `.sql.bak` or a move out of the folder is a deletion of the
  merged name and is refused; a README edit is not. A copy of a merged migration is a new file and passes: the `db`
  job's reset replays it, which need not fail (a migration of revokes only replays cleanly); it is reviewed as any
  new migration (round 2).
- The check trusts git's view: with `core.autocrlf` a checked-out file's CRLF is no change (the planted proof's
  "before" run). It is no barrier against a PR that edits the check itself; that is what the `security-critical`
  label on `tools/checks/**` is for.
- The tests clear every `GIT_*` variable before git runs (round 1, finding 1): a hook exports `GIT_DIR`, and
  `pnpm test` runs in the pre-push hook of a linked worktree.
- Passes 1 to 4 are done locally. The PR's `static` job is the first real run of the new CI step (its wiring is
  pinned by the gate-wiring cases and checked by actionlint and zizmor, but no GitHub run has executed it yet).
