# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Thu 12 Nov 2026). Fictitious data only.
-->

## Step

Step: B10 · Persona matrix harness
Issue: #84
Design: 08 §7 (§7.1–§7.6), §23 P1.4; 02 §12; 09 §4.3; B09 record (the canary and the config check deferred to B10)
Lanes on the pull request: none (no screen)

## Goal and scope

The generated RLS and RPC harness exists and is proven to catch a wrong policy. Delivered: the persona fixtures `supabase/tests/fixtures/personas.sql` (anon, the 14 coded personas of 08 §7.1 and 02 §12.1 with the ids, names, e-mails and claims of `personas.json`, svc) and the `tests` helpers `supabase/tests/fixtures/helpers.sql` (`tests.authenticate_as`, `tests.call_as`, `tests.check_select`, `tests.write_sql`, `tests.no_privilege`, `tests.rls_enabled`), both created inside each generated file's transaction, so nothing persists; `pnpm rls:gen` (`security/rls-gen.ts`, code in `tools/security/rls-gen.ts`) writing 15 files under `supabase/tests/rls/` and `supabase/tests/rpc/` (1,328 assertions with the hand-written files), and `--check`; `security/matrix-coverage.ts`; `tools/checks/rpc-coverage.ts` (`-- covers:` lines); `security/config-check.ts` (no schema `tests`, no test extension, in the migrations and seed and in the database); the canary (`supabase/canary/canary-wrong-policy.sql`, `tools/security/canary.ts`, the `canary` job of `pr-checks.yml`, needed by `ci-ok`); the drift test `tools/security/personas.test.ts`; the `db` and `static` jobs and `pnpm verify` run the new checks; the matrices gain the `rows` predicates, the `call` of each RPC, the B03 tables (`app_settings`, `private.audit_log`, `private.job_runs`), `profiles.created_at` and `updated_at`, and `private.canary`.

In plain words: every table and RPC row of the two matrices is now a test that runs as each persona, a deliberately wrong policy makes that suite fail, a table the matrices do not cover makes the coverage check fail, and the test helpers can never reach staging.

Left out (recorded in `docs/decisions-log.md`, B10): the basejump package itself (our own helpers carry its names: no new dependency); the `rules` rows of `rpc-matrix.yaml` (self, reason, not found, last admin…), which need their own set-up and stay proven by B09's hand-written `04-identity-roles.test.sql`; `rls-gen --docs` (the SD chapter 5 table, B51); 08 §5.3's Supabase Auth rules in `config-check.ts` (with the staging profile, B16); Realtime topic prefixes in the coverage check (no topic before B12); U-BAN's `banned_subjects` row (B40); the fixture rows of later tables (T1, V1, C1 …, each with its step).

Size: 2,526 lines added in the build commit, 1,091 of them generated pgTAP; about 1,435 hand-written, tests included. This is over the ~600-line guide (09 §1.3). The natural seam, if the student wants a split: (a) the fixtures, the helpers, the generator, the generated files and the drift test (the harness), then (b) the coverage, RPC-coverage and config checks, the canary and the CI wiring (its proofs). Each part is useful and green on its own.

## Brief and concept rows

S-19 (planned → in-progress; evidence: `security/rls-matrix.yaml`, `supabase/tests/rls/public.profiles.test.sql`, `tools/security/canary.ts`). S-02 and S-03 are advanced by the generated role and RLS tests (no status change: B11 is still to come).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA on the branch as built (before any rebase): `1e871dc6db69192b2f08d7bab92c20e45eb9a64e` (`test(security): the B10 persona matrix harness tests, red`)

Red output of that commit (`vitest run security/ checks/rpc-coverage.test.ts ci/gate-wiring.test.ts` in `tools/`, trimmed to the failures):

