# Step record: B12, the Realtime cold start (issue #100)

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Another pull request that
carries Step: B12, so its record is evidence/steps/b12/<short-slug>.md (design 09 §2.4). Every output here is
pasted from a real run on the local stack (Mon 16 and Tue 17 Nov 2026) or from a CI job log. Fictitious data
only: the personas of packages/test-fixtures; the UUIDs in the outputs are their local user ids.
-->

## Step

Step: B12 · Realtime plumbing (a fix PR on the merged step, #94)
Issue: #100 (the CI flake is tracked in its comments of Mon 16 Nov 2026; the issue's body is about the local unit-test timeouts). The PR says `Refs #100`, not `Closes`.
Design: 09 §4.4 (Realtime harness); 01 §12; 02 §6.6.1, §7.2; 05 D7, §8; 08 §6.8
Security-critical: yes. The diff touches `security-critical` paths of `.github/labeler.yml` (checked with minimatch, `dot: true`, below): `.github/**`, `tools/ci/**`, `tools/realtime/**`.
Lanes on the pull request: none (no screen, no native code)

## Goal and scope

The CI `db` job's step "Integration suite, the Realtime topic harness" failed three times out of about ten with six failures: test 1 ("a member joins their own topic privately…") timed out waiting for its one broadcast, and five later tests timed out on "no answer to the join within 10 s".

- The cause (the synthesis of Mon 16 Nov 2026, confirmed locally below): on a cold tenant, Realtime v2.147.1 answers the first private join before its replication connection has made its slot (`connect.ex`: `get_status` is `{:ok, conn}` while `replication_conn` is nil), and the slot is `TEMPORARY … NOEXPORT_SNAPSHOT` (`replication_connection.ex`), so it streams only rows written after it exists. Test 1's single `private.broadcast` was lost for good. A run is cold when `tenant.ts`'s first public probe is refused (a refused join starts nothing, `realtime_channel.ex`), which depends on Realtime's 30 s tenant cache.
- The cascade: test 1 threw before its `removeChannel`, and `RealtimeClient.channel()` hands the same, already joined channel to the next `join()` of that topic, whose `subscribe` never answers. One lost message failed six tests.

Delivered (the student's decisions of Mon 16 Nov 2026, in the chat; decisions log):

- A. `join()` refuses at once a topic the client still holds, naming the leftover channel; an `afterEach` removes every client's channels. One failure stays one failure.
- B. `tools/realtime/ready.ts` and the harness's `realtimeReady()`, run in `beforeAll` before any test: a private join on Karim's own topic (it starts the tenant's database connection), a bounded wait (250 ms polls, at most 30 s) for an active `supabase_realtime_messages_replication_slot_*` slot, then one broadcast that must arrive in the harness's usual 10 s, with no retry. Past the bound it fails as "Realtime replication not ready after 30 s". A planted cold start in `describe('the harness itself')` proves the wait on every run.
- C. A last `db` job step, `if: failure()`: `docker logs --timestamps supabase_realtime_cousj`, pinned by `gate-wiring.test.ts`.
- D. `tenant.ts`'s last line says at which probe a public join was refused and how the first probe ended (accepted: a warm start; refused: no warm start; failed).
- E. The design note: the app refetches the inbox on the first `SUBSCRIBED` too (05 D7 and §8; 02 §6.6.1), carried to B25 in `BUILD-STEPS.md`.

No timeout was raised and no retry hides a failure: every existing assertion and timeout is unchanged; test 1 still sends once.

Left out: the app code of the refetch (B25); moving the flake's tracking out of #100 (the student's call).

## Brief and concept rows

None moves (a test-harness and CI fix). `docs/rcm.yaml` unchanged.

## The CI evidence

The time from the `auth-gucs:` line to the `realtime-tenant:` line, in the failed attempts (the old `tenant.ts` printed no probe count; about 2 s of script work plus one refusal of about 5 s is about 7 s, so these are the runs whose first probe was refused):

| Run, attempt 1                                                                 | Job          | Probe time | Result                                                                                      |
| ------------------------------------------------------------------------------ | ------------ | ---------- | ------------------------------------------------------------------------------------------- |
| 43879701043                                                                    | 133341976663 | 7.0 s      | test 1 "timed out waiting for the broadcast", then five "no answer to the join within 10 s" |
| 43935718215                                                                    | 133539654537 | 7.3 s      | the same                                                                                    |
| 43967929704 (#101, Mon 16 Nov 2026 22:13 UTC, Tue 17 Nov 2026 00:13 in Beirut) | 133652163346 | 6.9 s      | the same                                                                                    |

The seven passing runs of the synthesis took 10.2 to 36.8 s. The third hit, from the job log (`gh api repos/{owner}/{repo}/actions/jobs/133652163346/logs`, read only):

```text
2026-11-16T22:17:52.5544711Z auth-gucs: set the local allow-lists and restarted GoTrue
2026-11-16T22:17:59.4247960Z realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json
 FAIL  realtime/user-topic.int.test.ts > the user: topic, live (02 §7.2; 08 §6.8) > a member joins their own topic privately and receives what the database sends
Error: timed out waiting for the broadcast
 FAIL  … > a non-member is refused on another member's topic and receives 0 of its messages (PT-RT-01)
 FAIL  … > the channel survives a token refresh: the new token is pushed to the server and kept (PLAN F14)
 FAIL  … > speaks vsn 1.0.0 with text frames only
 FAIL  … > measures the latency from the send to the event, p50 and p95 over 100 messages
Error: user:c30e492e-5c35-4335-b72a-e65bc93730fb: no answer to the join within 10 s
 FAIL  … > a public join is refused: the tenant allows private channels only (01 §12)
```

22:17:52.554 to 22:17:59.425 is 6.87 s: the cold path.

## The hypothesis, checked on the local stack (Mon 16 Nov 2026)

A throwaway probe file (`tools/realtime/zz-explore.int.test.ts`, never committed, deleted Tue 17 Nov 2026) ran inside the stack lock. Ending Realtime's `realtime_replication_connection` walsender as supabase_admin takes its temporary slot with it; Realtime keeps its pool (`realtime_connect`) and answers private joins at once. Three times out of three the join reached `SUBSCRIBED` with no slot, the one broadcast sent then was lost, and a second broadcast sent once the slot was back arrived:

```text
EXPLORE baseline slots: supabase_realtime_messages_replication_slot_ active=true temp=true
EXPLORE baseline apps: supabase_admin/cluster_node_realtime@127.0.0.1/client backend, supabase_admin/realtime_connect/client backend, supabase_admin/realtime_replication_connection/walsender, supabase_admin/supabase_mt_realtime/client backend
EXPLORE warm: SUBSCRIBED after 165 ms; slots at SUBSCRIBED: supabase_realtime_messages_replication_slot_ active=true temp=true; apps: …
EXPLORE warm: the single broadcast ARRIVED
EXPLORE terminate 1: killed 1
EXPLORE terminate 1: slots right after: NO SLOT
EXPLORE terminate 1: SUBSCRIBED after 172 ms; slots at SUBSCRIBED: NO SLOT; apps: supabase_admin/cluster_node_realtime@127.0.0.1/client backend, supabase_admin/realtime_connect/client backend, supabase_admin/supabase_mt_realtime/client backend
EXPLORE terminate 1: timed out waiting for the broadcast
EXPLORE terminate 1: slot after 163 ms more: supabase_realtime_messages_replication_slot_ active=true temp=true
EXPLORE terminate 1: a second broadcast after the slot is active ARRIVED
EXPLORE terminate 2: SUBSCRIBED after 191 ms; slots at SUBSCRIBED: NO SLOT; …
EXPLORE terminate 2: timed out waiting for the broadcast
EXPLORE terminate 2: a second broadcast after the slot is active ARRIVED
EXPLORE terminate 3: SUBSCRIBED after 287 ms; slots at SUBSCRIBED: NO SLOT; …
EXPLORE terminate 3: timed out waiting for the broadcast
EXPLORE terminate 3: a second broadcast after the slot is active ARRIVED
EXPLORE terminate-all: killed 2
Error: CHANNEL_ERROR: Unauthorized: You do not have permissions to read from this Channel topic: user:786c8ee9-9668-4295-93ab-6c53206b57d7
```

So the plant is the replication backend alone. Ending every Realtime backend (the pool too) makes joins fail as Unauthorized, not cold. Restarting the Realtime container and then running `node tools/realtime/tenant.ts`, the CI-like plant, was tried twice and dropped: each time `tenant.ts` failed with "Realtime still accepts a public join after 90 s (30 probes: failed, failed, failed, accepted, …)". The container seeds the tenant row again (private_only false) as it starts, and that seed can land after `tenant.ts` has read and set the row (a note for the reviewer below). Realtime makes a new slot only after its back-off (`connect.ex`: `backoff_min: :timer.seconds(5)`, `:rand_exp`), 5.3 to 11.9 s in the runs below. The planted test's 60 s budget covers the 30 s bound.

## Tests first (pass 1)

Red test commits (`test(...)`, before each fix), full SHAs as built on `main` `cc89199` (not yet rebased):

- `5ffe4ada06c7010d9b8084355784cc8b82c286e0` `test(realtime): the harness cascade, the probe line, the log step` (A, C, D)
- `fd4f90401e1b3fa1fcca206bafa3a6518a19b361` `test(realtime): a planted cold start, and the readiness wait` (B; `ready.ts` holds the real query and a stub wait that returns at once)

### A, the cascade: red (`pnpm int:test realtime/user-topic`, Mon 16 Nov 2026)

The guard is missing, so the second join waits the full 10 s; nothing removes the leftover channel:

```text
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 2 of 2, the first probe accepted (a warm start)
   ❯ the harness itself (3)
     ✓ a failing statement stops the wait with psql's error, and close still ends 334ms
     × a join on a topic the client still holds fails at once, naming the leftover channel 10028ms
     × no client holds a channel when a test starts: the tidy-up after each test removed them 5ms

 FAIL  realtime/user-topic.int.test.ts > the harness itself > a join on a topic the client still holds fails at once, naming the leftover channel
AssertionError: expected [Function] to throw error matching /^user:[0-9a-f-]{36}: this client alre…/ but got 'user:786c8ee9-9668-4295-93ab-6c53206b…'
- Expected:
/^user:[0-9a-f-]{36}: this client already has a channel on realtime:user:/
+ Received:
"user:786c8ee9-9668-4295-93ab-6c53206b57d7: no answer to the join within 10 s"

 FAIL  realtime/user-topic.int.test.ts > the harness itself > no client holds a channel when a test starts: the tidy-up after each test removed them
AssertionError: expected [ 1, +0, +0, +0 ] to deeply equal [ +0, +0, +0, +0 ]
      Tests  2 failed | 9 passed (11)
```

The received message is the exact CI error of tests 2 to 8.

The run was at `c28cb53`, the head of that moment: `user-topic.int.test.ts` there is the file of the red commit `5ffe4ad` (D's and C's fixes touch other files), which is why `tenant.ts`'s new line already shows.

### B, the planted cold start: red 3 of 3 on `fd4f904` (`pnpm int:test realtime/user-topic -t planted`, Mon 16 Nov 2026)

Each run fails with the exact CI error of test 1:

```text
--- run 1
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 9 of 9, the first probe accepted (a warm start)
     × a planted cold start is waited out: the first broadcast after it arrives 12727ms
 FAIL  realtime/user-topic.int.test.ts > the harness itself > a planted cold start is waited out: the first broadcast after it arrives
Error: timed out waiting for the broadcast
 ❯ until realtime/user-topic.int.test.ts:320:40
 ❯ realtime/user-topic.int.test.ts:572:5
      Tests  1 failed | 11 skipped (12)
--- run 2
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (no warm start)
     × a planted cold start is waited out: the first broadcast after it arrives 11400ms
 FAIL  realtime/user-topic.int.test.ts > the harness itself > a planted cold start is waited out: the first broadcast after it arrives
Error: timed out waiting for the broadcast
 ❯ until realtime/user-topic.int.test.ts:320:40
 ❯ realtime/user-topic.int.test.ts:572:5
      Tests  1 failed | 11 skipped (12)
--- run 3
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (no warm start)
     × a planted cold start is waited out: the first broadcast after it arrives 10829ms
 FAIL  realtime/user-topic.int.test.ts > the harness itself > a planted cold start is waited out: the first broadcast after it arrives
Error: timed out waiting for the broadcast
 ❯ until realtime/user-topic.int.test.ts:320:40
 ❯ realtime/user-topic.int.test.ts:572:5
      Tests  1 failed | 11 skipped (12)
```

Line 572 is the planted test's own wait for its one broadcast: the precondition (`activeSlots()` is 0 after the plant) held each time.

### A–D unit tests: red (`vitest run ci/gate-wiring.test.ts realtime/tenant.test.ts realtime/ready.test.ts` in `tools/`, Tue 17 Nov 2026)

Rerun with the red commits' implementations checked out over the branch head (`pr-checks.yml` and `tenant.ts` of `5ffe4ad`, `ready.ts` of `fd4f904`; the three test files are the same in the red commits and at the head), then restored:

```text
 FAIL  ci/gate-wiring.test.ts > the db job prints Realtime's log when it fails (issue #100) > names the CLI's Realtime container, supabase_realtime_<project_id>
AssertionError: expected undefined to be 'docker logs --timestamps supabase_rea…' // Object.is equality
 FAIL  ci/gate-wiring.test.ts > the db job prints Realtime's log when it fails (issue #100) > runs only on failure, after the integration suite, and can fail nothing itself
AssertionError: expected -1 to be greater than 15
 FAIL  realtime/ready.test.ts > the readiness query > reads psql's count, and refuses anything that is not one
AssertionError: expected [Function] to throw an error
 FAIL  realtime/ready.test.ts > waitForReplication > returns at once when a slot is already active
AssertionError: expected { waitedMs: +0, polls: +0 } to deeply equal { waitedMs: +0, polls: 1 }
 FAIL  realtime/ready.test.ts > waitForReplication > polls until the slot is active, and says how long it took
AssertionError: expected { waitedMs: +0, polls: +0 } to deeply equal { waitedMs: 750, polls: 4 }
 FAIL  realtime/ready.test.ts > waitForReplication > fails loudly at the deadline, never later and never quietly
AssertionError: promise resolved "{ waitedMs: 1000, polls: +0 }" instead of rejecting
 FAIL  realtime/ready.test.ts > waitForReplication > stops at the first error of the probe
AssertionError: promise resolved "{ waitedMs: +0, polls: +0 }" instead of rejecting
 FAIL  realtime/tenant.test.ts > tenantReport > names the probe that was refused and how the first probe ended
TypeError: tenantReport is not a function
 FAIL  realtime/tenant.test.ts > tenantReport > says so when no probe was refused
TypeError: tenantReport is not a function
 Test Files  3 failed (3)
      Tests  9 failed | 139 passed (148)
```

The same files were red at their own commits on Mon 16 Nov 2026 with the same messages.

### Fix commits

- `f39a4eff6822286413d74aaac7785dde399158c8` `fix(realtime): tenant.ts says how many probes it took` (D)
- `c28cb5323b9dc8b8f88a0f09e568579cc356f581` `ci(ci): print the Realtime log when the db job fails` (C)
- `4446fee0f80746b07e4e75c2c5aac852ee764230` `fix(realtime): one failed harness test stays one failure` (A)
- `261537a8def35794f6791a9e67ab2c0e387cb940` `fix(realtime): wait until Realtime streams before the first test` (B)

Changes to a test file after its red commit, recorded here: `261537a` replaces the stub `realtimeReady()` helper of `user-topic.int.test.ts` (the join, the bounded wait, the one round trip) and calls it from `beforeAll`, as the student approved on Mon 16 Nov 2026; no `it` body, assertion or timeout changed.

### B, green 3 of 3 on `261537a` (`pnpm int:test realtime/user-topic`, Mon 16 Nov 2026)

The first `realtime ready:` line is `beforeAll`'s, the second the planted test's. Vitest's default reporter lists only the tests slower than 300 ms, so a fast passing test can be missing from the tree; the `Tests` line counts all twelve.

```text
--- run 1
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (no warm start)
realtime ready: a slot active after 159 ms (1 polls), the round trip done after 213 ms
realtime latency over 100 messages: p50 3.3 ms, p95 5.6 ms, max 26.5 ms; frames: 157, all text, largest 1774 bytes
realtime ready: a slot active after 5296 ms (14 polls), the round trip done after 5338 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 32760ms
     ✓ a member joins their own topic privately and receives what the database sends 356ms
     ✓ a planted cold start is waited out: the first broadcast after it arrives 6014ms
     ✓ a join on a topic the client still holds fails at once, naming the leftover channel 325ms
      Tests  12 passed (12)
--- run 2
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (no warm start)
realtime ready: a slot active after 150 ms (1 polls), the round trip done after 197 ms
realtime latency over 100 messages: p50 6.6 ms, p95 130.9 ms, max 579.8 ms; frames: 157, all text, largest 1774 bytes
realtime ready: a slot active after 7026 ms (12 polls), the round trip done after 7132 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 38717ms
     ✓ a member joins their own topic privately and receives what the database sends 356ms
     ✓ a failing statement stops the wait with psql's error, and close still ends 1337ms
     ✓ a planted cold start is waited out: the first broadcast after it arrives 9028ms
     ✓ a join on a topic the client still holds fails at once, naming the leftover channel 355ms
      Tests  12 passed (12)
--- run 3
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (no warm start)
realtime ready: a slot active after 170 ms (1 polls), the round trip done after 217 ms
realtime latency over 100 messages: p50 3.5 ms, p95 5.4 ms, max 14.6 ms; frames: 157, all text, largest 1774 bytes
realtime ready: a slot active after 8803 ms (20 polls), the round trip done after 8846 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 36331ms
     ✓ a member joins their own topic privately and receives what the database sends 355ms
     ✓ a planted cold start is waited out: the first broadcast after it arrives 9550ms
     ✓ a join on a topic the client still holds fails at once, naming the leftover channel 328ms
      Tests  12 passed (12)
```

All three runs took the cold path that failed in CI ("the first probe refused (no warm start)"), and test 1 passed each time.

### The whole integration suite, 3 rounds of `pnpm db:reset` + `pnpm int:test` at the branch head (Tue 17 Nov 2026)

Inside the stack lock, on `261537a8def35794f6791a9e67ab2c0e387cb940` with the probe file deleted: `pnpm dev:up`, then three times `pnpm db:reset`, `node tools/keycloak/auth-gucs.ts` and `pnpm int:test`, then the container name and the log step's own command, then `pnpm dev:down`. Trimmed to the result lines of each round:

```text
--- round 1
Finished supabase db reset on branch step/b12-rt-cold-start.
auth-gucs: set the local allow-lists and restarted GoTrue
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 6 of 6, the first probe accepted (a warm start)
realtime ready: a slot active after 150 ms (1 polls), the round trip done after 208 ms
realtime ready: a slot active after 8232 ms (23 polls), the round trip done after 8268 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 38086ms
 ✓ push/dispatch.int.test.ts (6 tests) 32564ms
 ✓ push/push-token.int.test.ts (6 tests) 912ms
 Test Files  3 passed (3)
      Tests  24 passed (24)
--- round 2
Finished supabase db reset on branch step/b12-rt-cold-start.
auth-gucs: set the local allow-lists and restarted GoTrue
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 6 of 6, the first probe accepted (a warm start)
realtime ready: a slot active after 151 ms (1 polls), the round trip done after 210 ms
realtime ready: a slot active after 9378 ms (25 polls), the round trip done after 9420 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 37302ms
 ✓ push/dispatch.int.test.ts (6 tests) 35914ms
 ✓ push/push-token.int.test.ts (6 tests) 1534ms
 Test Files  3 passed (3)
      Tests  24 passed (24)
--- round 3
Finished supabase db reset on branch step/b12-rt-cold-start.
auth-gucs: set the local allow-lists and restarted GoTrue
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 8 of 8, the first probe accepted (a warm start)
realtime ready: a slot active after 228 ms (1 polls), the round trip done after 284 ms
realtime ready: a slot active after 13781 ms (36 polls), the round trip done after 13822 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 41431ms
 ✓ push/dispatch.int.test.ts (6 tests) 35615ms
 ✓ push/push-token.int.test.ts (6 tests) 2846ms
 Test Files  3 passed (3)
      Tests  24 passed (24)
$ docker ps --format '{{.Names}}' | grep -i realtime
supabase_realtime_cousj
$ docker logs --timestamps supabase_realtime_cousj   (exit 0, 1886 lines; the plant, as Realtime logged it:)
2026-11-16T22:53:42.393391607Z 22:53:42.392 project=realtime-dev external_id=realtime-dev error_code=ReplicationConnectionDown [warning] ReplicationConnectionDown: Replication connection has been terminated, recovery window opened
```

These three rounds all took the warm path, and the 3 of 3 above all took the cold one, so both paths are green; the planted test covers the cold path in every round. The container's log (all rounds) was searched for what the CI step would print: 0 e-mail addresses; no token, key or password value (the 12 lines that match `secret|password|jwt|token` are Realtime's own migration names, such as `EnsureJwtSecretIsText`); 6 `user:<uuid>` topics and `sub=<uuid>` fields of refused joins, which are the local ids of fictitious personas, with the issuer and `exp`.

### Unit tests and static checks at the branch head (Tue 17 Nov 2026)

In `C:/dev/cousj-wt-rt`, after the probe file was deleted:

```text
$ pnpm lint
lint exit=0
$ pnpm typecheck
typecheck exit=0
$ pnpm format:check
format:check exit=0
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
$ cd tools && pnpm test
 ✓ realtime/tenant.test.ts (11 tests) 38ms
 ✓ realtime/ready.test.ts (6 tests) 15ms
 ✓ ci/gate-wiring.test.ts (131 tests) 2785ms
 Test Files  54 passed (54)
      Tests  997 passed (997)
Statements   : 96.58% ( 2262/2342 )
Branches     : 92.06% ( 1438/1562 )
Functions    : 92.64% ( 441/476 )
Lines        : 96.98% ( 2025/2088 )
$ actionlint            (1.7.12)
actionlint exit=0
$ zizmor .github/workflows/pr-checks.yml
No findings to report. Good job! (6 suppressed)
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4): `261537a8def35794f6791a9e67ab2c0e387cb940`, before the rebase. Pass 3 (the rebase on `main`, `pnpm verify`, `pnpm security:all`) has not run yet: its SHAs and output go here.

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [ ] Pass 2 review, round 1: Claude `/code-review high` on the diff and an independent Claude reviewer's second review (S0-162). Not run yet.
- [ ] Pass 2 review, round 2 on the fixed diff: required (security-critical paths, below). Not run yet.
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical). Not run yet.
- [ ] Pass 3 verify. Not run yet.
- [x] Pass 4 document and evidence: the design note, the B25 carried line, the decisions-log rows, CHANGELOG, AI-USAGE, this record (the verify and review parts follow passes 2 and 3)
- Review record: none yet.

### Security-critical paths (`.github/labeler.yml`, minimatch with `dot: true`, against `git diff --name-only cc89199`)

```text
.github/workflows/pr-checks.yml: .github/**
CHANGELOG.md: -
docs/AI-USAGE.md: -
docs/decisions-log.md: -
docs/design/02-data-model.md: -
docs/design/05-mobile-app.md: -
docs/design/BUILD-STEPS.md: -
tools/ci/gate-wiring.test.ts: tools/ci/**
tools/realtime/ready.test.ts: tools/realtime/**
tools/realtime/ready.ts: tools/realtime/**
tools/realtime/tenant.test.ts: tools/realtime/**
tools/realtime/tenant.ts: tools/realtime/**
tools/realtime/user-topic.int.test.ts: tools/realtime/**
evidence/steps/b12/rt-cold-start.md: -
```

## Decisions (`docs/decisions-log.md`, Mon 16 Nov 2026)

1. The student: yes, `user-topic.int.test.ts` changes (the tidy-up after each test, the `join()` guard, the readiness wait before the first test); no assertion is weakened.
2. The student: yes, the failure-only Realtime log step in the `db` job.
3. The student: yes, the dated design note on the first `SUBSCRIBED` (05 D7, §8; 02 §6.6.1); the app code with B25.
4. Decided by Claude (delegated): the ready state (an active slot, 250 ms polls, 30 s bound, one round trip, no retry) and where the logic lives (`ready.ts`, unit-tested; the psql call in the integration test).
5. Decided by Claude (delegated): the plant (ending the replication backend alone; the restart and the end-everything plants dropped, above).
6. Decided by Claude (delegated): the log step's form and `tenant.ts`'s line.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [ ] A1 Step issue carries the step card: N/A for the card (B12 is merged, #94); the flake is tracked in #100's comments, which the PR names with `Refs #100`
- [x] A2 Only files this step needs: the harness, `ready.ts`, `tenant.ts`'s line, one workflow step and its pin, the docs
- [x] A3 No new dependency
- [x] A4 Design followed; the amendment (the first `SUBSCRIBED` gap-fills) is in 05 D7 and §8 and 02 §6.6.1, dated, with the decisions-log row

### B. Tests

- [x] B1 Unit tests: `ready.test.ts` (6), `tenant.test.ts`'s `tenantReport` (2), `gate-wiring.test.ts`'s log step (2)
- [ ] B2 pgTAP: N/A, no table, policy, grant, RPC, trigger or job
- [x] B3 Integration: the planted cold start and the leftover-channel guard in `user-topic.int.test.ts`
- [ ] B4 Maestro: N/A, no user-visible flow
- [x] B5 Negative tests: the readiness wait fails at its bound and at the probe's first error; psql output that is not a count is refused; a second join on a held topic is refused at once
- [ ] B6 Golden data: N/A, none changed

### C. Regression

- [ ] C1 `pnpm verify` on the verified commit: pass 3, not run yet
- [ ] C2 Latest nightly on main green: to check before the merge
- [x] C3 No test deleted, skipped or weakened; no timeout raised; test 1 still sends once

### D. Compatibility (tier: T-min)

- [ ] D1–D4: N/A, no screen and no app code
- [ ] D5 Backend change: N/A, no backend change (tooling and CI only)

### E. Accessibility

- [ ] X1–X4: N/A, no UI

### F. Security and privacy

- [ ] F1 `pnpm security:all`: pass 3, not run yet
- [x] F2 08 §23.1 checklist (below)
- [ ] F3 08 §23 row: N/A, B12's row was delivered by #94; this PR changes no control
- [ ] F4 Security-critical: the second round and `/security-review` with the cross-check, not run yet

- [x] Tests written first; the failing run and the passing run are pasted
- [ ] New table or column: N/A
- [ ] New function: N/A (no database function)
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures or logs: the new log lines print counts and times only. The `db` job's new step prints the local CLI stack's Realtime log on failure only; that stack uses the CLI's published local defaults and the fictitious personas. Pass 2's `/security-review` should check what that log can carry (for example claims of persona tokens)
- [x] Logs checked for personal data: `realtime ready:` and `realtime-tenant:` print counts and milliseconds only
- [ ] Dossier section and 08 §2 matrix: N/A, no control changed

### G. Docs

- [x] G1 05 D7 and §8, 02 §6.6.1, `BUILD-STEPS.md` (B25's carried line); no generated doc changes (`pnpm docs:check`, above)
- [x] G2 CHANGELOG "Fixed"; `docs/rcm.yaml` and `docs/steps-status.yaml` unchanged (B12 is done; a fix PR)
- [ ] G3 i18n: N/A, no string

### H. Evidence

- [ ] H1 Demo clip: N/A, no UI
- [x] H2 Every output above is pasted from a real run or a CI log

## Notes for the reviewer

- In CI, the planted cold start now runs the formerly random cold path on every `db` job, and `tenant.ts`'s line says which path a run's start took.
- The planted test depends on Realtime's back-off (5 s minimum, random exponential); its 30 s bound held with a margin in every run (5.3 to 11.9 s). If Realtime ever needs longer, the suite fails as "Realtime replication not ready after 30 s", which is a real failure, not a flake to retry.
- A side finding, not fixed here: after `docker restart supabase_realtime_cousj`, `tenant.ts` can read and set the tenant row before Realtime's own seed rewrites it (private_only false), and then waits 90 s on accepted probes and fails. CI's `supabase db reset` path did not show it (every CI log has the `realtime-tenant:` line), but a re-read of the row while probes are accepted would close it. For the student to decide whether it gets a follow-up.
- "Late" and "never" are not told apart for CI's cold start (the cascade hid it); the readiness wait handles both, and the new log step will show Realtime's side the next time a `db` job fails.
