# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Fri 13 Nov 2026). Fictitious data only.
-->

## Step

Step: B11c (part c of B11) · Identity, consent, places and settings schema: the inventory check, the ERD and the generated database types
Issue: #87
Design: 02 §11 (DM-14); 08 P1.4, P1.5, BR-04.1 (T-INV-01); 09 §2.3 (l.267, l.333), §4.3, §5.2 (the `db` job, l.1012), §9.3 (l.1584), §9.4
Security-critical: yes. The diff touches `security-critical` paths of `.github/labeler.yml` (`.github/**`, `security/*.ts`, `tools/security/**`, `tools/ci/**`, and `tools/db/**`, added by this step), and the B11 card's header says security-critical. No migration, policy or function changes.
Lanes on the pull request: none (no screen)

## Goal and scope

B11 is split in three steps (issue #87): this is B11c, built on the unmerged B11b branch (PR #91). Delivered:

- `security/inventory-check.ts` (the launcher) and `tools/security/inventory-check.ts` (the check, T-INV-01): every column of every table in `public`, `private`, `svc` and `wallet` has exactly one `docs/data-inventory.yaml` entry, and every entry names a column the database has; 02 §11's two rules (a P, L, S or F column names a `retention_job`; a column `authenticated` may select is not marked `visible_to: [system]`); each entry's fields and enums.
- `tools/docs/erd.ts`: the Mermaid `erDiagram` of those tables in `docs/generated/erd.md` (17 tables, 15 foreign keys), with `--check`.
- `pnpm db:types` (`tools/db/types.ts`): `supabase gen types typescript --local --schema public` into `packages/api-client/src/database.types.ts`, with a header, formatted with the repository's Prettier settings, exported from `@cousj/api-client` as `Database` and `Json`; `pnpm db:types --check` fails on any difference.
- The `db` job of `pr-checks.yml` and `pnpm verify` run the three checks after pgTAP and the matrix coverage; `db:types` is pinned in `tools/ci/gate-wiring.test.ts`; `tools/db/**` is labelled `security-critical`.

Left out, a natural seam (decision 4): the boot runner of 05 §6.1. `get_my_account_state()` does not exist (no migration defines it; B09 did not add it) and it is in B24's card scope (`BUILD-STEPS.md` l.385): its onboarding answer reads the 18+ attestation and the current charter and privacy consents that B24's `confirm_age_18` and `accept_legal_document` write, and its matrix cells are the student's to decide. The pure boot logic (`decideBoot`, B08a) and the `get_public_config()` reader already exist; the runner that joins them moves to B24, recorded on both cards.

## Brief and concept rows

S-06 (planned → in-progress, evidence `security/inventory-check.ts` and its test). S-02, S-03 and S-05 unchanged.

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(db): B11c, the inventory check, ERD and types drift`), full SHA after the rebase on `main` (Fri 13 Nov 2026, after #91; it was `53b8191` as built on top of B11b): `a6f7fe1e26ffabb6f745f63ff02e7cd6b310ed91`

Red output of that commit (`pnpm exec vitest run security/inventory-check.test.ts docs/erd.test.ts db/types.test.ts ci/gate-wiring.test.ts` in `tools/`; trimmed). The three new modules do not exist yet, and the wiring tests fail on the missing script, CI steps, verify steps and labeler path:

```text
 FAIL  db/types.test.ts [ db/types.test.ts ]
Error: Cannot find module './types.ts' imported from C:/dev/cousj-wt-b11c/tools/db/types.test.ts
 FAIL  docs/erd.test.ts [ docs/erd.test.ts ]
Error: Cannot find module './erd.ts' imported from C:/dev/cousj-wt-b11c/tools/docs/erd.test.ts
 FAIL  security/inventory-check.test.ts [ security/inventory-check.test.ts ]
Error: Cannot find module './inventory-check.ts' imported from C:/dev/cousj-wt-b11c/tools/security/inventory-check.test.ts
 FAIL  ci/gate-wiring.test.ts > the B02c licence check and coverage floor > pins the package.json script db:types, since CI runs it as a check
AssertionError: expected undefined to be 'node tools/db/types.ts' // Object.is equality
 FAIL  ci/gate-wiring.test.ts > the B11c inventory, types and ERD checks in CI (design 09 §2.3, §5.2, §9.3; 02 §11) > db: runs the inventory check, the types drift and the ERD drift after the migrations
AssertionError: node security/inventory-check.ts: expected -1 to be greater than 3
 FAIL  ci/gate-wiring.test.ts > the B11c inventory, types and ERD checks in CI (design 09 §2.3, §5.2, §9.3; 02 §11) > pnpm verify runs the same three checks after pgTAP
AssertionError: node security/inventory-check.ts: expected [ 'pnpm lint', …(27) ] to include 'node security/inventory-check.ts'
 FAIL  ci/gate-wiring.test.ts > the B11c inventory, types and ERD checks in CI (design 09 §2.3, §5.2, §9.3; 02 §11) > labels tools/db/types.ts security-critical (.github/labeler.yml)
AssertionError: expected false to be true // Object.is equality
 Test Files  4 failed (4)
      Tests  4 failed | 99 passed (103)
```

Changes to a test after the red commit, recorded here (inside the build commit `7ca0f8d`): `pnpm lint` refused one `catalog.columns[1]!` in `tools/security/inventory-check.test.ts` (`@typescript-eslint/no-non-null-assertion`); it is now the same row written out (`{ column: 'public.profiles.first_name', granted: true }`). No assertion or expected value changed.

Build commit: `7ca0f8d` (`feat(db): B11c, the inventory check, the ERD and pnpm db:types`). One change inside it before the commit: the ERD's first draft called a referenced table "outside" when the catalogue did not list it; it now means outside the four schemas, as the summary line says (the renderer test caught it).

Verified commit (the last commit that changes anything but this record and the other docs of pass 4): `bb775aa2eb4afb2980dd2c61c7fe358d64820526` (`fix(db): B11c round 2, one types path and the B11c docs rows`). `pnpm verify` on the branch head `72270fa` (rebased on `main` 9dcec8c), Fri 13 Nov 2026, on a fresh local stack with nothing else running:

```
$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && node tools/checks/rpc-coverage.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm rls:gen --check && pnpm db:test && node security/config-check.ts --db && node security/matrix-coverage.ts && node security/inventory-check.ts && pnpm db:types --check && node tools/docs/erd.ts --check && node tools/security/canary.ts && pnpm db:lint && pnpm db:advisors && pnpm idp:test
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  71 passed (71)
apps/mobile test: Tests:       331 passed, 331 total
tools test:       Tests  893 passed (893)
check-dist: OK (12 files, no inline script, no forbidden string)
rls:gen --check: OK (23 generated files up to date)
Files=37, Tests=2537,  7 wallclock secs ( 0.40 usr  0.14 sys +  0.58 cusr  0.48 csys =  1.60 CPU)
Result: PASS
config-check: OK (8 migration and seed files; the local database: 21 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions)
inventory-check: OK (130 columns, each with its docs/data-inventory.yaml entry)
db:types: OK (packages/api-client/src/database.types.ts matches the database)
erd: OK (docs/generated/erd.md matches the database)
Files=37, Tests=2537,  6 wallclock secs ( 0.35 usr  0.13 sys +  0.52 cusr  0.42 csys =  1.42 CPU)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 25 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

Green outputs (local stack after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`, Fri 13 Nov 2026). `pnpm verify` is not run yet (pass 3).

The four test files, `pnpm exec vitest run security/inventory-check.test.ts docs/erd.test.ts db/types.test.ts ci/gate-wiring.test.ts` in `tools/`:

```text
 ✓ docs/erd.test.ts (4 tests) 6ms
 ✓ db/types.test.ts (4 tests) 106ms
 ✓ security/inventory-check.test.ts (15 tests) 68ms
 ✓ ci/gate-wiring.test.ts (103 tests) 181ms
 Test Files  4 passed (4)
      Tests  126 passed (126)
```

`pnpm --filter @cousj/tools test` (the whole tools suite with the coverage floor):

```text
 Test Files  48 passed (48)
      Tests  890 passed (890)
Statements   : 96.64% ( 2106/2179 )
Branches     : 92.34% ( 1352/1464 )
Lines        : 96.96% ( 1887/1946 )
```

The database checks, in the `db` job's order:

```text
config-check: OK (8 migration and seed files; the local database: 17 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
$ node security/rls-gen.ts --check
rls:gen --check: OK (23 generated files up to date)
Files=37, Tests=2537,  7 wallclock secs ( 0.37 usr  0.09 sys +  0.47 cusr  0.42 csys =  1.35 CPU)
Result: PASS
config-check: OK (8 migration and seed files; the local database: 21 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions)
inventory-check: OK (130 columns, each with its docs/data-inventory.yaml entry)
$ node tools/db/types.ts --check
db:types: OK (packages/api-client/src/database.types.ts matches the database)
erd: OK (docs/generated/erd.md matches the database)
rpc-coverage: OK
{"results":[],"message":"db lint"}
```

`pnpm db:advisors` ends with the two WARN notes it had before this step (`admin_revoke_role`, `get_public_config`), no ERROR.

Planted rows on the local database (a scratch script outside the repository; the column is added inside `BEGIN … ROLLBACK`, and the catalogue is read in the same transaction):

```text
planted column: [
  'column public.places.planted_note is in the database but not in docs/data-inventory.yaml'
]
planted entry: [
  'entry public.app_settings.planted_extra is in docs/data-inventory.yaml but not in the database'
]
clean: []
residue: 0
```

Static checks: `pnpm lint` (clean), `pnpm typecheck` (clean), `pnpm format:check` ("All matched files use Prettier code style!"), `pnpm docs:check` ("docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)"), `pnpm env:check`, `pnpm i18n:check`, `pnpm profile-guard`, `stack-parity`, `no-skipped-tests` (132 test files), `sql-conventions` (7 migrations), `licences` (exit 0). The app and console still build on the changed `@cousj/api-client`: mobile `jest --ci src/features` 4 suites, 27 tests passed; console `vitest run` 6 files, 71 tests passed; `pnpm --filter @cousj/console build` with `check-dist: OK`.

## Decisions (Claude, delegated)

1. **Inventory scope and rules.** The check reads `public`, `private`, `svc` and `wallet`: 02 §11 names three, `svc` is a schema we own (CLAUDE.md) and `matrix-coverage.ts` reads the same four; it holds no table yet. Tables are `relkind` `r` and `p`, without extension-owned ones. A `retention_job` of `none` counts as none for 02 §11's P/L/S/F rule. "Granted to `authenticated`" means `has_column_privilege(..., 'select')`, and the rule fires only on `visible_to` exactly `[system]`. The 130 entries already in the file pass, so no row changes; entries for Storage buckets and log sources arrive with their steps and will need the check to accept them.
2. **ERD.** Columns, types and keys come from `information_schema.columns` as 09 §9.3 says; the foreign keys come from `pg_catalog.pg_constraint`, because `information_schema.constraint_column_usage` lists only tables the current role owns and hides `profiles_id_fkey` into `auth.users` from `postgres` (seen on the local stack). Entities are named `schema_table` (Mermaid accepts them unquoted). The parent end is `||`, or `|o` when a referencing column may be null; the child end is `o|` when the referencing columns are a primary or unique key, else `o{`. The ERD needs the database, so `node tools/docs/erd.ts` writes it after `db:reset` and its `--check` runs in the `db` job and `pnpm verify`, not in `docs:check` (which runs in `static`, without a database).
3. **Database types.** `pnpm db:types` generates the `public` schema only (the one PostgREST exposes; `private`, `svc` and `wallet` never reach a client), adds a two-line header and formats with Prettier so the file passes `format:check` and is the same on every run. ESLint skips that one generated file (its `never` unions trip `no-redundant-type-constituents`); the drift check keeps it honest. `db:types` is pinned and `tools/db/**` is `security-critical`, since its `--check` is a gate.
4. **The boot runner moves to B24** (to be confirmed by the student). It needs `get_my_account_state()`, which does not exist and is in B24's scope with the onboarding RPCs it reads; writing it here would take B24's matrix cells and its onboarding rules ahead of their step. `BUILD-STEPS.md` B11 and B24 carry the line; `docs/steps-status.yaml` B24's notes name it.

## Round 1, /code-review high, Fri 13 Nov 2026

Claude `/code-review high` on the diff `step/b11b-private-helpers...HEAD`, each candidate verified independently. One finding confirmed, six candidates refuted.

### R1-1 (low): the `@cousj/api-client` description still promises the database types for a later step

- **Proof.** `git diff step/b11b-private-helpers...HEAD --stat` lists `packages/api-client/index.ts` and `src/database.types.ts` but not `packages/api-client/package.json`, whose `description` still read "The generated database types and the typed RPC wrappers join it with their steps." while `index.ts` (rewritten in this step) says "B11c adds the generated database types" and exports `Database` and `Json`. The package's two self-descriptions disagree (09 §3.6).
- **Red** (`bc77b13`, a new case in `tools/db/types.test.ts`; `npx vitest run tools/db/types.test.ts`):

```text
 FAIL  tools/db/types.test.ts > the generated database types > is described as part of @cousj/api-client by the package itself (Round 1, /code-review high)
AssertionError: expected 'The one package that talks to Supabas…' to contain 'the generated database types (pnpm db…'

Expected: "the generated database types (pnpm db:types)"
Received: "The one package that talks to Supabase: the supabase-js client and its types for the app and the console (design 09 §2.6). The generated database types and the typed RPC wrappers join it with their steps."

 Test Files  1 failed (1)
      Tests  1 failed | 4 passed (5)
```

- **Fix** (`87a2b10`): the description now reads "B11c adds the generated database types (pnpm db:types); the typed RPC wrappers join it with their steps."
- **Green:**

```text
 Test Files  1 passed (1)
      Tests  5 passed (5)
```

`npx prettier --check` on both files ("All matched files use Prettier code style!"), `pnpm lint` and `pnpm typecheck` clean, `pnpm docs:check` "docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)".

### Refuted

- `retention_job` matched only as exact lower-case `none`: 02 §11 asks only that a P/L/S/F column has a retention job; the field is free prose, no comparison could tell a real job from prose, and all 46 `none` values are lower case on R entries. Hardening note, not a defect.
- `visible_to: [system]` matched exactly: that is 02 §11's literal rule; the 26 system entries are exactly `[system]` (24) or `[system, admins_counts]` (2); variants appear nowhere.
- Hard-coded four schemas, tables `r`/`p` only: DM-4 defines the four schemas and `rls-gen.ts`, `matrix-coverage.ts` and pgTAP T-GRANT use the same list; 02 §11 scopes the inventory to tables.
- ERD `uk` on each column of a composite unique key, unique indexes ignored: Mermaid has no composite-key syntax (PK is drawn the same way); the only unique index is partial, so not a key; every `o|` in `erd.md` is right.
- Schema list and extension filter copied again instead of reused: there is no shared export to reuse; centralising them would refactor B10/B11a files outside this step. A cleanup step, not a defect.
- Storage bucket and log-source entries not accepted: 02 §11 defines T-INV-01 for columns only; the limit is already recorded (decision 1, the reviewer notes, `docs/decisions-log.md`).

## Round 2, an independent Claude reviewer and /security-review, Fri 13 Nov 2026

An independent Claude reviewer and `/security-review` on the fixed diff `step/b11b-private-helpers...763167b`, each candidate verified independently. Two findings confirmed (both low, documentation only, no behaviour or security impact), two candidates refuted. One red commit (`04e76c1`, two new cases in `tools/db/types.test.ts`) and one fix (`2247508`).

### R2-1 (low): the design names two paths for the generated types

- **Proof.** `grep -rn "db-types"` finds `packages/db-types/database.ts` only in `docs/design/02-data-model.md` l.2188 (§13.4 item 5, "must equal the committed …") and l.2368 (the file list); 09 l.197 and l.333 and 05 l.249 name `packages/api-client/src/database.types.ts`, the path `tools/db/types.ts` l.13 writes. `ls packages` has no `db-types`. Neither this record nor `docs/decisions-log.md` mentioned it. 02, 05 and 09 are one level of the sources (`docs/design/`), so the code keeps the path most of the design names; 02 is the document to fix (CLAUDE.md: tell the student, propose the fix in the same PR).
- **Red** (`04e76c1`; `npx vitest run tools/db/types.test.ts`):

```text
 FAIL  tools/db/types.test.ts > the generated database types > is named at the same path by every design document (Round 2, an independent Claude reviewer)
AssertionError: expected [ '02-data-model.md' ] to deeply equal []
- []
+ [
+   "02-data-model.md",
+ ]
```

- **Fix** (`2247508`): 02 l.2188 and l.2368 name `packages/api-client/src/database.types.ts`; a `docs/decisions-log.md` row records it for the student to confirm.

### R2-2 (low): R1-1's fix did not reach CONTRIBUTING.md and the `db` job comment

- **Proof.** `git diff --stat step/b11b-private-helpers...763167b -- CONTRIBUTING.md` was empty. CONTRIBUTING.md l.142 gave `pnpm db:types` "Available from: TODO(docs): the step that adds it" (the `rls:gen` row under it names B10); l.94 listed "the types drift" among the checks "later steps add"; `.github/workflows/pr-checks.yml` l.177-179 said "later steps add the types and the functions" above the `pnpm db:types --check` step this diff adds. R1-1's test pinned only `packages/api-client/package.json`.
- **Red** (`04e76c1`):

```text
 FAIL  tools/db/types.test.ts > the generated database types > is named as the B11c command by CONTRIBUTING.md and the db job (Round 2, an independent Claude reviewer)
AssertionError: expected '| `pnpm db:types`     | Regenerates t…' not to contain 'TODO(docs)'
Expected: "TODO(docs)"
Received: "| `pnpm db:types`     | Regenerates the database types in `packages/api-client/src/database.types.ts`; CI fails on any difference (design 09 §2.5)                                                                      | TODO(docs): the step that adds it                                                                                                    |"

 Test Files  1 failed (1)
      Tests  2 failed | 5 passed (7)
```

- **Fix** (`2247508`): the `db:types` row reads "B11c (the inventory check, the ERD and the types)"; the `db` row names B10's and B11c's checks and leaves the golden tests, Deno and the integration suites to later steps; the workflow comment says "B11c the data inventory check, the types drift and the ERD check; later steps add the functions."

### Green (both findings)

```text
 Test Files  1 passed (1)
      Tests  7 passed (7)
```

`npx prettier --check` on the five files ("All matched files use Prettier code style!"), `npx eslint tools/db/types.test.ts` clean, `pnpm typecheck` exit 0, `pnpm docs:check` "docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)". No database work was needed (documentation and a file test only).

### Refuted

- The 02 §11 rules match exact strings only (`None`, `n/a`, `[System]` pass): reproduced, but 02 §11 states both rules literally, the whole inventory uses only `none` and `[system]`, and the free-text fields mean no normalisation could close the class; an optional hardening, not a defect.
- The inventory header says "public, private and wallet" while the check reads `svc` too: the words predate this step and copy 02 §11 l.2033; DM-4 puts no table in `svc`, and the check's wider list only fails louder.

## Cross-check of the round 2 fixes, an independent Claude reviewer, Fri 13 Nov 2026

Read-only, after round 2 (beyond S0-163's two rounds; only documentation changed in round 2, so this was a check of those
edits). One finding, low, documentation:

- XC-1: the round 2 decisions-log row cited "the §17 file list" of design 02; the amended file list (02 l.2368) is under
  "New names proposed", not §17 "Sources" (l.2326-2334). Proof: the headings of `docs/design/02-data-model.md` (l.2326
  "## 17. Sources", l.2351 "## New names proposed") and `git diff` showing the two hunks at l.2188 and l.2368. The
  reviewer also checked that this record's R2-1 proof cites the lines correctly. Fix: the row now says "the \"New names
  proposed\" file list"; no test (a citation in a log row), `prettier --check docs/decisions-log.md` clean.
- Refuted: The R2-1 fix rewrites two lines of design 02 (§13.4 item 5 and the file list at l.2368) without the inline dated marker the document uses for every other post-lock change, for example "(amended Fri 13 Nov 2026, B11b cross-check: ...)" at l.1804, l.1809 and l.2017. Nothing in 02 itself shows that the
- Refuted: The round-2 record commit (b3d061d) ticks "round 2" and "/security-review" in the pass log. It leaves "Pass 2 review, round 1: an independent Claude reviewer's second review (S0-162)" unticked, F4 still says "the second round and /security-review with the cross-check, to come", and "Review record: t

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: Claude `/code-review high` on the diff (Fri 13 Nov 2026: 1 confirmed and fixed, 6 refuted, above)
- [x] Pass 2 review, independent Claude reviewer (S0-162): round 2 on the fixed diff and the cross-check of its fixes (above)
- [x] Pass 2 review, round 2 on the fixed diff: required (security-critical) (Fri 13 Nov 2026: an independent Claude reviewer, 2 confirmed and fixed, 2 refuted, above)
- [x] Pass 2 `/security-review` with the independent cross-check: required (security-critical) (Fri 13 Nov 2026, with round 2: no security finding; the two confirmed findings are documentation only)
- [x] Pass 3 verify: rebased on `main` after #91, `pnpm verify` green (above)
- [x] Pass 4 document and evidence: CHANGELOG, AI-USAGE, the decisions log, `docs/rcm.yaml` (S-06), `docs/steps-status.yaml`, `docs/steps.md` regenerated, `docs/generated/README.md`, `BUILD-STEPS.md` B11 and B24 carried lines; this record to finish after passes 2 and 3
- Review record (one round, or two; never more): to come

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#87, with the split)
- [x] A2 Only files this step needs; no drive-by refactor (the `data-inventory.yaml` header now names B11c as the check's step instead of B10, which did not add it)
- [x] A3 No new dependency (`yaml` and `prettier` are already in `@cousj/tools`; the Supabase CLI is already pinned)
- [x] A4 Design followed; the deviations recorded (decisions 2 and 4) and `BUILD-STEPS.md` updated
- Size: 771 changed lines without the two generated files (1630 with `database.types.ts`, 669 lines, and `erd.md`)

### B. Tests

- [x] B1 Unit tests (Vitest): the inventory check, the ERD renderer and drift, the types formatter and drift, the CI and verify wiring
- [x] B2 N/A: no new table, policy, grant, RPC, trigger or job; pgTAP stays green (2537 tests)
- [x] B3 N/A: no new RPC path
- [x] B4 N/A: no user-visible flow
- [x] B5 Negative tests: a planted missing column, a planted extra entry, a duplicate, P/L/S/F without a job, a granted column marked system-only, malformed entries; the types formatter refuses empty CLI output
- [x] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43155247811 on 365e142 (success); no later nightly has run yet
- [x] C3 No test deleted, skipped or weakened

### D. Compatibility (tier: T-min)

- [x] D1 N/A: no screen
- [x] D2 N/A: no Maestro flow
- [x] D3 N/A: no screen
- [x] D4 N/A: no flow
- [x] D5 No schema change; the app and console still build and pass their tests on the changed `@cousj/api-client` (type-only export)

### E. Accessibility

- [x] X1 to X4 N/A: no screen or console page

### F. Security and privacy

- [x] F1 `pnpm security:all`: N/A, the command does not exist until B50 (audit §3.10)
- [x] F2 Section 08 §23.1 checklist (below)
- [x] F3 08 P1.4/P1.5: `data-inventory.yaml` + check (T-INV-01), in the `db` job
- [x] F4 Security-critical: round 2 and `/security-review` with the cross-check done (above), plus the cross-check of the round 2 fixes

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → N/A (none); the check now enforces this line in CI
- [x] New function → N/A (no database function)
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs (the ERD and the types hold names and types only)
- [x] Logs checked for personal data: the checks print table and column names only
- [x] Dossier section and the 08 §2 matrix evidence path: BR-04.1's evidence path (`security/inventory-check.ts`) now exists; SD chapter 6 is a later step's

### G. Docs

- [x] G1 Docs per 09 §3.6; `docs/generated/erd.md` generated, `docs/steps.md` regenerated
- [x] G2 `rcm.yaml` S-06; `docs/steps-status.yaml` B11c `in-progress`; CHANGELOG "Unreleased"
- [x] G3 N/A: no visible string

### H. Evidence

- [x] H1 N/A (backend and tooling, no screen)
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no app change.

## Notes for the reviewer

- The ERD's Mermaid syntax (`PK, FK`, quoted comments, `text[]` types, quoted relationship labels) follows the Mermaid `erDiagram` reference; it has not been rendered in a browser in this step.
- The inventory check will need to accept the Storage bucket and log-source entries of 02 §11 when the first one is added.

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ the pass log's last lines are out of date: "this record to finish after passes 2 and 3" and "Review record (one round, or two; never more): to come". The review record is in the sections "Round 1", "Round 2" and "Cross-check of the round 2 fixes" above, and the record was finished before the pull request (#92) was opened.
