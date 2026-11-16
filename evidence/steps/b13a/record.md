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
- `private.emit` with 03 §1.7's signature (B11b's stub had it; DL-17's operation key for bulk operations is B36's, round 1 R1-4): the inbox row, one per dedupe key, with its `notification.created` broadcast on `user:<recipient>` (B12); for a push event of a member with a token, one outbox row (unique dedupe key); never to the actor (`auth.uid()`), never to a member who blocked the actor; a low event in quiet hours waits for 07:00 Beirut; ctx flat with no coordinate key.
- `register_push_token(p_token, p_platform, p_app_version)` (not deleted; an Expo token; 10 new or moved tokens a Beirut day, a refresh of the caller's own not counted (round 1 R1-2); a token another member holds moves to the caller) and `unregister_push_token(p_token)` (own token only, natural idempotency).
- `svc.outbox_claim(batch)` (1 to 100, `FOR UPDATE SKIP LOCKED`, sending with one more attempt, the recipient's tokens and the keys but never the inbox ctx; a due row with no token left is `cancelled`; each row with its `attempt`, the claim's token), `svc.outbox_mark(results)` (only a row still sending under the result's `attempt` moves, once (round 1 R1-1); back-off 2^attempts minutes; dead at `notify.max_attempts`; an error is a code), `svc.push_receipts_due()` (tickets sent 15 to 35 minutes ago, with their tokens; round 1 R1-3) and `svc.prune_push_token(token)`.
- `private.call_function(name)`: the pg_net wake of `notify-dispatch` or `push-receipts`, only with the Vault entries `internal_functions_url` and `internal_functions_secret`, with the signed header `x-internal-auth: v1:<seconds>:<HMAC>` instead of the secret (decision 3); the outbox's statement trigger `notification_outbox_wake` (a row due now); `private.job_outbox_sweep(p_now)` and `private.job_push_receipts(p_now)`, scheduled by pg_cron as `outbox-sweep` (`* * * * *`) and `push-receipts` (`11-59/15 * * * *`), each with its `job_runs` row.

Also: the matrix rows (`security/rls-matrix.yaml`, `security/rpc-matrix.yaml`, drafted by Claude, decision 6), the generated pgTAP, the fixture rows, the hand-written `supabase/tests/database/13-push-outbox.test.sql` (109 tests; 125 after round 1), 33 `docs/data-inventory.yaml` rows, `database.types.ts` and the ERD regenerated, two splinter allow-list entries with their reasons, and the integration test `tools/push/push-token.int.test.ts` (the token RPCs through PostgREST).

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

`aa7dd89dab20de90bc513e1762e4fe9c9a2e9224` (`fix(db): B13a round 1, claim attempts, token refreshes, receipts`); the commits after it change only this record and design, decisions-log and BUILD-STEPS text. After the rebase on `main` `789d34f` (B12 merged), the red test commit is `d92ac24815aa6a0e61ca7aa7e0dadb08de97a501`; the SHAs quoted in the sections below are the pre-rebase ones. `pnpm verify` on the branch head `8098e70`, Fri 13 Nov 2026, on a fresh local stack with nothing else running (the second `Result: FAIL` is the canary run, which must fail on the planted file alone; `canary: OK` follows it):

```
$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && node tools/checks/rpc-coverage.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm rls:gen --check && pnpm db:test && node security/config-check.ts --db && node security/matrix-coverage.ts && node security/inventory-check.ts && pnpm db:types --check && pnpm int:test && node tools/docs/erd.ts --check && node tools/security/canary.ts && pnpm db:lint && pnpm db:advisors && pnpm idp:test
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/api-client test:       Tests  7 passed (7)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  71 passed (71)
apps/mobile test: Tests:       331 passed, 331 total
tools test:       Tests  920 passed (920)
check-dist: OK (12 files, no inline script, no forbidden string)
rls:gen --check: OK (32 generated files up to date)
Files=48, Tests=3061,  9 wallclock secs ( 0.46 usr  0.11 sys +  0.66 cusr  0.51 csys =  1.74 CPU)
Result: PASS
config-check: OK (10 migration and seed files; the local database: 23 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent, pg_net, pg_cron; no schema tests, no test extension)
matrix-coverage: OK (20 tables, 9 column restrictions, 9 public/svc functions, 1 topic prefixes)
inventory-check: OK (163 columns, each with its docs/data-inventory.yaml entry)
db:types: OK (packages/api-client/src/database.types.ts matches the database)
      Tests  15 passed (15)
erd: OK (docs/generated/erd.md matches the database)
Files=48, Tests=3061, 11 wallclock secs ( 0.54 usr  0.18 sys +  0.70 cusr  0.68 csys =  2.10 CPU)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 29 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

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
- [x] Pass 2 review, round 1: Claude `/code-review high` on the diff, each candidate checked by an independent Claude verifier (S0-162): 9 confirmed entries (6 distinct findings: 1 high, 1 medium, 4 low), 5 fixed in code and 1 by a design amendment, 2 refuted (Round 1 below)
- [x] Pass 2 review, round 2: an independent Claude reviewer on the fixed diff, each candidate checked by an independent Claude verifier: 2 confirmed (both low), 3 refuted; both fixed by documentation, no code changed (Round 2 below)
- [x] Pass 2 `/security-review` with the independent cross-check: run in the same round, its candidates pooled with the reviewer's and each checked by the verifier (Round 2 below)
- [x] Pass 2 cross-check of the round 2 fixes: an independent Claude reviewer on the round-2 documentation fixes, its candidate checked by an independent Claude verifier: 1 confirmed (medium), 0 refuted; fixed by documentation, no code changed (Cross-check of the round 2 fixes below)
- [x] Pass 3 verify: rebased on `main` `789d34f`, `pnpm verify` green on `8098e70` (above); `pnpm security:all` N/A until B50 (audit §3.10); 08 §23's row (F3 below)
- [x] Pass 4 document and evidence (this record, the docs below), except what pass 3 adds
- Review record: Round 1 and Round 2 below.

## Round 1, /code-review high, Fri 13 Nov 2026

Claude `/code-review high` on the diff, each candidate checked by an independent Claude verifier (S0-162). 9 confirmed entries, which are 6 distinct findings (two pairs of entries were duplicates: R1-2 and R1-4 were each reported twice), and 2 refuted. Each confirmed finding was proven first (the verifier's proof, then a red test), fixed and run green. Red test commit `acf21dc5fcaae2b6d6d60cbb713aa87c8eb85688` (`test(db): B13a round 1, the review's findings, red`); fix commit `1079bbb4885870438cbb972c0d770176d764ef25` (`fix(db): B13a round 1, claim attempts, token refreshes, receipts`). The stack was brought up (`pnpm dev:up`, after a `supabase stop`: only the database container had been running) and reset (`pnpm db:reset`, `node tools/keycloak/auth-gucs.ts`) before the red run and again before the green run. Every proof ran inside pgTAP's rolled-back transaction; `config-check --db` afterwards read "no schema tests, no test extension" and `git status` was clean.

The red run (`pnpm db:test`, the 16 new or changed cases of `13-push-outbox.test.sql`, which now has 125 tests; every other file passed):

```text
# Failed test 51: "twelve boots re-registering the caller's own token in a day are never rate_limited"
#         have: {"{\"registered\": true}","{\"state\": \"PT429\", \"message\": \"rate_limited\"}"}
#         want: {"{\"registered\": true}"}
# Failed test 53: "the first registration of that token counted once, the eleven refreshes not at all"
#         have: 10
#         want: 1
# Failed test 65: "a claimed row carries ids, keys and tokens, never the inbox ctx (03 §3.20: generic text only)"
#         have: {collapse_key,deep_link,generic_key,id,notification_id,priority,tokens,type}
#         want: {attempt,collapse_key,deep_link,generic_key,id,notification_id,priority,tokens,type}
# Failed test 68: "and carries that attempt, the claim's token its result is marked with (round 1, finding 1)"
#         have: NULL
#         want: 1
# Failed test 78: "a ticket without a token_id is refused"
#         have: {"state": "none"}
#         want: {"hint": "errors.invalid_input", "state": "PT400", "detail": {"rule": "tickets", "field": "results"}, "message": "invalid_input"}
# Failed test 79: "a ticket without an id is refused"
# Failed test 80: "a ticket id is a string"
# Failed test 81: "a result without its claim's attempt is refused"
#         have: {"state": "none"}
#         want: {"hint": "errors.invalid_input", "state": "PT400", "detail": {"rule": "attempt", "field": "results"}, "message": "invalid_input"}
# Failed test 82: "the attempt is an integer"
# Failed test 97: "the two claims of the row carry attempts 1 and 2"
#         have: {NULL,NULL}
#         want: {1,2}
# Failed test 98: "claim A's late result is skipped"
#         have: {"marked": 1, "skipped": 0}
#         want: {"marked": 0, "skipped": 1}
# Failed test 99: "so claim B's row is still sending"
#         have: dead
#         want: sending
# Failed test 100: "claim B's result is marked"
#         have: {"marked": 0, "skipped": 1}
#         want: {"marked": 1, "skipped": 0}
# Failed test 101: "the row is sent, as claim B delivered it"
#         have: {"error": "InvalidCredentials", "status": "dead", "attempts": 2}
#         want: {"error": null, "status": "sent", "attempts": 2}
# Failed test 103: "a ticket sent 32 minutes ago is still due (the windows overlap by 5 minutes)"
#         have: 0
#         want: 1
# Failed test 104: "and the job counts it with the 20-minute one (the same window)"
#         have: 1
#         want: 2
/dev/cousj-wt-b13/supabase/tests/database/13-push-outbox.test.sql                (Wstat: 0 Tests: 125 Failed: 16)
  Failed tests:  51, 53, 65, 68, 78-82, 97-101, 103-104
Files=48, Tests=3061,  8 wallclock secs ( 0.47 usr  0.11 sys +  0.66 cusr  0.53 csys =  1.77 CPU)
Result: FAIL
```

(79, 80 and 82 have the same `have: {"state": "none"}` as 78 and 81.) Tests changed after they were written, each made stricter, not weaker (CLAUDE.md "a test would have to change": decided by Claude, delegated): the claim's key list gains `attempt` (test 65), and the existing `svc.outbox_mark` calls name the attempt of the claim they answer, because a result without one is now refused. The five new `error_of` cases end in `reset role`, so in the red state, where they raise nothing, the rest of the file still runs as the owner.

### Confirmed

**R1-1 (high) `svc.outbox_mark` did not check which claim a result belongs to.** `supabase/migrations/20261113120000_b13a_push_outbox.sql`. It matched on `id` and `status = 'sending'` only. After `outbox-sweep` reset a row stuck in `sending` (03 §3.20 step 5) and a second dispatcher claimed it, the first dispatcher's late result was applied to the second claim. The verifier's proof, in a rolled-back transaction on the local stack: claim A, `claimed_at` set 6 minutes back, `private.job_outbox_sweep(now())` returned 1, claim B (`sending | 2`); A's late `{ok: false, error: 'InvalidCredentials'}` gave `{"marked": 1, "skipped": 0}`, B's real success `{"marked": 0, "skipped": 1}`, and the row ended `dead | 2 | InvalidCredentials` although B delivered the push. Red: tests 65, 68, 81, 82 and 97 to 101 above, which replay that sequence through the real sweep. Fix: `svc.outbox_claim` returns each row's `attempt` (attempts after the increment, which a sweep reset does not change and the next claim raises), `svc.outbox_mark` requires an integer `attempt` in each result (`invalid_input`, rule `attempt`) and moves a row only while it is `sending` with that attempt; 03 §3.20 step 3 amended, two `rules` rows in `security/rpc-matrix.yaml`. Green: below.

**R1-2 (medium) `register_push_token` counted a refresh of the caller's own token.** Reported twice (the second entry added that 05 §10.2 still named another signature). `private.rl_hit` ran on every call, and 05 §10.2 re-registers at each boot and on `addPushTokenListener`, so the 11th launch in a Beirut day failed with `rate_limited`, and a token Expo rotated after that could not be stored until the next day. The verifiers' proofs, in rolled-back transactions: U-ACC and then U-REQ called `register_push_token` with the same own token 11 times; calls 1 to 10 returned `{"registered": true}`, call 11 `PT429 rate_limited`, a rotated token after it also `rate_limited`. Red: tests 51 and 53 (U-BLK re-registers its own token 12 times). Fix: `rl_hit` runs only when the caller does not already hold that token, so a new token and one moved from another member count and a refresh does not (the 11th new token is still `rate_limited`, the existing test); 03 §4.1, 08 §14 amended; 05 §10.2 step 3 and the sign-out line amended to 03 §4.1's signatures (`register_push_token(p_token, p_platform, p_app_version)`, `unregister_push_token(token)`: every token is an Expo token and the row is keyed by the token). Green: below.

**R1-3 (low) The receipt windows of two runs did not tile.** Reported twice. `svc.push_receipts_due()` read rows sent 15 to 30 minutes before its own `now()`, and each run reaches it at its own delay after the cron tick (pg_net, a cold start), so a run that arrived later after its tick than the run before left a slice of tickets in no window. The verifiers ran the exact predicate read-only: runs at 10:11:01 and 10:26:04 never read rows sent 09:56:02 to 09:56:04. Red: tests 103 and 104 (a ticket sent 32 minutes ago, the job's count). Fix, decided by Claude (delegated; decisions log): the window is 15 to 35 minutes in both `svc.push_receipts_due` and `private.job_push_receipts`, so two runs in a row overlap by 5 minutes; a run up to 5 minutes later than the one before leaves no gap, and a ticket in the overlap is read twice, which changes nothing (a receipt read has no effect, `svc.prune_push_token` is idempotent). This keeps the function's signature and needs no new column; a stored "checked" mark was the other option and stays open if the jitter proves larger. 03 §3.20 step 5's amendment rewritten to say so. The existing case "only the ticket sent 20 minutes ago is due" (rows at 5, 20 and 40 minutes) is unchanged and still passes. Green: below.

**R1-4 (low) `private.emit` was called complete, but cannot express DL-17.** Reported twice (once medium; that verifier lowered it). One `p_dedupe_key` keys both the inbox row and the outbox row and emit has no operation key, so "5 inbox rows and 1 push" for a Mon-Fri series edit (03 DL-17, §3.20 "Bulk operations", T-OUT-5) cannot be written; 03 §1.7's signature has no operation key while §3.20 says emit takes one. Proven by reading the code (both verifiers; the live proof could not run while the stack was down). Not fixed in code: adding the parameter means dropping and recreating `private.emit`, and B11b's merged `10-private-helpers.test.sql` and the generated `rpc/private-helpers.test.sql` name the 5-argument signature, so the change belongs with its first caller. Fix, decided by Claude (delegated; decisions log): 03 §1.7 amended (B36, the first bulk operation, adds the operation key in a forward migration and proves T-OUT-5), the B36 card says so, and "`private.emit` complete" is gone from the migration's header and emit's comment, `BUILD-STEPS.md` B13, `CHANGELOG.md` and this record. No red test: no behaviour changed. The second entry's other point (a key without the recipient drops other recipients' inbox rows) is 02 §6.6.1's designed unique key, as its verifier said, and was not changed.

**R1-5 (low) A ticket without `id` or `token_id` passed `svc.outbox_mark`'s check.** A missing key made the regex term null, so `exists (...)` found no bad ticket; a ticket without a `token_id` then never matches `push_tokens` in `svc.push_receipts_due`, and a `DeviceNotRegistered` on it is never pruned. The verifier ran the exact predicate: `count = 0` for `[{"id":"tk","bogus":"x"}]`. Red: tests 78 to 80 (no `token_id`, no `id`, a numeric `id`). Fix: inside a `case` on the ticket being an object, `id` and `token_id` must both be JSON strings (`jsonb_typeof(...) is distinct from 'string'` also catches a missing key) before their patterns are checked; a `rules` row in `security/rpc-matrix.yaml`. The `case` also keeps `jsonb_object_keys` off a ticket that is not an object. Green: below.

**R1-6 (low) `tools/push/**` was not a `security-critical` path.** `.github/labeler.yml`. B12 added `tools/realtime/**` for the same kind of file, and `tools/push/push-token.int.test.ts` is the only PostgREST-level proof that `push_tokens` is never readable; a later PR that touched only `tools/push/**` would get no label. The verifier matched the 36 globs with Node's `path.matchesGlob`: `tools/push/push-token.int.test.ts -> []`. Red (`tools/ci/gate-wiring.test.ts`, the file added to the pinned list):

```text
     × labels tools/push/push-token.int.test.ts security-critical (.github/labeler.yml) 10ms
      Tests  1 failed | 116 passed (117)
```

Fix: `'tools/push/**'` beside `'tools/realtime/**'` and the header comment. Green: `Tests  117 passed (117)`.

### Refuted

- `svc.prune_push_token` deletes by token string, not by `token_id` and `last_seen_at`: refuted, the design names `svc.prune_push_token(token)` and Expo's verified rule is about the token string; the harm rests on unverified Expo behaviour and heals at the next boot's registration (a point for B13b's push-receipts at most).
- "50 retried sends give 0 duplicates" overclaims: refuted, the test, this record and `docs/steps.md` already say "at the database boundary", and the crash between Expo's accept and the mark is B13b's fake-server run (09 Done-when (2)).

### Green, on the fix commit `1079bbb`

After `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts` (no `pnpm verify` was run):

```text
$ pnpm db:test
/dev/cousj-wt-b13/supabase/tests/database/13-push-outbox.test.sql .................. ok
/dev/cousj-wt-b13/supabase/tests/rpc/register_push_token.test.sql .................. ok
/dev/cousj-wt-b13/supabase/tests/rpc/svc.outbox_claim.test.sql ..................... ok
/dev/cousj-wt-b13/supabase/tests/rpc/svc.outbox_mark.test.sql ...................... ok
/dev/cousj-wt-b13/supabase/tests/rpc/svc.prune_push_token.test.sql ................. ok
/dev/cousj-wt-b13/supabase/tests/rpc/svc.push_receipts_due.test.sql ................ ok
/dev/cousj-wt-b13/supabase/tests/rpc/unregister_push_token.test.sql ................ ok
Files=48, Tests=3061,  8 wallclock secs ( 0.45 usr  0.11 sys +  0.65 cusr  0.55 csys =  1.76 CPU)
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
db:advisors: OK (splinter fccca4b, 29 lints, none blocking)
$ pnpm int:test
 Test Files  2 passed (2)
      Tests  15 passed (15)
$ pnpm format:check
All matched files use Prettier code style!
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm lint
$ pnpm typecheck
$ pnpm --filter @cousj/tools test
 Test Files  49 passed (49)
      Tests  920 passed (920)
Branches     : 92.45% ( 1385/1498 )
Lines        : 96.94% ( 1938/1999 )
```

`db:advisors` printed the same allow-listed WARNs as before. Round 1 changed code that is not a test, a comment or a doc (the migration), so round 2 is required on the fixed diff, as it already was (security-critical).

## Round 2, an independent Claude reviewer and /security-review, Fri 13 Nov 2026

An independent Claude reviewer and `/security-review` on the fixed diff (HEAD `5026e4b`), their candidates pooled and each checked by an independent Claude verifier (S0-162): 2 confirmed (both low), 3 refuted. Neither confirmed finding is in code: R2-1 is a hole in the B16 open item as written (the migration cannot close it, proof below), R2-2 a stale number in this record. So no red test commit exists for this round: each finding's red is the rolled-back proof run or the file text below, and its green the fixed text with `pnpm docs:check`. No code changed, so no third round is needed. The stack was reset first (`pnpm db:reset`, `node tools/keycloak/auth-gucs.ts`); every proof ran inside `BEGIN … ROLLBACK`, and `net.http_request_queue` held 0 rows afterwards.

### R2-1 (low): the B16 open item leaves `anon` and `authenticated` their own grants on schema `net`

- Finding: line 13 of the migration installs pg_net. On the Supabase image this gives `anon` and `authenticated` explicit grants, made by `supabase_admin`: USAGE on schema `net` and EXECUTE on the SECURITY DEFINER `net.http_post` and `net.http_get`. Decision 3, the "Open for B16" note and the decisions-log row named only a revoke from PUBLIC, which leaves both grants in place. That conflicts with "anon gets nothing". Nothing reaches `net` today, because `supabase/config.toml` exposes `public` and `graphql_public` only. But a future SECURITY INVOKER function, an exposed schema or an injection bug would let a member send any HTTP request inside the Docker network and read the reply from `net._http_response`.
- Proof and red (local stack, rolled back; the repeated "no privileges could be revoked" warnings for each `net` function, the table rules, the `RESET` lines and the `claims_set` row are cut). The queries, in order: the ACLs of schema `net`, of `http_post` and `http_get`, and of the two tables; then `set local role authenticated` with jwt claims and `net.http_post(...)`; `set local role anon` and `net.http_get(...)`; as `postgres`, `revoke usage on schema net from public` and `revoke execute on all functions in schema net from public`; the two privilege checks; `rollback`; the queue count:

```text
 nspacl
 {supabase_admin=UC/supabase_admin,=U/supabase_admin,supabase_functions_admin=U/supabase_admin,postgres=U/supabase_admin,anon=U/supabase_admin,authenticated=U/supabase_admin,service_role=U/supabase_admin}

                      fn                       | prosecdef | proacl
 net.http_get(text,jsonb,jsonb,integer)        | t         | {supabase_admin=X/supabase_admin,supabase_functions_admin=X/supabase_admin,postgres=X/supabase_admin,anon=X/supabase_admin,authenticated=X/supabase_admin,service_role=X/supabase_admin}
 net.http_post(text,jsonb,jsonb,jsonb,integer) | t         | {supabase_admin=X/supabase_admin,supabase_functions_admin=X/supabase_admin,postgres=X/supabase_admin,anon=X/supabase_admin,authenticated=X/supabase_admin,service_role=X/supabase_admin}

      relname       |                              relacl
 _http_response     | {supabase_admin=arwdDxtm/supabase_admin,=arwdDxtm/supabase_admin}
 http_request_queue | {supabase_admin=arwdDxtm/supabase_admin,=arwdDxtm/supabase_admin}

BEGIN
SET
 authenticated_req_id
                    1
SET
 anon_req_id
           2
WARNING:  no privileges could be revoked for "net"
REVOKE
REVOKE
 anon_exec_after_public_revoke | authenticated_usage_after_public_revoke
 t                             | t
ROLLBACK
 queue_rows_after_rollback
                         0
```

The migration cannot fix this. Run as `postgres` (not a superuser and not a member of `supabase_admin`): `revoke usage on schema net from anon, authenticated` prints "no privileges could be revoked" and both privileges stay true; `... granted by supabase_admin` fails with "grantor must be current user"; `set local role supabase_admin` fails with "permission denied to set role". The grants come from the image's event trigger `issue_pg_net_access` (`grant_pg_net_access`).

- Fix (documentation, which carries the work to the step that runs as `supabase_admin`): decision 3 and the "Open for B16" note above now name `anon` and `authenticated`, the decisions log has a round-2 row, the B16 card in `BUILD-STEPS.md` carries the revoke and a Done-when line (`has_schema_privilege` and `has_function_privilege` false for both roles on staging), and the controls and proof of 08 §23 P1.7 carry the same.
- Green: `pnpm docs:check` → `docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)`; `npx prettier --write` left the table aligned (1 line added to `docs/decisions-log.md`).

### R2-2 (low): item B2 still said 109 tests

- Finding: Definition of Done item B2 said `13-push-outbox.test.sql` has 109 tests, while the file has `select plan(125);` (line 11), the scope section says "125 after round 1" and the round-1 green output shows 125.
- Proof and red: `supabase/tests/database/13-push-outbox.test.sql:11` is `select plan(125);`, and item B2 read "`13-push-outbox.test.sql` (109 tests)".
- Fix: item B2 now reads "(125 tests, after round 1; 109 before it)".
- Green: item B2 now gives the same count as `plan(125)` and the round-1 green run.

### Refuted (one line each)

- `private.emit`'s coordinate-key guard matches exact names only and has no message-body check: 03 §1.7 and 02's `ctx` rule ask only for `private.params_ok`, which is enforced and tested; coordinates are always `lat`/`lng` (03); `emit` has no caller and no grant yet, so each emitting step's review checks its own ctx.
- The wake's HMAC signs neither the body nor a nonce: the body is the constant `{}`, and the dispatcher reads its work from `svc.outbox_claim`, not from the request; `call_function` accepts two names only; no client can read `net` (not exposed); the replay window is B13b's open item.
- A late Expo success after the 5-minute sweep reset is dropped and the row is sent again: this is 03 §3.20 step 5's designed at-least-once past the stuck timeout; the record's "0 duplicates" is about retried marks, and the end-to-end crash case is B13b's.

## Cross-check of the round 2 fixes, Fri 13 Nov 2026

An independent Claude reviewer on round 2's documentation fixes (HEAD `fc444c8`), its candidate checked by an independent Claude verifier (S0-162): 1 confirmed (medium), 0 refuted. The finding is in the B16 open item as round 2 wrote it, not in code: no migration of this step can run the revoke or the grant (both need `supabase_admin`, R2-1), so no red test commit exists; the red is the rolled-back proof run below and the verifier's committed run, the green the rolled-back run of the fixed sequence and the fixed text with `pnpm docs:check`. No code changed, so no further round is needed. The stack was reset first (`pnpm db:reset`, `node tools/keycloak/auth-gucs.ts`); every proof of this section ran inside `BEGIN … ROLLBACK` as `supabase_admin`, and afterwards both ACLs were unchanged and `net.http_request_queue` held 0 rows.

### XC-1 (medium): the carried revoke on the two `net` tables stops pg_net's worker

- Finding: R2-1's fix tells B16's deploy script to revoke every privilege on `net.http_request_queue` and `net._http_response` from PUBLIC (the B16 card, 08 §23 P1.7, the decisions-log row, decision 3 and "Open for B16"). pg_net's background worker connects as the `pg_net.username` role, `postgres`, which is not a superuser, not a member of `supabase_admin` and reaches both tables only through PUBLIC's `arwdDxtm`. Applied as written, the revoke takes away the worker's DELETE on the queue and its INSERT on the responses: `net.http_post` (SECURITY DEFINER, owned by `supabase_admin`) still queues, `private.call_function` still returns a request id and `job_runs` shows no error, but nothing is sent, so `notify-dispatch` and `push-receipts` are never woken. The Done-when checked only `anon` and `authenticated`, so it would pass on a dead outbox. (The schema and function revokes do not touch `postgres`: it holds its own `U` on `net` and `X` on `http_post` and `http_get`, R2-1's ACLs above.)
- Proof and red (local stack, rolled back, as `supabase_admin`):

```text
 worker_role | postgres_super | postgres_in_supabase_admin
-------------+----------------+----------------------------
 postgres    | f              | f

 usename  |     backend_type
----------+----------------------
 postgres | pg_net 0.20.4 worker

      relname       |                              relacl
--------------------+-------------------------------------------------------------------
 _http_response     | {supabase_admin=arwdDxtm/supabase_admin,=arwdDxtm/supabase_admin}
 http_request_queue | {supabase_admin=arwdDxtm/supabase_admin,=arwdDxtm/supabase_admin}

BEGIN
REVOKE
 red_queue_delete | red_response_insert
------------------+---------------------
 f                | f

ROLLBACK
```

The verifier also committed the revoke on the local stack and queued `net.http_get('http://127.0.0.1:9/x')`: after 4 seconds the queue still held 1 row and `net._http_response` 0, and the database log repeated `ERROR: permission denied for table _http_response` and `background worker "pg_net 0.20.4 worker" exited with exit code 1` about once a second; `grant all ... to public` drained the queue within 4 seconds, and `pnpm db:reset` with `auth-gucs` restored the stack (ACLs as above, 0 rows in both tables).

- Fix (documentation, carried to the step that runs as `supabase_admin`): the B16 card and 08 §23 P1.7 now grant, in the same `supabase_admin` block and before the revoke, SELECT, INSERT, UPDATE and DELETE on both tables to the `pg_net.username` role (`postgres`), and add to the Done-when: `has_table_privilege` true for that role and false for `anon` and `authenticated` on both tables, and a wake from `private.call_function` leaving the queue and reaching its endpoint on staging after the revoke. Decision 3 and "Open for B16" name the grant; the decisions log has an XC-1 row.
- Green (the fixed sequence, rolled back, as `supabase_admin`: `grant select, insert, update, delete on net.http_request_queue, net._http_response to postgres; revoke all on net.http_request_queue, net._http_response from public;`, then the privilege table, `rollback`, the ACLs and the queue count):

```text
BEGIN
GRANT
REVOKE
     role      |          tbl           | s | i | u | d
---------------+------------------------+---+---+---+---
 anon          | net._http_response     | f | f | f | f
 anon          | net.http_request_queue | f | f | f | f
 authenticated | net._http_response     | f | f | f | f
 authenticated | net.http_request_queue | f | f | f | f
 postgres      | net._http_response     | t | t | t | t
 postgres      | net.http_request_queue | t | t | t | t

ROLLBACK
      relname       |                              relacl
--------------------+-------------------------------------------------------------------
 _http_response     | {supabase_admin=arwdDxtm/supabase_admin,=arwdDxtm/supabase_admin}
 http_request_queue | {supabase_admin=arwdDxtm/supabase_admin,=arwdDxtm/supabase_admin}

 queue_rows
------------
          0
```

- Green, the text: `pnpm docs:check` → `docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)`; `npx prettier --check` on the four changed files is clean (1 line added to `docs/decisions-log.md`).

### Refuted (one line each)

- None: the cross-check's one candidate was confirmed.

## Decisions (decided by Claude, delegated; in `docs/decisions-log.md`, the B13a rows)

1. B13 is split in three at this seam: B13a (this step, about 1,700 changed lines without the generated files), B13b (the Edge Functions, the provider, the fake Expo Push server, `functions:test`, Done-when (1), (2) end to end, (4) on the fake server, and the card's two carried items), B13c (the student's Firebase and EAS credentials, (3), (4) on the phone). `BUILD-STEPS.md` B13, `docs/steps-status.yaml`, `docs/steps.md`.
2. `notifications.id` is a uuid (02 §6.6.1 said bigint identity), so B12's `notification.created {notification_id: uuid}`, its tests and `private.broadcast` stand unchanged; `notification_outbox.notification_id` follows. 02 §6.6.1 and §6.6.2 amended. For the student to confirm.
3. The wake sends `x-internal-auth: v1:<unix seconds>:<hex HMAC-SHA256(secret, name ':' seconds)>`, not the secret (01 §4 row 16 amended), because PUBLIC can read `net.http_request_queue` (proof above); the address is the Vault entry `internal_functions_url` (01 §21 amended), so no admin setting and no session can point the signed wake elsewhere; with either entry missing, an address that is not http(s) or a secret under 32 characters, nothing is queued. B13b verifies the header within a short window; B16's deploy script should revoke, as `supabase_admin`, USAGE on schema `net` and EXECUTE on `net.*` from PUBLIC, `anon` and `authenticated`, and PUBLIC's privileges on its two tables once the `pg_net.username` role (`postgres`) has its own SELECT, INSERT, UPDATE and DELETE on them (open item; `anon` and `authenticated` added by round 2, R2-1; the worker's grant by the round-2 cross-check, XC-1). For the student to confirm.
4. `register_push_token` takes `p_app_version` (02 §6.6.3's column is not null; 03 §4.1 amended) and counts 10 a Beirut day (`limits.push_tokens_per_day`, the "new" setting of 08 §14). `svc.push_receipts_due()` reads rows sent 15 to 35 minutes ago with no stored mark, so two runs in a row overlap by 5 minutes (03 §3.20 step 5 amended; 30 minutes before round 1 R1-3). After round 1, a refresh of the caller's own token is not counted (R1-2). A due row whose recipient has no token left is `cancelled` with `no_token` at claim time.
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
- [x] B2 pgTAP for every new table, policy, grant, RPC, trigger and job: the generated files of the three tables and six functions, `private-helpers.test.sql` (the five new private functions), `13-push-outbox.test.sql` (125 tests, after round 1; 109 before it); matrix rows and generated tests in sync (`rls:gen --check`)
- [x] B3 Integration test for every new RPC path the app calls: `tools/push/push-token.int.test.ts` (register, unregister, the token table unreadable, a bad token, anon, the inbox through RLS); the `svc` functions are B13b's to call over PostgREST
- [x] B4 Maestro flow: N/A (no screen; the app registers its token in B25)
- [x] B5 Negative tests: anon, svc and every persona per the matrix; invalid tokens, platforms, versions, batches, results, ticket shapes and error codes; the rate limit at the eleventh registration; a deleting account; replays (dedupe key, a second mark, a second unregister, a second prune)
- [x] B6 Golden data: none changed

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43361009529 on 9dcec8c (success)
- [x] C3 No test deleted, skipped or weakened (the three B11b assertions, above, assert the same on the completed function)

### D. Compatibility (tier: T-min)

- [x] D1 Borrowed Android phone: N/A (no screen; the phone check is B13c)
- [x] D2 Emulator: N/A (no flow changed)
- [x] D3 T-std: N/A (no screen)
- [x] D4 Offline / poor network: N/A (no client code; the outbox's retries are the server's own, tested above)
- [x] D5 Backend change compatible with the last tagged app build: no app build calls these RPCs yet; nothing existing changed its contract (`private.emit` kept its signature; round 1 changed only B13a's own `svc.outbox_claim` and `svc.outbox_mark` contracts, which nothing calls yet)

### E. Accessibility

- [x] X1–X4 N/A (no screen, no console page)

### F. Security and privacy

- [x] F1 `pnpm security:all`: N/A, the command does not exist until B50 (audit §3.10)
- [x] F2 Section 08 §23.1 checklist (below)
- [x] F3 This step's row of 08 §23 (P1.5, the database part): generic lock-screen keys only (`generic_key` is a `push.*` key by CHECK; a claim never returns ctx), tokens never readable by a client (no grant; the int test), tokens deleted at logout and on DeviceNotRegistered, no push about a member who blocked the actor; the lock-screen screenshot is B13c's
- [x] F4 Security-critical: the second round and `/security-review` with the cross-check (Round 2 below)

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
- Open for B16: revoke, as `supabase_admin` in the deploy script, USAGE on schema `net` and EXECUTE on `net.*` from PUBLIC, `anon` and `authenticated`, and PUBLIC's privileges on `net.http_request_queue` and `net._http_response`, after granting the `pg_net.username` role (`postgres`) SELECT, INSERT, UPDATE and DELETE on both, or pg_net's worker stops (a migration runs as `postgres` and cannot; `anon` and `authenticated` added by round 2, R2-1; the worker's grant and a Done-when line that a wake still goes out by the round-2 cross-check, XC-1; the B16 card and 08 §23 P1.7 carry it).
- Size: about 1,715 changed lines without the generated files (2,299 with them), of which 363 are the 33 inventory rows.

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ the red test commit named above, `fca8a88` "as built on top of B12 (not yet rebased on `main`)", is not in the pull request as merged. The same patch (`git patch-id --stable`) is `d92ac24815aa6a0e61ca7aa7e0dadb08de97a501` in PR #96; the verified commit `aa7dd89` is in the pull request, and the squash commit on `main` is `3464b15`. "`svc` is not yet in PostgREST's `api.schemas`" was true when it was written; B13b (#97) added it.
