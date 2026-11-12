# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Thu 12 and Fri 13 Nov 2026). Fictitious data only.
-->

## Step

Step: B11 part a · Identity, consent, places and settings schema: the member, block and place tables
Issue: #87
Design: 02 §6.1.5, §6.1.7, §6.1.8, §6.1.1 (`home_campus_id`), §6.1.9 (`campus_id`), §6.2.1, §6.2.2, §6.7.1, §5.1, §5.3, §6.14, §11, §12, §14.1; 03 §1.1, §1.2, §8.1 (T-SEC-1..3); 08 §7, P1.4; `docs/design/campuses.json`, `campuses.md`
Security-critical: yes (the card's header; migrations and policies)
Lanes on the pull request: none (no screen)

## Goal and scope

B11 is split in three parts (issue #87): this is part a. Delivered: the tables `attestations`, `consents` (append-only), `legal_documents`, `blocks` (table, RLS, `private.block_set`, `private.is_blocked_between`, `private.rls_block_set` only), `campuses` and `places`, exactly as 02 names their columns, enums, constraints, indexes and policies; the two campus columns B09 left for this step (`faculties.campus_id`, `profiles.home_campus_id`, the latter outside the column grant); the 9 campus reference rows of 02 §14.1 in `supabase/seed.sql` (all active; `location` the reference point of `campuses.json`; `geofence` the OSM outline for CSM, CST, CSH, CIS and CLS, null elsewhere; `aliases` `{CSS}` for CFDSS); rows in `security/rls-matrix.yaml` and `rpc-matrix.yaml` (drafted by Claude, cited per cell), `pnpm rls:gen`, persona fixture rows, `docs/data-inventory.yaml` rows for every new column, and the hand-written `supabase/tests/database/09-member-places.test.sql` (shape, constraints, cascades, append-only, the block helpers, the seed, T-GRANT-1, T-GRANT-3, T-FN-1, T-SEC-1..3).

Left out: B11b (`private.idempotency_keys`, `private.rate_limit_counters`, the 03 §1 helpers, the `app_settings` rows); B11c (`security/inventory-check.ts`, the ERD, `pnpm db:types`, the boot runner); the reference seed of `places` (about 50, 02 §14.1) and `legal_documents` v1 (no researched list or final text exists in the repo yet; open questions below); T-SEC-4 (no client RPC on these tables exists yet: they arrive with `record_consent`, `confirm_age_18`, `block_user` …).

## Brief and concept rows

S-02 and S-03 (RLS and role rows of the new tables; no status change: B11b and B11c are still to come).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(db): ...`), full SHA as built (the orchestrator updates it after the rebase): `f18e520ea5064c684bf70715a76e26d5a2837a60`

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

Verified commit (the last commit that changes anything but this record and the other docs of pass 4): VERIFY_PENDING

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [ ] Pass 2 review, round 1: `/code-review high` and the independent reviewer (to come)
- [ ] Pass 2 review, round 2: required (security-critical)
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical)
- [ ] Pass 3 verify (the orchestrator runs `pnpm verify`)
- [x] Pass 4 document and evidence: CHANGELOG, AI-USAGE, decisions log (4 rows), `docs/steps-status.yaml` (the B11 split, B11a in progress), `docs/rcm.yaml` (O-13 in progress), `docs/steps.md` regenerated
- Review record: to come

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue #87 carries the card and its split
- [x] A2 Only files this step needs (the B11a tables, their tests, fixtures, inventory and docs)
- [x] A3 No new dependency
- [x] A4 Design followed; the choices and the open questions are in the decisions log (B11a rows) and below

### B. Tests

- [ ] B1 N/A: no TypeScript changed
- [x] B2 pgTAP for every new table, policy, grant, helper and trigger; matrix rows and generated tests in sync (`rls:gen --check`)
- [ ] B3 N/A: no RPC the app calls
- [ ] B4 N/A: no user-visible flow
- [x] B5 Negative tests: every persona's writes refused (generated), every CHECK and unique key, the blocked side reads nothing, drafts and retired places unread
- [ ] B6 N/A: no golden data

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit (the line above)
- [ ] C2 Latest nightly on main (to check before the merge)
- [x] C3 No test deleted, skipped or weakened (the one change after red is described above)

### D. Compatibility

- [ ] D1–D4 N/A: no screen
- [x] D5 Backend change is additive (new tables and nullable columns); no app build reads them yet

### E. Accessibility

- [ ] X1–X4 N/A: no UI

### F. Security and privacy

- [ ] F1 `pnpm security:all`: to run in pass 3
- [ ] F2 Section 08 §23.1 checklist (below)
- [ ] F3 08 §23 P1.4 row: schema test-first, matrix and generator, coverage, Splinter 0 ERROR, inventory rows (the inventory check is B11c)
- [ ] F4 Security-critical: round 2 and `/security-review` to come

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → RLS on, matrix rows, `data-inventory.yaml` row (purpose, basis, visibility, retention)
- [x] New function → `security definer` template, `revoke … from public, anon`, `rpc-matrix.yaml` row (no user-triggered function, so no rate limit or idempotency key)
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate of a real home: the campus points and outlines are public places from `campuses.json` and OSM; the fixture places are fictitious corners
- [x] Logs and notifications: none added
- [ ] Dossier section and the 08 §2 matrix evidence path: with B11c (the inventory check renders the dossier view)

### G. Docs

- [x] G1 Docs per 09 §3.6; `docs/steps.md` regenerated
- [x] G2 rcm.yaml (O-13), `docs/steps-status.yaml` (B11a status and notes, no `pr:`), CHANGELOG "Unreleased"
- [ ] G3 N/A: no visible string

### H. Evidence

- [ ] H1 N/A: backend step, no clip
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

Decisions taken by Claude (decisions log, B11a): the matrix cells, each cited; the `blocks` 02 §12.2 cell as a predicate on the two fixed persona ids (`'5b…01'` blocker, `'5b…07'` blocked), since one fixture block cannot give every persona a row for a generic "not mine" selector; `faculties.campus_id` and `profiles.home_campus_id` added here, as B09 deferred them; the geofences read from the OSM API (ways and versions in `supabase/seed.sql`), because `campuses.json` has no polygons; the persona fixture rows; constraint and index names.

Open questions (each with the reading taken):

1. 02 §14.1 lists `places` (about 50) and `legal_documents` v1 in the reference seed. Neither is seeded: no researched place list and no final charter or privacy text are in the repository. Choice: leave both to the step that writes them (the legal texts are needed by the B11c boot runner and B24's first run).
2. 02 §1.2 says every table has `created_at` (and `updated_at` if its rows change); 02 §6.2.1 lists neither for `campuses`. Choice: follow the table, as B09 did for `faculties`; the console's `admin_upsert_campus` is audited in `audit_log`.
3. The OSM outlines were read on Fri 13 Nov 2026; CST's way changed on 2 Oct 2026 (version 5, the research day). If the student prefers the outlines frozen in `campuses.json`, they can be copied there in B11c.

Size: about 1,370 hand-written lines (539 of them `data-inventory.yaml` rows, about 150 this record) and 678 generated pgTAP lines. Over the ~600-line guide; the step was already split from B11 (issue #87).