```text
 FAIL  checks/rpc-coverage.test.ts [ checks/rpc-coverage.test.ts ]
 FAIL  security/canary.test.ts [ security/canary.test.ts ]
 FAIL  security/config-check.test.ts [ security/config-check.test.ts ]
 FAIL  security/matrix-coverage.test.ts [ security/matrix-coverage.test.ts ]
 FAIL  security/personas.test.ts [ security/personas.test.ts ]
 FAIL  security/rls-gen.test.ts [ security/rls-gen.test.ts ]
Error: Cannot find module './canary.ts' imported from C:/dev/cousj-wt-b10/tools/security/canary.test.ts
Error: Cannot find module './config-check.ts' imported from C:/dev/cousj-wt-b10/tools/security/config-check.test.ts
Error: Cannot find module './matrix-coverage.ts' imported from C:/dev/cousj-wt-b10/tools/security/matrix-coverage.test.ts
Error: Cannot find module './matrix.ts' imported from C:/dev/cousj-wt-b10/tools/security/personas.test.ts
Error: Cannot find module './matrix.ts' imported from C:/dev/cousj-wt-b10/tools/security/rls-gen.test.ts
Error: Cannot find module './rpc-coverage.ts' imported from C:/dev/cousj-wt-b10/tools/checks/rpc-coverage.test.ts
     × db: the staging-style check after the reset, then the stale check, pgTAP and coverage, in order
     × canary: the stack, the migrations, then the canary script; ci-ok needs it
     × static: the RPC coverage check and the static config check, with no database
     × has pnpm rls:gen, and pnpm verify runs the same checks as the db job
AssertionError: expected false to be true // Object.is equality
AssertionError: expected undefined to be 'node security/rls-gen.ts' // Object.is equality
 Test Files  7 failed (7)
      Tests  4 failed | 45 passed (49)
```

Changed after the red commit, disclosed (in `7d83938`, no assertion weakened): in `rls-gen.test.ts`, two assertions of the red commit contradicted each other (the stale step-up call `tests.call_as('ADM', …, true)` also matched the needle `tests.call_as('ADM', ` that was to find the allowed call alone), so no generator could pass both. The allowed call is now found by its description (`'ok', 'ADM may call`) and the count of ADM call lines is 2 (the allowed one and the stale one); both assertions still check the exact lines. Tests were added, none removed: the optional parts of a row, `readGenerated`, the row-shape validations, `parsePersonasSql`, the qualified RPC names and `deployedSqlFiles` (branch coverage, 09 §4.12).

