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

VERIFY_PENDING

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

- (1) Deno tests pass, dispatch, idempotency and dead-token pruning: 25 tests (`internal-auth.test.ts` 5, `internal-handler.test.ts` 6, `dispatch.test.ts` 10, `receipts.test.ts` 4): the generic text and the ids only; batches of at most 100 messages and 6 requests at once over 250 rows of 7 tokens; 429, 5xx and network retried, another 4xx dead; `DeviceNotRegistered` pruned once with the row sent through the other device; `MessageRateExceeded` retried; 50 rows failed once and retried by two dispatchers delivered once each; a retried mark and the late mark of a sweep-reset claim skipped; the signed header (window, name, secret, malformed forms); the HTTP shell refusing before any call; a real-socket run against the fake server.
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
- [ ] Pass 2 review, round 1: Claude `/code-review high` on the diff and an independent Claude reviewer (S0-162): not run yet
- [ ] Pass 2 review, round 2 on the fixed diff: required (security-critical): not run yet
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical): not run yet
- [ ] Pass 3 verify: after the rebase on `main` once B13a (PR #96) is merged; `pnpm verify` not run (VERIFY_PENDING)
- [x] Pass 4 document and evidence: this record, the design amendments, `CHANGELOG.md`, `docs/AI-USAGE.md`, the decisions log, `docs/steps-status.yaml` and `docs/steps.md`, `docs/rcm.yaml`
- Review record: none yet.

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
- [ ] A2 Only files this step needs; no drive-by refactor: yes, but the diff is about 2,950 changed lines without the lockfile and the generated docs (1,704 of them tests), above the ~1,500 the split asked for; see the notes
- [x] A3 No new dependency: Deno is the design-named CI tool, pinned with its licence line (MIT) and $0 cost (above); no npm or jsr package (`@cousj/push` is a workspace package; the lockfile changes only by its links)
- [x] A4 Design followed; deviations recorded and the design amended: 01 §4 row 16, §5.2.1, §6, §10.1; 03 §3.20 steps 3 and 4; 09 §2.6, §5.2

### B. Tests

- [x] B1 Unit tests: `packages/push` (9, Vitest), `tools/ci/functions-test.test.ts`, `tools/ci/fetch-tool.test.ts` (zip), `tools/push/fake-expo-node.test.ts`, the wiring and lint tests; the Deno tests (25)
- [x] B2 pgTAP: N/A for new SQL (no migration); the B13a suite stays green (3061)
- [x] B3 Integration test for every new RPC path: the four `svc` functions through PostgREST's `svc` profile with the server key (end to end), and refused to a client key
- [x] B4 Maestro flow: N/A (no screen)
- [x] B5 Negative tests: unsigned, stale, future, misdirected, malformed and secret-as-header wakes; missing configuration; a wrong server key; 4xx and malformed provider answers; oversize batches; dead and rate-limited tokens; a lost response; replayed and stale marks
- [x] B6 Golden data: none changed

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit: pending (pass 3, after the rebase)
- [ ] C2 Latest nightly on main green: to read at pass 3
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
- [ ] F4 Security-critical: the second review round and `/security-review` with the cross-check: not run yet (pass 2)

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
- `pnpm int:test` now replaces the stack's edge runtime with `supabase functions serve` for its run and removes it at the end, as the CLI does when serve exits; `pnpm dev:up` (or `supabase start`) brings it back.
- PostgREST reads `api.schemas` at start: a running local stack needs `pnpm dev:down && pnpm dev:up` once after this branch is checked out, or the `svc` calls answer 406.
- Open for B13c: set `EXPO_PUSH_URL` and `EXPO_ACCESS_TOKEN` with the student's Expo project (enhanced push security on), the phone clip, the lock-screen screenshot and the phone p95. Open for B16: the deploy script sets the Vault entries `internal_functions_url` (a host without underscores) and `internal_functions_secret`, and the functions' `INTERNAL_FUNCTIONS_SECRET` to the same value.
