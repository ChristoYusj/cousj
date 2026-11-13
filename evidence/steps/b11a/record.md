# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Thu 12 and Fri 13 Nov 2026). Fictitious data only.
-->

## Step

Step: B11a (part a of B11) · Identity, consent, places and settings schema: the member, block and place tables
Issue: #87
Design: 02 §6.1.5, §6.1.7, §6.1.8, §6.1.1 (`home_campus_id`), §6.1.9 (`campus_id`), §6.2.1, §6.2.2, §6.7.1, §5.1, §5.3, §6.14, §11, §12, §14.1; 03 §1.1, §1.2, §8.1 (T-SEC-1..3); 08 §7, P1.4; `docs/design/campuses.json`, `campuses.md`
Security-critical: yes (the card's header; migrations and policies)
Lanes on the pull request: none (no screen)

## Goal and scope

B11 is split in three steps, B11a, B11b and B11c (issue #87; 09 §1.3): this is B11a, so its record is `evidence/steps/b11a/record.md` and its footer `Step: B11a`, as B08a's. Delivered: the tables `attestations`, `consents` (append-only), `legal_documents`, `blocks` (table, RLS, `private.block_set`, `private.is_blocked_between`, `private.rls_block_set` only), `campuses` and `places`, exactly as 02 names their columns, enums, constraints, indexes and policies; the two campus columns B09 left for this step (`faculties.campus_id`, `profiles.home_campus_id`, the latter outside the column grant); the 9 campus reference rows of 02 §14.1 in `supabase/seed.sql` (all active; `location` the reference point of `campuses.json`; `geofence` the OSM outline for CSM, CST, CSH, CIS and CLS, null elsewhere; `aliases` `{CSS}` for CFDSS); rows in `security/rls-matrix.yaml` and `rpc-matrix.yaml` (drafted by Claude, cited per cell), `pnpm rls:gen`, persona fixture rows, `docs/data-inventory.yaml` rows for every new column, and the hand-written `supabase/tests/database/09-member-places.test.sql` (shape, constraints, cascades, append-only, the block helpers, the seed, T-GRANT-1, T-GRANT-3, T-FN-1, T-SEC-1..3).

Left out: B11b (`private.idempotency_keys`, `private.rate_limit_counters`, the 03 §1 helpers, the `app_settings` rows); B11c (`security/inventory-check.ts`, the ERD, `pnpm db:types`, the boot runner); the reference seed of `places` (about 50, 02 §14.1) and `legal_documents` v1 (no researched list or final text exists in the repo yet; open questions below); T-SEC-4 (no client RPC on these tables exists yet: they arrive with `record_consent`, `confirm_age_18`, `block_user` …).

## Brief and concept rows

S-02 and S-03 (RLS and role rows of the new tables; no status change: B11b and B11c are still to come).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(db): ...`), full SHA after the rebase on `main` (Fri 13 Nov 2026, after #89; it was `f18e520` as built): `37ed32a0abd19a5c2820e965fd7649fc0d36f020`

Red output of that commit (`pnpm db:test` after `pnpm db:reset`, no migration or seed yet; trimmed). Every generated file loads the persona fixtures, which now insert into the B11a tables, so each fails at the first missing relation; the hand-written file fails at its first column check:

```text
psql:/dev/cousj-wt-b11/supabase/tests/fixtures/personas.sql:82: ERROR:  relation "public.attestations" does not exist   (x23, one per generated file)
psql:/dev/cousj-wt-b11/supabase/tests/database/09-member-places.test.sql:37: ERROR:  relation "public.attestations" does not exist
LINE 1: select is(pg_temp.columns_of('public.attestations'), array[
/dev/cousj-wt-b11/supabase/tests/database/09-member-places.test.sql        (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
  Parse errors: Bad plan.  You planned 93 tests but ran 0.
/dev/cousj-wt-b11/supabase/tests/rls/public.attestations.test.sql          (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.blocks.test.sql                (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.campuses.test.sql              (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.consents.test.sql              (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.legal_documents.test.sql       (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.places.test.sql                (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
Files=33, Tests=392,  3 wallclock secs ( 0.14 usr  0.07 sys +  0.38 cusr  0.20 csys =  0.79 CPU)
Result: FAIL
```

Baseline before the step (main 18ea093, same stack): `Files=26, Tests=1504`, `Result: PASS`.

Build commit (migration, seed, inventory): `e46dae7` (`feat(db): B11a, the member, block and place tables`), as built. One change to a test after the red commit, recorded here: the T-GRANT-1 sequence check of `09-member-places.test.sql` called `has_sequence_privilege` on every relation before the `relkind = 'S'` filter, so the planner ran it on an index (`ERROR: "refresh_tokens_instance_id_user_id_idx" is not a sequence`); it is now guarded with `case when c.relkind = 'S' then … else false end`. The assertion and its expected value (0) are unchanged.

Green output (after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`, Fri 13 Nov 2026), `pnpm db:test`:

```text
/dev/cousj-wt-b11/supabase/tests/database/09-member-places.test.sql .......... ok
/dev/cousj-wt-b11/supabase/tests/rls/public.attestations.test.sql ............ ok
/dev/cousj-wt-b11/supabase/tests/rls/public.blocks.test.sql .................. ok
/dev/cousj-wt-b11/supabase/tests/rls/public.campuses.test.sql ................ ok
/dev/cousj-wt-b11/supabase/tests/rls/public.consents.test.sql ................ ok
/dev/cousj-wt-b11/supabase/tests/rls/public.legal_documents.test.sql ......... ok
/dev/cousj-wt-b11/supabase/tests/rls/public.places.test.sql .................. ok
/dev/cousj-wt-b11/supabase/tests/rls/public.profiles.test.sql ................ ok
/dev/cousj-wt-b11/supabase/tests/rpc/private-helpers.test.sql ................ ok
Files=33, Tests=2213,  6 wallclock secs ( 0.40 usr  0.09 sys +  0.46 cusr  0.38 csys =  1.33 CPU)
Result: PASS
```

The other checks, on the same database:

```text
rls:gen --check: OK (21 generated files up to date)
matrix-coverage: OK (15 tables, 9 column restrictions, 3 public/svc functions)
config-check: OK (7 migration and seed files; the local database: 21 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
rpc-coverage: OK
sql-conventions: OK (6 migrations)
$ eslint . --max-warnings 0            (exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
db lint: No schema errors found
db:advisors: OK (splinter fccca4b, 28 lints, none blocking)   (no new WARN; the 7 new indexes are INFO unused_index)
@cousj/tools vitest: Test Files 44 passed (44), Tests 788 passed (788)
```

`node tools/security/canary.ts`:

```text
  Failed tests:  2-3, 7-20
Files=33, Tests=2213,  8 wallclock secs ( 0.35 usr  0.10 sys +  0.41 cusr  0.44 csys =  1.30 CPU)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
```

Inventory cross-check (B11c brings `security/inventory-check.ts`; until then a one-off query): the 120 columns of every table in `public`, `private` and `wallet` against the 120 entries of `docs/data-inventory.yaml`: `missing [] extra []`.

Verified commit (the last commit that changes anything but this record and the other docs of pass 4): `206de048b3aedfa140c963ebbe97fa8d0dceb7f7` (it changes the `security/rls-matrix.yaml` header comment). `pnpm verify` on the branch head `8e9e060` after the rebase, Fri 13 Nov 2026, on a fresh local stack with nothing else running:

```
$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && node tools/checks/rpc-coverage.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm rls:gen --check && pnpm db:test && node security/config-check.ts --db && node security/matrix-coverage.ts && node tools/security/canary.ts && pnpm db:lint && pnpm db:advisors && pnpm idp:test
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  71 passed (71)
apps/mobile test: Tests:       331 passed, 331 total
tools test:       Tests  861 passed (861)
check-dist: OK (12 files, no inline script, no forbidden string)
rls:gen --check: OK (21 generated files up to date)
Files=33, Tests=2236,  6 wallclock secs ( 0.35 usr  0.12 sys +  0.51 cusr  0.38 csys =  1.36 CPU)
Result: PASS
config-check: OK (7 migration and seed files; the local database: 21 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
matrix-coverage: OK (15 tables, 9 column restrictions, 3 public/svc functions)
Files=33, Tests=2236,  6 wallclock secs ( 0.36 usr  0.12 sys +  0.47 cusr  0.43 csys =  1.38 CPU)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 23 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1, the independent Claude reviewer (Thu 12 Nov 2026): 4 findings confirmed and fixed or recorded, 2 refuted (below)
- [x] Pass 2 review, `/code-review high` (Fri 13 Nov 2026, on the fixed diff): 2 findings confirmed and fixed, 5 refuted (below); red `d3ed5df`, fix `8a1000c`
- [x] Pass 2 review, round 2, an independent Claude reviewer (Thu 12 Nov 2026): 5 findings confirmed, fixed or recorded, 2 refuted (below); red `9647edb`, fix `8e9141d`
- [x] Pass 2 `/security-review` with the independent cross-check: required (security-critical); round 2 was briefed as that review, with the cross-check of every round-1 security finding (R2-1 to R2-5 below)
- [x] Pass 3 verify: `pnpm verify` green after the rebase (above)
- [x] Pass 4 document and evidence: CHANGELOG, AI-USAGE, decisions log (4 rows), `docs/steps-status.yaml` (the B11 split, B11a in progress), `docs/rcm.yaml` (O-13 in progress), `docs/steps.md` regenerated
- Review record: round 1, the `/code-review high` pass and round 2 below

## Round 1, an independent Claude reviewer, Thu 12 Nov 2026

Four findings confirmed, two refuted. Each was proven before any change. The fix commits are
`174f077d3f3260d38139e2d29062af977f68d3a6` (`test(db): the B11a round-1 guards, scheduled texts and campus source`)
and the docs commit after it that moves this record. Database proofs ran in one `BEGIN … ROLLBACK` transaction
on the local stack after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`; afterwards `public.legal_documents`
had 0 rows, the `legal_documents_select` qual was again `((published_at IS NOT NULL) AND (published_at <= now()))`,
`pgtap` was not installed, and the temporary files in the container were removed.

### R1-1 (medium): the record and the footer used the parent id B11

- Finding: the record was `evidence/steps/b11/record.md` and the footers `Step: B11`, while `docs/steps-status.yaml`
  makes B11a a step id of its own (the split `B11: [B11a, B11b, B11c]`, the `B11a` status row) and the migration is
  `…_b11a_member_tables.sql`. 09 §1.3 and §2.4 and the B08a precedent (`evidence/steps/b08a/record.md`, `Step: B08a`)
  give `evidence/steps/b11a/record.md` and `Step: B11a`.
- Proof: `git log origin/main..HEAD` showed `Step: B11` on f18e520, e46dae7 and 47ae3fe; `git grep 'Step: B08a'` and
  the b08a folder on `main`; `tools/checks/commit-msg.ts` accepts `B\d{2,3}[a-z]?`.
- Red: not a test (a record path and a footer); the proof above is the red.
- Fix: the record moved to `evidence/steps/b11a/record.md` (`git mv`), the 4 B11a rows of `docs/decisions-log.md`
  point to it, and every commit from round 1 on carries `Step: B11a`. The three earlier footers are not reworded
  (that rewrites history): open question 5.
- Green: `docs:check` below; `git grep 'steps/b11/'` finds it only in this section.

### R1-2 (medium, process): a test changed after red was disclosed but not put to the student

- Finding: the T-GRANT-1 sequence guard of `09-member-places.test.sql` was edited after the red commit;
  CLAUDE.md asks the student when a test has to change after it was written.
- Proof: `git diff f18e520 HEAD -- supabase/tests` shows the one changed line (line 263); the open questions did not
  name it.
- Red: not a test (a process step).
- Fix: open question 4 above, marked "to be confirmed by the student", and a B11a row in `docs/decisions-log.md`.
  It also names the round-1 split of the `legal_documents` selector, which regenerates a test.
- Green: the open question and the decisions-log row are in this commit.

### R1-3 (low): one selector for drafts and scheduled texts

- Finding: `draft_or_scheduled: 'published_at is null or published_at > now()'` gave one F3 guard for both, so the
  draft row alone satisfied it, and the scheduled half of the policy was tested only because the fixture happened to
  hold `fixture_scheduled@v1`.
- Proof and red: with the old generated file, deleting the scheduled fixture row and weakening the policy to
  `using (published_at is not null)` inside the transaction still passed every test:

  ```text
  1..96
  ok 4 - published of public.legal_documents matches a fixture row for at least one persona (F3) (matches 2 rows)
  ok 33 - draft_or_scheduled of public.legal_documents matches a fixture row for at least one persona (F3) (matches 1 rows)
  (0 "not ok" lines)
  ```

- Fix: the selector is split into `draft: 'published_at is null'` and `scheduled: 'published_at > now()'`, both
  `[]`, then `pnpm rls:gen` (`public.legal_documents.test.sql`, 96 → 111 tests).
- Green, with the same plant on the regenerated file (the new guard catches it):

  ```text
  ok 4 - published of public.legal_documents matches a fixture row for at least one persona (F3) (matches 2 rows)
  ok 33 - draft of public.legal_documents matches a fixture row for at least one persona (F3) (matches 1 rows)
  not ok 48 - scheduled of public.legal_documents matches a fixture row for at least one persona (F3) (matches 0 rows)
  # Failed test 48: "scheduled of public.legal_documents matches a fixture row for at least one persona (F3) (matches 0 rows)"
  ```

  and without the plant, `pnpm db:test`: `public.legal_documents.test.sql … ok`, `Files=33, Tests=2228`,
  `Result: PASS`.

### R1-4 (low): the seed checks named campuses.json but compared a hard-coded copy

- Finding: the 09-member-places seed checks compare the database with literal values; nothing ties
  `supabase/seed.sql` to `docs/design/campuses.json`, so an edit of the design file left the suite green.
- Proof: `git grep campuses.json` over `*.ts`, `*.mjs`, `*.js`, `*.json` found only the map-lab tools; pgTAP reads no file.
- Fix: `tools/checks/campus-seed.test.ts` (vitest, in `pnpm test`) parses the campus insert of `seed.sql` and compares
  each row's code, name, short name, aliases, address, reference point, active flag and sort with its
  `campuses.json` entry, and the row order with the file order. The pgTAP literals stay (they tie the database to
  the seed).
- Red, a planted edit of `campuses.json` (CST `lat` 33.8653638 → 33.8653639, CLN `short_name` "CLN Ras Maska" →
  "CLN Koura"), restored from a copy afterwards (`git status` clean):

  ```text
       × CST matches its campuses.json entry 16ms
       × CLN matches its campuses.json entry 2ms
  -   "lat": 33.8653639,
  +   "lat": 33.8653638,
  -   "short_name": "CLN Koura",
  +   "short_name": "CLN Ras Maska",
        Tests  2 failed | 8 passed (10)
  ```

- Green: `checks/campus-seed.test.ts (10 tests)`, `Tests 10 passed (10)`; `@cousj/tools` vitest
  `Test Files 45 passed (45)`, `Tests 798 passed (798)`.

### Refuted candidates

- `legal_documents.created_by` readable by every member: refuted; 02 §6.1.8 grants `select` on all columns, the
  inventory row says `visible_to: [members (published rows), admins]`, and 02 grants the same admin id in
  `pricing_settings`, `holidays` and `trip_series_exceptions`; hiding it would be a design change for the student.
- `private.rls_block_set()` executable by `authenticated` as a blocker oracle: refuted; 02 §5.1 requires the grant
  (policies run as the caller), DM-7 requires both directions, and `private` is not exposed (config.toml schemas,
  08 AZ-1); the loose 02 §5.1 sentence is a wording point for a later design tidy-up.

### Round-1 checks (after the fixes, local stack reset)

```text
pnpm db:test: Files=33, Tests=2228, Result: PASS
rls:gen --check: OK (21 generated files up to date)
matrix-coverage: OK (15 tables, 9 column restrictions, 3 public/svc functions)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
$ eslint . --max-warnings 0            (exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
@cousj/tools vitest: Test Files 45 passed (45), Tests 798 passed (798)
```

`pnpm verify` is run by the orchestrator in pass 3.

## Round 1, `/code-review high`

What ran, said plainly: round 1 of this step (Thu 12 Nov 2026) was a three-angle independent review run by the
orchestrator (the schema against the design, security, and the tests and process); its findings are R1-1 to R1-4
above. The `/code-review high` recipe itself ran later, on Fri 13 Nov 2026, on the fixed diff (after round 2's
fixes). It confirmed 2 findings and refuted 5. Each confirmed finding was proven read-only on the branch before any
change. Red: `d3ed5df5eb25edb14d9d30e54b9108fc78e08744` (`test(docs): NOTICE names the seed's OpenStreetMap data
(ODbL)`); fix: `8a1000ccd3e71a58411cf2d25f759efedd2c66ec` (`fix(docs): NOTICE attributes the seed's OpenStreetMap
data (ODbL)`); the docs commit after it carries this section, CR-2 and the open-question decisions.

### CR-1 (medium): NOTICE did not attribute the OpenStreetMap data of the seed

- Finding: B11a is the first step that ships OSM-derived data (the 5 outlines and the OSM-based reference points
  in `supabase/seed.sql`, which 02 §14.1 loads in every environment, production included), but NOTICE still said
  "Nothing third-party is shipped yet", against its own rule (design 09 §2.1: the step that first ships the
  material adds its entry). The only attribution was a SQL comment.
- Proof: `git diff origin/main...HEAD --stat` did not list NOTICE; NOTICE line 15 held "Nothing third-party is
  shipped yet."; the seed holds OSM ways 1222228730 v1, 286252334 v5, 1222228733 v2, 655199183 v3 and 1444813408 v1;
  no `tools/` check read NOTICE (`grep -rn NOTICE tools --include=*.ts` found none).
- Red: a new describe block in `tools/checks/campus-seed.test.ts` (the seed carries OSM data; NOTICE's
  third-party section names `supabase/seed.sql` with "© OpenStreetMap contributors, ODbL 1.0,
  https://www.openstreetmap.org/copyright" and no longer says nothing is shipped):

  ```text
   ❯ tools/checks/campus-seed.test.ts (12 tests | 1 failed) 39ms
       × lists supabase/seed.sql under ODbL 1.0 in the third-party section 21ms
  AssertionError: expected 'Each entry is added by the step that …' to contain 'supabase/seed.sql'
        Tests  1 failed | 11 passed (12)
  ```

- Fix: NOTICE's third-party section lists the seed's campus outlines and reference points, the five OSM ways, the
  attribution and the licence (ODbL 1.0, not Apache-2.0); "Nothing third-party is shipped yet" is gone; the planned
  map-data entry points to it. DoD G4 below.
- Green: `checks/campus-seed.test.ts`, `Tests 12 passed (12)` (the checks below).

### CR-2 (low): the B11a status note and the matrix comment were stale

- Finding: the `docs/steps-status.yaml` note said "review rounds ... to come" and that the open questions wait for
  the student, though rounds 1 and 2 were recorded; the `security/rls-matrix.yaml` header of the B11a rows cited
  "docs/decisions-log.md, B11", where the rows are B11a's.
- Proof: the note (line 131) against this record's pass log; `git log origin/main..HEAD -- docs/steps-status.yaml`
  shows b9bb68e edited the file after both rounds and left the note; `docs/decisions-log.md` has the cells under
  B11a (line 176) and no B11 row for them.
- Red: not a test (a status note and a comment); the proof above is the red.
- Fix: the note says rounds 1 and 2 are done and recorded, with this pass and the `/security-review` cross-check,
  the open questions decided by Claude (delegated) and pass 3 and the PR to come; the matrix comment cites the B11a
  rows. `docs/steps.md` regenerated.
- Green: `docs:check` below.

### Refuted candidates

- No format CHECK on `attestations.text_version` and `consents.text_version`: refuted; 02 §6.1.5 and §6.1.7 give
  none (02 writes one where it wants it, `legal_documents.version`), and no write path exists in B11a (the RPCs
  that come later check the input, `invalid_input`).
- `private.is_blocked_between` returns false for a null id (fails open): refuted; 03 §1.2's contract is a boolean
  EXISTS, a null result would be skipped the same way in PL/pgSQL, and no designed caller passes a nullable id.
- The campus insert of `seed.sql` has no `on conflict (code)`: refuted by the reviewer.
- `campus-seed.test.ts` skips the geofence column: refuted by the reviewer; the outlines are not in
  `campuses.json`, and their ways are recorded in the seed and the decisions log.
- The `on conflict (kind, version) do nothing` of the persona fixture's `legal_documents` insert is dead: refuted
  by the reviewer.

### `/code-review high` checks (after the fixes; no database used, Fri 13 Nov 2026)

```text
vitest tools/checks: Test Files 22 passed (22), Tests 341 passed (341)   (campus-seed.test.ts: 12 passed)
$ eslint . --max-warnings 0            (exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
```

## Round 2, an independent Claude reviewer, Thu 12 Nov 2026

Five findings confirmed, two refuted. Each was proven before any change. Red: `9647edb82be6a4f2df2af02004523faca3b45775`
(`test(db): the B11a round-2 free-text, block and anon schema checks`); fix: `8e9141d3220560ac0f2757615a5e4690624c162f`
(`fix(db): clean-text checks on campus and place text, block predicate`); the docs commit after it carries this
section. Database work ran on the local stack after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts` (Fri 13
Nov 2026); every proof outside pgTAP ran in one `BEGIN … ROLLBACK` and left nothing (`has_schema_privilege('anon',
'svc', 'usage')` was `f` again after the rollback). The fix changes code that is not a test, a comment or a doc (the
migration's CHECKs); S0-163 allows at most two rounds, so the student decides whether it needs another look.

### R2-1 (low): campuses.name, campuses.address and places.locality had no clean-text CHECK

- Finding: 02 §1.2 asks for `text` + `private.is_clean_text(x, max)` on every free-text column; the migration
  followed the column tables of 02 §6.2.1 and §6.2.2, which list it for `short_name` and `places.name` but not for
  these three. The design contradicts itself; the higher rule (02 §1.2) wins.
- Proof: the reviewer's insert of an empty campus name, a BEL-only address and the locality `'Kaslik' || chr(7)`
  succeeded (`INSERT 0 1`, rolled back); `pg_constraint` listed no CHECK on these columns.
- Red (`pnpm db:test`, `09-member-places.test.sql`, five new `throws_ok`; tests 83–90 fail as knock-ons, because the
  accepted rows join the seed checks):

  ```text
  # Failed test 64: "a campus name is clean text, never empty (02 §1.2)"
  #       caught: no exception
  #       wanted: 23514
  # Failed test 65: "a campus name is at most 120 characters (06 §9.7)"
  # Failed test 66: "a campus address is clean text, no control character (02 §1.2)"
  # Failed test 67: "a campus address is at most 200 characters (06 §9.7)"
  # Failed test 75: "a locality is clean text, no control character (02 §1.2)"
  # Failed test 83: "the 9 campuses of 02 §14.1, in USJ's order"
  #         have: {TSTE,TSTH,TSTG,TSTF,CSM,CFDSS,CST,CSH,CIS,CLN,CLS,CZB,CZB-TAA}
  # Looks like you failed 10 tests of 101
    Failed tests:  64-67, 75, 83-86, 90
  Files=33, Tests=2236
  Result: FAIL
  ```

- Fix: `campuses_name_chk` `is_clean_text(name, 120)` and `campuses_address_chk` `is_clean_text(address, 200)`
  (the lengths of 06 §9.7; its 3-character minimum stays with `admin_upsert_campus`), `places_locality_chk`
  `is_clean_text(locality, 120)` (no length in the design; 120 as `places.name` and `trip_series.home_label`, which
  holds a locality label). The design fix is in the same commit: 02 §6.2.1 and §6.2.2 list the three CHECKs. The 9
  seed rows pass (addresses 14 to 69 characters). The student may pick another locality length (open question 6).
- Green: `09-member-places.test.sql … ok` in the run below.

### R2-2 (medium, process): round 1's `/code-review high` was not in the record

- Finding: the pass log said `/code-review high` was "recorded by the orchestrator", but the record held only the
  independent reviewer's R1-1 to R1-4; TEMPLATE.md and CLAUDE.md step 6 ask for every round-1 finding with its proof.
- Proof: `grep -n -i "code-review" evidence/steps/b11a/record.md` matched only the pass-log line.
- Red: not a test (a record gap); the proof above is the red.
- Fix: the pass log no longer ticks it: one ticked line for the independent reviewer, one open line for
  `/code-review high`, and the section "Round 1, `/code-review high`" above, which says it is not written yet. This
  subagent did not run that review and has no copy of its output, so it cannot write the findings without inventing
  them: the orchestrator fills the section before the PR (not done here).
- Green: `grep -n -i "code-review"` now finds the open pass-log line and the section.

### R2-3 (low): DoD B1 said "no TypeScript changed"

- Finding: round 1 added `tools/checks/campus-seed.test.ts` (10 Vitest tests in `pnpm test`), so B1's N/A reason
  was false.
- Proof: `git diff origin/main...HEAD --stat` lists `tools/checks/campus-seed.test.ts | 89 ++++` (174f077).
- Red: not a test (a record line).
- Fix: B1 is ticked with that test and the red and green runs of R1-4.
- Green: the DoD below.

### R2-4 (low): the block-set comment said a null x "fails closed"

- Finding: the comment on the block helpers (and 02 §5.3) said "an empty array gives true, a null x null (fails
  closed)". With an empty set, `not (null = any ('{}'))` is true, so a null x passes for every member with no block.
- Proof (`docker exec -i supabase_db_cousj psql -U postgres -At`, in a transaction, rolled back): the predicate as
  written does not even compile, because `any ((select …))` reads as a subquery, not an array:

  ```text
  ERROR:  operator does not exist: uuid = uuid[]
  LINE 1: select 'dbl', not (null::uuid = any ((select '{}'::uuid[])))...
  cast_empty|t
  cast_nonempty|
  array_sub|t
  ```

  So a policy copied from 02 §5.3 would fail at `create policy`, and with the `::uuid[]` cast a null x gives true on
  an empty set and null (refused) on a non-empty one.

- Red: two new pgTAP lines pin the real behaviour as the caller (the blocked member: null; a member with no block:
  true). They pass on the old code, since the defect is in the comment and the design text, not in a function; the
  psql output above is the red.
- Fix: the migration comment and 02 §5.3 give the form that compiles,
  `not (x = any ((select private.rls_block_set())::uuid[]))`, and say a branch on a nullable x adds `x is not null`.
  No policy uses the predicate yet (`git grep rls_block_set` finds only the helpers, their grants and the tests).
- Green: tests "with a block, a null x gives null …" and "with no block, a null x passes …" `ok` in the run below.

### R2-5 (low): T-GRANT-1 did not cover schemas, and T-SEC-4 had no owner

- Finding: 02 DM-2 says "no table, view, sequence or schema grant to `anon`", but T-GRANT-1 checked no schema
  privilege, and anon has `usage` on `public` (which `get_public_config()` needs); T-SEC-4, deferred by this record,
  named no step; the CHANGELOG called T-GRANT-1 delivered.
- Proof and red: the new pgTAP check expects `{"public usage"}`; with a planted `grant usage on schema svc to anon`
  inside a transaction, its query returns the extra schema (the old T-GRANT-1 checks stay green with the plant):

  ```text
  BEGIN
  GRANT
  {"public usage","svc usage"}
  ROLLBACK
  f
  ```

- Fix: the T-GRANT-1 schema check (anon's usage and create over `public`, `private`, `svc` and `wallet`, expecting
  `public usage` alone); 02 DM-2 names that one exception; T-SEC-4 is carried to B24, the first step with client
  RPCs on these tables (`confirm_age_18`, `record_consent`, `attest_driver`), by its `docs/steps-status.yaml` note,
  and is met there by each RPC's `rpc-matrix.yaml` row (`others`); the CHANGELOG line now says T-GRANT-1 covers
  schemas and T-SEC-4 is B24's.
- Green: `09-member-places.test.sql … ok` in the run below (the check passes without the plant).

### Refuted candidates

- `private.rls_block_set()` hands the blocked member the blocker's id, against 02 §5.1 and §6.7.1: refuted; 02 §5.3
  defines the set as both directions, DM-7 needs it to hide the blocker from the blocked side, the blocked member
  still reads no `blocks` row (tested), and the 02 §5.1 sentence is a wording point inside one source, already logged.
- R1-2's fix does not make the merge wait for open question 4, nor answer the size rule: refuted; `docs/steps-status.yaml`
  says the open questions wait for the student, issue #87 records the split for size, and merged precedent (B08a,
  B05b, B09) records an over-guide part the same way. Residual, editorial: DoD C3 now names open questions 4 to 6 as
  answers to have before step 10.

### Round-2 checks (after the fixes, local stack reset)

```text
pnpm db:test: /dev/cousj-wt-b11/supabase/tests/database/09-member-places.test.sql .......... ok
              Files=33, Tests=2236, Result: PASS
rls:gen --check: OK (21 generated files up to date)
matrix-coverage: OK (15 tables, 9 column restrictions, 3 public/svc functions)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
$ eslint . --max-warnings 0            (exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
```

`pnpm verify` is run by the orchestrator in pass 3.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue #87 carries the card and its split
- [x] A2 Only files this step needs (the B11a tables, their tests, fixtures, inventory and docs)
- [x] A3 No new dependency
- [x] A4 Design followed; the choices and the open questions are in the decisions log (B11a rows) and below

### B. Tests

- [x] B1 `tools/checks/campus-seed.test.ts` (12 Vitest tests, in `pnpm test`; red and green under R1-4 and CR-1); the rest is pgTAP (B2)
- [x] B2 pgTAP for every new table, policy, grant, helper and trigger; matrix rows and generated tests in sync (`rls:gen --check`)
- [x] B3 N/A: no RPC the app calls
- [x] B4 N/A: no user-visible flow
- [x] B5 Negative tests: every persona's writes refused (generated), every CHECK and unique key, the blocked side reads nothing, drafts and retired places unread
- [x] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43155247811 on 365e142 (success); no later nightly has run yet
- [x] C3 No test deleted, skipped or weakened (the change after red above, and the round-1 additions below, only add checks; open question 4 puts the change to the student; round 2 adds checks only). Open questions 4 to 6 were decided by Claude (delegated, Fri 13 Nov 2026); the student may still ask for either change to be reverted

### D. Compatibility

- [x] D1–D4 N/A: no screen
- [x] D5 Backend change is additive (new tables and nullable columns); no app build reads them yet

### E. Accessibility

- [x] X1–X4 N/A: no UI

### F. Security and privacy

- [x] F1 `pnpm security:all`: N/A, the command does not exist until B50 (audit §3.10)
- [x] F2 Section 08 §23.1 checklist (below)
- [x] F3 08 §23 P1.4 row: schema test-first, matrix and generator, coverage, Splinter 0 ERROR, inventory rows (the inventory check is B11c); Splinter: `db:advisors: OK (23 lints, none blocking)` in the verify output above
- [x] F4 Security-critical: two rounds done; round 2 was the `/security-review` with the independent cross-check of every round-1 security finding (R2-1 to R2-5); the `/code-review high` pass on the fixed diff (CR-1, CR-2)

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → RLS on, matrix rows, `data-inventory.yaml` row (purpose, basis, visibility, retention)
- [x] New function → `security definer` template, `revoke … from public, anon`, `rpc-matrix.yaml` row (no user-triggered function, so no rate limit or idempotency key)
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate of a real home: the campus points and outlines are public places from `campuses.json` and OSM; the fixture places are fictitious corners
- [x] Logs and notifications: none added
- [x] Dossier section and the 08 §2 matrix evidence path: with B11c (the inventory check renders the dossier view): N/A here

### G. Docs

- [x] G1 Docs per 09 §3.6; `docs/steps.md` regenerated
- [x] G2 rcm.yaml (O-13), `docs/steps-status.yaml` (B11a status and notes, no `pr:`), CHANGELOG "Unreleased"
- [x] G3 N/A: no visible string
- [x] G4 NOTICE: the third-party section names the seed's OpenStreetMap outlines and reference points, © OpenStreetMap contributors, ODbL 1.0 (design 09 §2.1; CR-1, guarded by `campus-seed.test.ts`)

### H. Evidence

- [x] H1 N/A: backend step, no clip
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

Decisions taken by Claude (decisions log, B11a): the matrix cells, each cited; the `blocks` 02 §12.2 cell as a predicate on the two fixed persona ids (`'5b…01'` blocker, `'5b…07'` blocked), since one fixture block cannot give every persona a row for a generic "not mine" selector; `faculties.campus_id` and `profiles.home_campus_id` added here, as B09 deferred them; the geofences read from the OSM API (ways and versions in `supabase/seed.sql`), because `campuses.json` has no polygons; the persona fixture rows; constraint and index names.

Open questions (each with the reading taken; the student delegated technical choices to Claude on Thu 12 Nov 2026):

1. Decided by Claude (delegated, Fri 13 Nov 2026): 02 §14.1 lists `places` (about 50) and `legal_documents` v1 in the reference seed. Neither is seeded: no researched place list and no final charter or privacy text are in the repository. Choice: leave both to the step that writes them (the legal texts are needed by the B11c boot runner and B24's first run).
2. Decided by Claude (delegated, Fri 13 Nov 2026): 02 §1.2 says every table has `created_at` (and `updated_at` if its rows change); 02 §6.2.1 lists neither for `campuses`. Choice: follow the table, as B09 did for `faculties`; the console's `admin_upsert_campus` is audited in `audit_log`.
3. Decided by Claude (delegated, Fri 13 Nov 2026): The OSM outlines were read on Fri 13 Nov 2026; CST's way changed on 2 Oct 2026 (version 5, the research day). If the student prefers the outlines frozen in `campuses.json`, they can be copied there in B11c.
4. Decided by Claude (delegated, Fri 13 Nov 2026): To be confirmed by the student (CLAUDE.md: stop and ask when a test would have to change after it was written): the T-GRANT-1 sequence check of `09-member-places.test.sql` was changed after the red commit (the `relkind = 'S'` guard, described under pass 1; assertion and expected value unchanged), and in round 1 the `legal_documents` selector `draft_or_scheduled` of the matrix was split into `draft` and `scheduled`, which regenerates `public.legal_documents.test.sql` (adds checks, removes none). Choice: keep both; the student may ask for either to be reverted or redone.
5. Decided by Claude (delegated, Fri 13 Nov 2026): The first three commits of the branch (f18e520, e46dae7, 47ae3fe) carry `Step: B11`; the later ones carry `Step: B11a`. The squash commit's footer is the one that stays on `main`, and it is `Step: B11a`. Rewording the three earlier footers would rewrite the branch's history, which CLAUDE.md asks the student about first. Choice: leave them; the student decides whether to reword them.
6. Decided by Claude (delegated, Fri 13 Nov 2026): Round 2 (R2-1) gives `places.locality` `is_clean_text(locality, 120)`; no document sets its length (06 §9.7 gives 120 for `name` and 200 for `address` only). Choice: 120, as `places.name` and `trip_series.home_label`; the student may pick another.

Size: about 1,370 hand-written lines (539 of them `data-inventory.yaml` rows, about 150 this record) and 678 generated pgTAP lines. Over the ~600-line guide; the step was already split from B11 (issue #87).
