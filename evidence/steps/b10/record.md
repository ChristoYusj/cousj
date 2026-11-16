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

Red test commit (the first commit of the step, `test(...)`), full SHA on the branch after its last rebase on `main` (Thu 12 Nov 2026, after #85; it was `1e871dc` as built): `c808698d3aec4fc8be997e5cc6d996e9d5e92fd5` (`test(security): the B10 persona matrix harness tests, red`)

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

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), after the last rebase: `107348268e19d8e2c4f8d2220f57d6d3f69f003c` (`fix(security): B10 pass 2 cross-check, pins and matrix guards`). The SHAs named in the pass sections above are the ones each pass saw before the rebases. Green output of `pnpm verify`:

`pnpm verify` on 2bef074 (the branch head; nothing but the record changed after it), Thu 12 Nov 2026, with nothing else running on the PC:

```
$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && node tools/checks/rpc-coverage.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm rls:gen --check && pnpm db:test && node security/config-check.ts --db && node security/matrix-coverage.ts && node tools/security/canary.ts && pnpm db:lint && pnpm db:advisors && pnpm idp:test
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  39 passed (39)
apps/mobile test: Test Suites: 35 passed, 35 total
apps/mobile test: Tests:       331 passed, 331 total
tools test:       Tests  788 passed (788)
rls:gen --check: OK (15 generated files up to date)
Files=26, Tests=1504,  4 wallclock secs ( 0.25 usr  0.07 sys +  0.35 cusr  0.30 csys =  0.97 CPU)
Result: PASS
config-check: OK (5 migration and seed files; the local database: 21 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
matrix-coverage: OK (9 tables, 8 column restrictions, 3 public/svc functions)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 15 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: the independent Claude reviewer done (F1, F2 fixed; F3, F4 fixed after the student's decisions 7 and 8, below); `/code-review high` done (below, "Pass 2, /code-review high and security lens")
- [x] Pass 2 review, round 2: the independent Claude reviewer done on `1e871dc..711ec71`, no new finding (required: security-critical, the card's header, and `supabase/**`, `.github/**`, `tools/checks/**`, `security/*.ts` of `.github/labeler.yml`); the last round allowed (S0-163)
- [x] Pass 2 `/security-review` with the independent cross-check: done with round 2, no new finding; F3 and F4 were then fixed under the student's decisions 7 and 8 (below)
- [x] The student's decisions 1 to 8 applied test-first (below): red `cc0527c`, fix `5c035d4`. These commits came after round 2; `/code-review high` with a security lens reviewed them (below): 10 findings fixed test-first, red `fe78353`, fix `7543118`
- [x] Pass 2 cross-check of that fix by an independent Claude reviewer, after the rebase (below): 4 findings (X1 to X4) fixed test-first, red `4aa70e2`, fix `e737bde`; none refuted. The post-rebase SHAs of the pass-2 red and fix are `3fb7a9b` and `4ca58bc`
- [x] Pass 3 verify: `pnpm verify` green (above)
- [x] Pass 4 document and evidence: done (CHANGELOG, decisions log, AI-usage line, `steps-status.yaml`, `rcm.yaml`, `supabase/tests/README.md`, this record); `steps-status` moves to `done` with the merge
- Review record: rounds 1 and 2 by the independent Claude reviewer below, then `/code-review high` with a security lens on the whole diff, the post-round-2 commits included (below).

### Student decisions applied, Thu 12 Nov 2026

The student delegated the technical-only choices of questions 1 to 8 to Claude (Thu 12 Nov 2026); each is a row in `docs/decisions-log.md` (B10, (1) to (8)) and is written as "Decided" under "Open questions for the student" below. Red test commit: `cc0527cb9bfc109654cd6320da2048c6ca660448` (`test(security): the B10 student decisions, the tests red`). Fix: `5c035d46e9ff54913c3d9cc244a210bd2c0f3645` (`fix(security): apply the B10 student decisions to the harness`).

What changed:

- Decision 2: the forward-only migration `supabase/migrations/20261112100000_b10_revoke_service_role_admin.sql` revokes EXECUTE on `public.get_public_config()`, `public.admin_grant_role(uuid, staff_role, text)` and `public.admin_revoke_role(uuid, staff_role, text)` from service_role. `get_public_config` is revoked too because nothing needs service_role to call it: 03 §1.1 gives the Edge Functions (the service key) the `svc` schema ("Service RPC … `svc` … Edge Functions holding the service key"), 08 §7.1 keeps `svc` "only for `svc.*` tests", 01 §21 calls it a "Public RPC (anon + authenticated, read-only)", and no design line has an Edge Function call it. The RPC matrix now denies svc on all three with `42501`. No column changes, so no `docs/data-inventory.yaml` row.
- Decision 5: every RPC row of `security/rpc-matrix.yaml` names `others`, the code every persona the row does not list gets (`forbidden` for the role RPCs, `42501` for `get_public_config`); `validateRpc` (so `pnpm rls:gen`) refuses a row without it or with an empty one, and the generated file asserts that exact code (`matches(…, '^PT[0-9]{3}:forbidden$', '<persona> is refused <rpc> with forbidden (others)')`) instead of `isnt(…, 'ok')`.
- Decision 7 (review F3, option (a)): `tests.check_select` is unchanged; the new helper `tests.selector_has_rows(table, predicates[], description)` in `helpers.sql` passes when at least one persona's predicate matches a fixture row, and the generator writes one such check per selector (14 in all, one per selector of the ten table files).
- Decision 8 (review F4): the structure file checks `public`, `private`, `svc` and `wallet` (08 §7.4, §7.5; vacuous until X6).
- Decision 1: 08 §7.2 (the `rows` predicates, the `call` and `others` of an RPC row, with an example), 08 §7.3 and 09 §4.3 carry dated amendment lines.
- Decisions 3, 4 and 6 change no code: the drafted cells are accepted as derived from 02 §12.2; B09's hand-written checks stay in `04-identity-roles.test.sql` next to the generated ones (both sets run, no test removed); the `rules` rows stay hand-written.

Disclosed, tests changed after they were written (no assertion weakened):

- `supabase/tests/database/07-matrix-helpers.test.sql` test 1, written in this step (review round 1), is rewritten (decision 7). It asserted that `check_select` fails an allowed read on "0 of 0", which the student decided `check_select` should not do (the `user_roles` own_rows cell reads 0 rows for the 12 personas with no role); it now asserts that `tests.selector_has_rows` fails a selector whose predicates match no fixture row, and a second new check that it passes when one persona's predicate matches one row. The plan goes from 9 to 11; tests 3 to 11 are the F1 checks, unchanged.
- `tools/security/rls-gen.test.ts`: the structure-file assertion now expects the four schemas, `wallet` included (decision 8); the assertion "refuses every persona the row does not allow" (`isnt(…, 'ok')`) is replaced by the stricter exact-code one (decision 5). New tests: the `others` validation, an SQLSTATE `others` code, the selector guard lines.
- `tools/security/matrix-coverage.test.ts`: its three fixture RPC rows gain `others: '42501'`, because `others` is now a required field of `RpcRow` (`pnpm typecheck` failed without it); no assertion changes.

Red output of `cc0527c` (`vitest run security/rls-gen.test.ts` in `tools/`, trimmed to the failures):

```text
 FAIL  security/rls-gen.test.ts > generate: a table file (02 §12.2, §12.3) > checks that each selector matches a fixture row for at least one persona (review F3, decision 7)
AssertionError: expected [] to have a length of 2 but got +0
 FAIL  security/rls-gen.test.ts > generate: an RPC file (08 §7.4; rpc-matrix.yaml) > refuses every persona the row does not list with the row’s exact others code (decision 5)
AssertionError: expected [ Array(1) ] to deeply equal [ Array(1) ]
 FAIL  security/rls-gen.test.ts > generate: an RPC file (08 §7.4; rpc-matrix.yaml) > expects an SQLSTATE others code as a SQLSTATE (decision 5)
AssertionError: expected '-- Generated by security/rls-gen.ts f…' to contain 'select matches(tests.call_as(\'svc\',…'
 FAIL  security/rls-gen.test.ts > generate: the structure file (02 §12.3 T-RLS-1) > checks RLS on every table of our schemas
AssertionError: expected [ …(3) ] to deeply equal [ …(4) ]
 FAIL  security/rls-gen.test.ts > validateRls and validateRpc > refuse an RPC row that names no others code, or an empty one (decision 5)
AssertionError: expected [] to deeply equal [ Array(1) ]
 Test Files  1 failed (1)
      Tests  5 failed | 25 passed (30)
```

Red `pnpm db:test` on `cc0527c` (the matrix with svc denied, regenerated by the old generator; after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`; trimmed):

```text
psql:/dev/cousj-wt-b10/supabase/tests/database/07-matrix-helpers.test.sql:17: ERROR:  function tests.selector_has_rows(unknown, text[], unknown) does not exist
/dev/cousj-wt-b10/supabase/tests/database/07-matrix-helpers.test.sql .........
Failed 11/11 subtests
/dev/cousj-wt-b10/supabase/tests/rpc/admin_grant_role.test.sql ...............
# Failed test 16: "svc is refused admin_grant_role with 42501"
#                   'PT403:forbidden'
#    doesn't match: '^42501:'
/dev/cousj-wt-b10/supabase/tests/rpc/admin_revoke_role.test.sql ..............
# Failed test 16: "svc is refused admin_revoke_role with 42501"
#                   'PT403:forbidden'
#    doesn't match: '^42501:'
/dev/cousj-wt-b10/supabase/tests/rpc/get_public_config.test.sql ..............
# Failed test 16: "svc is refused get_public_config with 42501"
#                   'ok'
#    doesn't match: '^42501:'
Files=25, Tests=1338,  8 wallclock secs ( 0.55 usr  0.21 sys +  0.58 cusr  0.66 csys =  2.00 CPU)
Result: FAIL
```

Found while making it green: the first green run failed every table file with `ERROR: function pg_catalog.greatest(integer, integer) does not exist` (`greatest` is SQL syntax, not a `pg_catalog` function); `helpers.sql` now calls `greatest(…)` unqualified.

Green on `5c035d4` (after `pnpm db:reset` with the new migration and `node tools/keycloak/auth-gucs.ts`, Thu 12 Nov 2026):

```text
=== pnpm db:test
All tests successful.
Files=25, Tests=1364,  9 wallclock secs ( 0.46 usr  0.22 sys +  0.49 cusr  0.75 csys =  1.92 CPU)
Result: PASS
(07-matrix-helpers.test.sql ok, 11 of 11; rls/00-structure.test.sql ok, 4 of 4)
=== node security/rls-gen.ts --check
rls:gen --check: OK (15 generated files up to date)
=== node security/matrix-coverage.ts
matrix-coverage: OK (9 tables, 8 column restrictions, 3 public/svc functions)
=== node security/config-check.ts --db
config-check: OK (5 migration and seed files; the local database: 25 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
=== node tools/checks/rpc-coverage.ts
rpc-coverage: OK
=== node tools/checks/sql-conventions.ts
sql-conventions: OK (5 migrations)
=== node tools/security/canary.ts (trimmed)
# Failed test 20: "ADM reads nothing of any_row of private.canary (reads 1 of 1)"
Failed 16/69 subtests
/dev/cousj-wt-b10/supabase/tests/rls/private.canary.test.sql               (Wstat: 0 Tests: 69 Failed: 16)
Files=25, Tests=1364,  7 wallclock secs ( 0.43 usr  0.16 sys +  0.49 cusr  0.45 csys =  1.53 CPU)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
=== vitest run security/ checks/sql-conventions.test.ts checks/rpc-coverage.test.ts (in tools/)
 Test Files  7 passed (7)
      Tests  85 passed (85)
=== pnpm lint
$ eslint . --max-warnings 0
(exit 0)
=== pnpm typecheck
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
(exit 0)
=== pnpm format:check
All matched files use Prettier code style!
=== pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
```

`pnpm verify` is not run here ((above) above).

### Round 1, an independent Claude reviewer, Thu 12 Nov 2026

Reviewed: `git diff origin/main...HEAD`, `1e871dc..cdc8a08`. Four findings (1 high, 2 medium, 1 low). Fixed: F1 and F2. Not fixed, stopped and asked: F3 (the proposed fix turns 12 generated assertions red) and F4 (an existing assertion would have to change). Red tests: `e97357c` (`test(security): the B10 review round 1 tests, red`). Fix: `6b70e44` (`fix(security): B10 review round 1, write privileges and the canary`). The fix changes code that is not a test, a comment or a doc (`helpers.sql`, `rls-gen.ts`, `canary.ts`), so round 2 is required anyway (it already was: security-critical).

How the pgTAP proofs ran: one file at a time, through `psql` in `supabase_db_cousj`, with `create extension if not exists pgtap with schema extensions;` and the planted SQL added right after the file's own `begin;`, so everything rolls back with the file (a scratch runner, nothing in the repo). After the runs: no schema `tests`, no `private.canary`, no `pgtap` in the database.

Red output of `e97357c` (`vitest run security/rls-gen.test.ts security/canary.test.ts` in `tools/`, trimmed; and `07-matrix-helpers.test.sql`):

```text
 FAIL  security/canary.test.ts > canaryReadFindings (review F2) > does not count a read check of another table
 FAIL  security/canary.test.ts > canaryReadFindings (review F2) > fails when the canary file fails on its catalog checks alone: no persona read check caught the policy
 FAIL  security/canary.test.ts > canaryReadFindings (review F2) > passes when a persona read check of private.canary failed
 FAIL  security/rls-gen.test.ts > generate: a table file (02 §12.2, §12.3) > checks that no API role holds a write privilege, truncate and column grants included (deny_writes; review F1)
TypeError: canaryReadFindings is not a function
AssertionError: expected [] to deeply equal [ Array(1) ]
 Test Files  2 failed (2)
      Tests  4 failed | 31 passed (35)
--- supabase/tests/database/07-matrix-helpers.test.sql
1..9
not ok 1 - check_select fails an allowed read that matches no fixture row (F3) should fail
#         have: true
#         want: false
ok 2 - check_select fails an allowed read that matches no fixture row (F3) should have the proper description
ERROR:  function tests.no_write_privilege(unknown) does not exist
```

**F1 (high, security): the deny_writes checks missed TRUNCATE and column-level UPDATE grants.** Confirmed.

- Proof before the fix: with `grant truncate on public.app_settings to authenticated;` planted, the generated `rls/public.app_settings.test.sql` gave `1..111` and no `not ok`. With `grant update (account_status, suspended_until) on public.profile_private to authenticated;` and a `for update` policy on `user_id = (select auth.uid())` planted, `rls/public.profile_private.test.sql` gave `1..95` and no `not ok`.
- Fix: `tests.no_write_privilege(table)` in `helpers.sql` (no `insert, update, delete, truncate` on the table and no `insert, update` on any column, for anon, authenticated and service_role), and one generated assertion per table under `deny_writes` (`rls-gen.ts`); 15 files regenerated (one assertion more in each table file). The behavioural insert, update and delete checks stay.
- Green after the fix:

```text
--- 07-matrix-helpers.test.sql
ok 3 - no API role holds a write privilege on public.app_settings today (F1)
ok 4 - no_write_privilege sees a truncate grant (F1)
ok 5 - no_write_privilege sees a column update grant on a later column (F1)
ok 6 - no_write_privilege sees a column insert grant to anon (F1)
ok 7 - no_write_privilege sees a delete grant to service_role (F1)
ok 8 - no_write_privilege ignores a read-only grant (F1)
ok 9 - the planted grants are rolled back (F1)
--- planted truncate grant, rls/public.app_settings.test.sql
1..112
not ok 64 - anon, authenticated and service_role hold no write privilege on public.app_settings, truncate and column grants included (02 DM-1)
# Looks like you failed 1 test of 112
--- planted column update grant and policy, rls/public.profile_private.test.sql
1..96
not ok 48 - anon, authenticated and service_role hold no write privilege on public.profile_private, truncate and column grants included (02 DM-1)
# Looks like you failed 1 test of 96
--- no plant: every generated table file, no "not ok"
public.app_settings 1..112 · public.profile_private 1..96 · public.profiles 1..128 · public.user_roles 1..112 ·
public.faculties 1..66 · private.audit_log 1..68 · private.job_runs 1..68 · private.identity_links 1..68 ·
private.session_sso 1..68 · private.canary 1..68 · 00-structure 1..3
```

**F2 (medium, security): the canary passed even when the persona read checks were broken.** Confirmed.

- Proof: with a copy of `helpers.sql` whose not-allowed branch of `check_select` always returns `ok(true)`, and `canary-wrong-policy.sql` applied in the same transaction, `rls/private.canary.test.sql` failed on the two catalog checks only (`not ok 2 - private.canary has no policy`, `not ok 3 - anon, authenticated and service_role hold no privilege on private.canary`, `# Looks like you failed 2 tests of 68`), and `canaryFindings` only asks which file failed, so the canary would have said OK.
- Fix (the reviewer's first option; the matrix row is unchanged): `canaryReadFindings(output)` in `canary.ts` requires at least one `# Failed test N: "<member persona> reads nothing of … of private.canary` line, and `main` adds its finding whenever the run failed.
- Green after the fix: `canaryReadFindings` on the output above gives `["no persona read check of supabase/tests/rls/private.canary.test.sql failed: the persona checks did not catch the wrong policy"]`; on the output with the real helpers (`# Looks like you failed 16 tests of 68`, 14 persona read failures) it gives `[]`. Not run: `node tools/security/canary.ts` itself (it runs the whole `pnpm db:test`, a heavy job kept off this shared PC in this lane); pass 3's verify runs it.

**F3 (medium): an allowed read check passed when no fixture row matched.** The defect is confirmed; the proposed fix is refuted for the current matrix, so it is not applied.

- Proof of the defect: `07-matrix-helpers.test.sql` test 1 (`have: true, want: false` above).
- Proof against the reviewer's "no current row is vacuous": with the proposed `v_all > 0 and …` in the allowed branch, `rls/public.user_roles.test.sql` fails 12 tests, `not ok 4 - U-DRV reads own_rows of public.user_roles (reads 0 of 0)` to `not ok 15 - U-BAN reads own_rows of public.user_roles (reads 0 of 0)`: only MOD and ADM hold a role row, and the matrix lets every member read its own rows.
- Not fixed: making it pass needs either a test changed after it was written (`07` test 1, or a different guard, such as one generated check per selector that its predicate matches a fixture row for at least one persona) or a matrix or fixture change (the student's cells). Open question 7. Until it is decided, `07-matrix-helpers.test.sql` test 1 stays red, so `pnpm db:test` is red on this branch.

**F4 (low): the structure file left out schema `wallet`.** Confirmed (the generated `rls/00-structure.test.sql` gives `1..3`; 08 §7.5 names `public, svc, private, wallet`). Not fixed: the existing assertion `generate: the structure file` in `rls-gen.test.ts` expects exactly the three schemas, so it would have to change. Open question 8.

Already disclosed, not re-reported: service_role may execute the public RPCs (open question 2), unlisted personas tested as refused with any error (open question 5).

### Round 2, an independent Claude reviewer, Thu 12 Nov 2026

Reviewed: an independent review plus the `/security-review` cross-check of `git diff origin/main...HEAD`, `1e871dc..711ec71` (6 commits, after `git fetch`). No new finding, so no red test and no fix in this round: nothing in code, tests or docs changed except this record. This is the last round allowed (at most two, S0-163).

Cross-check of the round-1 findings, as the reviewer ran them (outputs quoted from the reviewer's runs):

- **F1, the fix holds.** `tests.no_write_privilege` uses `has_table_privilege(..., 'insert, update, delete, truncate')` and `has_any_column_privilege(..., 'insert, update')` for anon, authenticated and service_role, which count rights through PUBLIC and through role membership; `rls-gen.ts` writes one such check per table under `deny_writes`, in all 15 generated files. A new plant the fixer had not tried, a grant to PUBLIC on a later column plus an update policy (`grant update (badge) on public.profiles to public; create policy b10_r2 on public.profiles for update to authenticated using (true);`, in the file's transaction), turns `rls/public.profiles.test.sql` red: `1..128`, `not ok 80 - anon, authenticated and service_role hold no write privilege on public.profiles, truncate and column grants included (02 DM-1)`, `# Looks like you failed 1 test of 128`; the older update checks, which touch the first column only, still passed. Without the plant: `1..128` and no `not ok`.
- **F2, the fix holds.** `canaryReadFindings` needs a `# Failed test N: "<U-*|MOD|ADM> reads nothing of <selector> of private.canary` line; the real `supabase test db` output of pass 1 prints them at the start of a line, so the `^…/m` regex matches (Windows line endings included), and an exit code of 0 is already refused by `canaryFindings`. A broken harness could pass only through an error that hits `private.canary` alone; an error that hits every table also fails the other files.
- **F3, the refutation is agreed.** A guard on each check (`v_all > 0`) is wrong while personas without a role read `public.user_roles` own_rows on 0 rows. `07-matrix-helpers.test.sql` is still red, as disclosed: `1..9`, `not ok 1 - check_select fails an allowed read that matches no fixture row (F3) should fail`, tests 2 to 9 ok, `# Looks like you failed 1 test of 9`. So `pnpm db:test` stays red until the student answers open question 7 (the reviewer's suggestion is option (a) there, not tried).
- **F4, still open** (open question 8); the reviewer agrees that the change needs the student's approval. (Decided and fixed afterwards: decision 8, "Student decisions applied".)

Also covered, nothing found: `07-matrix-helpers.test.sql` undoes its plants with `rollback to savepoint` before asserting, its `plan(9)` is right (`check_test` with a description counts as 2) and nothing persists (schema `tests` 0, `b10%` policies 0, `has_any_column_privilege('authenticated','public.profiles','update')` is `f` after the runs); `canary-wrong-policy.sql` stays outside `supabase/migrations` and `main` drops the table in a `finally`; the new SQL lives only under `supabase/tests` and `supabase/canary`, and config-check's guard on schema `tests` still applies. Not reported: TRIGGER and REFERENCES rights are not write privileges under 02 DM-1, and the reviewer found no way to write through them.

Re-run by the fixer on `711ec71` (`vitest run security/canary.test.ts security/rls-gen.test.ts` in `tools/`):

```text
 Test Files  2 passed (2)
      Tests  35 passed (35)
```

### Pass 2, /code-review high and security lens, Thu 12 Nov 2026

Reviewed: `/code-review high` with a security lens on `git diff origin/main...HEAD`, which includes the post-round-2 commits `cc0527c`, `5c035d4` and `d8c32ad` (the student's decisions 1 to 8) that no reviewer had seen. Each candidate finding was handed to an adversarial verifier that tried to refute it against the code and the local database (BEGIN..ROLLBACK, no residue); 14 candidates were confirmed (several the same defect, grouped below as F1 to F10) and 1 was refuted. Red tests: `fe78353` (`test(security): the B10 pass 2 review tests, red`). Fix: `7543118` (`fix(security): B10 pass 2, service_role defaults and harness gaps`). The fix changes code that is not a test, a comment or a doc (the B10 migration, `helpers.sql`, `rls-gen.ts`, `matrix.ts`, `matrix-coverage.ts`, `rpc-coverage.ts`, `package.json`). S0-163 allows at most two review rounds and both were used, so no further round is run here; the student decides whether this pass needs one more independent look.

**F1, high: service_role kept a default EXECUTE on every new public function.** Proof (verifier, local db): `pg_default_acl` held `postgres|public|f|{postgres=X/postgres,service_role=X/postgres}`; a planted `public.zz_new_rpc()` with the 03 §1.1 recipe got `{postgres=X,service_role=X,authenticated=X}` and ran under `set local role service_role`; with EXECUTE granted back, `tests.call_as('svc', <admin_grant_role call>)` returned `PT403:forbidden`, which an `others: forbidden` row would accept. Red (`fe78353`): `00-baseline.test.sql` `# Failed test 18: "service_role cannot execute a new public function by default (B10)"`; `rls-gen.test.ts` "adds a catalog check over every argument list of the name, so a forbidden code cannot hide a grant" failed. Fix: the B10 migration (not yet merged, so amended) adds `alter default privileges for role postgres in schema public, private revoke execute on functions from service_role;` (svc is left as it is: service_role keeps `svc.*`, 03 §1.1); each generated RPC file of a `public` row that does not allow svc checks that service_role holds no EXECUTE on any argument list of the name (`pg_proc` by name, `has_function_privilege(..., p.oid, ...)`); the DM-3 probe of `00-baseline` covers service_role on a new public and private function; 02 §13.2 is amended (dated line). After `db:reset`, `pg_default_acl` holds `postgres|public|f|{postgres=X/postgres}`. Planted after the fix (grant back on `admin_grant_role` and a new public function, one transaction, the generated file run inside it): `new public fn, service_role execute: false`, `not ok 16 - svc is refused admin_grant_role with 42501`, `not ok 18 - service_role holds no EXECUTE on public.admin_grant_role (03 §1.1: service_role executes svc.* only)`, `# Looks like you failed 2 tests of 18`; afterwards pgtap 0, the grant `f`, the function 0.

**F2, medium: `tests.selector_has_rows` guards a selector, not each persona.** Proof (verifier): `rls/public.user_roles.test.sql` printed `ok 5 - U-DRV reads own_rows of public.user_roles (reads 0 of 0)` and the same for 12 of the 14 allowed personas; a planted policy `using (user_id = (select auth.uid()) and role in ('moderator','admin'))` left the file green. 08 §7.2's amendment ("no read passes on 0 of 0") claimed more than the code does. Red: `08-matrix-pass2.test.sql` `ERROR: function tests.persona_has_rows(unknown, text, boolean, unknown) does not exist`; the three F2 tests of `rls-gen.test.ts` failed. Fix (Claude's choice under decision 7, decisions-log B10 (10), to be confirmed): decision 7's selector guard stays; the generator adds `tests.persona_has_rows` before each allowed persona's read check, so that persona's own predicate matches a fixture row; a selector's `empty` list in `rls-matrix.yaml` names the personas that legitimately own none, and for them the check proves they own none. The strictest form that keeps members out of staff: only `user_roles.own_rows` needs a list (the 12 members who are not staff, since a role row would make them staff); every other allowed persona of every other selector owns a fixture row today (profiles, profile_private, faculties, app_settings), so no fixture row had to be added. The exact guarantee, now in the helper comment and the corrected 08 §7.2 amendment: an allowed read passes on "0 of 0" only for a persona named under `empty`, and that is asserted. What it still cannot catch, stated: a policy regression that hides a member's own `user_roles` rows while that member has none (the verifier's planted policy) needs a non-staff member with a role row, which is a contradiction; the staff branch stays checked by MOD and ADM (1 of 1 each). After the fix the file prints `ok 5 - U-DRV owns no fixture row of own_rows of public.user_roles, as the matrix states under empty (pass 2) (matches 0 rows)` before `ok 6 - U-DRV reads own_rows of public.user_roles (reads 0 of 0)`. `08-matrix-pass2.test.sql` tests the helper both ways, a planted role row for U-DRV included (8 of 8).

**F3, medium: private (and wallet) functions were checked one way only.** Proof (verifier): a planted `private.rls_is_member_of(uuid)` granted to authenticated gave `privateFunctions 33 findings: []`; the database has 32 private functions, the matrix listed 13 (19 unlisted, not 22 as first counted); `wallet` has none today. Red: matrix-coverage "fails on a private or wallet function the RPC matrix does not list" and "reads the private and wallet schemas for helpers". Fix: `coverageFindings` also fails on a catalog function of `private` or `wallet` (the catalog now reads both) that no `private` list names; the 19 helpers get `owner_only` rows. Their real grants are the owner only (`proacl {postgres=X/postgres}`, from B03a's default revoke, no explicit grant in B03), which is their design: the CHECK helpers (02 §1.4), the triggers and the transition check (02 §13.2), the settings validation (02 §6.11.8, 06), the audit log (02 §6.13.5, 03 §1.7) and the internal helpers (02 §5.1), so no grant changes. Planted after the fix (same transaction as the catalog read): `F3 ["function private.rls_is_member_of(uuid) is in the database but not in security/rpc-matrix.yaml"]`, `residue 0`.

**F4, medium: coverage by name let an overload through.** Proof (verifier): a planted `public.admin_grant_role(uuid, public.staff_role)` granted to authenticated left the catalog's name set unchanged and `rpc-coverage` green. Red: the 3 `overloadFindings` tests (not yet exported) and the 2 F4 tests of `matrix-coverage.test.ts`. Fix: the catalog lists each public/svc function once per oid with `pg_get_function_identity_arguments`, and `matrix-coverage` fails on a name with more than one argument list; `rpc-coverage` reads each `create`/`drop function` argument list (types only, names, modes and defaults set aside) across all the migrations and fails on a second one. Planted after the fix: `F4 ["function public.admin_grant_role has 2 argument lists in the database ((p_user_id uuid, p_role staff_role, p_reason text), (p_target uuid, p_role staff_role)): the matrix row and its generated test cover one, so drop the overload or rename it"]`.

**F5, medium: a schema-qualified RPC key.** Proof (verifier): `generate()` with an `svc.outbox_claim` row wrote `-- covers: public.svc.outbox_claim`, and `rpc-coverage` then refused `svc.outbox_claim`. Red: "covers <schema>.<name> in a file named after it, which rpc-coverage accepts". Fix: the covers line uses the same `qualified()` rule as matrix-coverage (moved to `matrix.ts`); a qualified key's file is `rpc/<schema>.<name>.test.sql` (public files keep their names).

**F6, medium: `pnpm verify` did not run the canary.** Proof (verifier): `verify has canary: false`, while `ci-ok` needs the `canary` job. Red: gate-wiring "pnpm verify runs the canary after the main pgTAP run, as the canary job does". Fix: `node tools/security/canary.ts` after `node security/matrix-coverage.ts` in `verify`.

**F7, low: `others` and `deny` codes were not validated.** Proof (verifier): `others: "it's"` broke the SQL; `forbidden|.*` produced `'^PT[0-9]{3}:forbidden|.*$'`, which matches `ok`. Red: the 3 F7 tests (`loadErrorCodes is not a function`, and both refusals). Fix: `validateRpc` accepts only a code of design 03 §1.3's table (read from the doc by `parseErrorCodes`) or an SQLSTATE, and an RPC key `<function>` or `<schema>.<function>`; the generator still escapes the code for the regex and quotes it and each description with `literal()`.

**F8, low: the fixed `$p$` tag and the `format('%s')` rule.** Proof (verifier): a predicate `note like '%$p$%'` gave `ERROR: unterminated quoted string`. Red: "quotes a predicate that holds $p$" and "refuses a predicate that holds a semicolon". Fix: the guard's predicates go through `literal()`, and `validateRls` refuses a predicate that holds `;`. The `%s` exception is recorded in decisions-log B10 (12): the pgTAP helpers under `supabase/tests` must run the matrix's predicate text (a `WHERE` predicate cannot go through `%I` or `%L`); CLAUDE.md's rule governs the app's SQL; the exception is test-only, the text comes only from `rls-matrix.yaml` through the generator, and the table goes through `::regclass`.

**F9, low: the labeler paths were not asserted.** Proof: a planted copy of `.github/labeler.yml` without `security/*.ts` and `tools/security/**` (restored at once, `git diff` empty) made the new `it.each` fail 7 of 7 (`× labels security/rls-gen.ts security-critical (.github/labeler.yml)` … `× labels tools/security/db.ts …`, `Tests  7 failed | 12 passed | 38 skipped (57)`). The test is green on the real file, so it is the regression guard the finding asked for; no other change.

**F10, low: a fourth copy of the psql launcher.** No launcher is importable: `tools/checks/advisors.ts` builds its `docker exec … psql` call inline and exports neither it nor its container constant; `tools/keycloak/auth-gucs.ts` exports only `DB_CONTAINER` and runs as `supabase_admin` with other flags. Left as it is, so no file outside this step changes; follow-up for a later step: one shared `tools/checks/lib/db.ts` launcher (user and flags as parameters) for advisors, auth-gucs, the hooks integration test and `tools/security/db.ts`.

Refuted, one line: the candidate that the DM-3 probe of `00-baseline` "pins" the leak and that no regression test could turn red was refuted, since the probe follows 02 §13.2's text and the generated svc cell (`42501`) already turned each existing RPC's test red; the probe is extended to service_role anyway, as part of F1's fix, because F1 changes that design line.

Tests changed after they were written (each tightened or adjusted to a format the finding changes, none weakened): `rls-gen.test.ts` "checks that each selector matches a fixture row …" now expects `literal()` quoting instead of `$p$` (F8); its two read-check counts ("own row", "another member's row") filter on `tests.check_select(` first, since the guards now hold the same quoted predicate (F8), still 14 each and still exact; `matrix-coverage.test.ts`'s agreeing catalog no longer holds an unlisted `private.is_clean_text`, and its "needs no private section" case has a database with no private helper, since an unlisted helper is now a finding (F3).

Green on `7543118` (the local database reset with the fixed migration, auth GUCs restored):

```text
$ supabase db reset            (… Applying migration 20261112100000_b10_revoke_service_role_admin.sql …)
auth-gucs: set the local allow-lists and restarted GoTrue
config-check: OK (5 migration and seed files; the local database: 17 schemas, …; no schema tests, no test extension)
$ pnpm db:test
/dev/cousj-wt-b10/supabase/tests/database/00-baseline.test.sql ............... ok
/dev/cousj-wt-b10/supabase/tests/database/08-matrix-pass2.test.sql ........... ok
/dev/cousj-wt-b10/supabase/tests/rls/public.user_roles.test.sql .............. ok
/dev/cousj-wt-b10/supabase/tests/rpc/admin_grant_role.test.sql ............... ok
Files=26, Tests=1504,  4 wallclock secs
Result: PASS
$ node tools/security/canary.ts
/dev/cousj-wt-b10/supabase/tests/rls/private.canary.test.sql               (Wstat: 0 Tests: 69 Failed: 16)
Files=26, Tests=1504
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
config-check: OK (5 migration and seed files; the local database: 25 schemas, …; no schema tests, no test extension)
matrix-coverage: OK (9 tables, 8 column restrictions, 3 public/svc functions)
rpc-coverage: OK
rls:gen --check: OK (15 generated files up to date)
$ (tools) vitest run security/ checks/ ci/
 Test Files  33 passed (33)
      Tests  597 passed (597)
$ (tools) pnpm test   (vitest run --coverage, the thresholds included)
 Test Files  44 passed (44)
      Tests  719 passed (719)
$ pnpm lint                    eslint . --max-warnings 0: no problem
$ pnpm typecheck               tsc -b and the two app projects: no error
$ pnpm format:check            All matched files use Prettier code style!
$ pnpm docs:check              docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ node tools/checks/sql-conventions.ts   sql-conventions: OK (5 migrations)
```

`pnpm verify` was not run in this pass (pass 3). The local database is left reset with the fixed migration and the auth GUCs restored.

### Pass 2 cross-check, an independent Claude reviewer, Thu 12 Nov 2026

Reviewed: the pass-2 fix on the rebased branch (head `5131ae9`), read-only, by an independent Claude reviewer (8
agents). Each candidate was handed to a verifier that tried to refute it. 6 candidates were confirmed and none was
refuted. Two pairs of them were the same defect, which leaves 4 findings, X1 to X4. This cross-check and its fix
used no database and no Docker, because a `pnpm verify` run owned them. Red tests: `4aa70e2`
(`test(security): the B10 pass 2 cross-check tests, red`). Fix: `e737bde`
(`fix(security): B10 pass 2 cross-check, pins and matrix guards`). The fix changes code (`tools/security/matrix.ts`,
`tools/security/rls-gen.ts`, `tools/checks/rpc-coverage.ts`). No generated pgTAP file changes
(`rls:gen --check: OK (15 generated files up to date)`).

Note on the SHAs: the pass-2 SHAs above (`fe78353` red, `7543118` fix) and the green output "Green on `7543118`"
were recorded before the rebase on `main`. After the rebase the same commits are `3fb7a9b` (red) and `4ca58bc`
(fix). The final `pnpm verify` of pass 3 replaces those SHAs and that green output.

**X1, high: `rls:gen` was missing from PINNED in `tools/ci/gate-wiring.test.ts`.** Proof: `main`'s #83 added the
test "pins every package script that a workflow runs". B10's db job in `pr-checks.yml` runs `pnpm rls:gen --check`,
so on the rebased head `npx vitest run ci/gate-wiring.test.ts` gave `Tests  1 failed | 95 passed (96)`. The other
commands that B10 added to the workflow and to `verify` (`node tools/checks/rpc-coverage.ts`,
`node security/config-check.ts [--db]`, `node security/matrix-coverage.ts`, `node tools/security/canary.ts`) run
through `node`, not as package scripts, so the test does not ask for them. The verifier corrected the security half
of the claim: line 776 already asserted the `rls:gen` body, so the real defect was the red suite. Red, from the
existing test (no new test was written):

```text
 FAIL  ci/gate-wiring.test.ts > the B02c licence check and coverage floor > pins every package script that a workflow runs, directly or through another script
AssertionError: expected [ 'package.json rls:gen' ] to deeply equal []
 ❯ ci/gate-wiring.test.ts:444:21
```

Fix: `['package.json', 'rls:gen', 'node security/rls-gen.ts']` is added to PINNED, so the list's own `it.each` pins
its body too.

**X2, low: an `empty` list could name every persona its selector allows.** Proof (verifier, the real `validateRls`):
`{select: {own_rows: [U-DRV, MOD]}, empty: {own_rows: [U-DRV, MOD]}}` returned `FINDINGS []`. `selector_has_rows`
counts the predicates of every persona, denied ones included, and `check_select` passes an allowed "0 of 0". So a
policy that wrongly blocked every allowed persona would stay green. The gap was latent: today's `user_roles.own_rows`
leaves MOD and ADM out of `empty`. Red: "refuses an empty list that names every persona the selector allows",
`expected [] to deeply equal [ Array(1) ]`. Fix: `validateRls` refuses that list with `every persona
select.<selector> allows is under empty, so its allowed reads are all "0 of 0"; at least one must own a fixture
row`. A selector that allows no one is unaffected, and a test covers that case.

**X3, low: an RPC row's `call` was not checked.** Proof (verifier, the real `validateRpc` and `generate`): three
calls got `findings []`, and each one still produced an "ADM may call admin_grant_role" line: `public.admin_grant_role(…)
where false`, `1; select public.admin_grant_role(…)` and `public.other_fn()`. A `$$` in `call` would also close the
fixed `$$` quote early. Red, `expected [] to deeply equal …` in two tests: "refuses a call that skips the body,
names another function or does not start with the name" and "refuses a semicolon or a $$ in the call". A third,
"never writes a call that holds $$ into a dollar quote", gave `expected [Function] to throw an error`.

Fix:

- `isCallOf` in `matrix.ts` accepts a call only in the form `<name>(` or `<schema>.<name>(`, then its arguments up to
  the closing parenthesis, with nothing after; quoted text is skipped.
- `validateRpc` refuses any other call, and any call that holds `;` or `$$`.
- `rls-gen.ts` throws on a `$$`.

The call keeps its `$$` quote and does not go through `literal()`. With `$$` refused, the quote cannot be closed
early. Switching to `literal()` would also rewrite the expected output of six existing RPC-file assertions, and
CLAUDE.md asks the student before a test is changed after it was written. That choice is left to the student.

**X4, low: the overload scan compared raw type text.** Proof (verifier, the real `overloadFindings`):
`create function public.f(p_a uuid, out p_b int)` followed by `drop function public.f(uuid); create function
public.f(p_a uuid)` reported `((uuid), (uuid,p_b int))`, and `integer` followed by `int` reported `((int),
(integer))`. Postgres accepts both sequences, but the check refused them. It fails closed, so there was no bypass.
Red: 19 cases of the new describe "argument lists compare as Postgres identities", for example:

```text
 FAIL  checks/rpc-coverage.test.ts > … > leaves OUT arguments out of the identity, so a drop by the IN types forgets the function
+   "public.f is defined with 2 argument lists across the migrations ((uuid), (uuid,p_b int)): …",
 FAIL  checks/rpc-coverage.test.ts > … > reads integer and int as one type
+   "public.f is defined with 2 argument lists across the migrations ((int), (integer)): …",
 FAIL  checks/rpc-coverage.test.ts > … > reads an argument named like the first word of a type as a name
+   "public.f is defined with 2 argument lists across the migrations ((time timestamptz,double int), (timestamp with time zone,integer)): …",
```

Fix: `argumentType` does five things:

- It drops OUT arguments.
- It drops type modifiers (`varchar(20)`, `numeric(10, 2)`).
- It drops the `public.` and `pg_catalog.` prefixes and keeps `[]`.
- It maps each alias to its canonical name: int, int4 → integer; int2 → smallint; int8 → bigint; bool → boolean;
  float8 → double precision; float4 → real; decimal → numeric; varchar, char varying → character varying; char,
  bpchar → character; timestamptz, timestamp → timestamp with, without time zone; timetz, time → time with, without
  time zone; varbit → bit varying; every interval form → interval.
- A first word that can start a type (`time`, `double`, …) is read as the argument's name, unless the next word
  continues the type (`precision`, `varying`, `with`, …).

Bare `float` is not mapped. It is `real` or `double precision` depending on its precision, so mapping it could hide
a true overload. RETURNS TABLE columns were never read as arguments, and the new test "ignores the columns of
returns table" pins that (it was green before the fix). Distinct types still differ: `timestamptz` against
`timestamp` is reported as `((timestamp with time zone), (timestamp without time zone))`.

Refuted, one line each: none. The cross-check refuted no candidate. Its one correction, that X1's security half was
overstated, is recorded under X1.

Tests changed after they were written: none. The only change to a test file in the fix is X1's new PINNED entry,
which adds a pin and removes none.

Green on `e737bde` (tools and static checks only; no database):

```text
$ (tools) npx vitest run security/rls-gen.test.ts checks/rpc-coverage.test.ts ci/gate-wiring.test.ts
 Test Files  3 passed (3)
      Tests  172 passed (172)
$ (tools) npx vitest run
 Test Files  44 passed (44)
      Tests  788 passed (788)
$ (tools) pnpm test   (vitest run --coverage, the thresholds included)
 Test Files  44 passed (44)
      Tests  788 passed (788)
Statements   : 96.57% ( 2000/2071 )
Branches     : 92.26% ( 1276/1383 )
Functions    : 92.56% ( 386/417 )
Lines        : 96.86% ( 1794/1852 )
$ pnpm lint                    eslint . --max-warnings 0: no problem
$ pnpm typecheck               tsc -b and the two app projects: no error
$ pnpm format:check            All matched files use Prettier code style!
$ pnpm docs:check              docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ node tools/checks/sql-conventions.ts   sql-conventions: OK (5 migrations)
$ node security/rls-gen.ts --check       rls:gen --check: OK (15 generated files up to date)
$ node tools/checks/rpc-coverage.ts      rpc-coverage: OK
$ node security/config-check.ts          config-check: OK (5 migration and seed files; no schema tests, no test extension)
```

This cross-check did not run `pnpm verify`, `pnpm db:test` or the canary; they belong to pass 3.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#84)
- [x] A2 Only files this step needs; no drive-by refactor (`tools/tsconfig.json` gains `rootDir` and the `security/*.ts` launchers, so they are type-checked and linted; `.github/labeler.yml` labels the new scripts security-critical)
- [x] A3 No new dependency (basejump's helpers written in SQL; `yaml` was already a tools dependency)
- [x] A4 Design followed; deviations recorded in `docs/decisions-log.md` (B10): own helpers instead of the basejump package, the matrix format's `rows` and `call`, `private.canary` from the fixtures, the code in `tools/security/` behind the `security/*.ts` launchers. 08 §7.2, §7.3 and 09 §4.3 amended (dated lines; decision 1)

### B. Tests

- [x] B1 Unit tests: `tools/security/{rls-gen,matrix-coverage,config-check,canary,personas}.test.ts`, `tools/checks/rpc-coverage.test.ts`, the B10 block of `tools/ci/gate-wiring.test.ts`
- [x] B2 pgTAP: the 15 generated files; matrix rows and generated tests in sync (`rls:gen --check`); B09's hand-written files kept and green (below)
- [x] B3 N/A: no RPC added
- [x] B4 N/A: no user-visible flow
- [x] B5 Negative tests: every persona × insert, update, delete (42501), the restricted columns, the denied reads, the denied RPC calls with their exact code, the canary, the planted table, the planted schema
- [x] B6 N/A: no golden data

B09's hand-written tests are kept, all of them, and still pass (`04-identity-roles` 166, `05-hook-before-user-created` 32, `06-hook-custom-access-token` 57). Replacing them would delete checks the generated files do not make: constraints, keys, indexes and exact policy names; `has_role` for a suspended or not-onboarded admin; `in_ride_context` and `assert_recent_sso` edge cases; every `rules` row (self, reason, unknown or inactive target, role already held, last admin, role not held), the audit rows, `bootstrap_admin`, `subject_hash` and the cascade. The generated files now also make 04's matrix checks (RLS on, no policy, column grants, no client write, own rows only, private helper rights, PT-BFLA-01, MOD forbidden, anon 42501, stale step-up), so those checks run twice; both sets stay (decision 4).

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head commit is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43155247811 on 365e142 (success)
- [x] C3 No test deleted, skipped or weakened (the red-commit fix above keeps both assertions exact; the pass 2 test changes are listed in its section, each tightened or reformatted)

### D. Compatibility

- [x] D1–D4 N/A: no screen
- [x] D5 Backend: one forward-only migration, `20261112100000_b10_revoke_service_role_admin.sql` (EXECUTE revoked from service_role on three public RPCs, decision 2, and its default EXECUTE on new functions in public and private, pass 2 F1); no API change for the app or the console (anon and authenticated keep their rights)

### E. Accessibility

- [x] X1–X4 N/A: no screen

### F. Security and privacy

- [x] F1 `pnpm security:all`: N/A, the command does not exist until B50 (audit §3.10); run on Thu 12 Nov 2026 it answered `Command "security:all" not found`
- [x] F2 08 §23.1 checklist (below)
- [x] F3 08 §23 P1.4 (this step's share): `rls-matrix.yaml` + generator, the canary's failing run and the main run (above, local runs per S0-163), the coverage checks; Splinter and the inventory check stay with B11
- [x] F4 Security-critical: round 2 and `/security-review` with the independent cross-check done (no new finding); F3 and F4 then fixed under decisions 7 and 8; `/code-review high` with a security lens then reviewed those commits too (10 findings fixed, Pass 2 below)

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → N/A: no table or column; the B10 migration only revokes EXECUTE (`private.canary` exists only inside a test transaction, or in the canary run)
- [x] New function → N/A: no new function in a migration (the B10 migration revokes EXECUTE only, proven by the generated `rpc/` files); the `tests` helpers, `tests.selector_has_rows` and `tests.persona_has_rows` included, exist only inside a test transaction
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate in code or fixtures (the personas of `personas.json`, `.test` domains, the fake tenant)
- [x] Logs checked: the scripts print table, column and function names only
- [x] Dossier section and the 08 §2 matrix evidence path: N/A here, SD chapter 5 is B51's; `rcm.yaml` S-19 updated

### G. Docs

- [x] G1 Docs: `supabase/tests/README.md`, `docs:gen` run, `docs:check` OK
- [x] G2 `rcm.yaml` (S-19), `docs/steps-status.yaml` (B10 in-progress), CHANGELOG "Unreleased"
- [x] G3 N/A: no visible string

### H. Evidence

- [x] H1 N/A: backend
- [x] H2 Every output above is pasted from a real run

## Open questions for the student

All eight are decided (the student delegated the technical-only choices to Claude, Thu 12 Nov 2026; `docs/decisions-log.md`, B10 (1) to (8); applied in `cc0527c` and `5c035d4`, "Student decisions applied" above).

1. The helpers: our own SQL under basejump's names (chosen, no dependency), or the basejump package itself (an ADR, a licence line and a cost row)? Either way, may 08 §7.3 and 09 §4.3 say so, and may 08 §7.2 show the `rows` predicates and the `call` of each RPC? Decided: our own SQL under basejump's names, no new dependency; 08 §7.2 (with the `rows`, `call` and `others` format), 08 §7.3 and 09 §4.3 carry dated amendment lines.
2. service_role may execute `get_public_config()`, `admin_grant_role()` and `admin_revoke_role()` (the admin RPCs then answer `forbidden`), because B03a's function default revoke and each RPC's `revoke` omit it. Revoke it in a migration (the matrix would then deny svc), or keep it? The matrix allows svc on `get_public_config` until you decide. Decided: revoked on all three by `20261112100000_b10_revoke_service_role_admin.sql`; the matrix denies svc with `42501`. `get_public_config` too, since no Edge Function needs it (03 §1.1: the service key calls `svc`; 08 §7.1: svc "only for `svc.*` tests"; 01 §21: "anon + authenticated").
3. The cells Claude drafted from 02 §12.2: `app_settings` (public and member rows for members, staff rows for no one; `updated_by`, `reason` not granted); `private.audit_log`, `private.job_runs`, `private.canary` (no reader); `profiles.created_at`, `updated_at` not granted; anon and svc read no table. Decided: accepted as derived from 02 §12.2.
4. B10's card says B09's hand-written tests are "replaced". They are kept whole (above). Remove from `04-identity-roles.test.sql` the checks the generated files now make, or keep both? Decided: keep both; no test is removed.
5. A persona an RPC row does not list is tested as refused (any error). Should each row name a default code for the unlisted personas instead? Decided: yes. Every RPC row names `others`; `rls:gen` refuses a row without it, and the generated tests assert that exact code.
6. The `rules` rows of `rpc-matrix.yaml` stay hand-written (they need a set-up each). Should a later step extend the matrix format to generate them? Decided: they stay hand-written; no generator for them.
7. Review F3: an allowed read check passes on "0 of 0". The reviewer's fix (fail on 0 of 0) turns `public.user_roles` own_rows red for the 12 personas with no role row. Which do you want: (a) keep `check_select` as it is and generate one check per selector that its predicate matches a fixture row for at least one persona (then `07-matrix-helpers.test.sql` test 1 is rewritten to that), (b) the strict check, with the `user_roles` own_rows cell or its fixtures changed, or (c) something else? Until you decide, test 1 of `07` stays red. Decided: (a). `tests.selector_has_rows`, one generated check per selector; `07` test 1 is rewritten to test it (disclosed above), and `07` is green (11 of 11).
8. Review F4: may `rls-gen.test.ts`'s structure-file assertion change to include `wallet`, so that `00-structure` checks `public, private, svc, wallet` as 08 §7.5 says (vacuous until X6)? Decided: yes; the assertion is changed (disclosed above), and `00-structure` checks the four schemas.

## Notes for the reviewer

- Staging-style database, the honest gap: the proof is the local Supabase CLI database right after `supabase db reset` (the migrations only, as a deploy applies them), plus the static scan of every migration and the seed. It is not the staging host's compose stack (`infra/supabase-docker`, B16): `config-check.ts --db` reads the local container only and should be run there once staging exists.
- How the canary stays out of the main run: `private.canary` is created by `personas.sql` inside each test transaction (RLS on, no policy, no grant), so it never exists outside a test and the coverage check skips it (`fixture_only`). The canary script creates it first with the wrong policy and a row, and drops it afterwards.
- pg_prove runs every `.sql` under `supabase/tests`: `helpers.sql` and `personas.sql` are guarded by the psql variable `cousj_fixtures` that only a generated file sets; run alone, each asserts that nothing of it persists.
- The persona account ids are the Keycloak `sub` values of `personas.json`; `personas.sql` deletes every `auth.users` row first, inside the rolled-back transaction, because the idp suite signs the same personas in on the local database (B09's approach).
- `tools/tsconfig.json` now has `rootDir: ".."` (the declaration cache layout under `node_modules/.cache` changes; nothing reads it).

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ the SHAs this record calls "post-rebase" (`3fb7a9b`, `4ca58bc`) and the cross-check SHAs (`4aa70e2`, `e737bde`) are not in the pull request as merged: a later rebase rewrote them again. The same patches (`git patch-id --stable`) are, in PR #86: the pass-2 red `8aeea0f` and fix `5c5b3df`, and the cross-check red `7eb9091` and fix `1073482`. The red test commit `c808698` and the verified commit `1073482` named above are in the pull request; its squash commit on `main` is `18ea093`.
