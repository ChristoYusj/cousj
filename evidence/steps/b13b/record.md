# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. B13b is another pull request
with `Step: B13`; like B13a it keeps its own folder, evidence/steps/b13b/record.md (09 §2.4 for a split). Every
output here is pasted from a real run on the local stack (Fri 13 Nov 2026). Fictitious data only: the tokens,
the recipients (`.test` e-mails) and the keys of the tests are made up; the end-to-end suite's secret is
generated for each run, written into the local Vault for that run only, and never printed or committed.
-->

## Step

Step: B13b · Push dispatch functions and the fake Expo server (B13 · Push plumbing and the in-app inbox, split in three)
Issue: #95
Design: 01 §4 rows 16 and 18, §5.2.1, §6, §10.1 (AR-8, ARCH-8); 02 DM-4; 03 §1.1, §3.20; 08 AZ-1, §23 P1.5; 09 §2 (the `functions:test` row), §2.5, §2.6 rule (4), §5.2 (the `db` job), §5.11
Security-critical: yes. The card's subject (the notification rail, Edge Functions, the internal secret) and the diff's `security-critical` paths of `.github/labeler.yml` (`supabase/**`, `packages/push/**` (added here), `tools/push/**`, `tools/ci/**`, `tools/checks/**`, `.github/**`, `**/vitest*.config.*`).
Lanes on the pull request: none (no screen)

## Goal and scope