Built (`7d8393809358c59e207455cdfdc42b6471642184`, `feat(security): B10, the persona matrix harness and its canary`). Proofs on that commit, after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts` (Thu 12 Nov 2026):

```text
=== config-check --db, right after the reset (staging-style)
config-check: OK (4 migration and seed files; the local database: 17 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
=== rls:gen --check
rls:gen --check: OK (15 generated files up to date)
=== canary  (node tools/security/canary.ts: the wrong policy applied, pnpm db:test, private.canary dropped)
/dev/cousj-wt-b10/supabase/tests/rls/private.canary.test.sql .................
# Failed test 2: "private.canary has no policy"
# Failed test 3: "anon, authenticated and service_role hold no privilege on private.canary"
# Failed test 6: "U-DRV reads nothing of any_row of private.canary (reads 1 of 1)"
  … the same for U-ACC, U-REQ, U-INV, U-PIN, U-UNR, U-BLK, U-SUS, U-PAST, U-CXL, U-NEW, U-BAN, MOD …
# Failed test 19: "ADM reads nothing of any_row of private.canary (reads 1 of 1)"
Failed 16/67 subtests
/dev/cousj-wt-b10/supabase/tests/rls/private.canary.test.sql               (Wstat: 0 Tests: 67 Failed: 16)
  Failed tests:  2-3, 6-19
Files=24, Tests=1328,  8 wallclock secs ( 0.49 usr  0.27 sys +  0.52 cusr  0.62 csys =  1.90 CPU)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
exit=0
=== main run (pnpm db:test)
Files=24, Tests=1328,  8 wallclock secs ( 0.46 usr  0.07 sys +  0.40 cusr  0.54 csys =  1.47 CPU)
Result: PASS
db:test wall time: 14 s
=== config-check --db, after the run
config-check: OK (4 migration and seed files; the local database: 25 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
=== matrix-coverage
matrix-coverage: OK (9 tables, 8 column restrictions, 3 public/svc functions)
=== planted uncovered table (create table public.b10_planted …, RLS on)
matrix-coverage: refused (design 08 §7.5: every table, column restriction and function in the matrices)
  - table public.b10_planted is in the database but not in security/rls-matrix.yaml
exit=1
(dropped) matrix-coverage: OK (9 tables, 8 column restrictions, 3 public/svc functions)
=== planted schema tests (create schema tests;)
config-check: refused (design 09 §4.3: test-only objects never reach a deployed database)
  - schema tests exists in the database (test helpers must never persist)
exit=1
(dropped) config-check: OK (…; no schema tests, no test extension)
```

Other proofs taken while building (local stack, then `pnpm db:reset` again):

```text
--- pg_prove runs every .sql file under supabase/tests (a probe file with "select 1;"):
    supabase/tests/zz_probe/probe.sql  Parse errors: No plan found in TAP output   Result: FAIL
    (so fixtures/helpers.sql and fixtures/personas.sql each check something real when run alone)
--- pgtap does not persist after `supabase test db` (pg_extension after a run: no pgtap), so --db checks it too
--- The coverage check found profiles.created_at and updated_at (outside B09's column grant): with their two
    matrix lines removed,
    - column public.profiles.created_at is restricted in the database but not in security/rls-matrix.yaml
    - column public.profiles.updated_at is restricted in the database but not in security/rls-matrix.yaml
--- A wrong policy on a real table (profiles_select using (true)), pgTAP:
    04-identity-roles.test.sql   Failed: 2   (103, 117)
    rls/public.profiles.test.sql Failed: 14  ("U-DRV reads nothing of another_member of public.profiles (reads 13 of 13)" …)
--- The first generated run found: service_role may execute get_public_config()
    # Failed test 16: "svc may not call get_public_config"   have: ok
    (B03a's function default revoke and each RPC's revoke name public, anon, authenticated only; recorded as an
     open question, the matrix says svc is allowed until the student decides)
--- The first generated run also found a harness bug, fixed: an update of an identity column fails with 428C9
    before the privilege check, so tests.write_sql updates the first column that is not identity or generated.
```

Green before `pnpm verify` (Thu 12 Nov 2026, on `7d83938` and the pass-4 docs):

```text
pnpm lint: ok · pnpm typecheck: ok · pnpm format:check: ok
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
i18n: OK (30 keys, 42 source files) · tokens: OK · env:check: OK (5 example files, 132 names, no values)
sql-conventions: OK (4 migrations) · no-skipped-tests: OK (108 test files) · rpc-coverage: OK
tools (vitest run --coverage): Test Files  44 passed (44)  Tests  685 passed (685)
  Branches     : 91.76% ( 1147/1250 )   Lines        : 96.61% ( 1656/1714 )
pnpm db:test: Files=24, Tests=1328 · Result: PASS (14 s wall; target under 6 min, 08 §7.6)
```

Verified commit and the green output of `pnpm verify`:

VERIFY_PENDING

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [ ] Pass 2 review, round 1: `/code-review high` and the independent Claude reviewer (S0-162): to do
- [ ] Pass 2 review, round 2: required (security-critical: the card's header, and `supabase/**`, `.github/**`, `tools/checks/**`, `security/*.ts` of `.github/labeler.yml`): to do
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical): to do
- [ ] Pass 3 verify: rebase on main, `pnpm verify`, `pnpm security:all`, 08 §23 P1.4 row: to do
- [ ] Pass 4 document and evidence: done for this lane (CHANGELOG, decisions log, AI-usage line, `steps-status.yaml`, `rcm.yaml`, `supabase/tests/README.md`, this record); `steps-status` moves to `done` with the merge
- Review record: none yet.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#84)
- [x] A2 Only files this step needs; no drive-by refactor (`tools/tsconfig.json` gains `rootDir` and the `security/*.ts` launchers, so they are type-checked and linted; `.github/labeler.yml` labels the new scripts security-critical)
- [x] A3 No new dependency (basejump's helpers written in SQL; `yaml` was already a tools dependency)
- [x] A4 Design followed; deviations recorded in `docs/decisions-log.md` (B10): own helpers instead of the basejump package, the matrix format's `rows` and `call`, `private.canary` from the fixtures, the code in `tools/security/` behind the `security/*.ts` launchers. Design text not yet amended (open question 1)

### B. Tests

- [x] B1 Unit tests: `tools/security/{rls-gen,matrix-coverage,config-check,canary,personas}.test.ts`, `tools/checks/rpc-coverage.test.ts`, the B10 block of `tools/ci/gate-wiring.test.ts`
- [x] B2 pgTAP: the 15 generated files; matrix rows and generated tests in sync (`rls:gen --check`); B09's hand-written files kept and green (below)
- [ ] B3 N/A: no RPC added
- [ ] B4 N/A: no user-visible flow
- [x] B5 Negative tests: every persona × insert, update, delete (42501), the restricted columns, the denied reads, the denied RPC calls with their exact code, the canary, the planted table, the planted schema
- [ ] B6 N/A: no golden data

B09's hand-written tests are kept, all of them, and still pass (`04-identity-roles` 166, `05-hook-before-user-created` 32, `06-hook-custom-access-token` 57). Replacing them would delete checks the generated files do not make: constraints, keys, indexes and exact policy names; `has_role` for a suspended or not-onboarded admin; `in_ride_context` and `assert_recent_sso` edge cases; every `rules` row (self, reason, unknown or inactive target, role already held, last admin, role not held), the audit rows, `bootstrap_admin`, `subject_hash` and the cascade. The generated files now also make 04's matrix checks (RLS on, no policy, column grants, no client write, own rows only, private helper rights, PT-BFLA-01, MOD forbidden, anon 42501, stale step-up), so those checks run twice; whether to remove them from 04 is open question 4.

### C. Regression

- [ ] C1 `pnpm verify`: pass 3 (the verify block above)
- [ ] C2 Latest nightly on main: to check before the PR
- [x] C3 No test deleted, skipped or weakened (the red-commit fix above keeps both assertions exact)

### D. Compatibility

- [ ] D1–D4 N/A: no screen
- [x] D5 Backend: no migration, no API change

### E. Accessibility

- [ ] X1–X4 N/A: no screen

### F. Security and privacy

- [ ] F1 `pnpm security:all`: pass 3
- [ ] F2 08 §23.1 checklist (below)
- [x] F3 08 §23 P1.4 (this step's share): `rls-matrix.yaml` + generator, the canary's failing run and the main run (above, local runs per S0-163), the coverage checks; Splinter and the inventory check stay with B11
- [ ] F4 Security-critical: round 2 and `/security-review` to do

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → N/A: no migration (`private.canary` exists only inside a test transaction, or in the canary run)
- [x] New function → N/A: no migration; the `tests` helpers exist only inside a test transaction
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate in code or fixtures (the personas of `personas.json`, `.test` domains, the fake tenant)
- [x] Logs checked: the scripts print table, column and function names only
- [ ] Dossier section and the 08 §2 matrix evidence path: SD chapter 5 is B51's; `rcm.yaml` S-19 updated

### G. Docs

- [x] G1 Docs: `supabase/tests/README.md`, `docs:gen` run, `docs:check` OK
- [x] G2 `rcm.yaml` (S-19), `docs/steps-status.yaml` (B10 in-progress), CHANGELOG "Unreleased"
- [x] G3 N/A: no visible string

### H. Evidence

- [x] H1 N/A: backend
- [x] H2 Every output above is pasted from a real run

## Open questions for the student

1. The helpers: our own SQL under basejump's names (chosen, no dependency), or the basejump package itself (an ADR, a licence line and a cost row)? Either way, may 08 §7.3 and 09 §4.3 say so, and may 08 §7.2 show the `rows` predicates and the `call` of each RPC?
2. service_role may execute `get_public_config()`, `admin_grant_role()` and `admin_revoke_role()` (the admin RPCs then answer `forbidden`), because B03a's function default revoke and each RPC's `revoke` omit it. Revoke it in a migration (the matrix would then deny svc), or keep it? The matrix allows svc on `get_public_config` until you decide.
3. The cells Claude drafted from 02 §12.2: `app_settings` (public and member rows for members, staff rows for no one; `updated_by`, `reason` not granted); `private.audit_log`, `private.job_runs`, `private.canary` (no reader); `profiles.created_at`, `updated_at` not granted; anon and svc read no table.
4. B10's card says B09's hand-written tests are "replaced". They are kept whole (above). Remove from `04-identity-roles.test.sql` the checks the generated files now make, or keep both?
5. A persona an RPC row does not list is tested as refused (any error). Should each row name a default code for the unlisted personas instead?
6. The `rules` rows of `rpc-matrix.yaml` stay hand-written (they need a set-up each). Should a later step extend the matrix format to generate them?

## Notes for the reviewer

- Staging-style database, the honest gap: the proof is the local Supabase CLI database right after `supabase db reset` (the migrations only, as a deploy applies them), plus the static scan of every migration and the seed. It is not the staging host's compose stack (`infra/supabase-docker`, B16): `config-check.ts --db` reads the local container only and should be run there once staging exists.
- How the canary stays out of the main run: `private.canary` is created by `personas.sql` inside each test transaction (RLS on, no policy, no grant), so it never exists outside a test and the coverage check skips it (`fixture_only`). The canary script creates it first with the wrong policy and a row, and drops it afterwards.
- pg_prove runs every `.sql` under `supabase/tests`: `helpers.sql` and `personas.sql` are guarded by the psql variable `cousj_fixtures` that only a generated file sets; run alone, each asserts that nothing of it persists.
- The persona account ids are the Keycloak `sub` values of `personas.json`; `personas.sql` deletes every `auth.users` row first, inside the rolled-back transaction, because the idp suite signs the same personas in on the local database (B09's approach).
- `tools/tsconfig.json` now has `rootDir: ".."` (the declaration cache layout under `node_modules/.cache` changes; nothing reads it).
