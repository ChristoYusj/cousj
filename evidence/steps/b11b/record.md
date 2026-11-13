# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Fri 13 Nov 2026). Fictitious data only.
-->

## Step

Step: B11b (part b of B11) · Identity, consent, places and settings schema: the private tables, the 03 §1 helpers and the settings rows
Issue: #87
Design: 02 §6.13.1, §6.13.2, §6.11.8, §5.1, §5.2, §12; 03 §1.1, §1.2, §1.3, §1.4, §1.6 (DL-16), §1.7, §1.8; 06 §9.9, §9.10, §11; 08 §7, §14
Security-critical: yes (the card's header; a migration and owner-only SECURITY DEFINER helpers)
Lanes on the pull request: none (no screen)

## Goal and scope

B11 is split in three steps (issue #87): this is B11b, built on the unmerged B11a branch (PR #90). Delivered: `private.idempotency_keys` and `private.rate_limit_counters` exactly as 02 §6.13 names them (RLS on, no policy, no grant: system only); the 03 §1 helpers `private.assert_active_member`, `assert_not_deleted`, `assert_driver`, `idem_begin`, `idem_finish`, `emit` (a stub until B13), `setting`, `feature`, `lock_key` and 08 §14's `rl_hit` (none existed since B03 or B09: `is_active_member`, `has_role`, `audit` and the block helpers are not duplicated); the 81 rows of 03 §1.6 in `app_settings` with 02 §6.11.8's visibility (every `features.*` false and read-only; `campus.multi_enabled` not created); the settings registry's cross-key rules as a deferred constraint trigger (`private.check_settings_registry`): `trip.publish_min_lead` > `request.expiry_before_departure` outside the demo profile, and the product wallet ceilings ≤ the legal ones; matrix rows (drafted by Claude), `pnpm rls:gen`, persona fixture rows, `data-inventory.yaml` rows, and `supabase/tests/database/10-private-helpers.test.sql`.

Left out: B11c (`security/inventory-check.ts`, the ERD, `pnpm db:types`, the boot runner); the demo column of 03 §1.6 (the timing-profile switch of 06 §9.10 brings it, see the decisions); `vehicle_required` in `assert_driver` (X3's vehicles); `private.emit`'s body (B13); the purge job `private.job_purge_counters` (the retention jobs).

## Brief and concept rows

S-02 and S-03 (no status change: B11c is still to come).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(db): ...`), full SHA as built (on top of B11a; to be updated after the rebase on `main` once B11a is merged): `db6af7617daeeebc4f5598a4b74828aabac46f66`

Red output of that commit (`pnpm db:test` after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`, no migration yet; trimmed). Every generated file and the new hand-written file load the persona fixtures, which now insert into the two new tables, so each fails at the first missing relation:

```text
psql:/dev/cousj-wt-b11b/supabase/tests/fixtures/personas.sql:109: ERROR:  relation "private.idempotency_keys" does not exist   (x26, one per file that loads the fixtures)
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql      (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11b/supabase/tests/rls/private.idempotency_keys.test.sql     (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11b/supabase/tests/rls/private.rate_limit_counters.test.sql  (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11b/supabase/tests/rpc/private-helpers.test.sql              (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
Files=36, Tests=493,  5 wallclock secs ( 0.17 usr  0.08 sys +  0.44 cusr  0.26 csys =  0.95 CPU)
Result: FAIL
```

Changes to a test after the red commit, recorded here (commit `d07b4c1`, `test(db): B11b, isolate a registry case and list the cut-off as staff`), found on the first green run (2 of 103 failed):

- "registry: a cut-off one minute below the publish lead is accepted" failed (`have: PT400, want: none`) because the case before it, which accepts a lead of 16 minutes, was not rolled back, so the cut-off of 29 met a lead of 16. That case now runs inside its own savepoint; both assertions and their expected values are unchanged.
- The staff-row list omitted `request.expiry_before_departure`, which 02 §6.11.8 makes staff (it is not among the member-facing rules: only `request.note_max_chars` is); the member list never had it either. The key is added to the expected staff list.

Build commit (the migration and the inventory): `2b4c94b` (`feat(db): B11b, the private helpers, idempotency and settings rows`). One change inside it before the commit: `private.emit` was first a PL/pgSQL stub, which `pnpm db:lint` flagged (five `unused parameter` warnings); it is a SQL stub now (`select`), same signature and behaviour.

Green output (after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`, Fri 13 Nov 2026), `pnpm db:test`:

```text
/dev/cousj-wt-b11b/supabase/tests/database/09-member-places.test.sql .......... ok
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql ........ ok
/dev/cousj-wt-b11b/supabase/tests/rls/private.idempotency_keys.test.sql ....... ok
/dev/cousj-wt-b11b/supabase/tests/rls/private.rate_limit_counters.test.sql .... ok
/dev/cousj-wt-b11b/supabase/tests/rls/public.app_settings.test.sql ............ ok
/dev/cousj-wt-b11b/supabase/tests/rpc/private-helpers.test.sql ................ ok
Files=36, Tests=2510,  6 wallclock secs ( 0.36 usr  0.07 sys +  0.41 cusr  0.43 csys =  1.27 CPU)
Result: PASS
```

The other checks, on the same database:

```text
rls:gen --check: OK (23 generated files up to date)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions)
config-check: OK (8 migration and seed files; the local database: 25 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
rpc-coverage: OK
sql-conventions: OK (7 migrations)
$ eslint . --max-warnings 0            (no output, exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output, exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
db lint: No schema errors found   ({"results":[],"message":"db lint"})
db:advisors: OK (splinter fccca4b, 30 lints, none blocking)   (0 ERROR; the 2 new lints are INFO rls_enabled_no_policy on the two system-only tables)
@cousj/tools vitest: Test Files 45 passed (45), Tests 861 passed (861)
```

`node tools/security/canary.ts`:

```text
  Failed tests:  2-3, 7-20
Files=36, Tests=2510,  6 wallclock secs ( 0.39 usr  0.07 sys +  0.47 cusr  0.42 csys =  1.35 CPU)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
```

Inventory cross-check (B11c brings `security/inventory-check.ts`; until then a one-off query, as in B11a): the 130 columns of every table in `public`, `private` and `wallet` against the 130 entries of `docs/data-inventory.yaml`: `missing [] extra []`.

Verified commit (the last commit that changes anything but this record and the other docs of pass 4): VERIFY_PENDING

Green output of `pnpm verify` on the verified commit: to be pasted in pass 3, after the rebase on `main` (`pnpm verify` is not run in this pass).

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [ ] Pass 2 review, round 1: `/code-review high` on the diff and an independent Claude reviewer's second review (S0-162)
- [ ] Pass 2 review, round 2 on the fixed diff: required (security-critical)
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical)
- [ ] Pass 3 verify: rebase on `main`, `pnpm verify`, `pnpm security:all`, 08 §23's row
- [x] Pass 4 document and evidence (this record, CHANGELOG, AI-USAGE, decisions log, steps-status notes); to be completed after passes 2 and 3
- Review record: to come.

## Decisions (decided by Claude, delegated: the student delegated these technical choices)

Matrix cells, each drafted by Claude and cited in the matrix files:

- `private.idempotency_keys` and `private.rate_limit_counters`: RLS required, no policy, no grant, no persona reads a row (drafted by Claude from 02 §6.13.1 and §6.13.2 "system only", 08 §7 "rate_limit_counters, idempotency_keys | private | none | RPCs").
- The 11 new private functions (the ten helpers and the registry trigger): owner only, no execute for `anon`, `authenticated` or `service_role` (drafted by Claude from 02 §5.1's internal-helper family and 03 §1.1 "Internal: other functions and pg_cron (owner)").

Design readings (the higher or more specific source wins):

1. `assert_active_member` reads onboarding from `profile_private.onboarded_at`, the same answer as `private.is_active_member` (02 §5.2: "section 03 assert_active_member raises the same answer as an error"; 02 §6.1.2: `onboarded_at` holds the 18+ attestation and the current charter and privacy notice, and a re-acceptance publish clears it). The reasons are checked in the order `deleting`, `banned`, `suspended` (a suspension still running), `onboarding_incomplete`; an id with no account row is a deleted account (`deleting`).
2. `assert_not_deleted` raises only `deleting` (03 §1.2 lists only that reason), so a suspended, banned or not-yet-onboarded member passes (they must still reach the privacy centre, export and deletion).
3. `assert_driver` checks the active member first, then 02 §5.2's `can_drive` rule inline (no `can_drive` function exists yet); `vehicle_required` waits for X3's vehicles.
4. `idem_begin(uid, rpc, key, args)`: a null key means no idempotency (returns null, writes nothing); `args_hash` is sha256 of the arguments' canonical jsonb text (key order does not matter); the same key for another rpc counts as reused (`idempotency_key_reused`, detail `{rpc}`); a key row whose call stored no response is refused with `invalid_state` (`{rpc, state: unfinished}`) rather than run twice. `idem_finish` returns the response it stores (a SQL null is stored as JSON null).
5. `setting(key)` returns the stored value; an unknown key raises SQLSTATE `XX000`, message `setting_missing`: a programming error, not a 03 §1.3 business code, so it has no `errors.<code>` string. `feature(name)` fails closed (unknown or null → false).
6. `lock_key(kind, id)` is the first 64 bits of `md5(kind ':' id)`, immutable, the same on every server.
7. `rl_hit` keeps 08 §14's four arguments (it is not a job, so no `p_now`; `now()` is the transaction's time); windows are aligned on the epoch (a day starts at 00:00 UTC, never the session zone); `detail.limit` is the limit's number; a null limit or a window that is not positive is `invalid_input`.
8. `emit` returns `void` and does nothing until B13.
9. The 03 §1.6 rows: a duration or distance is an integer whose unit is in its `value_schema` (`"unit"`, 06 §11's example), in the unit 03 writes the default in, except the windows with a minute-scale demo value, stored in minutes (`contest.window` 1440, `release.t2_window` 1440, `trip.auto_close_after` 120); bounds are only `minimum` (and 0–100 for percentages, 0–1 for the leg factor); `setting_group` is the key's first segment; `description_key` is `settings.<key>.help`; the `profile` row (`standard` | `demo`, member) is created because the registry rule reads it; `editable = false` for every `features.*` flag (06 §9.10), the legal ceilings, `wallet.enabled` (its own RPC, 06 §11) and 06 §9.9's read-only rules (`cancel.driver_reason_max_chars`, `chat.read_only_after_trip`, `chat.purge_after_trip`, `reliability.window`, `moderation.suspend_days`, `moderation.ban_requires_admin`). 03 §1.6 rows only: 06's `moderation.*_target_h`, `wallet.withdrawals_paused`, 04's `eta.*`/`traffic.*`, `live.start_offset_s` and X5's `urgence.numbers` come with their own steps.
10. The demo column of 03 §1.6 is not stored: 02 §6.11.8 has no column for it and 03 does not say how the override is applied; the timing-profile switch (06 §9.10, CON-8, B45) brings it. Until then `setting()` returns the stored value.
11. The registry rules are one deferred constraint trigger on `app_settings` (06 AC-18: the registry is stored in the database, so every write path is checked, `admin_update_settings` included, and one save may change both keys of a pair). It also enforces 03 §1.6's "product wallet values ≤ the legal ones". The refusal is `invalid_input` with `{field, rule, than}`.
12. The purge job's name in the inventory is 02's `private.job_purge_counters` (02 §6.13 retention table); 03 §6's `privacy-retention` job also lists `idempotency_keys`: whichever step writes the retention jobs reconciles the two.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#87, with the split)
- [x] A2 Only files this step needs; no drive-by refactor
- [x] A3 No new dependency
- [x] A4 Design followed; the readings above recorded (decisions log)

### B. Tests

- [x] B1 Unit tests: N/A (no TypeScript changed; the tools suite still passes, 861)
- [x] B2 pgTAP for both tables, every helper and the registry trigger; matrix rows and generated tests in sync (`rls:gen --check`)
- [x] B3 Integration test: N/A (no client RPC: every function is owner-only)
- [x] B4 Maestro: N/A (no screen)
- [x] B5 Negative tests: every `account_inactive` reason, the missing attestation, reused and unfinished idempotency keys, the limit and its refused hit, invalid limits and windows, the registry's refused pairs
- [x] B6 Golden data: N/A (none changed)

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit (pass 3)
- [ ] C2 Latest nightly on main green (pass 3)
- [x] C3 No test deleted, skipped or weakened (the two corrections above are recorded)

### D. Compatibility

- [x] D1–D4 N/A (no screen)
- [x] D5 Backend change compatible with the last tagged app build: new private objects and rows only

### E. Accessibility

- [x] X1–X4 N/A (no screen)

### F. Security and privacy

- [ ] F1 `pnpm security:all` (pass 3)
- [ ] F2 Section 08 §23.1 checklist (after pass 2)
- [ ] F3 This step's row of section 08 §23 (pass 3)
- [ ] F4 Security-critical: the second review round and `/security-review` with the cross-check (pass 2)

### G. Docs

- [x] G1 Docs per 09 §3.6 (`docs:check` green)
- [x] G2 CHANGELOG "Unreleased", `docs/steps-status.yaml` notes, decisions log
- [x] G3 No visible string added; the codes raised (`account_inactive`, `driver_attestation_required`, `idempotency_key_reused`, `invalid_state`, `rate_limited`, `invalid_input`) are 03 §1.3's and get their `errors.<code>` strings when a screen first uses them (the i18n check refuses unused keys, as B09)

### H. Evidence

- [x] H1 Demo clip: N/A (backend)
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

- The diff is about 1,200 lines, of which 193 are generated tests (`rls:gen`) and 110 inventory rows.
- `private.check_settings_registry` is not SECURITY DEFINER: it runs as the writer (the owner, or a SECURITY DEFINER `admin_*` RPC).
- The registry rule is deferred to commit: a test (or an RPC that wants the error at the statement) uses `set constraints app_settings_registry immediate`.
