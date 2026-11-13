# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Fri 13 Nov 2026). Fictitious data only; every Vault value in the tests is a
fictitious test value inside a rolled-back transaction.
-->

## Step

Step: B13a · Inbox, outbox and push-token schema (B13 · Push plumbing and the in-app inbox, split in three)
Issue: #95
Design: 01 §10.1, §4 row 16, §21 (ARCH-8); 02 §1.1, §6.6 (P1-DB-4), §12.2; 03 §1.1, §1.7, §3.20, §4.1, §4.13, §6, T-OUT-1, T-OUT-3, T-OUT-4, RC-22; 08 §6.3, §14, §23 P1.5
Security-critical: yes. The card's subject (the notification rail, a migration with policies and SECURITY DEFINER RPCs) and the diff's `security-critical` paths of `.github/labeler.yml` (`supabase/**`, `security/rls-matrix.yaml`, `security/rpc-matrix.yaml`, `security/splinter-allow.yaml`, `**/vitest*.config.*`, `packages/api-client/**`).
Lanes on the pull request: none (no screen)

## Goal and scope

Built on the unmerged B12 branch (`step/b12-realtime`, PR #94); B11c and earlier are on `main`. B13 is split in three (decision 1): this step is the database part, which needs no account. Delivered, in `supabase/migrations/20261113120000_b13a_push_outbox.sql`:

- `pg_net` (in `extensions`) and `pg_cron`, as 02 §1.1 names them; the setting `limits.push_tokens_per_day` = 10 (08 §14).
- `public.notifications` (the inbox, the source of truth; SELECT own rows, every account state; `id` a uuid, decision 2), `private.notification_outbox` and `public.push_tokens` (RLS on, no policy, no grant), with 02 §6.6's columns, CHECKs and indexes.
- `private.push_catalogue(event)`: 03 §3.20's event catalogue (push or in-app, the generic `push.*` key, the priority).
- `private.emit` complete (B11b's stub had its signature): the inbox row, one per dedupe key, with its `notification.created` broadcast on `user:<recipient>` (B12); for a push event of a member with a token, one outbox row (unique dedupe key); never to the actor (`auth.uid()`), never to a member who blocked the actor; a low event in quiet hours waits for 07:00 Beirut; ctx flat with no coordinate key.
- `register_push_token(p_token, p_platform, p_app_version)` (not deleted; an Expo token; 10 a Beirut day; a token another member holds moves to the caller) and `unregister_push_token(p_token)` (own token only, natural idempotency).
- `svc.outbox_claim(batch)` (1 to 100, `FOR UPDATE SKIP LOCKED`, sending with one more attempt, the recipient's tokens and the keys but never the inbox ctx; a due row with no token left is `cancelled`), `svc.outbox_mark(results)` (only a sending row moves, once; back-off 2^attempts minutes; dead at `notify.max_attempts`; an error is a code), `svc.push_receipts_due()` (tickets sent 15 to 30 minutes ago, with their tokens) and `svc.prune_push_token(token)`.
- `private.call_function(name)`: the pg_net wake of `notify-dispatch` or `push-receipts`, only with the Vault entries `internal_functions_url` and `internal_functions_secret`, with the signed header `x-internal-auth: v1:<seconds>:<HMAC>` instead of the secret (decision 3); the outbox's statement trigger `notification_outbox_wake` (a row due now); `private.job_outbox_sweep(p_now)` and `private.job_push_receipts(p_now)`, scheduled by pg_cron as `outbox-sweep` (`* * * * *`) and `push-receipts` (`11-59/15 * * * *`), each with its `job_runs` row.

Also: the matrix rows (`security/rls-matrix.yaml`, `security/rpc-matrix.yaml`, drafted by Claude, decision 6), the generated pgTAP, the fixture rows, the hand-written `supabase/tests/database/13-push-outbox.test.sql` (109 tests), 33 `docs/data-inventory.yaml` rows, `database.types.ts` and the ERD regenerated, two splinter allow-list entries with their reasons, and the integration test `tools/push/push-token.int.test.ts` (the token RPCs through PostgREST).

Left out, by the split: the Edge Functions `notify-dispatch` and `push-receipts`, the `PushProvider` (`ExpoPushProvider` on a configurable URL, `FakePushProvider`), the fake Expo Push server, `pnpm functions:test` (Deno 2.1.4, the edge runtime's), exposing `svc` in PostgREST, the end-to-end duplicate run and the p95 against the fake server (B13b, with the two carried items of the card: the Edge Function reload time and lint rule (4) of 09 §2.6); the Firebase project, the EAS credentials, the clip, the lock-screen screenshot and the phone p95 (B13c). By other steps: retention (`job_retention_notifications`, B43's `privacy-retention`), `mark_notifications_read`, `list_notifications` and the app's registration (B25), the message collapse and the staff digest (B35, 06 §12).

## Brief and concept rows

F-11 and F-12 (notifications about trips and requests) stay `planned`; each now names `supabase/tests/database/13-push-outbox.test.sql` as evidence (`docs/rcm.yaml`).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(db): B13a, the inbox, outbox and push-token tests, red`), full SHA as built on top of B12 (not yet rebased on `main`): `fca8a883fcdf0cae9e639613c711929a0c84beda`

Red output of that commit (`pnpm db:test`, trimmed): the fixtures insert into tables that do not exist yet, so every file that loads them stops there; the files that load no fixtures pass.

```text
     37 psql:/dev/cousj-wt-b13/supabase/tests/fixtures/personas.sql:117: ERROR:  relation "public.notifications" does not exist
/dev/cousj-wt-b13/supabase/tests/rls/public.push_tokens.test.sql                 (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
  Non-zero exit status: 3
  Parse errors: No plan found in TAP output
/dev/cousj-wt-b13/supabase/tests/rpc/register_push_token.test.sql                (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
  Non-zero exit status: 3
  Parse errors: No plan found in TAP output
/dev/cousj-wt-b13/supabase/tests/rpc/svc.outbox_claim.test.sql                   (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
  Non-zero exit status: 3
  Parse errors: No plan found in TAP output
Files=48, Tests=494,  5 wallclock secs ( 0.17 usr  0.11 sys +  0.57 cusr  0.32 csys =  1.17 CPU)
Result: FAIL
```

Changed after the red commit, in the build commit (each a fix of the test, not of what it proves):

- `13-push-outbox.test.sql`: the quiet-hours rows use fixed instants in January 2030, so whether a row is due no longer depends on the hour of the run, and two rows due now (`invite.created`, `invite.accepted`) take over the claim and mark cases; `svc.prune_push_token`'s boolean is read through `to_jsonb`; the `job_runs` checks find the row by `id` above the count before the run and by its `rows` (the minute's cron run commits its own row meanwhile); one assertion more (109).
- The fixtures give U-ACC an inbox row too, so the generated "another member" read of `notifications` is not "0 of 0" (the generated test failed on it).
- Three assertions of B11b's `10-private-helpers.test.sql`, written for `emit`'s stub, changed with it (CLAUDE.md "a test would have to change after it was written": decided by Claude, delegated, decision 5): `emit` joins the SECURITY DEFINER helpers (it writes tables now); the stub's example event `booking.accepted` is not in 03 §3.20's catalogue, so the same "accepts the §1.7 arguments" case uses `request.accepted`; `limits.push_tokens_per_day` joins the list of staff settings. None is weaker: each still asserts what it asserted, on the completed function.
- The integration test `tools/push/push-token.int.test.ts` was written after the migration (B3), and first failed on its own assumption (the live account id is GoTrue's, not the fixture's); it reads the JWT's `sub` now.

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main):

VERIFY_PENDING (pass 3: `pnpm verify` after the rebase on `main`, once B12 is merged; not run in this session)

Green outputs on the build commit `55c6033dc2e8695cc7cac8a1b24bbe4a549f7e7e`, after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts` on the local stack (no `pnpm verify` was run):

```text
$ pnpm db:test
/dev/cousj-wt-b13/supabase/tests/database/10-private-helpers.test.sql .............. ok
/dev/cousj-wt-b13/supabase/tests/database/13-push-outbox.test.sql .................. ok
/dev/cousj-wt-b13/supabase/tests/rls/private.notification_outbox.test.sql .......... ok
/dev/cousj-wt-b13/supabase/tests/rls/public.notifications.test.sql ................. ok
/dev/cousj-wt-b13/supabase/tests/rls/public.push_tokens.test.sql ................... ok
/dev/cousj-wt-b13/supabase/tests/rpc/register_push_token.test.sql .................. ok
/dev/cousj-wt-b13/supabase/tests/rpc/svc.outbox_claim.test.sql ..................... ok
/dev/cousj-wt-b13/supabase/tests/rpc/svc.outbox_mark.test.sql ...................... ok
/dev/cousj-wt-b13/supabase/tests/rpc/svc.prune_push_token.test.sql ................. ok
/dev/cousj-wt-b13/supabase/tests/rpc/svc.push_receipts_due.test.sql ................ ok
/dev/cousj-wt-b13/supabase/tests/rpc/unregister_push_token.test.sql ................ ok
Files=48, Tests=3045,  9 wallclock secs ( 0.45 usr  0.15 sys +  0.64 cusr  0.61 csys =  1.85 CPU)
Result: PASS
$ pnpm rls:gen --check
rls:gen --check: OK (32 generated files up to date)
$ node security/config-check.ts --db
config-check: OK (10 migration and seed files; the local database: 23 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent, pg_net, pg_cron; no schema tests, no test extension)
$ node security/matrix-coverage.ts
matrix-coverage: OK (20 tables, 9 column restrictions, 9 public/svc functions, 1 topic prefixes)
$ node security/inventory-check.ts
inventory-check: OK (163 columns, each with its docs/data-inventory.yaml entry)
$ pnpm db:types --check
db:types: OK (packages/api-client/src/database.types.ts matches the database)
$ node tools/docs/erd.ts --check
erd: OK (docs/generated/erd.md matches the database)
$ node tools/checks/sql-conventions.ts
sql-conventions: OK (9 migrations)
$ node tools/checks/rpc-coverage.ts
rpc-coverage: OK
$ pnpm db:lint
No schema errors found
$ pnpm db:advisors
  note: WARN authenticated_security_definer_function_executable (..._public_register_push_token_p_token text, p_platform public.device_platform, p_app_version text)
  note: WARN authenticated_security_definer_function_executable (..._public_unregister_push_token_p_token text)
$ node tools/security/canary.ts
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
$ node security/config-check.ts --db   (after the pgTAP and canary runs)
config-check: OK (10 migration and seed files; the local database: 27 schemas, ...; no schema tests, no test extension)
$ pnpm int:test
 Test Files  2 passed (2)
      Tests  15 passed (15)
$ pnpm lint
$ pnpm typecheck
$ pnpm format:check
All matched files use Prettier code style!
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check
i18n: OK (35 keys, 50 source files)
$ pnpm env:check
env:check: OK (5 example files, 132 names, no values)
$ pnpm --filter @cousj/tools test
 Test Files  49 passed (49)
      Tests  919 passed (919)
Branches     : 92.45% ( 1385/1498 )
Lines        : 96.94% ( 1938/1999 )
```

`pnpm lint` and `pnpm typecheck` print nothing but their command when they pass. The advisors' two WARNs are the allow-listed entries (`security/splinter-allow.yaml`, with their reasons); `db:advisors` exits 0. `pnpm functions:test` does not exist yet: it arrives with the first Edge Function, in B13b.

### Done-when, B13a's share

- (1) Deno tests: B13b (no Edge Function in this step).
- (2) 50 retried sends give 0 duplicates, at the database boundary: `13-push-outbox.test.sql` emits 50 events twice each (50 outbox rows), fails the whole first round with a retryable `http_503`, lets the back-off pass, claims and marks the retry, then sends every mark a second time: `{"marked": 50, "skipped": 0}`, then `{"marked": 0, "skipped": 50}`, a third claim finds `[]`, and the rows hold `{"sent": 50, "tickets": 50, "attempts": 100}`: 0 duplicates. The same file proves one row per dedupe key (T-OUT-3) and that a claimed row is not claimed again. The end-to-end run against the fake Expo Push server, with parallel dispatchers, is B13b's.
- (3) The phone clip and the lock-screen screenshot: B13c.
- (4) p95 under 10 s over 20 sends, outbox row to the fake server: B13b (it needs `notify-dispatch` and the fake server); on the phone: B13c.

### Proofs on the local stack (each read-only or rolled back)

The pg_net queue is readable by PUBLIC, and a migration cannot revoke it (the reason for decision 3), read on the local database after `pnpm db:reset`; the revoke ran inside `begin … rollback`:

```text
http_request_queue|supabase_admin|{supabase_admin=arwdDxtm/supabase_admin,=arwdDxtm/supabase_admin}
_http_response|supabase_admin|{supabase_admin=arwdDxtm/supabase_admin,=arwdDxtm/supabase_admin}
anon|t
authenticated|t
WARNING:  no privileges could be revoked for "http_request_queue"
WARNING:  no privileges could be revoked for column "headers" of relation "http_request_queue"
```

The same probe, before the migration existed, showed `net.http_post` executable by `anon`, `authenticated` and `service_role` too (granted by `supabase_admin`). `net` is not one of PostgREST's schemas, so no client reaches it through the API; the queued header carries a signature over a timestamp, never the secret, and pgTAP checks that the queued headers do not contain the secret.

The two jobs run live: after `pnpm db:reset`, two minutes later,

```text
outbox-sweep|2|t|0
outbox-sweep|succeeded|2
```

(`private.job_runs`: job, runs, finished, errors; `cron.job_run_details`: job, status, runs.) With no Vault entries locally, the sweep wakes nothing.

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [ ] Pass 2 review, round 1: `/code-review high` and an independent Claude reviewer (to come; not run in this session)
- [ ] Pass 2 review, round 2: required (security-critical) (to come)
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical) (to come)
- [ ] Pass 3 verify: after the rebase on `main` once B12 is merged (VERIFY_PENDING)
- [x] Pass 4 document and evidence (this record, the docs below), except what pass 3 adds
- Review record: none yet.

## Decisions (decided by Claude, delegated; in `docs/decisions-log.md`, the B13a rows)

1. B13 is split in three at this seam: B13a (this step, about 1,700 changed lines without the generated files), B13b (the Edge Functions, the provider, the fake Expo Push server, `functions:test`, Done-when (1), (2) end to end, (4) on the fake server, and the card's two carried items), B13c (the student's Firebase and EAS credentials, (3), (4) on the phone). `BUILD-STEPS.md` B13, `docs/steps-status.yaml`, `docs/steps.md`.
2. `notifications.id` is a uuid (02 §6.6.1 said bigint identity), so B12's `notification.created {notification_id: uuid}`, its tests and `private.broadcast` stand unchanged; `notification_outbox.notification_id` follows. 02 §6.6.1 and §6.6.2 amended. For the student to confirm.
3. The wake sends `x-internal-auth: v1:<unix seconds>:<hex HMAC-SHA256(secret, name ':' seconds)>`, not the secret (01 §4 row 16 amended), because PUBLIC can read `net.http_request_queue` (proof above); the address is the Vault entry `internal_functions_url` (01 §21 amended), so no admin setting and no session can point the signed wake elsewhere; with either entry missing, an address that is not http(s) or a secret under 32 characters, nothing is queued. B13b verifies the header within a short window; B16's deploy script should revoke PUBLIC on schema `net` as `supabase_admin` (open item). For the student to confirm.
4. `register_push_token` takes `p_app_version` (02 §6.6.3's column is not null; 03 §4.1 amended) and counts 10 a Beirut day (`limits.push_tokens_per_day`, the "new" setting of 08 §14). `svc.push_receipts_due()` reads rows sent 15 to 30 minutes ago, so each 15-minute run reads each ticket once with no stored mark (03 §3.20 step 5 amended). A due row whose recipient has no token left is `cancelled` with `no_token` at claim time.
5. The catalogue is `private.push_catalogue`; an event outside it is `invalid_input`. Where 03 gives a role its own push column, the row is the push case and the emitting step refines it. The three B11b assertions changed with the stub (above).
6. The matrix cells of the three tables, the two token RPCs and the four `svc` functions are drafted by Claude from 02 §6.6, §12.2 and 03 §1.1, §4.1, §4.13.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#95, with the split; the three-way split is recorded in `BUILD-STEPS.md` and the decisions log)
- [x] A2 Only files this step needs; no drive-by refactor (the three B11b assertions changed because the stub they pinned is completed here)
- [x] A3 No new dependency: pg_net and pg_cron are extensions of the Supabase image that 01 §3.2 and 02 §1.1 already list (pg_net Apache-2.0, pg_cron PostgreSQL licence, both in 01's licence sources); no npm package, no service
- [x] A4 Design followed; deviations recorded and the design amended: 01 §4 row 16 and §21, 02 §6.6.1 and §6.6.2, 03 §3.20 step 5 and §4.1, `BUILD-STEPS.md` B13

### B. Tests

- [x] B1 Unit tests: N/A for TypeScript code (no new tool code); the tools suite stays green (above)
- [x] B2 pgTAP for every new table, policy, grant, RPC, trigger and job: the generated files of the three tables and six functions, `private-helpers.test.sql` (the five new private functions), `13-push-outbox.test.sql` (109 tests); matrix rows and generated tests in sync (`rls:gen --check`)
- [x] B3 Integration test for every new RPC path the app calls: `tools/push/push-token.int.test.ts` (register, unregister, the token table unreadable, a bad token, anon, the inbox through RLS); the `svc` functions are B13b's to call over PostgREST
- [x] B4 Maestro flow: N/A (no screen; the app registers its token in B25)
- [x] B5 Negative tests: anon, svc and every persona per the matrix; invalid tokens, platforms, versions, batches, results, ticket shapes and error codes; the rate limit at the eleventh registration; a deleting account; replays (dedupe key, a second mark, a second unregister, a second prune)
- [x] B6 Golden data: none changed

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit: pass 3 (VERIFY_PENDING)
- [ ] C2 Latest nightly on main green: checked at pass 3
- [x] C3 No test deleted, skipped or weakened (the three B11b assertions, above, assert the same on the completed function)

### D. Compatibility (tier: T-min)

- [x] D1 Borrowed Android phone: N/A (no screen; the phone check is B13c)
- [x] D2 Emulator: N/A (no flow changed)
- [x] D3 T-std: N/A (no screen)
- [x] D4 Offline / poor network: N/A (no client code; the outbox's retries are the server's own, tested above)
- [x] D5 Backend change compatible with the last tagged app build: no app build calls these RPCs yet; nothing existing changed its contract (`private.emit` kept its signature)

### E. Accessibility

- [x] X1–X4 N/A (no screen, no console page)

### F. Security and privacy

- [ ] F1 `pnpm security:all`: pass 3
- [x] F2 Section 08 §23.1 checklist (below)
- [x] F3 This step's row of 08 §23 (P1.5, the database part): generic lock-screen keys only (`generic_key` is a `push.*` key by CHECK; a claim never returns ctx), tokens never readable by a client (no grant; the int test), tokens deleted at logout and on DeviceNotRegistered, no push about a member who blocked the actor; the lock-screen screenshot is B13c's
- [ ] F4 Security-critical: the second round and `/security-review` with the cross-check (to come)

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → RLS on, matrix rows, `data-inventory.yaml` rows (33)
- [x] New function → `security definer` template, `revoke … from public, anon`, `rpc-matrix.yaml` row, a rate limit on the user-triggered `register_push_token`; `unregister_push_token` and the `svc` functions are naturally idempotent or once per row
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (the caller is `auth.uid()`)
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures or logs (fictitious Expo tokens and Vault values inside rolled-back transactions)
- [x] Logs and notifications checked for personal data: `last_error` is a code (CHECK in `svc.outbox_mark`), `job_runs.error` an SQLSTATE, the outbox holds no text and no token
- [x] Dossier section and the 08 §2 matrix evidence path: no new 08 §2 row; the inventory rows feed 08 §20.4

### G. Docs

- [x] G1 Docs per 09 §3.6: the design amendments above; `docs/steps.md` regenerated (`docs:gen`); `docs/generated/erd.md` regenerated
- [x] G2 `docs/rcm.yaml` evidence (F-11, F-12); `docs/steps-status.yaml` (B13 split, B13a in progress); `CHANGELOG.md` "Unreleased"
- [x] G3 All strings are i18n keys: no visible string in this step (the `push.*` texts arrive with `notify-dispatch` in B13b)

### H. Evidence

- [x] H1 Demo clip: N/A (backend)
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

- The pg_cron jobs run in every local and CI database from this migration on: `outbox-sweep` every minute (a `job_runs` row each time, wakes nothing without Vault entries) and `push-receipts` every 15 minutes. pgTAP runs are unaffected (they see only committed rows); the `job_runs` checks of `13-push-outbox.test.sql` are written for it.
- `svc` is not yet in PostgREST's `api.schemas` (`supabase/config.toml`): B13b adds it with the functions that call it.
- Open for B16: revoke PUBLIC on schema `net` and its tables as `supabase_admin` in the deploy script (a migration runs as `postgres` and cannot).
- Size: about 1,715 changed lines without the generated files (2,299 with them), of which 363 are the 33 inventory rows.
