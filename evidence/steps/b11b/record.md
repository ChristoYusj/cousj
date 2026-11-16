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

Red test commit (the first commit of the step, `test(db): ...`), full SHA after the rebase on `main` (Fri 13 Nov 2026, after #90; it was `db6af76` as built on top of B11a): `3d82c23d78685341a5d46880574efd0a1440ea4c`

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

Verified commit (the last commit that changes anything but this record and the other docs of pass 4): `f74be52fc5cd4af5001dc6a93e9f0e6eafb728d4` (`fix(db): B11b final review, enforce the counter action format`). `pnpm verify` on the branch head `14061ce` (rebased on `main` b0eb142), Fri 13 Nov 2026, on a fresh local stack with nothing else running:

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
rls:gen --check: OK (23 generated files up to date)
Files=37, Tests=2537,  6 wallclock secs ( 0.36 usr  0.10 sys +  0.54 cusr  0.40 csys =  1.40 CPU)
Result: PASS
config-check: OK (8 migration and seed files; the local database: 21 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions)
Files=37, Tests=2537,  6 wallclock secs ( 0.34 usr  0.12 sys +  0.50 cusr  0.41 csys =  1.37 CPU)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 25 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

Green output of `pnpm verify` on the verified commit: to be pasted in pass 3, after the rebase on `main` (`pnpm verify` is not run in this pass).

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: `/code-review high` on the diff (below, Fri 13 Nov 2026)
- [x] Pass 2 review, independent Claude reviewer (S0-162): round 2 on the fixed diff, then the independent cross-check of the round 1 and 2 fixes and the final review of those fixes (below)
- [x] Pass 2 review, round 2 on the fixed diff: an independent Claude reviewer (below, Fri 13 Nov 2026)
- [x] Pass 2 `/security-review` with the independent cross-check (in round 2, below, Fri 13 Nov 2026)
- [x] Pass 3 verify: rebased on `main`, `pnpm verify` green (above); `pnpm security:all` N/A until B50 (audit §3.10); 08 §23's row (F3 below)
- [x] Pass 4 document and evidence (this record, CHANGELOG, AI-USAGE, decisions log, steps-status notes); to be completed after passes 2 and 3
- [x] Cross-check of the round 1 and 2 fixes: an independent Claude reviewer (below, Fri 13 Nov 2026; beyond S0-163's two rounds, because round 2's security fixes had no review)
- Review record: "Round 1, /code-review high, Fri 13 Nov 2026", "Round 2, an independent Claude reviewer and /security-review, Fri 13 Nov 2026" and "Cross-check of the round 1 and 2 fixes, an independent Claude reviewer, Fri 13 Nov 2026" below.

## Round 1, /code-review high, Fri 13 Nov 2026

`/code-review high` on the B11b diff. A verifier checked every candidate against the code, the design and the local stack (BEGIN..ROLLBACK, no residue). Four candidates were confirmed, making three findings (two candidates are the same rl_hit window defect); ten were refuted.

Red test commit of the round: `21133d2d877177b5a56f24a960f7d685826eeb95` (`test(db): B11b round 1, Beirut-day windows and a null lock_key`). Fix commits: `05b7a49983ca8cb2478afb68d24f531db3f18a5c` (`fix(db): B11b round 1, Beirut-day rl_hit windows, a null lock_key`) and `9bb411b096e5cc9e8a577cadd0665d829422854f` (`fix(db): B11b round 1, lock_key_null without a stable detail`).

### R1-1 (low; two candidates): rl_hit's day windows were UTC days

- Finding: `rl_hit` aligned every window on the Unix epoch, so a 1-day window (`limits.trips_per_day`, `limits.reports_per_day`, `request.max_created_per_day`, `pin.max_created_per_day`, ...) started at 00:00 UTC, which is 02:00 Beirut (03:00 in summer), and a 7-day window started on a Thursday at 00:00 UTC. 03 §1.5 makes "today" a Beirut day, and 03 §3 publish_trip's rule 9 says "≤ 10 publishes per Beirut day". Nothing in 08 §14.1 backs UTC days, so decision 7's choice loses to 03. Not reachable yet: nothing in B11b calls `rl_hit`. The candidate's exports example does not apply, because `limits.exports_per_day` is enforced by `data_exports.next_allowed_at`, a rolling 24 h.
- Proof (local stack, BEGIN..ROLLBACK, the function's own formula): `select to_timestamp(floor(extract(epoch from timestamptz '2026-11-16 22:30Z')/86400)*86400) at time zone 'Asia/Beirut', ... '2026-11-17 00:30Z' ...` gave `2026-11-16 02:00:00|2026-11-17 02:00:00`. So 00:30 and 02:30 Beirut on Tue 17 Nov fell in two windows: a daily limit of N allowed 2N in one Beirut day, and `retry_after_s` pointed at 02:00.
- Red (`pnpm db:test` at `21133d2`, after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`; the test sets the session zone to America/New_York):

```text
# Failed test 82: "rl_hit: a day window starts at Beirut midnight (03 §1.5), never UTC or the session time zone"
#         have: 2026-11-12 19:00:00-05
#         want: 2026-11-12 17:00:00-05
# Failed test 83: "rl_hit: retry_after_s of a day window points at the next Beirut midnight"
#         have: 85173
#         want: 77973
# Failed test 85: "rl_hit: a window of whole days starts at a Beirut midnight, the days counted from 1 Jan 1970"
#         have: 2026-11-12 02:00:00
#         want: 2026-11-12 00:00:00
```

- Fix (`05b7a49`): a window of whole days starts at `(date '1970-01-01' + (beirut_date - date '1970-01-01') / n * n)::timestamp at time zone 'Asia/Beirut'` and ends at the Beirut midnight `n` days later. A 23 or 25 hour day therefore stays one day, and `retry_after_s` points at the next Beirut midnight. A shorter window stays on the epoch. Decision 7 and the decisions log row are corrected. The old test "a day window starts at 00:00 UTC" pinned the defect, so it is replaced by the Beirut-midnight check above, which now runs under a non-UTC session zone. The verifier's planted `date_trunc('day', now())` had passed the old check in a UTC session.
- Probe after the fix (BEGIN..ROLLBACK): Beirut's 29 Mar 2026 measures `23:00:00` from midnight to midnight; under `set local timezone = 'Asia/Tokyo'`, `private.rl_hit('review.probe','x',10,interval '1 day')` returned `1`; after the rollback, `select count(*) from private.rate_limit_counters` gave `0`.

### R1-2 (low): lock_key returned a null key, which takes no lock

- Finding: `lock_key` had no null guard. A null kind or id gave a null key, and `pg_advisory_xact_lock(null)` (a strict function) returned null, took no lock and raised nothing. 02's deletion sets `bookings.passenger_id` and similar columns to null, and 03's accept reads `v_pax` before `pg_advisory_xact_lock(private.lock_key('user', v_pax))`. A later caller could therefore run level 4 of 03 §1.8 unserialised.
- Proof (verifier, BEGIN..ROLLBACK): `select private.lock_key('user', null) is null` → `t`; `select pg_advisory_xact_lock(private.lock_key('user', null)) is null` → `t`; the backend's advisory locks: `0`.
- Red (`21133d2`):

```text
# Failed test 69: "lock_key: a null id raises (never a null key, which would take no lock: fails closed)"
#         have: {"state": "none"}
#         want: {"state": "XX000", "message": "lock_key_null"}
# Failed test 70: "lock_key: a null kind raises"
#         have: {"state": "none"}
#         want: {"state": "XX000", "message": "lock_key_null"}
```

- Fix (`05b7a49`, `9bb411b`): `lock_key` is now PL/pgSQL, still immutable, and raises `XX000 lock_key_null` on a null kind or id. Like `setting_missing`, this is a programming error with no `errors.<code>` string. `9bb411b` drops the raise's `json_build_object` detail, which `pnpm db:lint` (plpgsql_check) flagged as STABLE inside an IMMUTABLE function (`routine is marked as IMMUTABLE, but expression is STABLE`).
- A change to a test after the red commit (`99550a3`, `test(db): B11b round 1, lock_key_null carries no hint`): the two cases compared the error, minus its detail, with an object that had no `hint` key. `error_of` always returns `hint` (null here), so after the fix they failed for that reason alone (`have: {"hint": null, "state": "XX000", "message": "lock_key_null"}`). They now expect `"hint": null`, which also pins that no hint is set.

### R1-3 (low): vacuous and unpinned helper assertions

- Finding (partly confirmed): `lock_key(x) = lock_key(x)` holds for any deterministic function, and `pg_advisory_xact_lock(lock_key(...))` not raising holds for any bigint. The verifier planted `hashtextextended`, and both stayed green. The day-window check ran only in a UTC session, so it could not catch a session-zone bug. The claim against the md5-formula check is refuted: it went red under the plant.
- Fix (`21133d2`): the same-key check is now a pinned literal (`lock_key('user', 'a2000000-…0001') = -1583392514147803469`, read from the local stack before the change). The "takes a lock" check is now two assertions on `pg_locks` through `pg_temp.holds_lock`: no lock on the key before, and the session holds it after. The day-window check runs under `set local timezone = 'America/New_York'` inside a savepoint. A first draft compared the backend's whole advisory-lock list and failed on a lock an earlier case holds (`have: {-1583392514147803469,-1565080541}`), so it was narrowed to the key before the red commit. Plan 103 → 109.

### Green after the round

`pnpm db:test` at `9bb411b`, after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`:

```text
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql ........ ok
Files=36, Tests=2516,  6 wallclock secs ( 0.40 usr  0.07 sys +  0.46 cusr  0.46 csys =  1.39 CPU)
Result: PASS
```

```text
rls:gen --check: OK (23 generated files up to date)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
$ eslint . --max-warnings 0            (no output, exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output, exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
sql-conventions: OK (7 migrations)
db lint: {"results":[],"message":"db lint"}
```

`pnpm verify` was not run in this round (it belongs to pass 3).

### Refuted candidates

- The registry header cites 06 §9.9 and §11 but misses `late.grace_s < late.full_refund_after_s` and presets ≤ max balance: 06 §11 puts those checks in `admin_update_settings` (B45), and 03 §1.6 asks the registry only for the two rules it has. At most a comment nit.
- `emit` accepts any event type: nothing calls it before B13, which brings the registry it would check (B12 adds no emit caller), and the stub is recorded.
- The registry trigger lacks the late and preset cross-key rules (second candidate): same answer; 06 §11 and RQ-5 assign them to `admin_update_settings`, B45.
- `assert_driver` inlines `can_drive` instead of creating it: `can_drive` is not in B11's helper list and does not exist yet; the predicate equals 02 §5.2's; the choice is recorded (decision 3).
- `setting` raises `XX000` with no hint, unlike PT500 or `not_found`: deliberate and recorded (decision 5); 03 §1.3 has no internal code; both reach the app as HTTP 500 and `errors.unknown`.
- The `profile` row is editable and the demo lift has no production guard: the lift is what 03 §1.6 and DL-16 specify; the production refusal (`non_production_only`) belongs to `admin_update_settings` (06 §9.10, B45) and the config test to the seed; no write path exists.
- The registry fails open on a null operand: only the table owner can create one (no UPDATE or DELETE grant for `authenticated` or `service_role`, checked), and `setting()` already fails loudly on a missing key. Hardening only.
  - Correction (Fri 13 Nov 2026, round 2): wrong. A deferred trigger runs as the role in force at commit, so through a SECURITY DEFINER `admin_*` RPC called by PostgREST it runs as `authenticated`, and RLS hides the two staff rows: null operands are the normal case there, not an owner-only one. Confirmed and fixed as R2-1 and R2-2.
- No concurrency test for `idem_begin` or `rl_hit`: 03 puts T-RACE-* in `tests/integration/concurrency` (one pgTAP session cannot race itself), owned by the accept RPC's step; the verifier's two-session probe behaved as designed.
- The red run did not show each assertion failing: 09's "right reason" is the missing object, which the red run shows; with ON_ERROR_STOP each new file would still stop at its first missing relation; B09 and B11a follow the same pattern.
- The two-key deferred save is tested only through catalog flags: the trigger reads both keys back at commit, and both planted mutations (not deferrable, a key missing from WHEN) turn an existing test red.

## Round 2, an independent Claude reviewer and /security-review, Fri 13 Nov 2026

The second round on the fixed diff (required: the step is security-critical): an independent Claude reviewer's review and `/security-review`, with a verifier cross-checking every candidate against the code, the design and the local stack (BEGIN..ROLLBACK, no residue). Four candidates were confirmed, making four findings below (R2-4 is the record's wording and shares R2-1's fix); one was refuted.

Red test commit of the round: `405e6297d6f5993f7770e9a156e38e85abdedb35` (`test(db): B11b round 2, the registry fails closed under a lock`). Fix commit: `f37528f4b74a10f4df618a71437b83c343f815a1` (`fix(db): B11b round 2, a fail-closed registry under a lock`). Test commit `468fb62552311591fc6d9a031eb8ecd68aa35778` (`test(db): B11b round 2, assert the last two cases after the rollback`) moves the two last assertions out of their savepoints, each assertion unchanged: in the first red and green runs pgTAP printed `# Looks like you planned 115 tests but ran 113`, because an assertion rolled back with its savepoint also rolls back pgTAP's count when no later test runs. Both red runs are below; the second ran the moved tests against the pre-fix migration (checked out from `405e629`, `pnpm db:reset`, run, restored, reset again).

### R2-1 (high): the registry failed open when it ran as `authenticated` at commit

- Finding: `private.check_settings_registry()` was not SECURITY DEFINER and its trigger is deferred to commit. A deferred trigger runs as the role in force when it fires, not as the SECURITY DEFINER function that queued the event; through PostgREST that is `authenticated`, which `app_settings_select` (b03b) lets read `public` and `member` rows only. `trip.publish_min_lead` and `request.expiry_before_departure` are `staff` rows, so both read as null, `v_lead <= v_cutoff` is null and nothing was raised. The wallet pair was unaffected (its four rows are `member`). Reachable once `admin_update_settings` (06, B45) exists; 03 §1.6 says the registry "refuses otherwise", and 06 AC-18 asks for every write path.
- Proof (verifier, local stack, BEGIN..ROLLBACK): a temporary SECURITY DEFINER `public.tmp_upd()` set the lead to 10. As `postgres`, `set constraints all immediate` printed `NOTICE:  postgres: PT400 invalid_input`; after `set local role authenticated` it printed `current_user = authenticated | visible = 0`, then `NOTICE:  authenticated: no error`, and the rows read `profile "standard" | request.expiry_before_departure 15 | trip.publish_min_lead 10`. After the rollback `tmp_upd` no longer existed.
- Red: test 115 (a SECURITY DEFINER stand-in for `admin_update_settings` saves a lead of 10; `set constraints app_settings_registry immediate` then runs as `authenticated`).
- Fix (`f37528f`): the trigger function is `security definer set search_path = ''`, owned by `postgres`, the table owner, which RLS does not apply to. It stays revoked from `public`, `anon`, `authenticated` and `service_role` (a trigger function needs no execute grant). It also fails closed (R2-2), so a hidden row would raise even if a later change brought the role back.

### R2-2 (low): a null operand, a missing unit or a deleted key skipped the rule

- Finding: when a pair could not be read (a missing row, a `value_schema` with no `unit`), the operand was null and so was the comparison: no raise. The trigger had no DELETE event, so deleting one key of a pair was never checked.
- Proof (verifier, BEGIN..ROLLBACK, `set constraints all immediate`): no unit and a lead of 5 gave `A: no unit, lead 5 accepted`; the control with the unit gave `ERROR: invalid_input DETAIL: {"field" : "trip.publish_min_lead", "rule" : "greater_than", "than" : "request.expiry_before_departure"}`; the cut-off deleted, then a lead of 1, gave `B: cutoff key deleted, lead 1 accepted`; the legal ceiling deleted, then the product one at 999999999, gave `C: legal key deleted, product ceiling raised accepted`. Afterwards the rows read 30, 15, 300000 and 300000.
- Red: tests 110 to 113 (no unit; deleting the cut-off, a legal ceiling, the profile).
- Fix (`f37528f`): every operand (`profile`, the lead, the cut-off, each product and legal wallet value) that reads as null raises `XX000 settings_registry_unreadable` with detail `{key}` (a programming or configuration error, like `setting_missing`; decision 13). A second deferred constraint trigger, `app_settings_registry_delete`, runs the same function after a delete of one of these keys.

### R2-3 (low): write skew between two saves of one pair

- Finding: the check read the other key of the pair under READ COMMITTED with no lock, so two concurrent saves, each changing one key of a pair, could both pass at commit and leave lead 16 ≤ cut-off 20 (or a product ceiling above a lowered legal one).
- Proof (verifier, two sessions, both rolled back): A set the lead to 16 and passed the immediate check, holding its transaction 6 s; B, started 2 s later, set the cut-off to 20 and returned at once (`B passed check while A uncommitted|30`). A true two-commit proof was not run (`max_prepared_transactions = 0`, and nothing is committed on the shared database).
- Red: test 114 (the trigger holds the settings advisory lock after it fires).
- Fix (`f37528f`): the trigger first takes `pg_advisory_xact_lock(private.lock_key('settings', '00000000-0000-0000-0000-000000000000'))` (decision 13). The second save's check waits until the first transaction ends; each of its reads then takes a new READ COMMITTED snapshot, so it sees the first save and raises. It takes no row lock, so it cannot deadlock with the `wallet.enabled` row lock of 03 §1.8 level 1.
- Two-session check after the fix (local stack, both rolled back): A set the lead to 16 and held 6 s; B set the cut-off to 20 2 s later.

```text
A passed check at 00:42:45
B start 00:42:47

B passed check at 00:42:51
A rollback at 00:42:51
profile|"standard"
request.expiry_before_departure|15
trip.publish_min_lead|30
```

B's check waited 4 s for A's lock and ran only when A ended; A rolled back, so B's pair was valid. No residue (the last three lines).

### R2-4 (low): two statements of this record were wrong

- Finding: the reviewer note said the trigger "runs as the writer (the owner, or a SECURITY DEFINER `admin_*` RPC)"; deferred, it runs as the role at commit. The round-1 refuted candidate called the null-operand fail-open owner-only "hardening"; through PostgREST it was the normal case (R2-1).
- Proof: the verifier's probe of R2-1, with a second deferred trigger logging `current_user`, printed `NOTICE: deferred trigger current_user=authenticated, sees lead row=0`.
- Fix: the reviewer note now describes the fixed code; the round-1 refutation keeps its text with a dated correction line under it.

### Red output of the round

`pnpm db:test` at `405e629` (the first red run):

```text
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql ........
# Failed test 110: "registry: a publish lead whose value_schema has no unit is refused, never skipped (fails closed)"
#         have: {"state": "none"}
#         want: {"hint": null, "state": "XX000", "detail": {"key": "trip.publish_min_lead"}, "message": "settings_registry_unreadable"}
# Failed test 111: "registry: deleting the request cut-off is refused (the pair rule cannot be skipped by a delete)"
#         have: {"state": "none"}
#         want: {"hint": null, "state": "XX000", "detail": {"key": "request.expiry_before_departure"}, "message": "settings_registry_unreadable"}
# Failed test 112: "registry: deleting a legal wallet ceiling is refused"
#         have: {"state": "none"}
#         want: {"hint": null, "state": "XX000", "detail": {"key": "wallet.legal.max_balance_minor"}, "message": "settings_registry_unreadable"}
# Failed test 113: "registry: deleting the profile is refused (a missing profile is never read as standard or demo)"
#         have: {"state": "none"}
#         want: {"hint": null, "state": "XX000", "detail": {"key": "profile"}, "message": "settings_registry_unreadable"}
# Failed test 114: "registry: the check takes the settings advisory lock before it reads the pair (no write skew between saves)"
#         have: false
#         want: true
# Failed test 115: "registry: a lead below the cut-off saved by a SECURITY DEFINER function and checked as authenticated is refused (the staff rows are read)"
#         have: NULL
#         want: invalid_input
# Looks like you planned 115 tests but ran 113
Failed 6/115 subtests
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql      (Wstat: 0 Tests: 115 Failed: 6)
  Failed tests:  110-115
Files=36, Tests=2522,  6 wallclock secs ( 0.37 usr  0.08 sys +  0.56 cusr  0.34 csys =  1.35 CPU)
Result: FAIL
```

`pnpm db:test` with the tests of `468fb62` on the pre-fix migration: the same six failures with the same `have` and `want` lines (tests 110 to 114 as above), and pgTAP's count right:

```text
# Failed test 115: "registry: a lead below the cut-off saved by a SECURITY DEFINER function and checked as authenticated is refused (the staff rows are read)"
#         have: NULL
#         want: invalid_input
# Looks like you failed 6 tests of 115
Failed 6/115 subtests
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql      (Wstat: 0 Tests: 115 Failed: 6)
  Failed tests:  110-115
Files=36, Tests=2522,  6 wallclock secs ( 0.36 usr  0.08 sys +  0.51 cusr  0.38 csys =  1.33 CPU)
Result: FAIL
```

### Green after the round

`pnpm db:test` at `468fb62` (the code of `f37528f` and the moved tests), after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`:

```text
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql ........ ok
Files=36, Tests=2522,  6 wallclock secs ( 0.38 usr  0.10 sys +  0.48 cusr  0.44 csys =  1.40 CPU)
Result: PASS
```

```text
rls:gen --check: OK (23 generated files up to date)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
$ eslint . --max-warnings 0            (no output, exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output, exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
sql-conventions: OK (7 migrations)
db lint: {"results":[],"message":"db lint"}
```

`pnpm verify` was not run in this round (it belongs to pass 3).

### Refuted candidates

- `idem_begin`'s `invalid_state` detail `{rpc, state: "unfinished"}` lacks 03 §1.3's `allowed` key: 03 itself uses other `invalid_state` details (update_trip's `detail.field`, send_message's `detail.reason`, a bare status in its reference accept code); every `errors.invalid_state` string of 05 is fixed text; only `detail.state` is ever read, and `idem_begin` fills it; no client code reads `detail.allowed`. Not a contract defect.

## Cross-check of the round 1 and 2 fixes, an independent Claude reviewer, Fri 13 Nov 2026

This pass is beyond S0-163's two rounds. Round 2's fixes changed security code (the registry trigger became SECURITY DEFINER and fail-closed, gained a delete trigger and an advisory lock) and no one had reviewed them, so an independent Claude reviewer cross-checked the round 1 and round 2 fixes, with planted proofs on the local stack (BEGIN..ROLLBACK, no residue) and an adversarial verifier on every candidate. Six candidates were confirmed, making four findings (two candidates are the same rename gap); two were refuted.

Red test commit: `da30b184d0302fc8970da8a253773a737be8d72e` (`test(db): B11b cross-check, rename, truncate, isolation, rl_hit keys`). Fix commit: `3ddf355216c323d7800c0c89cc4e3512073bbfc5` (`fix(db): B11b cross-check, rename, truncate, isolation, rl_hit keys`). The design amendments of X-3 and X-4 and this section are in the `docs(db): ...` commit that follows.

### X-1 (low; two candidates): a rename away and a truncate skipped the registry

- Finding: the UPDATE trigger's WHEN clause tested only `new.key`, so renaming a key of a pair away (an UPDATE of `key`) removed an operand unchecked, which R2-2's delete trigger was added to stop; nothing fired on TRUNCATE.
- Proof (verifier, `docker exec supabase_db_cousj psql -U postgres`, each in BEGIN..ROLLBACK with `set constraints all immediate`): `update public.app_settings set key = 'zz.renamed' where key = 'request.expiry_before_departure'` gave `UPDATE 1`, `SET CONSTRAINTS` and a count of 0 for the cut-off; `truncate public.app_settings cascade` gave `TRUNCATE TABLE`, `SET CONSTRAINTS`; the control delete gave `ERROR: settings_registry_unreadable DETAIL: {"key" : "request.expiry_before_departure"}`. Owner only today (no client has a write grant), and the next registry write would fail closed.
- Red: tests 119 to 121 (rename the cut-off away, rename a legal wallet ceiling away, truncate), each read inside a savepoint and asserted after its rollback, so a write wrongly accepted leaves nothing behind.
- Fix (`3ddf355`): a third deferred constraint trigger, `app_settings_registry_rename`, `after update of key ... when (old.key in (...) or old.key like 'wallet.%')` (an INSERT trigger's WHEN cannot read `old`, so it is not folded into `app_settings_registry`); and a statement-level BEFORE TRUNCATE trigger, `app_settings_registry_truncate`, on the same function, which raises `forbidden` (PT403, `{table, operation: "truncate"}`, `errors.forbidden`), the code and detail b03b's `private.forbid_update_delete` already raises for a truncate (decision 14).

### X-2 (low): under REPEATABLE READ the advisory lock no longer prevents write skew

- Finding: after the lock, only READ COMMITTED reads take a new snapshot; a REPEATABLE READ writer reads its old snapshot and can pass a pair another save has just made invalid, so R2-3's skew returns. PostgREST runs at READ COMMITTED, so only direct sessions reach it.
- Proof (verifier, two sessions on a throwaway table `public.zz_xcheck_rr` with the real settings lock key; dropped afterwards, `to_regclass` null): A (REPEATABLE READ) set the lead to 16, took the lock, read cut-off 15 and committed; B (REPEATABLE READ, its snapshot taken earlier) set the cut-off to 20, waited for the lock and then printed `B got lock at 00:55:49.010222 isolation=repeatable read sees lead=30 cutoff=20`, a stale lead.
- Red: `11-settings-registry-isolation.test.sql` test 1 (a save at REPEATABLE READ with the check immediate: `caught: no exception`).
- Fix (`3ddf355`): `check_settings_registry` refuses any isolation but READ COMMITTED before it takes the lock, as `private.audit_log_chain` does (b03c, line 136): `invalid_state` (PT409) with `{isolation, allowed: ["read committed"]}`. A local probe at SERIALIZABLE after the fix (rolled back; the lead read 30 afterwards):

```text
ERROR:  PT409: invalid_state
DETAIL:  {"isolation" : "serializable", "allowed" : ["read committed"]}
HINT:  errors.invalid_state
CONTEXT:  PL/pgSQL function private.check_settings_registry() line 18 at RAISE
```

### X-3 (medium): an action's two limits shared one counter when their windows started together

- Finding: `rl_hit` keyed a counter on `(action, subject, window_start)`, but 08 §14.2 gives one action two limits (`search_trips` 60 per 10 min and 400 per day; `search_passenger_requests` 30 and 200; messages 30 per minute and 300 per day). Whenever both windows start at the same instant (every Beirut midnight for a 10-minute and a day window, since round 1), both limits count on one row: from 00:00 to 00:10 Beirut each search adds 2, the 10-minute limit trips after 30 searches and the day counter starts double. Latent: nothing in B11b calls `rl_hit` yet.
- Proof (verifier, BEGIN..ROLLBACK, Beirut day 20770, an even number): `rl_hit('search_trips','probe-y',400,'1 day')` = 1, `rl_hit('search_trips','probe-y',3,'2 days')` = 2, `rl_hit('search_trips','probe-y',400,'1 day')` = 3, all on one row (`window_start` 2026-11-12 22:00:00+00, hits 3); the function's formulas give that same start for a 10-minute window at 00:05 Beirut; 0 probe rows after the rollback.
- Red: tests 77, 78, 81, 83 and 86 (the stored action is `<action>@<window seconds>`: the three existing lookups of `rate_limit_counters` now name `search_trips@60`, `limits.trips_per_day@86400` and `limits.contests_per_week@604800`, each assertion otherwise unchanged; test 81 is new) and tests 88 to 90 (a day window and an epoch-aligned window of e seconds, e the epoch of today's Beirut midnight, both start at that midnight whatever the hour, as a 10-minute window does from 00:00 to 00:10 Beirut).
- Fix (`3ddf355`): `rl_hit` stores `p_action || '@' || trim_scale(<window seconds>)` as the action, so each (action, window length) has its own counter and 02's primary key stays as it is. Decided by Claude (delegated), decision 15: the higher source, 02 §6.13.2, fixes the columns and the primary key `(action, subject, window_start)`, and 08 §14.1 and its New names table repeat them, so the stored key changes, not the table. 02 §6.13.2's `action` row, 08 §14.1 and the inventory row of `action` are amended (dated Fri 13 Nov 2026). The test changes above point lookups at the new stored key; no assertion is weakened (Definition of Done C3).

### X-4 (low): a 48 h purge would reset a weekly counter

- Finding: round 1 allows windows of several Beirut days (`limits.contests_per_week`, 7 days; its test "a seven-day window"), but 02 §6.13.2, 02's `job_purge_counters` and 08 §14.1, §20.7 delete a counter 48 h after `window_start`. On day 3 of the week the row would go and the count restart at 0. The design contradicts itself (08 §14.2: "5 per week").
- Proof (from the quoted text, no run needed): 08 §14.1 "Counters are purged after 48 h", 08 §14.2's contests row "5 per week", 02 §6.13.2 "Retention: 48 h", 02's jobs table and 08 §20.7 "after 48 h"; the migration's 7-day window keeps one `window_start` for 7 days.
- Fix (docs, the `docs(db): ...` commit): no purge function exists yet (B11b decision 12), so there is nothing for a pgTAP check to call now. The retention rule is amended with a dated note in 02 (the table list, §6.13.2's keys line, the jobs table) and 08 (§14.1, §20.4, §20.7): a counter is kept until `window_start` + its window's seconds (the `@` suffix of `action`, X-3) + 48 h. The four inventory rows of `private.rate_limit_counters` say "48 h after the window ends". The purge step is told on B43's card (`BUILD-STEPS.md`, a carried line with its pgTAP case: a 7-day counter survives day 3).

### Red output of the pass

`pnpm db:test` at `da30b18` (the new tests on the round 2 migration), after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`. pgTAP counts 9 failures where the harness counts 11: tests 83 and 86 run inside the `day_window` savepoint, whose rollback also rolls back pgTAP's own count, as noted in round 2.

```text
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql ..............
# Failed test 77: "rl_hit: a refused hit is not counted (it rolls back with its call)"
#         have: NULL
#         want: 2
# Failed test 78: "rl_hit: the window starts on its fixed boundary (whole minutes for a minute)"
#         have: NULL
#         want: 2026-11-13 01:00:00+00
# Failed test 81: "rl_hit: the stored action is <action>@<window seconds> (one counter per limit of an action, 08 §14.2)"
#         have: {search_trips,send_message}
#         want: {search_trips@60,send_message@60}
# Failed test 83: "rl_hit: a day window starts at Beirut midnight (03 §1.5), never UTC or the session time zone"
#         have: NULL
#         want: 2026-11-12 17:00:00-05
# Failed test 86: "rl_hit: a window of whole days starts at a Beirut midnight, the days counted from 1 Jan 1970"
#         have: NULL
#         want: 2026-11-12 00:00:00
# Failed test 88: "rl_hit: a shorter window of the same action that starts at the same Beirut midnight has its own counter"
#         have: 2
#         want: 1
# Failed test 89: "rl_hit: the day counter counts only its own hits"
#         have: 3
#         want: 2
# Failed test 90: "rl_hit: the two counters share a window start but not a row"
#         have: 1 start, 1 rows
#         want: 1 start, 2 rows
# Failed test 119: "registry: renaming the request cut-off away is refused like its delete"
#         have: {"state": "none"}
#         want: {"hint": null, "state": "XX000", "detail": {"key": "request.expiry_before_departure"}, "message": "settings_registry_unreadable"}
# Failed test 120: "registry: renaming a legal wallet ceiling away is refused"
#         have: {"state": "none"}
#         want: {"hint": null, "state": "XX000", "detail": {"key": "wallet.legal.max_balance_minor"}, "message": "settings_registry_unreadable"}
# Failed test 121: "registry: truncating app_settings is refused (forbidden), never an unchecked removal of every operand"
#         have: {"state": "none"}
#         want: {"hint": "errors.forbidden", "state": "PT403", "detail": {"table": "public.app_settings", "operation": "truncate"}, "message": "forbidden"}
# Looks like you failed 9 tests of 123
Failed 11/123 subtests
/dev/cousj-wt-b11b/supabase/tests/database/11-settings-registry-isolation.test.sql ..
# Failed test 1: "registry: a save at REPEATABLE READ is refused (the lock prevents write skew only under READ COMMITTED)"
#       caught: no exception
#       wanted: PT409
# Looks like you failed 1 test of 1
Failed 1/1 subtests

Test Summary Report
-------------------
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql            (Wstat: 0 Tests: 123 Failed: 11)
  Failed tests:  77-78, 81, 83, 86, 88-90, 119-121
/dev/cousj-wt-b11b/supabase/tests/database/11-settings-registry-isolation.test.sql (Wstat: 0 Tests: 1 Failed: 1)
  Failed test:  1
Files=37, Tests=2531,  6 wallclock secs ( 0.36 usr  0.11 sys +  0.52 cusr  0.42 csys =  1.41 CPU)
Result: FAIL
```

### Green after the pass

`pnpm db:test` at `3ddf355` (the fix, with this pass's docs on top, which change no SQL), after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`:

```text
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql .............. ok
/dev/cousj-wt-b11b/supabase/tests/database/11-settings-registry-isolation.test.sql .. ok
Files=37, Tests=2531,  6 wallclock secs ( 0.38 usr  0.11 sys +  0.57 cusr  0.41 csys =  1.47 CPU)
Result: PASS
```

```text
rls:gen --check: OK (23 generated files up to date)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions)
config-check: OK (8 migration and seed files; the local database: 21 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
$ eslint . --max-warnings 0            (no output, exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output, exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
sql-conventions: OK (7 migrations)
db lint: No schema errors found {"results":[],"message":"db lint"}
```

`pnpm verify` was not run in this pass (it belongs to pass 3).

### Refuted candidates

- `session_replication_role = replica` turns the registry's ordinary triggers off: only the owner or a restore sets it, every trigger and foreign key is then off too, and owner sessions are trusted in this design; not a defect of this step.
- The settings advisory lock sits outside 03 §1.8's lock order and could deadlock if a save made the check immediate and then took more row locks: the check takes no row lock and runs last in the default deferred mode; an `admin_*` RPC that makes it immediate is reviewed in its own step (B45).

## Final review of the cross-check fixes, Fri 13 Nov 2026

A read-only review of `da30b18`, `3ddf355` and `8b7bc38`, each candidate checked by an independent Claude verifier: one finding confirmed, three refuted. Red test commit: `b8f28b72fee6e614712bdeb975c766c83f8df5e7` (`test(db): B11b final review, the counter action format`). Fix commit: `f74be52fc5cd4af5001dc6a93e9f0e6eafb728d4` (`fix(db): B11b final review, enforce the counter action format`).

### F-1 (low): the `<action>@<window seconds>` format was not enforced

- Finding: 02 §6.13.2 defines `rate_limit_counters.action` as `<action>@<seconds>`, and the B43 purge is told to read the window from the seconds after the `@`, but the column was plain `text not null`, and `supabase/tests/fixtures/personas.sql:110` inserted the bare `fixture.action`. A purge that casts `split_part(action, '@', 2)` would fail on that row (22P02), and one that skips rows with no `@` would never delete them.
- Proof: the fixture line and the column definition (no CHECK) at `8b7bc38`; the red run below shows a bare action, two `@` and a non-numeric suffix all accepted (`have: none`). The window seconds: every limit of 08 §14.2 is whole minutes, days or weeks, and every action name in 08 §14.2 and in the rl_hit tests is lower-case letters, digits, `_` and `.` (`search_trips`, `search_passenger_requests`, `limits.trips_per_day`); but `rl_hit` built the suffix with `trim_scale(extract(epoch from p_window))`, so `interval '1.5 seconds'` was accepted and stored `@1.5` (red test 99: `have: NULL`, the call returned a hit).
- Fix (`f74be52`): `constraint rate_limit_counters_action_chk check (action ~ '^[a-z][a-z0-9_.]*@[1-9][0-9]*$')` (02 §1.2's `<table>_<what>_chk`); `rl_hit` refuses a window that is not whole seconds with `invalid_input` `{field: p_window, rule: whole_seconds}` and stores the seconds as `bigint` digits (decision 16). The fixture is now `fixture.action@60`. 02 §6.13.2's `action` row, the inventory row of `action` and BUILD-STEPS B43's carried line (the window seconds are the digits after the one `@`, now enforced by the CHECK) are amended.
- Tests (6 new, plan 123 to 129): the CHECK's definition; a bare action, two `@` and a non-numeric window refused with 23514; `search_trips@600` accepted; `rl_hit` with a 1.5 s window is `invalid_input` `whole_seconds`.

### Red output of the pass

`pnpm db:test` at `b8f28b7` (the new tests and the fixture on the cross-check migration), after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`:

```text
# Failed test 94: "rate_limit_counters_action_chk: the action is <action>@<window seconds> (02 §6.13.2)"
#         have: NULL
#         want: CHECK ((action ~ '^[a-z][a-z0-9_.]*@[1-9][0-9]*$'::text))
# Failed test 95: "rate_limit_counters: a bare action with no @<seconds> is refused"
#         have: none
#         want: 23514
# Failed test 96: "rate_limit_counters: an action with two @ is refused"
#         have: none
#         want: 23514
# Failed test 97: "rate_limit_counters: a window that is not whole seconds in digits is refused"
#         have: none
#         want: 23514
# Failed test 99: "rl_hit: a window that is not whole seconds is invalid_input"
#         have: NULL
#         want: {"rule": "whole_seconds", "field": "p_window"}
# Looks like you failed 5 tests of 129
Failed 5/129 subtests
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql            (Wstat: 0 Tests: 129 Failed: 5)
  Failed tests:  94-97, 99
Files=37, Tests=2537,  7 wallclock secs ( 0.40 usr  0.08 sys +  0.49 cusr  0.46 csys =  1.43 CPU)
Result: FAIL
```

### Green after the pass

`pnpm db:test` at `f74be52`, after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`:

```text
/dev/cousj-wt-b11b/supabase/tests/database/10-private-helpers.test.sql .............. ok
All tests successful.
Files=37, Tests=2537,  6 wallclock secs ( 0.37 usr  0.10 sys +  0.57 cusr  0.40 csys =  1.44 CPU)
Result: PASS
```

A local probe, each block rolled back: the old fixture value is refused, and the stored seconds parse as integers.

```text
begin; insert into private.rate_limit_counters (action, subject, window_start) values ('fixture.action', 's', now()); rollback;
ERROR:  new row for relation "rate_limit_counters" violates check constraint "rate_limit_counters_action_chk"
begin; select private.rl_hit('search_trips', 'proof', 5, interval '10 minutes'); select private.rl_hit('search_trips', 'proof', 5, interval '7 days');
select action, split_part(action, '@', 2)::bigint as window_s from private.rate_limit_counters where subject = 'proof' order by 1; rollback;
       action        | window_s
---------------------+----------
 search_trips@600    |      600
 search_trips@604800 |   604800
```

```text
rls:gen --check: OK (23 generated files up to date)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
$ eslint . --max-warnings 0            (no output, exit 0)
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output, exit 0)
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
sql-conventions: OK (7 migrations)
```

`pnpm verify` was not run in this pass (it belongs to pass 3).

### Refuted candidates

- A whole-day window ends at a Beirut midnight (167 h or 169 h over a DST change), not at `window_start` + its seconds: the rule is "48 h after the window ends", the seconds clause only glosses it, and the worst case purges 47 h after the real end, when the counter is already dead.
- The table owner can `ALTER TABLE public.app_settings DISABLE TRIGGER`: owner power over its own table is the trust class already placed out of scope (the `session_replication_role` candidate above), and no non-owner has a write grant.
- The isolation guard's `invalid_state` detail is `{isolation, allowed}`, not 03 §1.3's `{state, allowed}`: 03 already uses other detail keys for `invalid_state` (`field`, `reason`), the guard follows b03c's merged `audit_log_chain`, and no client parses it.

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
6. `lock_key(kind, id)` is the first 64 bits of `md5(kind ':' id)`, immutable, the same on every server; a null kind or id raises `XX000 lock_key_null` (round 1: a null key took no lock).
7. `rl_hit` keeps 08 §14's four arguments (it is not a job, so no `p_now`; `now()` is the transaction's time); a window of whole days starts at a Beirut midnight (03 §1.5, "today"), the days counted from 1 Jan 1970, and ends at the Beirut midnight that many days later; a shorter window is aligned on the epoch; never the session zone (round 1: first written as UTC days, which 03 §1.5 refuses); `detail.limit` is the limit's number; a null limit or a window that is not positive is `invalid_input`.
8. `emit` returns `void` and does nothing until B13.
9. The 03 §1.6 rows: a duration or distance is an integer whose unit is in its `value_schema` (`"unit"`, 06 §11's example), in the unit 03 writes the default in, except the windows with a minute-scale demo value, stored in minutes (`contest.window` 1440, `release.t2_window` 1440, `trip.auto_close_after` 120); bounds are only `minimum` (and 0–100 for percentages, 0–1 for the leg factor); `setting_group` is the key's first segment; `description_key` is `settings.<key>.help`; the `profile` row (`standard` | `demo`, member) is created because the registry rule reads it; `editable = false` for every `features.*` flag (06 §9.10), the legal ceilings, `wallet.enabled` (its own RPC, 06 §11) and 06 §9.9's read-only rules (`cancel.driver_reason_max_chars`, `chat.read_only_after_trip`, `chat.purge_after_trip`, `reliability.window`, `moderation.suspend_days`, `moderation.ban_requires_admin`). 03 §1.6 rows only: 06's `moderation.*_target_h`, `wallet.withdrawals_paused`, 04's `eta.*`/`traffic.*`, `live.start_offset_s` and X5's `urgence.numbers` come with their own steps.
10. The demo column of 03 §1.6 is not stored: 02 §6.11.8 has no column for it and 03 does not say how the override is applied; the timing-profile switch (06 §9.10, CON-8, B45) brings it. Until then `setting()` returns the stored value.
11. The registry rules are one deferred constraint trigger on `app_settings` (06 AC-18: the registry is stored in the database, so every write path is checked, `admin_update_settings` included, and one save may change both keys of a pair). It also enforces 03 §1.6's "product wallet values ≤ the legal ones". The refusal is `invalid_input` with `{field, rule, than}`.
12. The purge job's name in the inventory is 02's `private.job_purge_counters` (02 §6.13 retention table); 03 §6's `privacy-retention` job also lists `idempotency_keys`: whichever step writes the retention jobs reconciles the two.
13. Round 2: the registry trigger fails closed (an operand it cannot read raises `XX000 settings_registry_unreadable` with `{key}`: a programming or configuration error, like `setting_missing`, so no 03 §1.3 code and no `errors.<code>` string), checks a delete like an update (a second deferred constraint trigger, `app_settings_registry_delete`), is SECURITY DEFINER (a deferred trigger runs as the role at commit) and first takes one transaction advisory lock, `private.lock_key('settings', '00000000-0000-0000-0000-000000000000')` (a singleton object, so the nil uuid), which serialises the cross-key checks of concurrent saves (03 §1.8 has no settings level; the lock is taken at commit, after the save's own writes, and with no row lock).
14. Cross-check: a rename of a registry key is checked like its delete (a third deferred constraint trigger, `app_settings_registry_rename`, `after update of key`); a truncate of `app_settings` raises `forbidden` (PT403, `{table, operation}`), as b03b's `forbid_update_delete` does for an append-only table; the check refuses any isolation but READ COMMITTED with `invalid_state` (PT409, `{isolation, allowed}`), as b03c's audit chain does.
15. Cross-check: `rl_hit` stores the action as `<p_action>@<window seconds>` (`trim_scale`, so `search_trips@600`), so each (action, window length) has its own counter; 02 §6.13.2's columns and primary key stay (the higher source), and its `action` row, the retention (48 h after the window ends) and 08 §14.1, §20.4, §20.7 are amended with a dated note; the purge step is told on B43's card.
16. Final review: `rate_limit_counters_action_chk` enforces the format, `^[a-z][a-z0-9_.]*@[1-9][0-9]*$` (an action name of lower-case letters, digits, `_` and `.`, as every name in 08 §14.2 and the tests; one `@`; a positive whole number of seconds with no leading zero, since `rl_hit` refuses a window that is not positive); `rl_hit` refuses a window that is not whole seconds (`invalid_input`, rule `whole_seconds`, a new rule name beside `positive` and `required`) rather than round it, and stores the seconds with `::bigint` in place of decision 15's `trim_scale` (the same digits for every whole window).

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

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43155247811 on 365e142 (success); no later nightly has run yet
- [x] C3 No test deleted, skipped or weakened (the two corrections above are recorded; the cross-check points three `rate_limit_counters` lookups at the new stored key, X-3)

### D. Compatibility

- [x] D1–D4 N/A (no screen)
- [x] D5 Backend change compatible with the last tagged app build: new private objects and rows only

### E. Accessibility

- [x] X1–X4 N/A (no screen)

### F. Security and privacy

- [x] F1 `pnpm security:all`: N/A, the command does not exist until B50 (audit §3.10)
- [x] F2 Section 08 §23.1 checklist (after pass 2): done (below)
- [x] F3 This step's row of section 08 §23 (pass 3): schema test-first, matrix and generator, coverage OK, Splinter `db:advisors: OK` in the verify output above, inventory rows (the inventory check is B11c)
- [x] F4 Security-critical: the second review round and `/security-review` with the cross-check (pass 2, round 2 above)

### G. Docs

- [x] G1 Docs per 09 §3.6 (`docs:check` green)
- [x] G2 CHANGELOG "Unreleased", `docs/steps-status.yaml` notes, decisions log
- [x] G3 No visible string added; the codes raised (`account_inactive`, `driver_attestation_required`, `idempotency_key_reused`, `invalid_state`, `rate_limited`, `invalid_input`, `forbidden`) are 03 §1.3's and get their `errors.<code>` strings when a screen first uses them (the i18n check refuses unused keys, as B09)

### H. Evidence

- [x] H1 Demo clip: N/A (backend)
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

- The diff is about 1,200 lines, of which 193 are generated tests (`rls:gen`) and 110 inventory rows.
- `private.check_settings_registry` is SECURITY DEFINER (round 2): its triggers are deferred, so they fire as the role in force at commit (`authenticated` for an `admin_*` RPC called through PostgREST), and as the owner it reads the staff rows RLS would hide. It fails closed on an operand it cannot read, checks a rename like a delete, refuses a truncate and any isolation but READ COMMITTED, and takes the settings advisory lock first.
- `rate_limit_counters.action` holds `<action>@<window seconds>` (cross-check X-3); a caller passes the bare action name to `rl_hit`.
- The registry rule is deferred to commit: a test (or an RPC that wants the error at the statement) uses `set constraints app_settings_registry immediate`.

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ item F2 of the Definition of Done says the 08 §23.1 checklist is "done (below)", but this record has no such checklist: it was never written, and F2 should not have been ticked. The review rounds, `/security-review` and the cross-checks above are recorded; the checklist is not. "B11c is still to come" (Brief and concept rows) was true when it was written; B11c merged as #92.