Built on the unmerged B13a branch (`step/b13a-push-server`, PR #96); B12 and earlier are on `main`. Delivered:

- `supabase/functions/notify-dispatch`: claims through `svc.outbox_claim(100)`, sends one message per token to the `PushProvider` in requests of at most 100 messages and at most 6 at once (01 §10.1), records each row with `svc.outbox_mark` under its claim's `attempt` (B13a round 1), prunes `DeviceNotRegistered` tokens with `svc.prune_push_token`, and repeats until a claim is empty (at most 10 rounds). The lock-screen text is the generic `push.*` key's English text from `packages/i18n` (11 keys of 03 §3.20) and nothing else; `data` is `{type, id, url?}`.
- `supabase/functions/push-receipts`: reads `svc.push_receipts_due()`, asks for receipts in requests of at most 1,000 ids and prunes each `DeviceNotRegistered` token once.
- Both check `x-internal-auth` (`v1:<seconds>:<HMAC>`, B13a decision 3) before anything else: their own name only, 60 s after the stamp to 5 s before it, WebCrypto's constant-time HMAC verify; nothing without a secret of 32+ characters. Answers and the one log line hold counts only.
- `packages/push`: `PushProvider` (01 AR-8), `ExpoPushProvider` (only `EXPO_PUSH_URL`, no default host; `EXPO_ACCESS_TOKEN` as the bearer), `FakePushProvider`, and the fake Expo Push server (`…/push/send`, `…/push/getReceipts`; scripted 429 and 5xx, partial error tickets, `DeviceNotRegistered`, a lost response).
- `svc` in PostgREST's `api.schemas` (02 DM-4), `verify_jwt = false` and `[edge_runtime.secrets]` names for the two functions (`supabase/config.toml`); `EXPO_PUSH_URL` in `supabase/functions/.env.example` (names only).
- `pnpm functions:test` (`tools/ci/functions-test.ts`: the pinned Deno, `deno check` of every entry point, `deno lint`, `deno test` with `--allow-net=127.0.0.1`), in the `db` job after the types drift and in `pnpm verify`; Deno 2.1.4 pinned in `tools/ci/versions.json` and installed by `tools/ci/fetch-tool.ts deno`, which gains zip support.
- The end-to-end suite `tools/push/dispatch.int.test.ts` (in `pnpm int:test`), with the fake server served by `tools/push/fake-expo-node.ts`.
- Lint rule (4) of 09 §2.6 (no server-only code in the apps) in `packages/config/eslint.js`; `tools/checks/i18n.ts` reads `supabase/functions`; `packages/push/**` labelled `security-critical`.

Left out: the real provider wiring, the Firebase project, the EAS credentials, the phone clip, the lock-screen screenshot and the phone p95 (B13c, which needs the student's accounts); the message collapse and S0-122's parameters `{title_kind, day, time, role}` in the lock-screen text (B35 and the steps that emit those events); the app's registration (B25). Nothing here needed an account, a paid service, a new npm or jsr package or a secret.

## Brief and concept rows

F-11 and F-12 (notifications about trips and requests) stay `planned`; each now also names `supabase/functions/notify-dispatch/dispatch.test.ts` and `tools/push/dispatch.int.test.ts` as evidence (`docs/rcm.yaml`).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(push): B13b, the dispatcher, receipts and fake Expo tests, red`), full SHA as built on top of B13a (not yet rebased on `main`): `28b2bd7dd0b692144d759cba624de6f2537c76a7`

Red output of that commit, the implementation stashed (trimmed): every suite fails because the code it tests does not exist yet, and the wiring tests fail on the missing pin, step, label, rule and check.

```text
$ pnpm functions:test
Error: Cannot find module 'C:\dev\cousj-wt-b13b\tools\ci\functions-test.ts'
$ deno test --config supabase/functions/deno.json --allow-net=127.0.0.1 --no-prompt supabase/functions
error: Module not found "file:///C:/dev/cousj-wt-b13b/supabase/functions/_shared/internal-auth.ts".
    at file:///C:/dev/cousj-wt-b13b/supabase/functions/_shared/internal-auth.test.ts:5:78
$ pnpm --filter @cousj/push test
 FAIL  src/expo.test.ts [ src/expo.test.ts ]
Error: Cannot find module './index.ts' imported from C:/dev/cousj-wt-b13b/packages/push/src/expo.test.ts
$ vitest run --config vitest.int.config.ts push/dispatch.int.test.ts
 FAIL  push/dispatch.int.test.ts [ push/dispatch.int.test.ts ]
Error: Failed to resolve entry for package "@cousj/push". The package may have incorrect main/module/exports specified in its package.json.
$ vitest run ci/fetch-tool.test.ts ci/gate-wiring.test.ts ci/eslint-config.test.ts ci/functions-test.test.ts checks/i18n.test.ts push/fake-expo-node.test.ts
 FAIL  ci/functions-test.test.ts [ ci/functions-test.test.ts ]
 FAIL  push/fake-expo-node.test.ts [ push/fake-expo-node.test.ts ]
     × refuses a malformed sha256, an unknown archive type or a binary name with a path
     × extracts the named member, deflated or stored, and nothing else            (TypeError: extractZip is not a function)
     × pins Deno 2.1.4 with the official SHA-256 of each zip (checked against denoland/deno’s .sha256sum files)
     × reads supabase/functions/_shared/push-text.ts as source: true
     × db: installs the pinned Deno first, then runs functions:test after the types and before int:test
     × exposes svc to PostgREST, and the push functions take the signed header, not a user JWT
     × labels packages/push/src/expo.ts security-critical (.github/labeler.yml)
     × apps/mobile/src/app/fixture.tsx: refuses import { ExpoPushProvider } from '@cousj/push';   (expected 0 to be greater than or equal to 1)
     × apps/console/src/fixture.tsx: refuses const push = require('@cousj/push');
     … (28 more rule (4) cases, one per file and import form)
 Test Files  6 failed (6)
      Tests  40 failed | 381 passed (421)
```

Changed after the red commit, in the build commit: nothing in a test file. Before the red commit, one assertion of B02a's `tools/ci/fetch-tool.test.ts` changed (CLAUDE.md "a test would have to change after it was written"; decided by Claude, delegated, decision 7): its example of an unknown archive type was `zip`, which this step makes known, so it is `rar`, and the message it expects names zip; it still asserts the refusal.

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main):

`88e7f08e385954a43cf7d8984f6180380ad22e2c` (`fix(push): B13b cross-check, resend a lone refusal before a prune`); the commits after it change only this record, `CHANGELOG.md` and the design, decisions-log and AI-usage text. After the rebase on `main` `3464b15` (B13a merged, #96), the red test commit is `1c3dc7ecaa72b021858c2f33f03842441221f4c6`; the SHAs quoted in the sections below are the pre-rebase ones (round 1 `195a188`→`c5a478e` red, `01aac2d`→`04baa82` fix; round 2 `fb246a6`→`61bc07f` red, `93a88f4`→`46ac327` fix; cross-check `3d65f95`→`e3e0441` red, `8d0878c`→`88e7f08` fix).

`pnpm verify` on the branch head `194687c`, Fri 13 Nov 2026, on a fresh local stack with nothing else running (the second `Result: FAIL` is the canary run, which must fail on the planted file alone; `canary: OK` follows it):

```
$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && node tools/checks/rpc-coverage.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm rls:gen --check && pnpm db:test && node security/config-check.ts --db && node security/matrix-coverage.ts && node security/inventory-check.ts && pnpm db:types --check && pnpm functions:test && pnpm int:test && node tools/docs/erd.ts --check && node tools/security/canary.ts && pnpm db:lint && pnpm db:advisors && pnpm idp:test
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
env:check: OK (5 example files, 128 names, no values)
tokens: OK (dist/ is what tokens.json builds)
i18n: OK (46 keys, 60 source files)
no-skipped-tests: OK (156 test files)
licences: OK (867 packages, 574 shipped in the app or the console)
sql-conventions: OK (9 migrations)
rpc-coverage: OK
packages/i18n test:       Tests  5 passed (5)
packages/push test:       Tests  11 passed (11)
packages/api-client test:       Tests  7 passed (7)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  71 passed (71)
apps/mobile test: Tests:       331 passed, 331 total
tools test:       Tests  975 passed (975)
check-dist: OK (12 files, no inline script, no forbidden string)
rls:gen --check: OK (32 generated files up to date)
Files=48, Tests=3061,  9 wallclock secs ( 0.49 usr  0.08 sys +  0.59 cusr  0.54 csys =  1.70 CPU)
Result: PASS
config-check: OK (10 migration and seed files; the local database: 23 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent, pg_net, pg_cron; no schema tests, no test extension)
matrix-coverage: OK (20 tables, 9 column restrictions, 9 public/svc functions, 1 topic prefixes)
inventory-check: OK (163 columns, each with its docs/data-inventory.yaml entry)
db:types: OK (packages/api-client/src/database.types.ts matches the database)
ok | 38 passed | 0 failed (3s)
      Tests  21 passed (21)
erd: OK (docs/generated/erd.md matches the database)
/dev/cousj-wt-b13b/supabase/tests/rls/private.canary.test.sql                     (Wstat: 0 Tests: 69 Failed: 16)
Files=48, Tests=3061,  8 wallclock secs ( 0.45 usr  0.12 sys +  0.66 cusr  0.47 csys =  1.70 CPU)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 29 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

The first `pnpm verify` on the same head, minutes before, failed one test outside this step's change: `tools/ci/fetch-tool.test.ts` › "installs the binary from a pinned .tar.gz" (B02c), `Test timed out in 5000ms` (`Tests  1 failed | 974 passed (975)`). It spawns `tar`, which B13b does not touch (B13b adds `extractZip` beside it). Alone it passes in 139 to 151 ms (three runs); in the earlier verify logs it took 997 to 2,104 ms while the mobile Jest suites ran in parallel, and the same family timed out once before. It is a load-dependent flake, recorded here and left to its own hygiene PR (proposed to the student); nothing was changed to get the second run green.

Green outputs on the build commit `72a63ac43638b60a30720a4988ac679819680dfe` (`feat(push): B13b, notify-dispatch, push-receipts and the PushProvider`), after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts` on the local stack (no `pnpm verify` was run):

```text
$ pnpm functions:test
Checked 14 files
Check file:///C:/dev/cousj-wt-b13b/supabase/functions/_shared/internal-auth.test.ts
Check file:///C:/dev/cousj-wt-b13b/supabase/functions/_shared/internal-handler.test.ts
Check file:///C:/dev/cousj-wt-b13b/supabase/functions/notify-dispatch/dispatch.test.ts
Check file:///C:/dev/cousj-wt-b13b/supabase/functions/push-receipts/receipts.test.ts
running 5 tests from ./supabase/functions/_shared/internal-auth.test.ts
running 6 tests from ./supabase/functions/_shared/internal-handler.test.ts
running 10 tests from ./supabase/functions/notify-dispatch/dispatch.test.ts
running 4 tests from ./supabase/functions/push-receipts/receipts.test.ts
ok | 25 passed | 0 failed (414ms)
$ pnpm db:test
Files=48, Tests=3061, 11 wallclock secs ( 0.54 usr  0.12 sys +  0.72 cusr  0.66 csys =  2.04 CPU)
Result: PASS
$ pnpm int:test
dup-run: rows=50 refused_first=50 refused_requests=4 send_requests=5 extra_wakes=6 delivered=50 duplicates=0 attempts=2
lost-run: rows=1 delivered=2
p95-run: n=20 p50=951ms p95=1003ms max=1004ms all=951,170,926,934,933,937,954,966,990,913,971,1004,941,953,959,997,925,960,1003,946
 ✓ push/dispatch.int.test.ts (6 tests) 32938ms
 ✓ realtime/user-topic.int.test.ts (9 tests) 24813ms
 ✓ push/push-token.int.test.ts (6 tests) 892ms
 Test Files  3 passed (3)
      Tests  21 passed (21)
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
$ pnpm lint
$ pnpm typecheck
$ pnpm format:check
All matched files use Prettier code style!
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check
i18n: OK (46 keys, 60 source files)
$ pnpm env:check
env:check: OK (5 example files, 128 names, no values)
$ pnpm --filter @cousj/tools test
 Test Files  51 passed (51)
      Tests  975 passed (975)
Branches     : 92.18% ( 1416/1536 )
Lines        : 96.99% ( 2001/2063 )
$ pnpm --filter @cousj/push test
 Test Files  1 passed (1)
      Tests  9 passed (9)
$ node tools/checks/no-skipped-tests.ts
no-skipped-tests: OK (156 test files)
$ node tools/checks/sql-conventions.ts
sql-conventions: OK (9 migrations)
$ node tools/checks/rpc-coverage.ts
rpc-coverage: OK
$ node tools/checks/licences.ts
licences: OK (867 packages, 574 shipped in the app or the console)
```

`pnpm lint` and `pnpm typecheck` print nothing but their command when they pass; neither does `deno check` of the two entry points when its cache is current (the first line above is `deno lint`'s). No migration changed, so `db:lint` and `db:advisors` were not rerun. After the `int:test` run the local database held 0 Vault entries, 0 outbox rows, 0 inbox rows, 0 push tokens and 0 `b13b-` accounts, and the served edge runtime was gone (the suite's clean-up).

### Done-when, B13b's share

- (1) Deno tests pass, dispatch, idempotency and dead-token pruning: 37 tests after the two review rounds (`internal-auth.test.ts` 5, `internal-handler.test.ts` 6, `dispatch.test.ts` 21, `receipts.test.ts` 5; 25 before round 1, with `dispatch.test.ts` 10 and `receipts.test.ts` 4): the generic text and the ids only; batches of at most 100 messages and 6 requests at once over 250 rows of 7 tokens; 429, 5xx and network retried, another 4xx dead; `DeviceNotRegistered` pruned once with the row sent through the other device; `MessageRateExceeded` retried; 50 rows failed once and retried by two dispatchers delivered once each; a retried mark and the late mark of a sweep-reset claim skipped; the signed header (window, name, secret, malformed forms); the HTTP shell refusing before any call; a real-socket run against the fake server.
- (2) 50 retried sends give 0 duplicates end to end: `dup-run` above. 50 events, emitted in four transactions; each row's first send is refused (four requests: 500, 503, 429 and an error ticket `MessageRateExceeded` per message, by the fake's script); the back-off is passed by hand and six dispatchers are woken at once (with the trigger's and the sweep's wakes); every row ends `sent` at attempt 2 and each notification reached the device once: `delivered=50 duplicates=0`. The one duplicate source is a response lost after Expo accepted (`lost-run`: one row, two deliveries), 03 §3.20 step 5's at-least-once, now stated in 03 §3.20 (amended).
- (3) The phone clip and the lock-screen screenshot: B13c.
- (4) p95 under 10 s over 20 sends, outbox row to the fake server, locally: `p95-run` above, p95 1,003 ms (p50 951 ms), measured from before the event's transaction starts (psql through `docker exec` included, so an upper bound) to the delivery at the fake server; most of it is pg_net's worker picking up the queued wake. On the phone: B13c.
- Carried, the Edge Function reload time on the PC (01 §5.2.1): below.
- Carried, lint rule (4) of 09 §2.6: delivered (owner chosen by Claude, to be confirmed by the student); 32 cases in `tools/ci/eslint-config.test.ts`.

### The Edge Function reload time (01 §5.2.1)

A throwaway function `supabase/functions/zz-reload-probe` (removed after the run, never committed) served by `supabase functions serve --no-verify-jwt` (`policy = "per_worker"`, hot reload); each round rewrites its `index.ts` to answer a new value and polls every 50 ms until the new value answers:

```text
reload-ms 3051,2940,2877,2933,2930 max 3051
```

Under 01 §5.2.1's 5 s: the repo stays at `C:\dev\cousj` (01 §5.2.1 amended; decisions log, B13b).

### Deno (09 §5.11; A3)

Deno is a tool 09 names (the `db` job: "install → Deno (pinned)"), not an npm package: `tools/ci/versions.json` pins 2.1.4, the edge runtime's (`supabase-edge-runtime-1.77.8 (compatible with Deno v2.1.4)`), licence MIT, source `https://github.com/denoland/deno`. The supabase edge-runtime image has no `deno` CLI (`edge-runtime` offers only `start`, `bundle` and `unbundle`), so it could not run the tests. The SHA-256 of both zips matches denoland/deno's own `.sha256sum` files:

```text
54a81939cccb2af114c4d0a68a554cf4a04b1f08728e70f663f83781de19d785  deno-x86_64-unknown-linux-gnu.zip
Hash      : D85ABEC3FC5533C20F1369B9C2FBB5F49348D1F69994779C09F56383BD46AA10   (deno-x86_64-pc-windows-msvc.zip)
$ node tools/ci/fetch-tool.ts deno
fetch-tool: deno 2.1.4 verified and installed at C:\dev\cousj-wt-b13b\node_modules\.cache\tools\bin\deno.exe
```

No cost ($0, open source). No jsr or npm package is imported by the functions (no `deno.lock`, `"lock": false`).

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: Claude `/code-review high` on the diff, each candidate checked by a verifier: 9 confirmed, proven, fixed (`195a188` red, `01aac2d` fix), 1 refuted (below)
- [x] Pass 2 review, round 2 on the fixed diff (security-critical): an independent Claude reviewer, each candidate checked by a verifier: 6 confirmed, proven, fixed (`fb246a6` red, `93a88f4` fix), 0 refuted (below)
- [x] Pass 2 `/security-review` with the independent cross-check: run with round 2; its candidates are among the 6 above, each cross-checked by the verifier (below)
- [x] Pass 2 cross-check of the round 2 fixes: 1 confirmed, proven, fixed (`3d65f95` red, `8d0878c` fix), 1 refuted (below)
- [x] Pass 3 verify: rebased on `main` `3464b15` (B13a merged), `pnpm verify` green on the head `194687c` (above; the first run's flake recorded)
- [x] Pass 4 document and evidence: this record, the design amendments, `CHANGELOG.md`, `docs/AI-USAGE.md`, the decisions log, `docs/steps-status.yaml` and `docs/steps.md`, `docs/rcm.yaml`
- Review record: rounds 1 and 2 below.

## Round 1, /code-review high, Fri 13 Nov 2026

`/code-review high` on the diff against `step/b13a-push-server`, each candidate checked by a verifier before it counted. 9 confirmed (3 medium, 6 low), 1 refuted. Each confirmed one was proven first. The proof is a failing test in the red commit `195a188616f333128d2ae9b628114a90d5debcb6` (`test(push): B13b round 1, the review findings' tests, red`) or, for the two that a test cannot hold, a command. All of them are fixed in `01aac2d990bdf25d529c35af646e45deb8539de5` (`fix(push): B13b round 1, marks per row, the 4xx split and https only`), with the docs in this record's commit. No test written before this round changed. The in-memory svc (`_shared/testing/memory-svc.ts`) now also refuses a mark that breaks `svc.outbox_mark`'s input rules, as the SQL does. The fake provider gains `refuseWith`, a whole-request refusal for a given token. Both are test helpers, changed in the red commit, and the 25 earlier Deno tests stayed green with them.

1. **Medium, `notify-dispatch/dispatch.ts`: one `outbox_mark` call per round, not retried, with the prune after it.** Proof: a mark that failed once left `['sending','sending','sending']`, and after the sweep every member got the push twice (the reviewer's throwaway run: accepted 3, then 6). Dead tokens found in a round whose mark threw were not pruned. One row breaking `outbox_mark`'s rules (a ticket id of another form, more than 100 tickets) failed the whole call. Red, three tests: `a mark that fails once is retried: no row is left sending, so none is pushed twice` (`error: Error: svc.outbox_mark: HTTP 503`); `the dead tokens of a round are pruned even when its mark keeps failing, and the round still throws` (pruned `[]`, expected `[ExponentPushToken[b13b-old-phone]]`); `a ticket outbox_mark would refuse, or more than 100 tickets, never poisons the other rows of the claim` (`error: Error: invalid_input`). Fix: each row is marked on its own call, at most 6 at once, and tried up to three times (200 ms and 800 ms waits). Repeating a mark is safe because of the attempt guard. A row's tickets keep only ids of `outbox_mark`'s form, at most 100. The prune runs in a `finally`, so it happens even when a mark fails, and the round still throws afterwards. Green: all three pass.
2. **Medium, `packages/push/src/expo.ts:79` with `dispatch.ts:85` (two candidates, merged here): a whole-request 4xx made every row of the 100-message chunk dead.** Proof: the reviewers' throwaway runs. Three members in one chunk with `http_400` ended `dead` ×3. A 150-character token, which the database accepts, made the fake answer 400, and Maya's row in the same chunk ended dead. The fake took only `{1,100}` characters while `register_push_token` takes `{1,200}`. Red: `a request refused as a whole with a 4xx is split, so only the message it refuses is dead` (every row `dead`/`http_400`, expected three `sent`); `takes every token register_push_token accepts: up to 200 characters inside the brackets` (`expected 400 to be 200`). Fix: a non-retryable whole-request failure of a chunk with more than one message is split in halves and sent again, until the refused message is alone. Expo took none of the refused request, so the resend pushes nothing twice. 401 and 403 are not split, because every part would get the same answer. The fake server's token pattern is `{1,200}`. Green: both pass, and the four rows end `sent, dead http_400, sent, sent` with 3 deliveries. **Not done: making 401/403 retryable.** Design 03 §3.20 step 4 says they are not retryable, and `expo.test.ts`'s earlier test asserts `['http_401', false]`, so the change would alter a test written before this round. This is left for the student and recorded in 03 §3.20 (amended) and the decisions log.
3. **Low, `packages/push/src/expo.ts:49`: `http://` was accepted for any host, so the access token could go in cleartext.** Proof: the reviewer's throwaway run sent `http://exp.host/--/api/v2/push/send auth=present`. Red: `takes plain http only for a loopback, the local fake or a .test host: the token never goes in cleartext` (`http://exp.host/--/api/v2: expected [Function] to throw an error`). Fix: plain http is refused unless the host is `127.0.0.1`, `localhost`, `[::1]`, `host.docker.internal` or a reserved `.test` name (RFC 2606, the unit tests' hosts). 01 §4 row 6 is HTTPS and 08 A04 says TLS everywhere. The host allowlist of 08 §15.5 stays with `safeFetch`'s step. Green: passes.
4. **Low, `push-receipts/receipts.ts:27`: dead tokens were pruned only after every chunk.** Proof: the reviewer's throwaway run with 1,001 tickets, where call 2 threw `http_503`, pruned 0. Red: `the dead tokens of a receipt chunk are pruned even when a later chunk fails` (pruned `[]`, expected `[ExponentPushToken[b13b-device-0]]`). Fix: each chunk's dead tokens are pruned before the next request, once each. Green: passes.
5. **Low, `tools/push/dispatch.int.test.ts:150`: `afterAll` removed the stack's own edge runtime.** `functions serve` had replaced it under the same name. Proof, red: a check added at the end of `afterAll` (`the stack's runtime ran before the suite, so it must run after`) turned the suite red after its 6 tests passed:

   ```text
    FAIL  push/dispatch.int.test.ts [ push/dispatch.int.test.ts ]
   Error: the suite left the stack without supabase start's edge runtime
    Test Files  1 failed (1)
         Tests  6 passed (6)
   ```

   Running `supabase start` again does not restore it: it prints `Stopped services: [... supabase_edge_runtime_cousj ...]` and nothing else, so only `supabase stop` followed by a start brings it back. Fix: before it serves, the suite stops the stack's runtime and renames it aside (`supabase_edge_runtime_cousj_b13b_kept`). At the end it removes only the served container, renames the kept one back and starts it. It refuses to run if a kept container is left over from an earlier run. With the stack's runtime stopped, the readiness probe's 403 can only come from the served runtime. Green: the suite passes, `supabase_edge_runtime_cousj` is `Up` afterwards, and an unsigned POST to `notify-dispatch` answers 500, which is the stack's runtime with no secret (it was 503 before the fix).

6. **Low, `dispatch.ts:153`: the counts came from the marks submitted, not the marks applied.** A stale mark was counted as skipped and also as sent. Red: `the counts are those of the marks outbox_mark applied, not of the stale ones` (first summary `sent: 1`, expected `0`, with `skipped: 1`). Fix: each row's own mark result decides its count: `marked = 0` counts as skipped, otherwise sent, failed or dead. Green: the first run gives `{claimed 1, sent 0, skipped 1}` and the second `{claimed 1, sent 1, skipped 0}`.
7. **Low, `tsconfig.json:5`: the references were reflowed to multi-line objects.** Proof, by command: `git diff origin/step/b13a-push-server...28b2bd7 -- tsconfig.json` showed 4 deletions and 16 insertions where 1 insertion was needed, and Prettier keeps the one-line form. No test can hold this (cosmetic). Fix: the one-line form back, with `./packages/push` added. `git diff origin/step/b13a-push-server -- tsconfig.json` is now `-    { "path": "./packages/api-client" }` / `+    { "path": "./packages/api-client" },` / `+    { "path": "./packages/push" }`.
8. **Low, `docs/design/01-architecture.md:249` (and `docs/decisions-log.md`'s B13b row): the path was written as `C:devcousj`, with the backslashes lost.** Proof, by command: `grep -n 'C:devcousj'` found one line in each file. Fix: `C:\dev\cousj` in both. `grep -rn 'C:devcousj' docs` now finds nothing.

Refuted (1):

- The Deno pin test's title says "checked against denoland/deno's .sha256sum files", but the test only compares hard-coded values. Refuted: the bracket names where the values came from, the source check was done by hand and is recorded (Deno section above, decisions log), and `install()` refuses a zip whose hash does not match.

Green after the fix commit, after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts` on the local stack (no `pnpm verify`):

```text
$ pnpm functions:test
Checked 14 files
running 5 tests from ./supabase/functions/_shared/internal-auth.test.ts
running 6 tests from ./supabase/functions/_shared/internal-handler.test.ts
running 15 tests from ./supabase/functions/notify-dispatch/dispatch.test.ts
running 5 tests from ./supabase/functions/push-receipts/receipts.test.ts
ok | 31 passed | 0 failed (1s)
$ pnpm --filter @cousj/push test
 Test Files  1 passed (1)
      Tests  11 passed (11)
$ pnpm int:test
dup-run: rows=50 refused_first=50 refused_requests=4 send_requests=6 extra_wakes=6 delivered=50 duplicates=0 attempts=2
lost-run: rows=1 delivered=2
p95-run: n=20 p50=958ms p95=1006ms max=1016ms all=171,932,946,973,1016,968,1006,934,958,995,937,993,928,947,989,928,991,906,971,1003
 ✓ push/dispatch.int.test.ts (6 tests) 31897ms
 ✓ realtime/user-topic.int.test.ts (9 tests) 25817ms
 ✓ push/push-token.int.test.ts (6 tests) 759ms
 Test Files  3 passed (3)
      Tests  21 passed (21)
$ docker ps -a --format '{{.Names}} {{.Status}}' | grep edge
supabase_edge_runtime_cousj Up 29 seconds
$ curl -X POST http://127.0.0.1:54321/functions/v1/notify-dispatch -d '{}'   (status only)
notify-dispatch unsigned: 500
$ psql: Vault internal_functions_* | outbox rows | push tokens | b13b- accounts
0|0|0|0
$ pnpm --filter @cousj/tools test
 Test Files  51 passed (51)
      Tests  975 passed (975)
$ pnpm lint            (exit 0)
$ pnpm typecheck       (exit 0)
$ pnpm format:check
All matched files use Prettier code style!
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check
i18n: OK (46 keys, 60 source files)
$ pnpm env:check
env:check: OK (5 example files, 128 names, no values)
$ node tools/checks/no-skipped-tests.ts
no-skipped-tests: OK (156 test files)
```

Red output of `195a188` (trimmed): `pnpm functions:test` gave `FAILED | 25 passed | 6 failed` (the six tests above), `pnpm --filter @cousj/push test` gave `Tests  2 failed | 9 passed (11)`, and the end-to-end suite gave the `afterAll` error above. Round 1 led to fixes in code that is not a test, a comment or a doc, so round 2 on the fixed diff is required. It was required already, because the step is security-critical.

## Round 2, an independent Claude reviewer and /security-review, Fri 13 Nov 2026

An independent Claude reviewer and `/security-review` ran on the fixed diff, and a verifier checked each candidate before it counted. 6 confirmed (1 medium, 5 low), 0 refuted. Each was proven first: by a failing test in the red commit `fb246a67b6f8c3afbaff2ea1d7befe134f655a66` (`test(push): B13b round 2, the review findings' tests, red`), or, for the two a test cannot hold, as written below. The code fixes are in `93a88f46c1195e465dfcd95f2c46bbeb1f3b2093` (`fix(push): B13b round 2, the split's codes, lone refusals, counts`), with the docs in this record's commit. No test written before this round changed. Two of the six new tests are guards that were green in the red commit: they keep what the fix must not break.

1. **Medium, `notify-dispatch/dispatch.ts:79`: round 1's split treated every non-retryable whole-request failure except 401 and 403 as one message's refusal.** A 404 or 405 (a wrong `EXPO_PUSH_URL` path, an endpoint change) or a 408 was split down to single messages. That is 2n-1 requests a chunk, 199 for 100 rows (the verifier's throwaway run gave `calls 199, {claimed:100, sent:0, dead:100}` for each of 400, 404, 405 and 408). The rows were already dead before round 1; the amplification is round 1's. Red: `a 404, 405 or 408 refusal of the whole request is not split: one request, not 2n-1` (`AssertionError: http_404`, more than 1 call). Fix: only `http_400` and `http_413` are split. These are the two refusals one message can cause: a token Expo refuses or a mix of projects, and a body too large. Any other refusal is the same for every part. Green: one request for each of the three codes, and the 10 rows `dead` with the code. Guard, green before and after: `a 413 refusal is still split, so only the message it refuses is dead`. **Left as is:** a 400 that refuses every part still costs 2n-1 requests, because a split cannot tell it from refused messages in both halves. It prunes nothing (finding 2's guard).
2. **Low, `dispatch.ts:88`: a token refused at request level was never pruned, so the split was paid again on every later push to that member.** Proof: the verifier's throwaway run had 10 refused tokens of one member and 90 members with one good token each in one claim. It made 27 sends a wake instead of 1, with `pruned 0`, and the same on the next wake. `register_push_token`'s pattern accepts such a token (a valid token of another Expo project), and `limits.push_tokens_per_day` lets a member hold 10. Red: `a token whose message is refused alone while its request-mates were taken is pruned, so the split is paid once` (pruned `[]`, expected Mallory's three tokens). Fix: a message refused alone after a split, with a 400 or a 413, is pruned like a `DeviceNotRegistered` one. This happens only when Expo took another message of the same 100-message request (an ok or an error ticket), which proves the refusal is that token's own. A refusal of every part, or a lone message with no request-mate, prunes nothing, so an Expo-wide 400 can never delete every member's tokens. The row stays `dead` with `http_400`. Green: the three tokens are pruned (`pruned 3`), the five other rows are `sent`, and the next wake sends one request of 5. Guard, green before and after: `a 400 that refuses every request, or a lone message with no request-mate taken, prunes nothing` (1 and 4 rows). **Not proven:** whether real Expo answers a lone token of another project with a whole-request 4xx or takes it alone. If it takes it alone, nothing is pruned and the split recurs. Recorded in the decisions log, for the student to confirm.
3. **Low, `dispatch.ts:163`: a retried mark whose first call had applied, with its answer lost, was counted as skipped.** Proof: the verifier's throwaway run gave `{"claimed":1,"sent":0,"skipped":1}` with the row `sent`. Red: `a mark applied whose answer was lost counts as sent when its retry finds the row moved, not as skipped` (`sent: 0, skipped: 1`, expected `sent: 1, skipped: 0`). Fix: `markOne` reports whether the mark applied. A retry that finds the row moved (`marked = 0` after a failed call) counts by its own outcome, since its earlier call most likely applied. A stale claim whose answer was also lost would be counted the same way; that affects a count only. Delivery and state never depended on it, thanks to the attempt guard. Green: the test passes, and round 1's `the counts are those of the marks outbox_mark applied, not of the stale ones` stays green (a stale mark with no failed call is still skipped).
4. **Low, `dispatch.ts:210`: the prune loop in the `finally` was not guarded.** One failing prune stopped the loop, and its error replaced the mark failure being rethrown. Proof: the verifier's throwaway run gave `attempted prunes: 1 error: PRUNE 503` with two dead tokens. Red: `every dead token of a round is tried when a prune fails too, and the round throws the mark failure` (`The input did not match the regular expression /MARK 503/. Input: 'Error: PRUNE 503'`). Fix: each prune is tried on its own, and the round keeps its first failure (a mark's before a prune's). Green: both dead tokens are tried and `MARK 503` is thrown.
5. **Low, `tools/push/dispatch.int.test.ts:200`: `afterAll` killed `supabase functions serve`, then at once removed its container and renamed the stack's runtime back to the same name.** On Linux the CLI handles SIGTERM, and after a shutdown grace period its clean-up removes the container by name (`docker container rm -f -v supabase_edge_runtime_cousj`). A late clean-up could therefore remove the stack's restored runtime. Proof: the verifier read the installed CLI 2.122.0: the wrapper forwards SIGTERM, and `functions.serve.removeContainer` removes the container by its name. No red: on Windows `kill()` ends the wrapper with no clean-up, so the race cannot occur here, and no Linux CLI binary is installed (downloading one needs approval). Fix: `afterAll` waits for the child's `exit` (at most 20 s) before `docker rm -f` and the rename. Green: the suite passes on Windows and the runtime is `Up` afterwards (below). The Linux run is still the PR's `db` job.
6. **Low, this record: the Definition of Done still gave the counts from before round 1.** B1 said `packages/push` 9 and the Deno tests 25; Done-when (1) said 25 tests with `dispatch.test.ts` 10 and `receipts.test.ts` 4. The round 1 green block shows 11 and 31. Proof: the verifier's runs, `Tests 11 passed (11)` and `ok | 31 passed | 0 failed`. No test can hold this (a doc). Fix: B1 and Done-when (1) give the counts after round 2: 11 Vitest and 37 Deno tests (`dispatch.test.ts` 21, `receipts.test.ts` 5).

Refuted: none.

Red output of `fb246a6` (`pnpm functions:test`, trimmed):

```text
running 21 tests from ./supabase/functions/notify-dispatch/dispatch.test.ts
a token whose message is refused alone while its request-mates were taken is pruned, so the split is paid once ... FAILED (4ms)
a 400 that refuses every request, or a lone message with no request-mate taken, prunes nothing ... ok (0ms)
a 404, 405 or 408 refusal of the whole request is not split: one request, not 2n-1 ... FAILED (1ms)
a 413 refusal is still split, so only the message it refuses is dead ... ok (0ms)
error: AssertionError: http_404
error: AssertionError: Values are not equal:   (- sent: 0, skipped: 1 / + sent: 1, skipped: 0)
error: AssertionError: The input did not match the regular expression /MARK 503/. Input: 'Error: PRUNE 503'
FAILED | 33 passed | 4 failed (2s)
```

The first test's failure is the `svc.pruned` assertion (actual `[]`).

Green after the fix commit, after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts` on the local stack (no `pnpm verify`):

```text
$ pnpm functions:test
Checked 14 files
running 5 tests from ./supabase/functions/_shared/internal-auth.test.ts
running 6 tests from ./supabase/functions/_shared/internal-handler.test.ts
running 21 tests from ./supabase/functions/notify-dispatch/dispatch.test.ts
running 5 tests from ./supabase/functions/push-receipts/receipts.test.ts
ok | 37 passed | 0 failed (2s)
$ pnpm --filter @cousj/push test
 Test Files  1 passed (1)
      Tests  11 passed (11)
$ pnpm int:test
dup-run: rows=50 refused_first=50 refused_requests=5 send_requests=10 extra_wakes=6 delivered=50 duplicates=0 attempts=2
lost-run: rows=1 delivered=2
p95-run: n=20 p50=957ms p95=995ms max=1014ms all=158,922,917,945,990,925,966,995,937,966,992,922,965,1014,957,994,944,984,913,971
 ✓ push/dispatch.int.test.ts (6 tests) 32578ms
 ✓ realtime/user-topic.int.test.ts (9 tests) 25910ms
 ✓ push/push-token.int.test.ts (6 tests) 1034ms
 Test Files  3 passed (3)
      Tests  21 passed (21)
$ docker ps -a --format '{{.Names}} {{.Status}}' | grep edge
supabase_edge_runtime_cousj Up 36 seconds
$ curl -X POST http://127.0.0.1:54321/functions/v1/notify-dispatch -d '{}'   (status only)
notify-dispatch unsigned: 500
$ psql: Vault internal_functions_* | outbox rows | push tokens | b13b- accounts
0|0|0|0
$ pnpm lint            (exit 0)
$ pnpm typecheck       (exit 0)
$ pnpm format:check
All matched files use Prettier code style!
$ node tools/checks/no-skipped-tests.ts
no-skipped-tests: OK (156 test files)
```

`dup-run`'s `refused_requests` and `send_requests` were 5 and 10 here, against 4 and 6 in round 1. They depend on how the six parallel wakes share the 50 rows between claims. The refusals are 500, 503, 429 and an error ticket, and none of them is split. Its assertions (50 delivered, 0 duplicates, attempt 2) hold. No third round is run: S0-163 allows at most two.

## Cross-check of the round 2 fixes, Fri 13 Nov 2026

An independent verifier checked the round 2 fixes; each candidate was proven or refuted. This is not a third review round.

### Confirmed (1)

1. **Low-medium, `supabase/functions/notify-dispatch/dispatch.ts:146`: round 2's prune of a lone refused token pruned valid tokens when a request-level 400 cleared partway through the split.** `sendAll` cleared `refusedAlone` only when nothing in the 100-message chunk was taken, checked once after the sequential split, so a taken request-mate later in the split was taken as proof, with no regard to time or cause. Round 2's item 2 above says a taken request-mate "proves the refusal is that token's own": it does not. Proof: the verifier's throwaway Deno test (deleted after the run, `git status` clean), 4 members with one valid token each and `FakePushProvider.failNext` = 4 × `http_400`: summary `{"claimed":4,"sent":2,"failed":0,"dead":2,"pruned":2,"skipped":0}`, `sendSizes` `[4,2,1,1,2]`, `svc.pruned` `["ExponentPushToken[b13b-maya]","ExponentPushToken[b13b-rami]"]`. Red (`3d65f95`): `a request-level 400 that clears partway through the split prunes no valid token: each lone refusal is sent once more`, with 3 and 4 refusals:

   ```text
   a request-level 400 that clears partway through the split prunes no valid token: each lone refusal is sent once more ... FAILED (8ms)
   error: AssertionError: 3 refusals: pruned ["ExponentPushToken[b13b-maya]"]
   FAILED | 0 passed | 1 failed | 21 filtered out (11ms)
   ```

   Fix (`8d0878c`): when Expo took another message of the chunk, each message refused alone is sent alone once more, after the split; its token is pruned only if that resend is refused again with a 400 or a 413. A resend Expo takes gives the row its ticket; a resend refused otherwise is an ordinary failure (retryable or not by its code), with no prune. A refusal of every part still sends nothing more and prunes nothing. The cost is one extra request per token Expo really refuses. 03 §3.20 step 4 is amended and the decisions log has the row. Green:

   ```text
   $ pnpm functions:test
   Checked 14 files
   a token whose message is refused alone while its request-mates were taken is pruned, so the split is paid once ... ok (0ms)
   a request-level 400 that clears partway through the split prunes no valid token: each lone refusal is sent once more ... ok (0ms)
   ok | 38 passed | 0 failed (2s)
   $ pnpm --filter @cousj/tools exec vitest run --config vitest.int.config.ts push/dispatch.int.test.ts
    Test Files  1 passed (1)
         Tests  6 passed (6)
   $ psql: Vault internal_functions_* | outbox rows | push tokens | b13b- accounts
   0|0|0|0
   $ pnpm lint            (exit 0)
   $ pnpm typecheck       (exit 0)
   $ pnpm format:check
   All matched files use Prettier code style!
   $ node tools/checks/no-skipped-tests.ts
   no-skipped-tests: OK (156 test files)
   $ pnpm docs:check
   docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
   ```

   Round 2's prune test still passes unchanged (Mallory's three tokens are pruned, the next wake sends one request of 5), as does its guard (a 400 refusing every request prunes nothing). Still not proven, as round 2 says: how real Expo answers a lone token of another project. A 400 that turns off, on and off again across the split and the resend could still prune; that needs two separate glitches on one wake. Correction to round 2's item 2, dated Fri 13 Nov 2026: a taken request-mate is necessary, not sufficient; the resend is the proof.

### Refuted (1)

- A lone message refused with `http_413` prunes its token: the documented round 2 design (03 §3.20, round 2 amendment; decisions log), and not reachable, since every message is under about 1 KB and differs from its request-mates by a few hundred bytes, Expo reports an oversized notification as a `MessageTooBig` ticket, and the app registers its token again at each boot (05 §10.2; 03 §4.1 does not count it against the daily limit). Test-coverage nit kept as is: the 413 guard test does not assert `svc.pruned`.

## Decisions (decided by Claude, delegated; in `docs/decisions-log.md`, the B13b rows)

1. Deno 2.1.4 pinned with the official SHA-256 and installed by `fetch-tool`, which gains zip support (Node's zlib; size and CRC-32 checked). No npm or jsr package.
2. The internal header: own name only, 60 s back and 5 s ahead, constant-time verify, nothing without a 32+ character secret; replays inside the window accepted with no replay cache (an idempotent wake; two real wakes in a second share a header). 01 §4 row 16 amended. For the student to confirm.
3. The message and the row outcome: `{to, body, data: {type, id, url?}, priority}`, no title, no collapse field; a row is sent when any token got an ok ticket, else retried on a retryable failure, else dead; a key without a text is dead and sends nothing. 01 §10.1 and 03 §3.20 amended.
4. `svc` exposed to PostgREST; `verify_jwt = false` for both functions; the three function secrets read by name from the environment; `EXPO_PUSH_URL` new (01 §6 amended), with no default; the server key from `SUPABASE_SECRET_KEY(S)`, never the legacy key; the functions' `.env.example` keeps only the names a function reads (the five later names return with B16, X2 and X6; 01 §6 keeps them; the generated configuration reference follows).
5. Lint rule (4) in the shared config; ESLint leaves `supabase/functions` to `deno check` and `deno lint`; the i18n check reads the functions. 09 §2.6 amended. Owner to be confirmed by the student.
6. The end-to-end suite serves the functions itself with a generated secret and the Vault entries for its run only (09 §5.2 amended), through `http://kong:8000/functions/v1` (`private.call_function` refuses an underscore in a host).
7. The reload time recorded (01 §5.2.1 amended); the lost-response duplicate recorded as the designed at-least-once; the one `fetch-tool.test.ts` assertion changed (above).

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#95, with the three-way split)
- [x] A2 Only files this step needs; no drive-by refactor (the round-1 `tsconfig.json` reflow was reverted): yes. The diff is about 4,000 changed lines with the review fixes and their tests (57 files), above the ~1,500 the split asked for; kept as one PR (decided by Claude, delegated, in the decisions log): the only seam leaves a first part that proves no Done-when item, which CLAUDE.md's split rule excludes ("each part is useful and green on its own"), and both review rounds and the cross-check already ran on the whole diff
- [x] A3 No new dependency: Deno is the design-named CI tool, pinned with its licence line (MIT) and $0 cost (above); no npm or jsr package (`@cousj/push` is a workspace package; the lockfile changes only by its links)
- [x] A4 Design followed; deviations recorded and the design amended: 01 §4 row 16, §5.2.1, §6, §10.1; 03 §3.20 steps 3 and 4; 09 §2.6, §5.2

### B. Tests

- [x] B1 Unit tests: `packages/push` (11, Vitest), `tools/ci/functions-test.test.ts`, `tools/ci/fetch-tool.test.ts` (zip), `tools/push/fake-expo-node.test.ts`, the wiring and lint tests; the Deno tests (37)
- [x] B2 pgTAP: N/A for new SQL (no migration); the B13a suite stays green (3061)
- [x] B3 Integration test for every new RPC path: the four `svc` functions through PostgREST's `svc` profile with the server key (end to end), and refused to a client key
- [x] B4 Maestro flow: N/A (no screen)
- [x] B5 Negative tests: unsigned, stale, future, misdirected, malformed and secret-as-header wakes; missing configuration; a wrong server key; 4xx and malformed provider answers; oversize batches; dead and rate-limited tokens; a lost response; replayed and stale marks
- [x] B6 Golden data: none changed

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit: on the head `194687c`, which holds it (above)
- [x] C2 Latest nightly on main green: run 43361009529 on `9dcec8c`, success (Fri 13 Nov 2026, 03:45 UTC)
- [x] C3 No test deleted, skipped or weakened (the one changed assertion, above, still asserts the refusal)

### D. Compatibility (tier: T-min)

- [x] D1–D3 N/A (no screen; the phone is B13c)
- [x] D4 Offline / poor network: the server's own retries (429, 5xx, network, a lost response) are tested above
- [x] D5 Backend change compatible with the last tagged app build: no app calls `svc` or the functions; `svc` stays closed to client keys (end to end)

### E. Accessibility

- [x] X1–X4 N/A (no screen, no console page; the lock-screen text is a catalogue key)

### F. Security and privacy

- [x] F1 `pnpm security:all`: N/A, the command does not exist until B50 (audit §3.10)
- [x] F2 Section 08 §23.1 checklist (below)
- [x] F3 This step's row of 08 §23 (P1.5, the functions' part): the lock-screen text is the generic key's text only (the claim carries no ctx; a key without a text sends nothing); the data holds ids only; the functions log counts only (a test checks the log line holds no token, text, id or key); tokens pruned on `DeviceNotRegistered` at send and at receipt; the wake is signed and checked; the lock-screen screenshot is B13c's
- [x] F4 Security-critical: the second review round and `/security-review` with the cross-check: round 2 below

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column: none
- [x] New function: no SQL function; the Edge Functions check the signed header first and call only `svc` RPCs (service role)
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency without an ADR: none (Deno is the design-named CI tool, above)
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures or logs: fictitious tokens and keys (gitleaks caught a test key named like a Supabase key before the red commit; it was renamed); the run's secret is generated, never printed (the suite withholds psql's output on failure, since it may hold it), and removed with the Vault entries
- [x] Logs and notifications checked for personal data: one line of counts per run; refusals log the reason code only; errors log `svc_<status>` or the provider's code; the push body is the generic text

### G. Docs

- [x] G1 Docs per 09 §3.6: the design amendments above; `docs/steps.md` and `docs/generated/config-reference.md` regenerated (`docs:gen`)
- [x] G2 `docs/rcm.yaml` evidence (F-11, F-12); `docs/steps-status.yaml` (B13b in progress); `CHANGELOG.md` "Unreleased"
- [x] G3 All strings are i18n keys: the 11 `push.*` texts are in `packages/i18n/en.json`, marked with `tk()` and counted by `i18n:check`

### H. Evidence

- [x] H1 Demo clip: N/A (backend)
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

- Size: about 2,950 changed lines without `pnpm-lock.yaml` and the generated docs (1,704 in tests, 1,249 in code, config and docs), above the ~1,500 the split asked for. The natural seam, if the student wants two PRs: (i) `packages/push`, the fake server, the Deno pin with `fetch-tool`'s zip support and `functions:test`'s launcher; (ii) the two functions, `svc` in PostgREST, the CI wiring, the end-to-end suite and lint rule (4). Each is green alone, but (i) proves nothing of the Done-when.
- The CI `db` job runs the end-to-end suite on Linux, where the fake server listens on 0.0.0.0 and the served function reaches it as `host.docker.internal` (the CLI maps it to the host gateway on Linux): proven on Windows only so far; the PR's `db` job is its first Linux run.
- `pnpm int:test` puts the stack's edge runtime aside (stopped, renamed) while it runs `supabase functions serve`, then renames it back and starts it again (round 1, finding 5).
- PostgREST reads `api.schemas` at start: a running local stack needs `pnpm dev:down && pnpm dev:up` once after this branch is checked out, or the `svc` calls answer 406.
- Open for B13c: set `EXPO_PUSH_URL` and `EXPO_ACCESS_TOKEN` with the student's Expo project (enhanced push security on), the phone clip, the lock-screen screenshot and the phone p95. Open for B16: the deploy script sets the Vault entries `internal_functions_url` (a host without underscores) and `internal_functions_secret`, and the functions' `INTERNAL_FUNCTIONS_SECRET` to the same value.
