# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Fri 13 Nov 2026). Fictitious data only.
-->

## Step

Step: B12 · Realtime plumbing
Issue: #93
Design: 01 §12, §7.4 (ARCH-7); 02 §7.2; 03 §1.7; 05 §8 (lifecycle rules); 08 §6.8, §23 P1.5, PT-RT-01 (user part); 09 §4.4 (Realtime); PLAN trap F14
Security-critical: yes. The card's header says so, and the diff touches `security-critical` paths of `.github/labeler.yml` (`supabase/**`, `security/*.yaml`, `security/*.ts`, `tools/security/**`, `tools/ci/**`, `.github/**`, `**/vitest*.config.*`, and the paths this step adds: `infra/realtime/**`, `tools/realtime/**`, `tools/vitest.*.setup.ts`, `packages/api-client/**`).
Lanes on the pull request: none (no screen)

## Goal and scope

Built on the unmerged B11c branch (PR #92). Delivered:

- The migration `20261113110000_b12_realtime.sql`: the policy `realtime_select` on `realtime.messages` (SELECT, to `authenticated`) with its one branch, `extension = 'broadcast' and realtime.topic() = 'user:' || auth.uid()` (02 §7.2, word for word); no INSERT policy (nobody sends on `user:`), no presence policy, no staff branch. `private.broadcast(topic, event, payload)` (03 §1.7), owner-only: a `user:<uuid>` topic only, the events `notification.created` and `account.changed` only, a flat payload of at most 8 keys, each event with its own keys and kinds of value (round 1, R1-1: `notification.created` `{notification_id: uuid}`; `account.changed` `{status: account_status}` only since pass 3; rounds 1 and 2 had allowed an optional `seq` and `final`), no coordinate key; `invalid_input` otherwise; then `realtime.send(..., private => true)`.
- The tenant settings of 01 §12: `infra/realtime/tenant.json` (local, staging and both production columns; private_only true everywhere) and `tools/realtime/tenant.ts`, which applies the local row to the CLI's tenant and waits until a public join is refused; `pnpm dev:up` and the integration suite's setup run it. Staging's values are the same file's `staging` entry, for deploy.sh (B16). `supabase/config.toml` carries a comment, not keys (decision 1).
- `@cousj/api-client`: `createClient` pins `realtime.vsn = '1.0.0'` on every client (`REALTIME_VSN`, `REALTIME_FRAMES = ['text']`), and `bindRealtimeAuth` hands each token of `TOKEN_REFRESHED` and `SIGNED_IN` to `realtime.setAuth` (F14); the package gets `vitest run` as its `test` script.
- The matrix: `topics` in `security/rls-matrix.yaml` (`user:`: select `[self]`, insert `[]`), `private.broadcast(text, text, jsonb)` in `rpc-matrix.yaml`'s `owner_only` (drafted by Claude from 02 §7.2, 08 §6.8 and 03 §1.7; the student delegated); `matrix-coverage` reads each prefix the policies on `realtime.messages` name, by command, against `topics`.
- The topic harness: `pnpm int:test` (`tools/vitest.int.config.ts`, `tools/realtime/user-topic.int.test.ts`), run by the `db` job after Keycloak starts, and by `pnpm verify`; pinned in `gate-wiring.test.ts`.

Left out (by the card): the `trip:`, `conversation:` and `live:` branches (B28, B35, B38a) and `private.topic_uuid`, which only those branches use (decision 3). No column, so no inventory row.

## Brief and concept rows

None moves: ADD-SEC and ADD-SEC-WAF list B12, but their evidence is the WAF lane and the pentest at G-SUBMIT; the frame types measured here (below) are an input to that sheet. `docs/rcm.yaml` unchanged.

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(realtime): B12, the user: topic, broadcast and vsn pin, red`), full SHA as built on top of B11c (not yet rebased on `main`): `28c4864b607f928f1556dd80389d05bf277192de`

Red output of that commit (trimmed). pgTAP (`pnpm db:test`): no policy and no `private.broadcast` yet, so the own-topic reads see 0 and every broadcast call is `42883`; the generated helper test stops on the missing function:

```text
psql:/dev/cousj-wt-b12/supabase/tests/rpc/private-helpers.test.sql:134: ERROR:  function "private.broadcast(text, text, jsonb)" does not exist
/dev/cousj-wt-b12/supabase/tests/database/12-realtime.test.sql                   (Wstat: 0 Tests: 37 Failed: 24)
  Failed tests:  2-5, 10-12, 20-36
/dev/cousj-wt-b12/supabase/tests/rpc/private-helpers.test.sql                    (Wstat: 768 (exited 3) Tests: 126 Failed: 0)
  Parse errors: Bad plan.  You planned 143 tests but ran 126.
Result: FAIL
```

The same file through psql, for the reasons (first lines):

```text
not ok 2 - realtime.messages has one policy: realtime_select, SELECT, to authenticated (02 §7.2)
#         have: NULL
#         want: (realtime_select,SELECT,{authenticated},PERMISSIVE)
not ok 4 - a member reads their own user: topic
#         have: 0
#         want: 1
not ok 10 - a suspended member reads their own topic
#         have: 0
#         want: 1
not ok 20 - broadcast sends notification.created with an id
#         have: {"hint": "No function matches the given name and argument types. ...", "state": "42883", "detail": null, "message": "function private.broadcast(unknown, unknown, jsonb) does not exist"}
#         want: {"state": "none"}
not ok 33 - a coordinate key is refused, even with a whole number
#         have: {... "state": "42883", ... "message": "function private.broadcast(unknown, unknown, unknown) does not exist"}
#         want: {"hint": "errors.invalid_input", "state": "PT400", "detail": {"rule": "coordinate", "field": "payload"}, "message": "invalid_input"}
```

Tools (`vitest run realtime/tenant.test.ts security/matrix-coverage.test.ts ci/gate-wiring.test.ts`) and api-client (`vitest run`):

```text
 FAIL  realtime/tenant.test.ts [ realtime/tenant.test.ts ]
Error: Cannot find module './tenant.ts' imported from C:/dev/cousj-wt-b12/tools/realtime/tenant.test.ts
     × fails on a prefix of the SELECT policy the matrix does not list, and the reverse 9ms
     × fails on a client-send prefix the matrix does not allow, and the reverse 1ms
     × reads the prefixes from the policies on realtime.messages, by command 6ms
     × labels tools/realtime/tenant.ts security-critical (.github/labeler.yml) 10ms
     × labels infra/realtime/tenant.json security-critical (.github/labeler.yml) 2ms
     × labels packages/api-client/index.ts security-critical (.github/labeler.yml) 2ms
 Test Files  3 failed (3)
      Tests  9 failed | 122 passed (131)
 FAIL  src/realtime.test.ts > the pinned Realtime protocol version (01 §12, §7.4) > is 1.0.0, which sends text frames with JSON only
AssertionError: expected undefined to be '1.0.0' // Object.is equality
 FAIL  src/realtime.test.ts > the pinned Realtime protocol version (01 §12, §7.4) > reaches the socket of every client createClient makes, and its URL
AssertionError: expected '2.0.0' to be '1.0.0' // Object.is equality
      Tests  6 failed (6)
```

The integration suite. `pnpm int:test` stops in its setup (`tools/realtime/tenant.ts` does not exist yet). Run once without the setup (a throwaway config, deleted after), it fails on the missing policy and the unpinned client; the two refusals pass, because a refused join needs no policy (the tenant had private_only set by the probe below):

```text
 × a member joins their own topic privately and receives what the database sends 5031ms
 × a non-member is refused on another member's topic and receives 0 of its messages (PT-RT-01) 10020ms
 ✓ a public join is refused: the tenant allows private channels only (01 §12) 5004ms
 ✓ an anonymous private join is refused 5010ms
 × the channel survives a token refresh: the new token reaches the socket (PLAN F14) 5006ms
 × the server checks a token handed over mid-session: a bad one closes the channel 5134ms
 × speaks vsn undefined with text frames only 4ms
 × measures the latency from the send to the event, p50 and p95 over 100 messages 5008ms
Error: CHANNEL_ERROR: Unauthorized: You do not have permissions to read from this Channel topic: user:9306a37d-22ff-40bf-ae85-815bc5d9527a
AssertionError: expected '2.0.0' to be '1.0.0' // Object.is equality
```

Changes to a test after the red commit (inside the build commit `c473dd1`), recorded here: (1) pgTAP test 2 compared the policy row with `results_eq`, which `pnpm db:test` (pg_prove) refused with "could not determine which collation to use" once the policy existed; it now compares one `concat_ws` string with `is()`, the same four values. (2) The anonymous-join test expected `/^CHANNEL_ERROR: /`; it now names the refusal, `/^CHANNEL_ERROR: .*Unauthorized/` (stricter). (3) `pnpm lint` and `pnpm typecheck` refused three forms in the integration file (an enum compared with a string, the `send` parameter type, a return type); no assertion changed.

Build commit: `c473dd1885a96c876eceee9216f1e975d08101e6` (`feat(realtime): B12, private topics, user: branch, broadcast, vsn`).

Verified commit (the last commit that changes anything but this record and the other docs of pass 4): `424e86f57f2b89a9320b17f8f075d59fb76e0a05` (`fix(realtime): B12 pass 3, account.changed carries its status only`). After the rebase on `main` `5baa01d` (B11c merged), the red test commit is `692f3d395f15cb0ded732db9104f852641324e37` and the build commit `adc6e6b89194bedcc07eeca91b32958b1d0965f3`; the SHAs quoted in the sections below are the pre-rebase ones. `pnpm verify` on `424e86f`, Fri 13 Nov 2026, on a fresh local stack with nothing else running (the second `Result: FAIL` is the canary run, which must fail on the planted file alone; `canary: OK` follows it):

```
$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && node tools/checks/rpc-coverage.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm rls:gen --check && pnpm db:test && node security/config-check.ts --db && node security/matrix-coverage.ts && node security/inventory-check.ts && pnpm db:types --check && pnpm int:test && node tools/docs/erd.ts --check && node tools/security/canary.ts && pnpm db:lint && pnpm db:advisors && pnpm idp:test
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/api-client test:       Tests  7 passed (7)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  71 passed (71)
apps/mobile test: Tests:       331 passed, 331 total
tools test:       Tests  919 passed (919)
check-dist: OK (12 files, no inline script, no forbidden string)
rls:gen --check: OK (23 generated files up to date)
Files=38, Tests=2589,  6 wallclock secs ( 0.37 usr  0.11 sys +  0.53 cusr  0.47 csys =  1.48 CPU)
Result: PASS
config-check: OK (9 migration and seed files; the local database: 21 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions, 1 topic prefixes)
inventory-check: OK (130 columns, each with its docs/data-inventory.yaml entry)
db:types: OK (packages/api-client/src/database.types.ts matches the database)
      Tests  9 passed (9)
erd: OK (docs/generated/erd.md matches the database)
Files=38, Tests=2589,  7 wallclock secs ( 0.39 usr  0.10 sys +  0.50 cusr  0.46 csys =  1.45 CPU)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 25 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

Green outputs on `c473dd1`, Fri 13 Nov 2026 (not `pnpm verify`, which pass 3 runs). The `db` gates, after `pnpm db:reset`:

```text
Finished supabase db reset on branch step/b12-realtime.
auth-gucs: set the local allow-lists and restarted GoTrue
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json
config-check: OK (9 migration and seed files; the local database: 17 schemas, extensions plpgsql, uuid-ossp, pgcrypto, pg_stat_statements, supabase_vault, postgis, btree_gist, pg_trgm, unaccent; no schema tests, no test extension)
rls:gen --check: OK (23 generated files up to date)
Files=38, Tests=2577,  6 wallclock secs ( 0.40 usr  0.08 sys +  0.54 cusr  0.41 csys =  1.43 CPU)
Result: PASS
matrix-coverage: OK (17 tables, 9 column restrictions, 3 public/svc functions, 1 topic prefixes)
inventory-check: OK (130 columns, each with its docs/data-inventory.yaml entry)
db:types: OK (packages/api-client/src/database.types.ts matches the database)
erd: OK (docs/generated/erd.md matches the database)
auth-gucs: the local allow-lists are set
realtime-tenant: the local tenant is set
realtime latency over 100 messages: p50 3.5 ms, p95 5.4 ms, max 17.4 ms; frames: 147, all text, largest 1776 bytes
 ✓ realtime/user-topic.int.test.ts (8 tests) 22992ms
   ✓ the user: topic, live (02 §7.2; 08 §6.8) (6)
     ✓ a non-member is refused on another member's topic and receives 0 of its messages (PT-RT-01) 6566ms
     ✓ a public join is refused: the tenant allows private channels only (01 §12) 5003ms
     ✓ an anonymous private join is refused 5010ms
     ✓ the server checks a token handed over mid-session: a bad one closes the channel 1628ms
   ✓ the protocol and the latency (01 §12, §7.4) (2)
     ✓ measures the latency from the send to the event, p50 and p95 over 100 messages 3099ms
 Test Files  1 passed (1)
      Tests  8 passed (8)
{"results":[],"message":"db lint"}
db:advisors: OK (splinter fccca4b, 25 lints, none blocking)
```

The static gates and the unit tests:

```text
$ eslint . --max-warnings 0
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
sql-conventions: OK (8 migrations)
rpc-coverage: OK
no-skipped-tests: OK (136 test files)
 Test Files  49 passed (49)            (tools, vitest run --coverage)
      Tests  918 passed (918)
Branches     : 92.45% ( 1385/1498 )
Lines        : 96.94% ( 1938/1999 )
 Test Files  1 passed (1)              (packages/api-client)
      Tests  6 passed (6)
```

`pnpm test` on the build tree also ran the app (331 Jest tests, 35 suites) and the console (71) green, since every client the app makes now comes from the changed `createClient`.

### Proofs on the local stack (each rolled back or removed)

- **A planted wrong policy turns pgTAP red.** The test file, copied into the database container with one line added after `plan(37)` inside its own transaction, `alter policy realtime_select on realtime.messages using (realtime.messages.extension = 'broadcast')` (the `user:` check dropped); the policy afterwards is unchanged:

  ```text
  not ok 6 - a member reads nothing on another member's user: topic (PT-RT-01)
  #         have: 1
  #         want: 0
  not ok 7 - nor does a moderator: no staff branch
  not ok 13 - an upper-case uuid is refused
  not ok 17 - another prefix with the member's own id is refused
  not ok 37 - another member reads nothing of what was sent to U-SUS
  #         have: 2
  #         want: 0
  ((extension = 'broadcast'::text) AND (( SELECT realtime.topic() AS topic) = ('user:'::text || (( SELECT auth.uid() AS uid))::text)))
  ```

- **private_only is what refuses the public join.** A public join with the publishable key, before and after `update _realtime.tenants set private_only = ...` (Realtime's tenant cache took under 30 s to follow):

  ```text
  private_only false: SUBSCRIBED
  private_only true, t+0:  SUBSCRIBED
  private_only true, t+30: CHANNEL_ERROR PrivateOnly: This project only allows private channels
  private_only true, t+60: CHANNEL_ERROR PrivateOnly: This project only allows private channels
  ```

- **The CLI's Realtime seeds its defaults again on every start**, so the setting cannot live in the database alone: `private_only` read `t`, then `docker restart supabase_realtime_cousj`, then `f`. The suite was then run straight after a restart (a cold Realtime, as in CI): the setup set the tenant again and the 8 tests passed.
- **config.toml cannot carry it.** A copy of `supabase/config.toml` with `private_only = true` and `max_concurrent_users = 500` under `[realtime]`: `supabase status` reads it without an error or a warning, and the CLI's config schema has no such key (only `ip_version` and `max_header_length` for Realtime in 2.122.0).
- **No residue:** the suite deletes every message it sent; `select count(*) from realtime.messages` reads `0` after each run.

### Latency, protocol and frames (for 01 §12, §7.4 and the WAF integration sheet)

| Measure                                                         | Value (local stack, Windows + WSL2 Docker, 100 messages, one member)          |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| p50 (send by `private.broadcast` in psql → event in the client) | 3.3 – 3.5 ms (five runs)                                                      |
| p95                                                             | 4.8 – 5.6 ms                                                                  |
| max                                                             | 11.4 – 17.4 ms                                                                |
| Protocol                                                        | `vsn=1.0.0` in the socket URL, pinned by `@cousj/api-client`                  |
| Frame types                                                     | 147 frames in and out per run, every one a text frame (JSON); no binary frame |
| Largest frame                                                   | 1,774 – 1,776 bytes (the join, which carries the access token)                |

A sanity bound only (p95 under 2 s): the real targets come with B101's load test. The local numbers have no network between the client and Realtime.

## Pass log

- [x] Pass 1 build: tests red → green
- [x] Pass 2 review, round 1: Claude `/code-review high` on the diff, each candidate checked by an independent Claude verifier (S0-162): 8 confirmed and fixed, 3 refuted (Round 1 below)
- [x] Pass 2 review, round 2 on the fixed diff: required (security-critical); an independent Claude reviewer, each candidate checked by an independent Claude verifier: 4 confirmed (3 distinct findings) and fixed, 2 refuted (Round 2 below)
- [x] Pass 2 `/security-review` with the independent cross-check: required (security-critical); run with round 2, its findings are in Round 2 below
- [x] Pass 3 verify: rebased on `main` `5baa01d`, `pnpm verify` green on `424e86f` (above); `pnpm security:all` N/A until B50 (audit §3.10); 08 §23's row (F3 below); pass 3 also narrowed `account.changed` (section below) with an independent cross-check
- [x] Pass 4 document and evidence: CHANGELOG, AI-USAGE, decisions log, steps-status and 05 §8 done; the SHAs after pass 3 (above); no GitHub-only lane needed (`int:test` runs in the `db` job of `ci-ok`)
- Review record: Round 1 and Round 2 below.

## Round 1, /code-review high, Fri 13 Nov 2026

Claude `/code-review high` on the diff, each candidate checked by an independent Claude verifier (S0-162). 8 confirmed (2 medium, 6 low), 3 refuted. Each confirmed finding was proven first (verifier's proof, then a red test or a planted-failure run), fixed and run green. Red test commit `8e4c512d6bb59fdb673adf521dfd22d8a6f864e6` (`test(realtime): B12 round 1, the review's findings, red`); fix commit `8ebe5f3ae2e97af7b9a616f23c055e890d1a24ec` (`fix(realtime): B12 round 1, per-event payloads, topic-tied policy`). The stack was reset first (`pnpm db:reset`, `node tools/keycloak/auth-gucs.ts`). Every proof ran in a rolled-back transaction, a throwaway file that was deleted, or a workflow edit that was restored; `select count(*) from realtime.messages` read `0` after each run and `git status` was clean.

### Confirmed

**R1-1 (medium) `private.broadcast` let a name or a fixed-point coordinate through.** `supabase/migrations/20261113110000_b12_realtime.sql`. "Ids and states only" was a 14-key denylist plus a free lower-case-word rule and any whole number, so `{"driver": "maya", "passenger": "karim_haddad", "pickup_lat_e6": 33893800, "pickup_lng_e6": 35501800}` was sent and stored (the verifier's proof: as the owner in a rolled-back transaction, `realtime.messages` held that payload verbatim). Nothing calls it yet, and only the owner can execute it.
Red, seven new pgTAP cases (`pnpm db:test`: `12-realtime.test.sql ... Tests: 45 Failed: 9, Failed tests: 19, 37-44`; through psql):

```text
not ok 37 - a lower-case first name is not a state
#         have: {"state": "none"}
#         want: {"hint": "errors.invalid_input", "state": "PT400", "detail": {"rule": "ids_and_states", "field": "payload"}, "message": "invalid_input"}
not ok 38 - a key outside the event's list is refused (a name under it)
not ok 39 - a fixed-point coordinate under another key name is refused
not ok 40 - account.changed without its status is refused
not ok 41 - notification.created carries its id and nothing else
not ok 42 - a notification_id that is not a uuid is refused
not ok 43 - notification.created without its id is refused
not ok 44 - only the one valid call wrote a message on U-DRV's topic: no refused call wrote one
#         have: 8
#         want: 1
```

(each of 38–43 has the same `have: {"state": "none"}`, and test 44 counts their stored rows). Fix: an allowlist of keys per event, each with its kind of value, plus the keys each event must carry: `notification.created` `{notification_id: uuid}`; `account.changed` `{status: an account_status value}`, with `seq` (a whole number ≥ 0) and `final` (a boolean) optional. The coordinate key rule and the 8-key size rule stay. Anything else is `invalid_input`, rule `ids_and_states`. No earlier test changed. 02 §7.2 is amended (a note under the policy) and so is the decisions-log row. Green: `pnpm db:test` `Files=38, Tests=2585 ... Result: PASS`.

**R1-2 (low) `realtime_select` checked only the setting, not the row's topic.** If a session set `realtime.topic` to its own topic, it could read every member's stored rows when it ran a query with no topic filter. The verifier proved this in BEGIN..ROLLBACK. The rows are out of reach today: the `realtime` schema is not exposed, and Realtime's own reads filter by topic. The policy was 02 §7.2 word for word. Red, a new pgTAP case using a helper that reads without a topic filter:

```text
not ok 19 - a member on their own topic reads no row of another member's topic, even without a topic filter
#         have: 1
#         want: 0
```

Fix: `and realtime.messages.topic = (select realtime.topic())` in the policy, with 02 §7.2's policy text amended the same way (a dated note). Green: pgTAP above. Realtime's joins still pass with it: `pnpm int:test` 9/9 below.

**R1-3 (low) The F14 refresh test could not fail for F14's reason.** `tools/realtime/user-topic.int.test.ts`. It checked only the client-side `accessTokenValue` and a broadcast that the old, still-valid token (1 h) also receives. The verifier's planted change dropped every `access_token` push, and the test still passed. Red: the test now requires the refreshed token to leave on the joined channel as an outbound `access_token` frame on `realtime:user:<karim>`. It compares booleans, so no token is ever printed. After the push, the test also requires no `phx_error`, `phx_close` or `system` frame on that topic for 1.5 s. Run alone on the old harness, which recorded no topic or event:

```text
× the channel survives a token refresh: the new token is pushed to the server and kept (PLAN F14) 10054ms
Error: timed out waiting for the access_token push of the new token
```

Fix: the harness records each frame's client, topic, event and text, in memory only. Green alone: `✓ ... the new token is pushed to the server and kept (PLAN F14) 1585ms`. Planted-failure proof after the fix: in a throwaway copy, deleted afterwards, the channel's `channelAdapter.push` drops `access_token`:

```text
× the channel survives a token refresh: the new token is pushed to the server and kept (PLAN F14) 10073ms
Error: timed out waiting for the access_token push of the new token
      Tests  1 failed | 8 skipped (9)
```

The existing test "a bad one closes the channel" shows that the server checks each pushed token. The drop at the old token's expiry itself is still not reached locally. 05 §8's amendment and the decisions-log row now say exactly that, instead of "verified".

**R1-4 (medium) PT-RT-01's "receives 0" could not fail.** `other` listened on Maya's own topic. Maya's refused channel had been removed, and the client routes frames by topic, so a leaked frame for Karim's topic would have been dropped silently (the verifier read this in phoenix's `isMember` and `onConnMessage`). Red: the test now reads Maya's socket itself. It must see her own join's `phx_reply`, and no inbound frame on her socket may be a broadcast on `realtime:user:<karim>` or carry one of the five ids sent to him. On the old harness:

```text
× a non-member is refused on another member's topic and receives 0 of its messages (PT-RT-01) 6580ms
AssertionError: expected false to be true // Object.is equality
```

(the harness could not see whose socket a frame was on). Fix: per-client recording, the same one as R1-3. Green alone: `✓ ... (PT-RT-01) 6597ms`. Planted-failure proof after the fix: a throwaway copy, deleted afterwards, points the same checks at Karim's socket, which does receive those broadcasts:

```text
× a non-member is refused on another member's topic and receives 0 of its messages (PT-RT-01) 6589ms
AssertionError: expected [ { direction: 'in', …(6) }, …(4) ] to have a length of +0 but got 5
```

**R1-5 (low) No test guarded `createClient`'s own `bindRealtimeAuth` call.** `packages/api-client/index.ts:62`. supabase-js 2.118 calls `realtime.setAuth` on its own, so deleting the line left all 6 tests green (the verifier's planted run). New test `packages/api-client/src/realtime-binding.test.ts`: supabase-js's `createClient` is stubbed with a client that does nothing of its own, so only `@cousj/api-client`'s binding can hand a refreshed token to `setAuth`. It is green on the code as it stands (the code was right; the guard was missing). Planted-failure proof: with line 62 deleted and then restored from a copy (`git status` clean):

```text
× hands a refreshed token to the socket of a client it made, with nothing from supabase-js 10ms
✓ src/realtime.test.ts (6 tests) 56ms
AssertionError: expected [] to have a length of 1 but got +0
      Tests  1 failed | 6 passed (7)
```

No code change. Green: `Test Files 2 passed (2), Tests 7 passed (7)`. The F14 half of this finding is R1-3.

**R1-6 (low) The B12 gate-wiring pin did not check `if` or `continue-on-error`.** `tools/ci/gate-wiring.test.ts`. New test "db: the int:test step has no `if` and no continue-on-error". It is green on today's workflow. Planted-failure proof: `.github/workflows/pr-checks.yml` was edited by `sed` and restored from a copy afterwards (`git status .github` clean). With `continue-on-error: true` under `run: pnpm int:test`, the new test is `×` and every other B12 test shown stays `✓`. With `if: false`:

```text
× db: the int:test step has no `if` and no continue-on-error 9ms
AssertionError: expected { …(3) } to not have property "if"
      Tests  1 failed | 10 passed | 105 skipped (116)
```

**R1-7 (low) The psql sender hid psql's error, and its `close` could hang.** psql stops on the first error, but `send` checked stderr only before writing, so the waiting test reported "timed out waiting for the broadcast". The verifier also found that `close` registered its `close` listener after psql had already exited, so `afterAll` would hang and its cleanup deletes would never run. New test "the harness itself: a failing statement stops the wait with psql's error, and close still ends" sends on `user:not-a-uuid`. Red:

```text
× a failing statement stops the wait with psql's error, and close still ends 5027ms
AssertionError: expected [Function] to throw error matching /^psql: [\s\S]*invalid_input/ but got 'timed out waiting for nothing'
```

Fix: the sender keeps psql's stderr, its stdin errors and its exit, and `until` fails at once with that text. `close` waits on a promise made when the session starts. If psql has already stopped, `close` runs the cleanup deletes in a psql of its own and then reports the first error. Green alone: `✓ ... close still ends 318ms`.

**R1-8 (low) The vsn and text-frame test depended on test order.** It read the module-level `frames`, which only the earlier tests fill. The verifier ran it alone: `AssertionError: expected 0 to be greater than 0`. The new test makes its own join and broadcast, and it requires an inbound `broadcast` frame (the kind vsn 2.0.0 makes binary) to be text on Karim's socket. Red, alone on the old harness:

```text
× speaks vsn 1.0.0 with text frames only 56ms
AssertionError: expected false to be true // Object.is equality
```

Fix: per-client recording (R1-3). Green alone: `Tests 1 passed | 8 skipped (9)`.

Green, the whole integration suite after the fixes:

```text
realtime latency over 100 messages: p50 3.6 ms, p95 4.5 ms, max 11.8 ms; frames: 153, all text, largest 1776 bytes
 ✓ realtime/user-topic.int.test.ts (9 tests) 24359ms
     ✓ a non-member is refused on another member's topic and receives 0 of its messages (PT-RT-01) 6566ms
     ✓ a public join is refused: the tenant allows private channels only (01 §12) 5004ms
     ✓ an anonymous private join is refused 5014ms
     ✓ the channel survives a token refresh: the new token is pushed to the server and kept (PLAN F14) 1555ms
     ✓ the server checks a token handed over mid-session: a bad one closes the channel 1650ms
     ✓ measures the latency from the send to the event, p50 and p95 over 100 messages 3111ms
      Tests  9 passed (9)
```

On the red commit, the full suite also showed cascade failures: a public join, the latency test and the vsn test timed out. The failing PT-RT-01 test had left its channels open, and realtime-js reuses a channel with the same topic. Each red above is therefore a run of that one test alone.

The other checks on the fix commit (not `pnpm verify`): `eslint . --max-warnings 0` clean; Prettier clean; `tsc -b` and the app and console typechecks clean; `docs:check: OK`; `sql-conventions: OK (8 migrations)`; `no-skipped-tests: OK (137 test files)`; `rls:gen --check: OK (23 generated files up to date)`; `matrix-coverage: OK (... 1 topic prefixes)`; `inventory-check: OK (130 columns ...)`; `db:types: OK`; `db lint` "No schema errors found"; `db:advisors: OK (splinter fccca4b, 25 lints, none blocking)`; tools `Test Files 49 passed (49), Tests 919 passed (919)`; api-client `Tests 7 passed (7)`.

### Refuted (one line each)

- `createClient` throws with supabase-js's `accessToken` option (third-party auth): reproduced, but no caller uses that option and the design rules it out (GoTrue sessions, 01 §6.2), so it is not a defect in B12.
- `bindRealtimeAuth` ignores `INITIAL_SESSION`: a restored session is covered by 05 §8's `setAuth()` before every private subscribe and by realtime-js's own `accessToken` callback, and B12 makes no app join.
- A duplicated `publishableKey()` and PKCE sign-in, with hard-coded scopes: a maintainability nit. `gotrue.int.test.ts` pins the scopes, the policy reads only `sub`, and the shared helper would be a refactor outside B12.

Open for the student: 02 §7.2 and 05 §8 name `account.changed` `{status}` only. The allowlist also takes `seq` and `final` as optional keys, because the step's own pgTAP test (`account.changed with a state, a whole number and a boolean`) sends them, and a test is not changed after it is written without asking. Should `account.changed` be narrowed to `{status}`? That would change that test. _(Round 2, R2-1: `seq` is now bounded at 2^31 - 1, but a 31-bit counter can still carry one e6 latitude per message; only the narrowing closes that.)_ _(Pass 3, Fri 13 Nov 2026: decided by Claude, delegated, since the design is the higher source and the change is stricter. `account.changed` is narrowed to `{status}`; see "Pass 3, account.changed narrowed" below.)_

## Round 2, an independent Claude reviewer and /security-review, Fri 13 Nov 2026

The fixed diff (round 1's head `1a25268`) reviewed by an independent Claude reviewer and `/security-review`, each candidate checked by an independent Claude verifier. 4 confirmed, two of them the same defect (`seq`), so 3 distinct findings (1 medium, 2 low); 2 refuted. Red test commit `3d502cac44b90ee5b017d34797fb8c208a2c5ef5` (`test(realtime): B12 round 2, seq is a bounded counter, red`); fix commit `d6b57c231fbb0597594bfdf810db3507e16a45ab` (`fix(realtime): B12 round 2, a bounded seq and a token-safe refresh check`). The stack was reset first (`pnpm db:reset`, `node tools/keycloak/auth-gucs.ts`). Every proof ran in BEGIN..ROLLBACK or in a throwaway test file that was deleted; `select count(*) from realtime.messages` read `0` afterwards. This is the second and last round (S0-163).

### Confirmed

**R2-1 (medium; two reviewer findings) `account.changed`'s `seq` still let a packed coordinate or a name through.** `supabase/migrations/20261113110000_b12_realtime.sql`, the `count` kind. R1-1's fix checked only "a JSON number, at least 0, equal to its trunc": no upper bound, and a `2.0` literal passed. Proof (the verifiers', as the owner in BEGIN..ROLLBACK): `{"status":"active","seq":33893800035501800}` (lat and lng packed at e6), `seq` 1e30, `seq` 2.0 and `seq` 93547596713874453746250361 (a name read as base-256 digits) were all accepted and stored in `realtime.messages`; the count was 0 after the rollback. Nothing calls `private.broadcast` yet and only the owner can execute it.
Red, four new pgTAP cases (`pnpm db:test`: `12-realtime.test.sql ... Tests: 49 Failed: 4, Failed tests: 44-46, 48`):

```text
# Failed test 44: "a seq above 2^31 - 1 is refused (a packed lat and lng)"
#         have: {"state": "none"}
#         want: {"hint": "errors.invalid_input", "state": "PT400", "detail": {"rule": "ids_and_states", "field": "payload"}, "message": "invalid_input"}
# Failed test 45: "a seq of 2^31 is refused"
#         have: {"state": "none"}
#         want: {"hint": "errors.invalid_input", "state": "PT400", "detail": {"rule": "ids_and_states", "field": "payload"}, "message": "invalid_input"}
# Failed test 46: "a seq written with a fraction is refused"
#         have: {"state": "none"}
#         want: {"hint": "errors.invalid_input", "state": "PT400", "detail": {"rule": "ids_and_states", "field": "payload"}, "message": "invalid_input"}
# Failed test 48: "only the one valid call wrote a message on U-DRV's topic: no refused call wrote one"
#         have: 4
#         want: 1
# Looks like you failed 4 tests of 49
```

Test 47, "a seq of 2^31 - 1 is still taken" (on U-NEW's topic), is the bound's edge: green on red and after. A JSON exponent needs no case of its own: jsonb stores `1e3` as `1000` and `1e30` as its 31 digits (checked with psql), so the bound covers it. Fix: `seq` is digits only (`^(0|[1-9][0-9]{0,9})$`, so no `2.0`) and at most 2^31 - 1. No earlier test changed; the step's own `seq: 3` case stays green. 02 §7.2's note, the decisions-log row and the CHANGELOG say so. Green: `pnpm db:test` `12-realtime.test.sql ... ok`, `Files=38, Tests=2589 ... Result: PASS`. The four probes above, rerun in BEGIN..ROLLBACK, each raised `invalid_input` `{"field" : "payload", "rule" : "ids_and_states"}`, and the count read `0` afterwards.
What the bound does not close: a 31-bit counter can still hold one e6 latitude per message, so only narrowing `account.changed` to `{status}` (02 §7.2, 05 §8) shuts the channel. That stays the student's call (below), since it changes the step's own pgTAP case.

**R2-2 (low) The F14 refresh test would print both access tokens when it failed.** `tools/realtime/user-topic.int.test.ts`. `expect(after).not.toBe(before)` compared the two raw token strings, while the comment below it promised a failure never prints a token. Proof, a throwaway vitest file (deleted after) with the sentinel `eyJFAKE.SENTINEL.TOKEN` in both variables:

```text
 FAIL  r2probe/leak.probe.test.ts > old form
AssertionError: expected 'eyJFAKE.SENTINEL.TOKEN' not to be 'eyJFAKE.SENTINEL.TOKEN' // Object.is equality
 FAIL  r2probe/leak.probe.test.ts > new form
AssertionError: expected false to be true // Object.is equality
```

Fix: `expect(after !== before).toBe(true)`, the same check as a boolean, so the assertion is not weakened. Green: `pnpm int:test -- realtime/user-topic` `Test Files 1 passed (1)`, `Tests 9 passed (9)`; the full `pnpm int:test` the same.

**R2-3 (low) The CHANGELOG still gave the payload rule from before round 1.** `CHANGELOG.md` said "a flat payload of uuids, state words, whole numbers and booleans"; the verifier also found the same old rule in this record's migration summary (Goal and scope). Proof: `git show --stat 8ebe5f3 1a25268` lists no CHANGELOG change, while the migration has the per-event lists. A docs gap, so no test. Fix: both now give the per-event keys and the bounded `seq`.

### Refuted (one line each)

- A joined `user:` channel keeps the previous member's events after sign-out, and an old token still joins after a global logout: the sign-out order (`removeAllChannels` before `signOut`, 05 §6.1) belongs to MOB-02 and Maestro auth-03, 01 §12 accepts a token living until its expiry, B12 writes no sign-out path, and the payloads carry ids and states only.
- The record's list of test changes is out of date: the three rewritten integration tests are recorded as R1-3, R1-4 and R1-8, each stricter, so nothing is missing; C3's stale wording now points at them.

The other checks on the fix (not `pnpm verify`): `eslint` on the test file clean; Prettier clean on the changed docs; `pnpm typecheck` clean; `docs:check: OK`; `sql-conventions: OK (8 migrations)`; `no-skipped-tests: OK (137 test files)`; `db:types: OK`; `db lint` "No schema errors found"; `db:advisors: OK (splinter fccca4b, 25 lints, none blocking)`.

## Pass 3, account.changed narrowed to its status, Fri 13 Nov 2026

The open question above, decided by Claude (delegated): 05 §8 and 02 §7.2 name `account.changed` `{status}` only, the design outranks the step's own test, and the change is stricter. Round 2 had bounded `seq`, but a 31-bit counter could still carry one e6 latitude per message. With `seq` and `final` gone, no number at all rides on `account.changed`. Done after the rebase on `main` `5baa01d` (B11c merged).

Changes to tests written earlier in this step (each stricter, none weaker): the build's case `account.changed with a state, a whole number and a boolean` now sends `{"status": "suspended"}` (`account.changed with its status`); round 2's four `seq` cases became: a packed lat and lng under `seq` is refused (kept), even a small `seq` is refused, a `final` flag is refused, and the status alone is taken (on U-NEW). The plan stays at 49.

Red test commit `ec011a5a6f8ff05fe40f35436ba238a46526fbca` (`test(realtime): B12 pass 3, account.changed carries its status only, red`), after `pnpm db:reset` and `node tools/keycloak/auth-gucs.ts`:

```
# Failed test 45: "even a small seq is refused: the status is the only key"
# Failed test 46: "a final flag is refused too"
# Failed test 48: "only the one valid call wrote a message on U-DRV's topic: no refused call wrote one"
/dev/cousj-wt-b12/supabase/tests/database/12-realtime.test.sql                   (Wstat: 0 Tests: 49 Failed: 3)
  Failed tests:  45-46, 48
Files=38, Tests=2589,  8 wallclock secs ( 0.47 usr  0.09 sys +  0.51 cusr  0.54 csys =  1.61 CPU)
Result: FAIL
```

Test 48 counts the messages on U-DRV's topic: it was red because the small `seq` and the `final` calls were still stored. Fix: the `account.changed` list in `private.broadcast` is `{"status": "account_status"}`, and the `count` and `boolean` kinds are removed (no event uses them). Green, after `pnpm db:reset`: `Files=38, Tests=2589 ... Result: PASS`. CHANGELOG, the decisions log and 02 §7.2 are amended to match. Fix commit `424e86f`.

Cross-check of this fix (it changed security code after round 2): an independent Claude reviewer read `3e3224b..424e86f` statically. No finding: only the `uuid` and `account_status` kinds remain, nothing else used `count` or `boolean`, the generated files and matrices are untouched, the five changed cases are one for one and each stricter, and `plan(49)` holds.

## Decisions (decided by Claude, delegated; in `docs/decisions-log.md`)

1. **The tenant settings live in `infra/realtime/tenant.json`, not in `supabase/config.toml`.** The card puts the local values in config.toml, but the CLI has no key for them and ignores one silently (proof above); a key there would claim a setting it does not make. The file holds 01 §12's four columns; local takes staging's tenant values; the local listener's `MAX_CONNECTIONS` stays the CLI's (it sets the container). `tenant.test.ts` keeps the file equal to 01 §12's table.
2. **`private.broadcast`'s rules.** Only a prefix that has its policy branch (`user:` now; B28 and B35 widen it with their events), never `live:`; the events of 02 §7.2 for that prefix; "ids and states" read as: one flat object, at most 8 keys `^[a-z][a-z0-9_]{0,39}$`, values a uuid, a state word `^[a-z][a-z0-9_]{0,39}$`, a whole number, a boolean or null; a coordinate key name (`lat`, `lng`, `latitude`, `position` …) refused even with a whole number. _(Amended in round 1, R1-1: each event's own keys and kinds of value instead of free state words and numbers.)_ A refusal raises `invalid_input` (`detail.field`, `detail.rule`), since only our own RPCs call it; `realtime.send` keeps its own behaviour (a failure is a warning, the caller's transaction goes on).
3. **`private.topic_uuid` waits for B28.** 02 §5.1 lists it, but the `user:` branch compares the whole topic with `'user:' || auth.uid()`, which already admits only the canonical uuid; the branches that look an object up by its id are the ones that need it.
4. **The `user:` branch checks no account state:** `account.changed` must reach a suspended, banned or not-yet-onboarded member (pgTAP 10–12).
5. **The integration suite starts in `tools/`, with real sign-ins.** `pnpm int:test` runs `tools/realtime/*.int.test.ts` through `vitest.int.config.ts`, as the idp suite does; the `tests/integration` package of 09 §4.4 can take it over when the RPC suites arrive. Personas sign in through Keycloak and GoTrue with PKCE instead of tokens signed with the local signing key (09 §4.4's `helpers/jwt.ts`), so no key is read and the refresh is GoTrue's own. The `db` job starts Keycloak for it (about a minute).
6. **`@cousj/api-client` owns the pin and the hand-over.** `createClient` sets `vsn` over any caller's value; `bindRealtimeAuth` calls `setAuth` on `TOKEN_REFRESHED` and `SIGNED_IN`. supabase-js 2.118 already does the same internally (`_handleTokenChanged`); the suite proves the token reaches the socket and the channel stays joined, which answers 05 §8's [U] (amended). _(Amended in round 1, R1-3 and R1-5: the suite proves the refreshed token is pushed on the joined channel and kept, not the drop at expiry; `realtime-binding.test.ts` guards the binding itself.)_ The code sits in `index.ts`: the app's and the console's tsconfigs refuse a `.ts` extension on a value import.
7. **Labels:** `infra/realtime/**`, `tools/realtime/**`, `packages/api-client/**` and `tools/vitest.*.setup.ts` (which also covers the idp suite's setup, unlabelled before).

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#93)
- [x] A2 Only files this step needs; no drive-by refactor
- [x] A3 No new dependency: `vitest` (already in the lockfile) for `@cousj/api-client`'s tests and a workspace link `@cousj/api-client` in `tools/`
- [x] A4 Design followed; the deviations are decisions 1, 3 and 5, and 05 §8 is amended

### B. Tests

- [x] B1 Unit tests: `tenant.test.ts`, `matrix-coverage.test.ts` (topic prefixes), `gate-wiring.test.ts` (B12 block), `packages/api-client/src/realtime.test.ts`, `realtime-binding.test.ts` (round 1); green above
- [x] B2 pgTAP: `12-realtime.test.sql` (49 since round 2) and the regenerated `private-helpers.test.sql`; `rls:gen --check` green
- [x] B3 Integration: `pnpm int:test`, 9 tests since round 1 (no new RPC the app calls)
- [x] B4 N/A: no user-visible flow (the app's `useTopic` comes with the screens)
- [x] B5 Negative tests: another member, staff, anon, the casing and suffix variants, presence, a client insert, every broadcast refusal, a public and an anonymous join, a bad mid-session token
- [x] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43361009529 on 9dcec8c (success)
- [x] C3 No test deleted, skipped or weakened (the two test changes above are a comparison form and a stricter match; round 1's stricter rewrites of three integration tests are R1-3, R1-4 and R1-8; round 2's change of one comparison to the same check as a boolean is R2-2)

### D. Compatibility (tier: T-min)

- [x] D1 N/A: no screen
- [x] D2 N/A: no Maestro flow
- [x] D3 N/A: T-min
- [x] D4 N/A: no flow (the reconnect rules of 05 §8 come with `useTopic`)
- [x] D5 Compatible: no app build uses Realtime yet

### E. Accessibility

- [x] X1–X4 N/A: no UI

### F. Security and privacy

- [x] F1 `pnpm security:all`: N/A, the command does not exist until B50 (audit §3.10)
- [x] F2 Section 08 §23.1 checklist (after pass 2 and pass 3): done (below)
- [x] F3 08 §23 P1.5 (Realtime half): private channels (`private_only` in `infra/realtime/tenant.json`), one policy branch per prefix (`user:`), id-only payloads enforced by `private.broadcast`; PT-RT-01 user part green in `int:test` (above); the push half is B13
- [x] F4 Security-critical: round 2 and `/security-review` with the cross-check, Round 2 below

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → N/A: none (the policy is on Supabase's `realtime.messages`)
- [x] New function → `security definer`, `set search_path = ''`, `revoke all … from public, anon, authenticated, service_role`, `rpc-matrix.yaml` row (owner-only; no client calls it, so no rate limit or idempotency key)
- [x] No direct client write added (no INSERT policy); the policy reads `auth.uid()` only
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate: the local publishable key is read from the CLI and never printed; personas only
- [x] Logs: the suite prints only counts and timings; payloads carry ids and states (enforced by `private.broadcast`)
- [x] Dossier section and the 08 §2 matrix evidence path: N/A here, the dossier build collects P1.5's PT-RT-01 output once B13 adds the push half; the outputs are in this record

### G. Docs

- [x] G1 Docs per 09 §3.6 (05 §8 amended); no generated doc changes
- [x] G2 rcm.yaml unchanged (above); steps-status; CHANGELOG "Unreleased"
- [x] G3 N/A: no visible string

### H. Evidence

- [x] H1 N/A: backend
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

- The local stack is shared with other worktrees: one `pnpm int:test` run failed with joins timing out while the Realtime log showed the database connection refused (another worktree's reset); the five runs after it passed, a cold restart included.
- A refused join takes about 5 s to come back (Realtime's answer, the same with or without this step's code); the suite's join timeout is 10 s.
- The diff is about 1,340 lines before this record (the generated `private-helpers.test.sql` and the lockfile included), over the ~1,200 the task set; the code was complete at that point, so no split was made.

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ the red test commit named above, `28c4864` "as built on top of B11c (not yet rebased on `main`)", is not in the pull request as merged. The same patch (`git patch-id --stable`) is `692f3d395f15cb0ded732db9104f852641324e37` in PR #94; the verified commit `424e86f` is in the pull request, and the squash commit on `main` is `789d34f`.
