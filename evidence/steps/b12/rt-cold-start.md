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

- The cause (the synthesis of Mon 16 Nov 2026, confirmed locally below): on a cold tenant, Realtime v2.147.1 answers the first private join before its replication connection has made its slot (`connect.ex`: `get_status` is `{:ok, conn}` while `replication_conn` is nil), and the slot is `TEMPORARY … NOEXPORT_SNAPSHOT` (`replication_connection.ex`), so it streams only rows written after it exists. Test 1's single `private.broadcast` was lost for good. In CI, where `tenant.ts` runs once, right after the db reset has restarted Realtime, a run is cold when that first public probe is refused (a refused join starts nothing, `realtime_channel.ex`), which depends on Realtime's 30 s tenant cache. Locally a refused first probe does not make a run cold: the tenant's connection can still be up from an earlier run, and Connect stops only after ten idle checks of 60 s (`connect.ex:31-32`; round 1, R1-1 and R1-6).
- The cascade: test 1 threw before its `removeChannel`, and `RealtimeClient.channel()` hands the same, already joined channel to the next `join()` of that topic, whose `subscribe` never answers. One lost message failed six tests.

Delivered (the student's decisions of Mon 16 Nov 2026, in the chat; decisions log):

- A. `join()` refuses at once a topic the client still holds, naming the leftover channel; an `afterEach` removes every client's channels. One failure stays one failure.
- B. `tools/realtime/ready.ts` and the harness's `realtimeReady()`, run in `beforeAll` before any test: a private join on Karim's own topic (it starts the tenant's database connection), a bounded wait (250 ms polls, at most 30 s) for an active `supabase_realtime_messages_replication_slot_*` slot, then one broadcast that must arrive in the harness's usual 10 s, with no retry. Past the bound it fails as "Realtime replication not ready after 30 s". Its line names the start the join met, read from `pg_stat_activity` just before it (a cold start, the replication connection down, or a warm start), and every probe command is killed at 5 s (round 1). A planted cold start in `describe('the harness itself')` proves the wait on every run. Its own wait alone is bounded at 90 s, one failed replication start of Realtime's back-off (round 2, R2-5, decision 12).
- C. A last `db` job step, `if: failure() || cancelled()` (round 2, R2-4: a job past its `timeout-minutes` is cancelled, not failed): `docker logs --timestamps supabase_realtime_cousj`, pinned by `gate-wiring.test.ts`.
- D. `tenant.ts`'s last line says at which probe a public join was refused and how the first probe ended (accepted: it started the tenant's database connection; refused: it started nothing; failed; the words of round 1).
- E. The design note: the app's `user:` channel refetches the inbox on its first `SUBSCRIBED` too (05 D7 and §8; 02 §6.6.1), carried to B25 in `BUILD-STEPS.md`, with what that refetch does not cover (round 1, R1-3 and R1-5).

No timeout was raised and no retry hides a failure: every existing assertion and timeout is unchanged; test 1 still sends once. _(Corrected in round 2, R2-5: one timeout was raised, by decision 12: the planted test's own readiness wait is bounded at 90 s, one failed replication start of Realtime's back-off, and its test timeout at that bound plus 60 s, from 60 s; the `beforeAll` wait keeps 30 s.)_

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

So the plant is the replication backend alone. Ending every Realtime backend (the pool too) makes joins fail as Unauthorized, not cold. Restarting the Realtime container and then running `node tools/realtime/tenant.ts`, the CI-like plant, was tried twice and dropped: each time `tenant.ts` failed with "Realtime still accepts a public join after 90 s (30 probes: failed, failed, failed, accepted, …)". The container seeds the tenant row again (private_only false) as it starts, and that seed can land after `tenant.ts` has read and set the row (a note for the reviewer below). Realtime makes a new slot only after its back-off (`connect.ex`: `backoff_min: :timer.seconds(5)`, `:rand_exp`), 5.3 to 13.8 s in the 15 planted runs pasted in this record (14 before round 2) (corrected in round 1, R1-2: this line said 11.9 s). The planted test's 60 s budget covers the 30 s bound.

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
- Round 1 (below): red `9f8e07b` `test(realtime): round 1, the probe bound, start line, lone tidy-up`; fix `a00d79d` `fix(realtime): bounded probes, and the start each run met`
- Round 2 (below): `67503c6` `test(realtime): round 2, the tidy-up test proves the afterEach runs` (the test is the fix, R2-1); red `ec045d7` `test(ci): round 2, the Realtime log step runs on a cancelled db job too`, fix `368edd5` `ci(ci): print the Realtime log when the db job is cancelled too` (R2-4)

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

_(Corrected in round 1, R1-1.)_ These three runs were back to back on one stack, with no reset or restart between them, so the tenant was warm: each `beforeAll` found a slot at its first poll. Their "no warm start" was `tenant.ts`'s old label, which said only that the probe started nothing. They show the warm path and the planted window green, not CI's cold start; that one ran in round 1 (below). The first version of this line said they all took the cold path.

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

These three rounds started from `tenant.ts`'s accepted first probe, which starts the tenant's connection before the suite. With the 3 of 3 above, also warm, they show the warm path and the planted window green; the planted test runs that window in every round. _(Corrected in round 1, R1-1: this line said the 3 of 3 above took the cold path, "so both paths are green". CI's cold start ran green only in round 1, below.)_ The container's log (all rounds) was searched for what the CI step would print: 0 e-mail addresses; no token, key or password value (the 12 lines that match `secret|password|jwt|token` are Realtime's own migration names, such as `EnsureJwtSecretIsText`); 6 `user:<uuid>` topics and `sub=<uuid>` fields of refused joins, which are the local ids of fictitious personas, with the issuer and `exp`.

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

Verified commit (the last commit that changes anything but this record and the other docs of pass 4): `f616fc610a4d811c216da94cdb775e857a2ae99b`, after the rebase on `60eb16d` ("Pass 3", below); before the rebase `15055b0` after R2-5 (`368edd5` after round 2's other fixes, `a00d79d` after round 1, `261537a` before).

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: Claude `/code-review high` on the diff and an independent Claude reviewer's second review (S0-162), each finding through a refutation pass; 8 confirmed (6 defects), 2 refuted; every finding proven, then fixed test first ("Pass 2, round 1", below)
- [x] Pass 2 review, round 2 on the fixed diff: required (security-critical paths, below; and round 1 changed code that is not a test or a doc, `ready.ts` and `tenant.ts`). 5 confirmed (two name the same defect), 3 refuted; R2-1 and R2-4 fixed test first, R2-2 and R2-3 (one defect) fixed in this record with their command proof, R2-5 settled by Claude (delegated, decision 12) and fixed test first ("Pass 2, round 2", below; first recorded as open for the student). The last round (S0-163)
- [x] Pass 2 `/security-review` with the independent cross-check: required (security-critical). Run on the whole branch diff at `72e4cf2`, after decision 12's change; no finding confirmed, none refuted, no code changed ("Pass 2, /security-review with the independent cross-check", below)
- [x] Pass 3 verify: rebased on `main` (`60eb16d`), `pnpm verify` green on `f616fc6` on a fresh stack ("Pass 3", below)
- [x] Pass 4 document and evidence: the design note, the B25 carried line, the decisions-log rows, CHANGELOG, AI-USAGE, this record (the verify and review parts follow passes 2 and 3)
- Review record: rounds 1 and 2 and the `/security-review`, below.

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
7. Decided by Claude (delegated), round 1, Tue 17 Nov 2026: every probe command bounded at 5 s (`probe()`); the log step stays `if: failure()`. _(Superseded in round 2, R2-4: its reason, that every wait of the suite is bounded, was wrong; see decision 11.)_
8. Decided by Claude (delegated), round 1, Tue 17 Nov 2026: the readiness line names the start; `tenant.ts`'s line says only what its first probe did. For the student to confirm: that changed the expected strings of `tenant.test.ts`'s two `tenantReport` tests after they were written (the label only, no assertion removed).
9. Open, for the student with B25: whether the `user:` channel also refetches on Realtime's "Replication connection established" system message (its join opt-in), which would close the window the first-`SUBSCRIBED` refetch leaves (05 §8).
10. Decided by Claude (delegated), round 2, Tue 17 Nov 2026: the tidy-up test (the student's yes of Mon 16 Nov 2026 covers this file) checks its own leftover channel in `onTestFinished`, which Vitest 5.0.5 runs after the `afterEach` hooks (an error there fails the test), in place of round 1's direct call of `removeEveryChannel()`.
11. Decided by Claude (delegated), round 2, Tue 17 Nov 2026: the log step runs `if: failure() || cancelled()`; the synchronous calls with no bound of their own (globalSetup's two scripts, `tenant.ts`'s psql and `supabase status`, `publishableKey()`, `Sender.close()`'s fallback) stay as they are, since a hang there now ends in a cancelled job that prints the log. On a superseded push (`cancel-in-progress: true`) the step prints the log too, harmlessly, or fails in a job already cancelled. For the student to confirm: that changed the expected condition and the title of `gate-wiring.test.ts`'s log-step test after it was written (red commit `5ffe4ad`).
12. Decided by Claude (delegated: the student left technical-only choices to Claude, each one logged), round 2, R2-5, Tue 17 Nov 2026: the planted cold start stays in every `db` job, and only its readiness wait gets its own bound, `PLANTED_READY_DEADLINE_MS` = 90 s, derived from Realtime's back-off in `ready.ts` and pinned by `ready.test.ts` ("R2-5, settled", below); the `beforeAll` wait keeps 30 s. A Realtime that never makes its slot still fails loudly at the bound. _(First recorded as open for the student, with the plant kept as it was.)_

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [ ] A1 Step issue carries the step card: N/A for the card (B12 is merged, #94); the flake is tracked in #100's comments, which the PR names with `Refs #100`
- [x] A2 Only files this step needs: the harness, `ready.ts`, `tenant.ts`'s line, one workflow step and its pin, the docs
- [x] A3 No new dependency
- [x] A4 Design followed; the amendment (the `user:` channel's first `SUBSCRIBED` refetches the inbox) is in 05 D7 and §8 and 02 §6.6.1, dated, with the decisions-log row; round 1 narrowed 05 to the `user:` channel and stated the window that stays open

### B. Tests

- [x] B1 Unit tests: `ready.test.ts` (16: 6, then 7 in round 1, then 3 for the planted bound in round 2, R2-5), `tenant.test.ts`'s `tenantReport` (2), `gate-wiring.test.ts`'s log step (2; its condition changed in round 2, R2-4)
- [ ] B2 pgTAP: N/A, no table, policy, grant, RPC, trigger or job
- [x] B3 Integration: the planted cold start, the leftover-channel guard and the tidy-up in `user-topic.int.test.ts` (alone too since round 2, R2-1; round 1's "alone too" was wrong, its standalone part proved `removeEveryChannel()`'s body, not the `afterEach`); CI's real cold start run 3 of 3 (round 1). The planted test runs the replication-down window, not CI's no-pool cold start, which only the `beforeAll` wait meets, on whatever start a run has (R2-2, R2-3)
- [ ] B4 Maestro: N/A, no user-visible flow
- [x] B5 Negative tests: the readiness wait fails at its bound (30 s, and the planted wait's 90 s) and at the probe's first error; psql output that is not a count, or not two counts, is refused; a probe that hangs fails at its bound; a second join on a held topic is refused at once
- [ ] B6 Golden data: N/A, none changed

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit `f616fc6` ("Pass 3", below)
- [x] C2 Latest nightly on main green: run 43797878529, Mon 16 Nov 2026 (`15523dd`), success
- [x] C3 No test deleted, skipped or weakened; one timeout raised, by decision 12 (R2-5): the planted test's own wait, 90 s, and its test timeout, 150 s from 60 s; the `beforeAll` wait keeps 30 s; test 1 still sends once. Round 1 changed two already-written tests: the tidy-up test of `user-topic.int.test.ts` (approved by the student) gained a standalone part, and `tenant.test.ts`'s two `tenantReport` tests expect the new label (decision 8, for the student to confirm). Round 2: the tidy-up test checks its own leftover channel after the `afterEach` (the approved file), and `gate-wiring.test.ts`'s log-step test expects `failure() || cancelled()` (decision 11, for the student to confirm)

### D. Compatibility (tier: T-min)

- [ ] D1–D4: N/A, no screen and no app code
- [ ] D5 Backend change: N/A, no backend change (tooling and CI only)

### E. Accessibility

- [ ] X1–X4: N/A, no UI

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist until B50
- [x] F2 08 §23.1 checklist (below)
- [ ] F3 08 §23 row: N/A, B12's row was delivered by #94; this PR changes no control
- [x] F4 Security-critical: rounds 1 and 2 done; `/security-review` with the independent cross-check done on the whole branch diff at `72e4cf2` (Tue 17 Nov 2026): no confirmed finding, so no fix and no third round ("Pass 2, /security-review with the independent cross-check", below)

- [x] Tests written first; the failing run and the passing run are pasted
- [ ] New table or column: N/A
- [ ] New function: N/A (no database function)
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures or logs: the new log lines print counts and times only. The `db` job's new step prints the local CLI stack's Realtime log on failure only; that stack uses the CLI's published local defaults and the fictitious personas. Pass 2's `/security-review` should check what that log can carry (for example claims of persona tokens). _(Tue 17 Nov 2026: the `/security-review` on the whole branch diff raised no finding, on that step or elsewhere; below.)_
- [x] Logs checked for personal data: `realtime ready:` and `realtime-tenant:` print counts and milliseconds only
- [ ] Dossier section and 08 §2 matrix: N/A, no control changed

### G. Docs

- [x] G1 05 D7 and §8, 02 §6.6.1, `BUILD-STEPS.md` (B25's carried line); no generated doc changes (`pnpm docs:check`, above)
- [x] G2 CHANGELOG "Fixed"; `docs/rcm.yaml` and `docs/steps-status.yaml` unchanged (B12 is done; a fix PR)
- [ ] G3 i18n: N/A, no string

### H. Evidence

- [ ] H1 Demo clip: N/A, no UI
- [x] H2 Every output above is pasted from a real run or a CI log; round 1 corrected three claims the outputs did not support (R1-1, R1-2)

## Pass 2, round 1 (Tue 17 Nov 2026)

`/code-review high` on the diff and an independent Claude reviewer's second review (S0-162), each finding then put
through a refutation pass. Eight findings were confirmed (two pairs name the same defect, so six fixes) and two
candidates were refuted. Every finding was proven before any code changed; the proofs, reds and greens are below.

| #    | Finding (file:line at `5c95e65`)                                                                                                                                                                                                                     | Severity | Proof                                                                                                                     | Fix                                                                      |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| R1-1 | `rt-cold-start.md:238, 284`: "All three runs took the cold path that failed in CI" and "both paths are green" are not what the outputs show: those runs were warm (a slot at the first poll, no reset between them); CI's cold start never ran green | medium   | P6 and P1 below: a refused first probe on a tenant whose connection is up; the real cold start, run with the fix          | the record's claims corrected; the real cold start run 3 of 3 (below)    |
| R1-6 | `tenant.ts:128`: the label "refused (no warm start)" does not mean the tenant is cold (the same defect as R1-1, in the code)                                                                                                                         | medium   | P6 below                                                                                                                  | `a00d79d`: the label says what the probe did; the harness says the start |
| R1-5 | `05-mobile-app.md:1467` (and 02 §6.6.1, D7, B25's carried line): the refetch on the first `SUBSCRIBED` does not make a loss "harmless": the window reaches past `SUBSCRIBED`                                                                         | medium   | the CI runs (test 1 joined, then lost its broadcast) and the plant (`SUBSCRIBED` with no slot), already in this record    | the design note and the carried line say what the refetch covers and not |
| R1-3 | `05-mobile-app.md:1467`, D7: the amendment widens the student's decision (the `user:` channel) to every topic                                                                                                                                        | low      | the diff: the decisions-log row, 02 and B25 say `user:`; 05 said "a channel" and "the other topics invalidate their keys" | 05 D7 and §8 narrowed to the `user:` channel                             |
| R1-4 | `user-topic.int.test.ts:305` (and the plant): `execFileSync` with no timeout, so a hung probe blocks every timer of the wait and of Vitest                                                                                                           | low      | the unit red below: an unbounded probe of a 3 s child returned after 3070 ms instead of failing                           | `a00d79d`: `ready.ts`'s `probe()`, killed at 5 s                         |
| R1-2 | `decisions-log.md:230`, `rt-cold-start.md:93, 418`: the plant's back-off range "5.3 to 11.9 s" contradicts the record's own 13781 ms                                                                                                                 | low      | `grep` of the record's own `realtime ready:` lines (below)                                                                | the range taken from every pasted run                                    |
| R1-7 | `rt-cold-start.md:93` (the same defect as R1-2, found again)                                                                                                                                                                                         | low      | as R1-2                                                                                                                   | as R1-2                                                                  |
| R1-8 | `user-topic.int.test.ts:616`: "no client holds a channel…" proves the tidy-up only in the file's order; alone it passes with no `afterEach`                                                                                                          | low      | P7 below: alone, with the `afterEach` removed, it passed                                                                  | `a00d79d` did not fix it (round 2, R2-1); `67503c6` does                 |

Refuted (one line each):

- "The tidy-up test checks the clean-up only through the test before it, and nothing checks that the channel was ever opened": refuted on its second half, since the guard test passes only when `join()` finds the held channel; its run-alone half is R1-8, fixed only in round 2 (R2-1; this line said "which is fixed").
- "The `Realtime logs` step runs only `if: failure()`, so a cancelled or timed-out job prints nothing": refuted as a scenario, since every wait of the suite is bounded and fails fast; the one unbounded path it relied on, a hung synchronous probe, is R1-4, which is fixed, so the step stays `if: failure()` (decisions log, Tue 17 Nov 2026). _(Wrong, round 2, R2-4: several synchronous calls still have no bound, so a hang can still reach `timeout-minutes`; the step now runs `if: failure() || cancelled()`.)_

### The proofs, at the old head `5c95e65` (one locked run, Tue 17 Nov 2026 from 01:48 Beirut)

Inside the stack lock (`scratchpad/rt-r1/run.sh`): `pnpm dev:up` in the worktree, then the proofs at `5c95e65`, the red at
`9f8e07b` and the greens at `a00d79d`, then `pnpm dev:down`. Each run's lines are trimmed to the readiness, tenant and
result lines; `==` lines are the script's own reads of `pg_stat_activity` and `pg_replication_slots` as
supabase_admin (Realtime's `realtime_connect` and `realtime_replication_connection` backends, then the active slots).

P6 (R1-1, R1-6): a run, then `tenant.ts` again. Its first probe is refused ("no warm start", the old label) while
Realtime's pool, its replication connection and a slot are up:

```text
--- P6: back to back, a refused first probe on a warm tenant
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 7 of 7, the first probe accepted (a warm start)
realtime ready: a slot active after 280 ms (1 polls), the round trip done after 388 ms
realtime ready: a slot active after 12667 ms (32 polls), the round trip done after 12711 ms
      Tests  12 passed (12)
== after int:test: realtime_connect,realtime_replication_connection 1
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (no warm start)
== after tenant.ts: realtime_connect,realtime_replication_connection 1
```

P7 (R1-8): the `afterEach` turned into an unused expression, then the tidy-up test alone. It passes, so alone it proved
nothing:

```text
--- P7: the afterEach removed, the tidy-up test alone
400:const removedForTheProof = (async () => {
$ pnpm --filter @cousj/tools exec vitest run --config vitest.int.config.ts realtime/user-topic -t 'no client holds'
realtime ready: a slot active after 165 ms (1 polls), the round trip done after 212 ms
      Tests  1 passed | 11 skipped (12)
```

P1 (R1-1): CI's real cold start, at the old head. A db reset (Realtime restarts with no tenant connection), the tenant
row set with psql so that no probe starts anything, 40 s so that Realtime's 30 s tenant cache holds it, then the suite.
Nothing of Realtime's was connected when it started, `tenant.ts`'s probe was refused, and the `beforeAll` join was the
first to start Connect:

```text
--- P1: the real cold start, at the old head
== the tenant row, private_only: t
== Realtime's tenant backends and active slots before int:test: (none) 0
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (no warm start)
realtime ready: a slot active after 158 ms (1 polls), the round trip done after 235 ms
realtime ready: a slot active after 5975 ms (16 polls), the round trip done after 6012 ms
     ✓ a member joins their own topic privately and receives what the database sends 359ms
      Tests  12 passed (12)
```

So the old head was green on the real cold start too, but nothing in its output said so; the `beforeAll` slot was active
at its first poll, 158 ms after the join's `SUBSCRIBED`. Locally the replication connection follows a cold join within
a poll, so this path does not reproduce CI's loss by itself; CI's slower runner left the slot later (the three CI hits).

R1-2 and R1-7, from the record's own lines before this round (`grep -n "slot active" rt-cold-start.md`): the planted
runs printed 5296, 7026, 8803, 8232, 9378 and 13781 ms, so "5.3 to 11.9 s" was wrong (11.9 s appears in no output).

R1-3 and R1-5, from the diff: the decisions-log row, 02 §6.6.1 and B25's carried line say the `user:` channel; 05 D7
said "the first `SUBSCRIBED` of a channel" and §8 "the other topics invalidate their keys as `onResubscribed()` does".
05 §8 said the refetch "makes such a loss harmless", but the CI hits are a loss after `SUBSCRIBED` (test 1 joined, then
sent), and the plant ends the replication connection under joined channels with no event to the client.

### Round 1, red (`9f8e07b`)

The unit tests (`vitest run realtime/ready.test.ts realtime/tenant.test.ts` in `tools/`, Tue 17 Nov 2026), with the stubs
of `ready.ts` (a probe with no bound, a start that is always warm, the old line) and the old label of `tenant.ts`. The
unbounded probe of a child that lives 3 s returned after the 3 s instead of failing at 0.3 s (R1-4):

```text
     × names the probe that was refused and how the first probe ended 6ms
     × says so when no probe was refused 1ms
     × kills a command that hangs at its bound and fails, naming the bound 3070ms
     × tells a cold tenant, a replication connection that is down and a warm tenant apart 3ms
     × refuses anything that is not two counts 1ms
     × names the start in the readiness line 1ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 6 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  realtime/ready.test.ts > probe > kills a command that hangs at its bound and fails, naming the bound
AssertionError: expected [Function] to throw an error
 FAIL  realtime/ready.test.ts > the start before the readiness join > tells a cold tenant, a replication connection that is down and a warm tenant apart
AssertionError: expected 'warm' to be 'cold' // Object.is equality
 FAIL  realtime/ready.test.ts > the start before the readiness join > refuses anything that is not two counts
AssertionError: expected [Function] to throw an error
 FAIL  realtime/ready.test.ts > the start before the readiness join > names the start in the readiness line
AssertionError: expected 'realtime ready: a slot active after 5…' to be 'realtime ready: a cold start (no real…' // Object.is equality
 FAIL  realtime/tenant.test.ts > tenantReport > names the probe that was refused and how the first probe ended
AssertionError: expected 'realtime-tenant: set private channels…' to be 'realtime-tenant: set private channels…' // Object.is equality
 FAIL  realtime/tenant.test.ts > tenantReport > says so when no probe was refused
AssertionError: expected 'realtime-tenant: the local tenant is …' to be 'realtime-tenant: the local tenant is …' // Object.is equality
 Test Files  2 failed (2)
      Tests  6 failed | 18 passed (24)
```

The tidy-up test alone, with `removeEveryChannel()` a stub that removes nothing (R1-8), inside the same locked run:

```text
$ pnpm --filter @cousj/tools exec vitest run --config vitest.int.config.ts realtime/user-topic -t 'no client holds'
realtime ready: a slot active after 157 ms (1 polls), the round trip done after 209 ms
     × no client holds a channel when a test starts: the tidy-up after each test removed them 327ms
AssertionError: expected [ 1, +0 ] to deeply equal [ +0, +0 ]
      Tests  1 failed | 11 skipped (12)
```

### Round 1, green (`a00d79d`)

The tidy-up test alone; then three rounds of CI's cold start (as P1) with the whole integration suite, each now saying
"a cold start"; then two rounds of `db:reset` + `int:test` (dev:up's path, where `tenant.ts`'s accepted first probe warms
the tenant); then one run back to back:

```text
a00d79d9e4ea2cde122f0511a91e058bedd3ebf1
--- the tidy-up test alone
$ pnpm --filter @cousj/tools exec vitest run --config vitest.int.config.ts realtime/user-topic -t 'no client holds'
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (it started nothing)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 154 ms (1 polls), the round trip done after 209 ms
     ✓ no client holds a channel when a test starts: the tidy-up after each test removed them 321ms
      Tests  1 passed | 11 skipped (12)
--- cold round 1: cold start, then the whole integration suite
== the tenant row, private_only: t
== Realtime's tenant backends and active slots before int:test: (none) 0
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (it started nothing)
realtime ready: a cold start (no realtime_connect backend before the join); a slot active after 175 ms (1 polls), the round trip done after 278 ms
realtime latency over 100 messages: p50 3.8 ms, p95 6.3 ms, max 18.5 ms; frames: 157, all text, largest 1776 bytes
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 11986 ms (29 polls), the round trip done after 12029 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 40568ms
 ✓ push/dispatch.int.test.ts (6 tests) 36855ms
 ✓ push/push-token.int.test.ts (6 tests) 1869ms
      Tests  24 passed (24)
--- cold round 2: cold start, then the whole integration suite
== the tenant row, private_only: t
== Realtime's tenant backends and active slots before int:test: (none) 0
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (it started nothing)
realtime ready: a cold start (no realtime_connect backend before the join); a slot active after 158 ms (1 polls), the round trip done after 237 ms
realtime latency over 100 messages: p50 4.5 ms, p95 5.4 ms, max 7.7 ms; frames: 157, all text, largest 1776 bytes
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 13761 ms (36 polls), the round trip done after 13809 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 42130ms
 ✓ push/dispatch.int.test.ts (6 tests) 35489ms
 ✓ push/push-token.int.test.ts (6 tests) 917ms
      Tests  24 passed (24)
--- cold round 3: cold start, then the whole integration suite
== the tenant row, private_only: t
== Realtime's tenant backends and active slots before int:test: (none) 0
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (it started nothing)
realtime ready: a cold start (no realtime_connect backend before the join); a slot active after 164 ms (1 polls), the round trip done after 250 ms
realtime latency over 100 messages: p50 4.5 ms, p95 7.9 ms, max 15.2 ms; frames: 157, all text, largest 1776 bytes
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 8245 ms (22 polls), the round trip done after 8285 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 36606ms
 ✓ push/dispatch.int.test.ts (6 tests) 33862ms
 ✓ push/push-token.int.test.ts (6 tests) 909ms
      Tests  24 passed (24)
--- reset round 1: db:reset, auth-gucs, the whole integration suite (dev:up's path)
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 6 of 6, the first probe accepted (it started the tenant's database connection)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 136 ms (1 polls), the round trip done after 188 ms
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 11126 ms (29 polls), the round trip done after 11171 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 39323ms
 ✓ push/dispatch.int.test.ts (6 tests) 34145ms
 ✓ push/push-token.int.test.ts (6 tests) 937ms
      Tests  24 passed (24)
--- reset round 2: db:reset, auth-gucs, the whole integration suite (dev:up's path)
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 6 of 6, the first probe accepted (it started the tenant's database connection)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 139 ms (1 polls), the round trip done after 197 ms
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 5855 ms (16 polls), the round trip done after 5894 ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 34010ms
 ✓ push/dispatch.int.test.ts (6 tests) 34046ms
 ✓ push/push-token.int.test.ts (6 tests) 966ms
      Tests  24 passed (24)
--- back to back, right after
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (it started nothing)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 163 ms (1 polls), the round trip done after 217 ms
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 7353 ms (20 polls), the round trip done after 7388 ms
      Tests  12 passed (12)
```

CI's cold start is green 3 of 3 with the fix, and each run's line now names its start. As in P1, the `beforeAll` found the
slot at its first poll on a local cold start (158 to 175 ms), so on this machine only the plant opens a long window
(5.9 to 13.8 s here). Planted waits over every run pasted in this record: 5.3 to 13.8 s (14 runs).

The unit suite and the static checks at `a00d79d` (in `C:/dev/cousj-wt-rt`, Tue 17 Nov 2026):

```text
$ cd tools && pnpm test
 ✓ realtime/ready.test.ts (13 tests) 3150ms
     ✓ kills a command that hangs at its bound and fails, naming the bound 584ms
 ✓ ci/gate-wiring.test.ts (131 tests) 1912ms
 ✓ realtime/tenant.test.ts (11 tests) 61ms
 Test Files  54 passed (54)
      Tests  1004 passed (1004)
Statements   : 96.56% ( 2278/2359 )
Branches     : 92.05% ( 1448/1573 )
Functions    : 92.69% ( 444/479 )
Lines        : 97% ( 2039/2102 )
$ pnpm lint
lint exit=0
$ pnpm typecheck
typecheck exit=0
$ pnpm format:check
format:check exit=0
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
```

Changes to a test file after it was written, in round 1: `user-topic.int.test.ts` (the student's yes of Mon 16 Nov 2026):
the tidy-up test gained its standalone part; `activeSlots()`, `plantColdStart()` and `realtimeReady()` run their
commands through `probe()`, and `realtimeReady()` reads the start before its join. `tenant.test.ts`: the two
`tenantReport` tests expect the new label (decision 8, for the student to confirm). No assertion was removed and no
timeout raised.

## Pass 2, round 2 (Tue 17 Nov 2026)

`/code-review high` on the fixed diff (head `b4b5e05`) and an independent Claude reviewer's second review (S0-162),
each finding then put through a refutation pass. Five findings were confirmed (R2-2 and R2-3 name the same defect)
and three candidates were refuted. Every finding was proven before anything changed. This is the last round
(at most two, S0-163).

| #    | Finding (file:line at `b4b5e05`)                                                                                                                                                                                                                                     | Severity | Proof                                                      | Fix                                                                                              |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| R2-1 | `user-topic.int.test.ts:622`: round 1's fix for R1-8 does not fix it: alone, with the `afterEach` removed, the tidy-up test still passes, because it calls `removeEveryChannel()` itself; the record marked R1-8 fixed and B3 said "alone too"                       | medium   | P8 below: P7's own plant at `b4b5e05`, alone, passes       | `67503c6`: the test leaves its channel and checks it in `onTestFinished`; record fixed           |
| R2-2 | `rt-cold-start.md:647`: the reviewer note says `tenant.ts`'s line names a run's start (R1-6 reversed that) and that the plant runs "the formerly random cold path"                                                                                                   | low      | the `grep` below                                           | the note rewritten                                                                               |
| R2-3 | `rt-cold-start.md:647` (the same defect as R2-2): the plant ends the replication connection under a live pool; CI's cold start has no pool, and only the `beforeAll` wait meets it                                                                                   | low      | as R2-2                                                    | as R2-2; B3 says what the plant covers                                                           |
| R2-4 | `pr-checks.yml:243`: the log step runs only `if: failure()`; a job past `timeout-minutes` is cancelled, and round 1's refutation ("every wait of the suite is bounded") is false: several synchronous calls have no bound                                            | low      | the `grep` and GitHub's documentation below; red `ec045d7` | `368edd5`: `if: failure() \|\| cancelled()`; the refutation and the log row corrected            |
| R2-5 | `user-topic.int.test.ts:591`: the planted cold start runs in every `db` job and relies on Realtime's back-off: a failed first start after the plant draws a second delay of up to about 45 s, past the 30 s bound, so the job can go red, loudly, with no regression | low      | the upstream sources below                                 | `15055b0` (red `18b9c91`): the planted wait's own 90 s bound; decision 12, by Claude (delegated) |

Refuted (one line each):

- "Round 1 changed the expected strings of `tenant.test.ts`'s two `tenantReport` tests without asking first" (found twice): the facts are right, but those tests exist only on this branch (`git grep -n tenantReport origin/main -- tools/` is empty), only the label inside the expected strings changed, and decision 8 records it for the student to confirm, as the task allows for a test other than `user-topic.int.test.ts`.
- "Round 1 made the diagnostics-only read of `pg_stat_activity` a hard dependency, and made the polls stop at the first error": the polls already stopped at the first probe error before round 1 (`261537a`, `ready.test.ts`'s "stops at the first error of the probe"), and the failure scenario, a slow `docker exec` that ends the wait, is not shown; a probe that hangs now fails at 5 s with the command's name, which is the loud failure the task asks for.

### The proofs (Tue 17 Nov 2026)

R2-2 and R2-3, at `b4b5e05`:

```text
$ grep -n "formerly random cold path" evidence/steps/b12/rt-cold-start.md
647:- In CI, the planted cold start now runs the formerly random cold path on every `db` job, and `tenant.ts`'s line says which path a run's start took.
$ grep -n "says which start\|^const FIRST" tools/realtime/tenant.ts
126:const FIRST: Record<Probe, string> = {
136: * stops only after about ten idle minutes. The harness's `realtime ready:` line says which start a run met.
$ grep -n "application_name = 'realtime_replication_connection'" tools/realtime/user-topic.int.test.ts
363:    "select count(*) filter (where pg_terminate_backend(pid)) from pg_stat_activity where application_name = 'realtime_replication_conne…
$ grep -c "realtime ready: the replication connection down" evidence/steps/b12/rt-cold-start.md
6
$ grep -n "realtime ready: a cold start" evidence/steps/b12/rt-cold-start.md | cut -c1-90
522:AssertionError: expected 'realtime ready: a slot active after 5…' to be 'realtime re
559:realtime ready: a cold start (no realtime_connect backend before the join); a slot act
570:realtime ready: a cold start (no realtime_connect backend before the join); a slot act
581:realtime ready: a cold start (no realtime_connect backend before the join); a slot act
```

Every planted run prints "the replication connection down"; "a cold start" appears only in the P1-style cold rounds
(559, 570, 581; 522 is the expected string of a unit red).

R2-4, at `b4b5e05` (only `ready.ts`'s `probe()` passes a `timeout`; `auth-gucs.ts` is in globalSetup too):

```text
$ grep -n "execFileSync(\|timeout:" tools/vitest.int.setup.ts tools/realtime/tenant.ts tools/realtime/ready.ts tools/realtime/user-topic.int.test.ts tools/keycloak/auth-gucs.ts
tools/vitest.int.setup.ts:8:    execFileSync(process.execPath, [script], { cwd: import.meta.dirname, stdio: 'inherit' });
tools/realtime/tenant.ts:156:    execFileSync(
tools/realtime/tenant.ts:176:  const status = execFileSync(
tools/realtime/ready.ts:70:    return execFileSync(file, args, {
tools/realtime/ready.ts:73:      timeout: timeoutMs,
tools/realtime/user-topic.int.test.ts:34:  const out = execFileSync(
tools/realtime/user-topic.int.test.ts:284:        execFileSync('docker', [...PSQL, '-v', 'ON_ERROR_STOP=1'], {
tools/keycloak/auth-gucs.ts:80:    execFileSync(
tools/keycloak/auth-gucs.ts:102:  execFileSync('docker', ['restart', AUTH_CONTAINER], { stdio: 'ignore' });
tools/keycloak/auth-gucs.ts:107:      execFileSync('docker', ['inspect', '--format', '{{.State.Health.Status}}', AUTH_CONTAINER], {
$ git show b4b5e05:.github/workflows/pr-checks.yml | grep -n "Realtime logs" -A1
242:      - name: Realtime logs
243-        if: failure()
```

The `db` job has `timeout-minutes: 25`. GitHub's documentation (docs.github.com, read Tue 17 Nov 2026): `timeout-minutes`
is "The maximum number of minutes to let a job run before GitHub automatically cancels it"; `failure()` "Returns
`true` when any previous step of a job fails"; `cancelled()` "Returns `true` if the workflow was canceled". So a
hang in any call above ends in a cancelled job, and `if: failure()` printed nothing then. Not reproduced on a runner
(no push from this branch).

R2-5, Realtime v2.147.1's `connect.ex` and DBConnection's `backoff.ex`, read from the upstream sources saved for the
review:

```text
$ grep -n "backoff_min\|Backoff.reset\|schedule_replication_retry\|up to ~30s" connect.ex
270:      backoff: Backoff.new(backoff_min: :timer.seconds(5), backoff_max: :timer.minutes(5), backoff_type: :rand_exp)
450:             backoff: Backoff.reset(state.backoff),
507:            {:noreply, schedule_replication_retry(state)}
511:            {:noreply, schedule_replication_retry(state)}
595:    schedule_replication_retry(state)
598:  defp schedule_replication_retry(%{backoff: backoff} = state) do
609:  # while Postgrex.ReplicationConnection performs its (up to ~30s) synchronous connect.
$ grep -n "rand_exp\|div(max, 3)\|\* 3\|min(prev\|lower" backoff.ex
50:  def backoff(%Backoff{type: :rand_exp, max: max, state: state} = s) do
52:    next_min = min(prev, lower)
53:    next_max = min(prev * 3, max)
64:  def reset(%Backoff{type: :rand_exp, min: min, state: {_, lower}} = s) do
100:    lower = max(min, div(max, 3))
$ grep -n "READY_DEADLINE_MS =" tools/realtime/ready.ts
18:export const READY_DEADLINE_MS = 30_000;
```

After a reset the first delay is drawn from 5 to 15 s (the 15 planted runs pasted in this record: 5.3 to 13.8 s); a
failed start draws the next from that delay to three times it, so one failure puts the wait at about 10 to 60 s, and
a `ReplicationConnectionTimeout` (about 30 s) passes the bound alone. No failed start appears in any recorded run.
Nothing was changed: raising the bound is ruled out, and the alternative (assert only that the window opened and
closed) drops the proof that a broadcast after the wait arrives, so the choice is the student's (decision 12). _(Settled later in round 2: Claude decided it under the student's delegation of technical choices, "R2-5, settled" below.)_ Such
a red names its bound ("Realtime replication not ready after 30 s"), and the log step prints Realtime's reason.

### R2-1, the proof, red and green (one locked run, Tue 17 Nov 2026 from 02:42 Beirut)

Inside the stack lock (`scratchpad/rt-r2/run.sh`): `pnpm dev:up` in the worktree, `pnpm db:reset` and `auth-gucs`,
then the runs below, then a second `db:reset` and the whole integration suite, then `pnpm dev:down`. The plant is
P7's: `afterEach(removeEveryChannel);` replaced by `void removeEveryChannel;`; the file is restored from git after
each run. The command of each run is
`pnpm --filter @cousj/tools exec vitest run --config vitest.int.config.ts realtime/user-topic -t 'no client holds'`.

P8, the proof: round 1's test (`b4b5e05`) passes alone with no `afterEach`:

```text
--- P8 (R2-1): the test of b4b5e05, the afterEach removed, alone
406:void removeEveryChannel; // planted: the afterEach removed
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 166 ms (1 polls), the round trip done after 223 ms
     ✓ no client holds a channel when a test starts: the tidy-up after each test removed them 324ms
      Tests  1 passed | 11 skipped (12)
```

Red, the same plant against the new test (`67503c6`, the file at the head `368edd5`):

```text
--- red (R2-1): the test of 368edd5, the afterEach removed, alone
406:void removeEveryChannel; // planted: the afterEach removed
 FAIL  realtime/user-topic.int.test.ts > the harness itself > no client holds a channel when a test starts: the tidy-up after each test removed them
AssertionError: the tidy-up after each test (afterEach) left a channel: expected [ 1, +0 ] to deeply equal [ +0, +0 ]
 ❯ realtime/user-topic.int.test.ts:630:80
      Tests  1 failed | 11 skipped (12)
```

Green, the file as committed, alone; then the whole integration suite after a `db:reset`:

```text
--- green (R2-1): the test of 368edd5, alone
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 156 ms (1 polls), the round trip done after 203 ms
     ✓ no client holds a channel when a test starts: the tidy-up after each test removed them 323ms
      Tests  1 passed | 11 skipped (12)
--- the whole integration suite at 368edd5
auth-gucs: set the local allow-lists and restarted GoTrue
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 9 of 9, the first probe accepted (it started the tenant's database connection)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 169 ms (1 polls), the round trip done after 235 ms
realtime latency over 100 messages: p50 3.7 ms, p95 6.2 ms, max 18.0 ms; frames: 157, all text, largest 1776 bytes
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 9552 ms (24 polls), the round trip done after 9606 ms
     ✓ a planted cold start is waited out: the first broadcast after it arrives 10626ms
     ✓ a join on a topic the client still holds fails at once, naming the leftover channel 333ms
     ✓ no client holds a channel when a test starts: the tidy-up after each test removed them 328ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 38196ms
 ✓ push/dispatch.int.test.ts (6 tests) 39871ms
 ✓ push/push-token.int.test.ts (6 tests) 1563ms
 Test Files  3 passed (3)
      Tests  24 passed (24)
```

The `db:reset` before the suite is shown by its effects (its own last line in the log is the CLI's update notice):
`auth-gucs` set the allow-lists again and `tenant.ts` set the tenant row again, which a reset puts back to upstream's
defaults. The planted wait here, 9.6 s, makes 15 planted runs in this record, 5.3 to 13.8 s.

### R2-4, red (`ec045d7`) and green (`368edd5`)

`vitest run ci/gate-wiring.test.ts` in `tools/`:

```text
--- at ec045d7 (-t "Realtime's log")
     ✓ names the CLI's Realtime container, supabase_realtime_<project_id> 6ms
     × runs only when the job failed or was cancelled, after the integration suite, and can fail nothing itself 17ms
 FAIL  ci/gate-wiring.test.ts > the db job prints Realtime's log when it fails (issue #100) > runs only when the job failed or was cancelled, after the integration suite, and can fail nothing itself
AssertionError: expected 'failure()' to be 'failure() || cancelled()' // Object.is equality
      Tests  1 failed | 1 passed | 129 skipped (131)
--- at 368edd5
 Test Files  1 passed (1)
      Tests  131 passed (131)
$ actionlint .github/workflows/pr-checks.yml
actionlint exit=0
$ zizmor .github/workflows/pr-checks.yml
No findings to report. Good job! (6 suppressed)
```

The unit suite and the static checks after round 2 (in `C:/dev/cousj-wt-rt`, head `368edd5` with this record's
edits, Tue 17 Nov 2026):

```text
$ cd tools && pnpm test
 ✓ realtime/ready.test.ts (13 tests) 1940ms
 ✓ ci/gate-wiring.test.ts (131 tests) 1270ms
 ✓ realtime/tenant.test.ts (11 tests) 23ms
 Test Files  54 passed (54)
      Tests  1004 passed (1004)
Statements   : 96.56% ( 2278/2359 )
Branches     : 92.05% ( 1448/1573 )
Functions    : 92.69% ( 444/479 )
Lines        : 97% ( 2039/2102 )
$ pnpm lint
lint exit=0
$ pnpm typecheck
typecheck exit=0
$ pnpm format:check
format:check exit=0
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
```

Changes to a test file after it was written, in round 2: `user-topic.int.test.ts` (the student's yes of Mon 16 Nov
2026): the tidy-up test's standalone part (round 1's direct `removeEveryChannel()` call and its check) is replaced by
a check in `onTestFinished`, which Vitest 5.0.5 runs after the `afterEach` hooks (`dist/chunks/run.BPv-BBRv.js`: the
`test.afterEach` hooks, then `test.onFinished`; an error there fails the test); its first check is unchanged.
`gate-wiring.test.ts`: the log-step test's title and expected condition (decision 11, for the student to confirm).
No assertion was removed and no timeout raised. _(R2-5, below, then raised one: the planted test's, by decision 12.)_

### R2-5, settled (decision 12, Tue 17 Nov 2026)

Decided by Claude under the student's delegation of technical-only choices (the student: decide them yourself and
log them; decisions log, row of Tue 17 Nov 2026): the planted cold start stays in every `db` job, and only its
readiness wait gets its own bound. The `beforeAll` wait keeps `READY_DEADLINE_MS`, 30 s. A Realtime that never makes
its slot still fails loudly, at the new bound, as "Realtime replication not ready after 90 s".

The bound, `PLANTED_READY_DEADLINE_MS` in `tools/realtime/ready.ts`, from the upstream sources of the proof above
(Realtime v2.147.1's `connect.ex`, DBConnection's `backoff.ex`):

- `connect.ex:270`: `Backoff.new(backoff_min: :timer.seconds(5), backoff_max: :timer.minutes(5), backoff_type: :rand_exp)`; `connect.ex:450`: each start that succeeds resets it.
- `backoff.ex:99-102` and `64-66`: new or reset, the state is {min, lower} with lower = max(min, div(max, 3)) = max(5 s, 100 s) = 100 s.
- `backoff.ex:50-56` and `108-110`: a draw is uniform from min(prev, lower) to min(prev × 3, max), both ends included, and becomes the next prev.
- The plant's end of the replication connection draws the first delay (`connect.ex:428-433`, `584-601`): 5 to 15 s.
- A start that fails takes up to the "(up to ~30s) synchronous connect" (`connect.ex:609`) and draws again with no reset (`connect.ex:454-464`): from the first delay to three times it, at most 45 s.
- 15 + 30 + 45 = 90 s covers one failed start. Not covered, and loud: a second failure, or a start slower than 30 s.

`ready.test.ts` pins the constant to that derivation: its own copy of `backoff.ex`'s rand_exp rule gives the two
worst ranges, and the constant must equal 15 s + 30 s + 45 s and 90 s; a third test makes the wait fail at 90 s,
naming its bound. The first test checks only the copy of the rule, so it is green in the red run too. The planted
test's timeout is now `PLANTED_TEST_TIMEOUT_MS`, the bound plus 60 s for its bounded steps (the plant's probe and its
wait, the start probe and `activeSlots()`, 5 s each; two joins and two broadcasts, 10 s each), 150 s; it was 60 s.

Red (`18b9c91`, the constant missing), `vitest run realtime/ready.test.ts` in `tools/`:

```text
   ❯ the planted cold start's bound (3)
     ✓ draws its first delay from 5 to 15 s, and after one failed start the next from that delay up to 45 s 0ms
     × covers the two delays and the failed start between them: 15 + 30 + 45 = 90 s 6ms
     × still fails loudly at its bound, naming it 4ms
 FAIL  realtime/ready.test.ts > the planted cold start's bound > covers the two delays and the failed start between them: 15 + 30 + 45 = 90 s
AssertionError: expected undefined to be 90000 // Object.is equality
 FAIL  realtime/ready.test.ts > the planted cold start's bound > still fails loudly at its bound, naming it
Expected: "Realtime replication not ready after 90 s"
Received: "Realtime replication not ready after 30 s (no active supabase_realtime_messages_replication_slot_* slot)"
      Tests  2 failed | 14 passed (16)
```

Green (`15055b0`), `vitest run realtime/ready.test.ts --reporter=verbose`:

```text
 ✓ realtime/ready.test.ts > the planted cold start's bound > draws its first delay from 5 to 15 s, and after one failed start the next from that delay up to 45 s 0ms
 ✓ realtime/ready.test.ts > the planted cold start's bound > covers the two delays and the failed start between them: 15 + 30 + 45 = 90 s 0ms
 ✓ realtime/ready.test.ts > the planted cold start's bound > still fails loudly at its bound, naming it 1ms
      Tests  16 passed (16)
```

The planted test alone, 3 times, then the whole integration suite after a `db:reset`, at `15055b0` (one locked run,
Tue 17 Nov 2026 from 03:03 Beirut, `scratchpad/rt-r25/run.sh`: `pnpm dev:down` in the main checkout, `pnpm dev:up`
in the worktree, `pnpm db:reset`, `auth-gucs`, the runs, `pnpm dev:down`). The command of each planted run is
`pnpm --filter @cousj/tools exec vitest run --config vitest.int.config.ts realtime/user-topic -t 'a planted cold start'`:

```text
--- planted run 1 at 15055b0, alone
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 6 of 6, the first probe accepted (it started the tenant's database connection)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 171 ms (1 polls), the round trip done after 236 ms
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 8241 ms (21 polls), the round trip done after 8278 ms
     ✓ a planted cold start is waited out: the first broadcast after it arrives 9341ms
      Tests  1 passed | 11 skipped (12)
exit=0
--- planted run 2 at 15055b0, alone
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (it started nothing)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 155 ms (1 polls), the round trip done after 201 ms
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 12869 ms (34 polls), the round trip done after 12901 ms
     ✓ a planted cold start is waited out: the first broadcast after it arrives 13880ms
      Tests  1 passed | 11 skipped (12)
exit=0
--- planted run 3 at 15055b0, alone
realtime-tenant: the local tenant is set; a public join refused at probe 1 of 1, the first probe refused (it started nothing)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 155 ms (1 polls), the round trip done after 212 ms
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 10399 ms (27 polls), the round trip done after 10440 ms
     ✓ a planted cold start is waited out: the first broadcast after it arrives 11397ms
      Tests  1 passed | 11 skipped (12)
exit=0
--- the whole integration suite at 15055b0
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 152 ms (1 polls), the round trip done after 209 ms
realtime latency over 100 messages: p50 4.0 ms, p95 6.0 ms, max 15.8 ms; frames: 157, all text, largest 1776 bytes
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 5351 ms (14 polls), the round trip done after 5401 ms
     ✓ a planted cold start is waited out: the first broadcast after it arrives 6341ms
 ✓ realtime/user-topic.int.test.ts (12 tests) 33635ms
 ✓ push/dispatch.int.test.ts (6 tests) 34672ms
 ✓ push/push-token.int.test.ts (6 tests) 1008ms
 Test Files  3 passed (3)
      Tests  24 passed (24)
exit=0
```

These four planted waits (8.2, 12.9, 10.4 and 5.4 s) make 19 in this record, 5.3 to 13.8 s, all under the first
delay's 15 s top: no failed start after a plant has been seen, so no real run has reached past 30 s or tested the
90 s bound itself; the unit test above does.

The unit suite and the static checks at `15055b0`, with this record's edits (`C:/dev/cousj-wt-rt`):

```text
$ cd tools && pnpm test
 ✓ realtime/ready.test.ts (16 tests) 2828ms
 ✓ ci/gate-wiring.test.ts (131 tests) 2180ms
 ✓ realtime/tenant.test.ts (11 tests) 20ms
 Test Files  54 passed (54)
      Tests  1007 passed (1007)
Statements   : 96.56% ( 2279/2360 )
Branches     : 92.05% ( 1448/1573 )
Functions    : 92.69% ( 444/479 )
Lines        : 97% ( 2040/2103 )
$ pnpm lint
lint exit=0
$ pnpm typecheck
typecheck exit=0
$ pnpm format:check
format:check exit=0
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
```

Changes to a test file after it was written, for R2-5: `user-topic.int.test.ts` (the student's yes of Mon 16 Nov
2026 covers this file): the planted test's `realtimeReady()` call passes `PLANTED_READY_DEADLINE_MS`, and its timeout
is `PLANTED_TEST_TIMEOUT_MS` (150 s, from 60 s), both by decision 12. No assertion was removed; the `beforeAll` wait
and every other timeout are unchanged.

## Pass 2, /security-review with the independent cross-check (Tue 17 Nov 2026)

Required: the step is security-critical (the paths above, `.github/**`, `tools/ci/**`, `tools/realtime/**`).
`/security-review` ran after decision 12's change, on the whole branch diff at `72e4cf2`: the 17 commits
`cc89199..72e4cf2`, the 14 files of the security-critical paths list above (the `db` job's failure-only Realtime log
step of `pr-checks.yml` and its pin in `gate-wiring.test.ts`, `ready.ts` and its probes, `tenant.ts`'s line, the
harness of `user-topic.int.test.ts`, the design notes, this record). Each candidate finding was to go through an
independent Claude reviewer's cross-check (S0-146, S0-162), confirmed or refuted with its reason.

| Result    | Findings                                         |
| --------- | ------------------------------------------------ |
| Confirmed | none                                             |
| Refuted   | none (no candidate finding was raised to refute) |

No confirmed finding, so nothing to prove, no fix, no code changed and no cross-check of a fix is needed.
The question this record left for this review, what the failure-only `docker logs` step can print (F, the line on
secrets and logs), was inside the reviewed scope and raised no finding.

## Pass 3 (Tue 17 Nov 2026)

Rebased on `60eb16d` (#101, the flaky-test lane; #99 before it). The rebase stopped on `CHANGELOG.md`,
`docs/AI-USAGE.md` and `docs/decisions-log.md` only: main's rows kept, this lane's added after them, rows compared with
whitespace collapsed (Prettier re-pads a table when a column widens). A check compared what the lane adds before and
after the rebase, file by file: the same 13, 6, 11, 2, 1, 1, 25 and 5 added lines in `CHANGELOG.md`, `AI-USAGE.md`,
the decisions log, 05, 02, BUILD-STEPS, `gate-wiring.test.ts` and `pr-checks.yml`, and no line of main removed outside
this lane's own edits.

The rebase gave every commit a new SHA. The SHAs above are the ones before it; they map one to one, by subject:

| Before    | After     | Subject                                                                 |
| --------- | --------- | ----------------------------------------------------------------------- |
| `5ffe4ad` | `a42760b` | test(realtime): the harness cascade, the probe line, the log step       |
| `f39a4ef` | `d57ce9c` | fix(realtime): tenant.ts says how many probes it took                   |
| `c28cb53` | `a9d0b1b` | ci(ci): print the Realtime log when the db job fails                    |
| `4446fee` | `cdbaa48` | fix(realtime): one failed harness test stays one failure                |
| `fd4f904` | `d28cfb9` | test(realtime): a planted cold start, and the readiness wait            |
| `261537a` | `64638fc` | fix(realtime): wait until Realtime streams before the first test        |
| `5c95e65` | `ef047bc` | docs(realtime): the cold-start fix's design note and record             |
| `9f8e07b` | `74e46af` | test(realtime): round 1, the probe bound, start line, lone tidy-up      |
| `a00d79d` | `5364bbf` | fix(realtime): bounded probes, and the start each run met               |
| `b4b5e05` | `eb3841e` | docs(realtime): round 1, the design note narrowed, the record fixed     |
| `67503c6` | `a35a417` | test(realtime): round 2, the tidy-up test proves the afterEach runs     |
| `ec045d7` | `da977a0` | test(ci): round 2, the Realtime log step runs on a cancelled db job too |
| `368edd5` | `491d7ef` | ci(ci): print the Realtime log when the db job is cancelled too         |
| `e065bef` | `ded4123` | docs(realtime): round 2, the record and the decisions corrected         |
| `18b9c91` | `7423a4e` | test(realtime): round 2, the planted wait's bound covers one failure    |
| `15055b0` | `d83edd9` | fix(realtime): round 2, the planted wait's own 90 s bound               |
| `72e4cf2` | `7d8b59f` | docs(realtime): round 2, decision 12 settled, the planted wait's bound  |
| `c587dc3` | `f616fc6` | docs(realtime): the /security-review and its cross-check, no finding    |

Verified commit: `f616fc610a4d811c216da94cdb775e857a2ae99b`; the last code commit is `d83edd9` (was `15055b0`, R2-5).

Green output of `pnpm verify` on that commit (a fresh stack: `pnpm dev:up`, `pnpm db:reset`, the auth GUCs; nothing
else on the stack; trimmed to the summary lines and the new Realtime lines):

```text
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 7 of 7, the first probe accepted (it started the tenant's database connection)
Tests  7 passed (7)
Tests  465 passed (465)
Tests  5 passed (5)
Tests  11 passed (11)
Tests  71 passed (71)
Tests:       331 passed, 331 total
Tests  1012 passed (1012)
Result: PASS
ok | 38 passed | 0 failed (3s)
realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 8 of 8, the first probe accepted (it started the tenant's database connection)
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 176 ms (1 polls), the round trip done after 251 ms
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 5407 ms (15 polls), the round trip done after 5447 ms
Tests  24 passed (24)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
Tests  69 passed (69)
verify-exit=0
```

The second `Result: FAIL` is the canary run, which must fail; `canary: OK` follows it. `realtime ready` printed both
starts: a warm one before the harness's first test (a slot after 176 ms) and the planted one (the replication
connection down, a slot after 5407 ms). The app's Jest printed one "worker failed to exit gracefully" line in this
run: `--maxWorkers=50%` (#101) lowers its odds and does not remove it, as `evidence/steps/b01b/flaky.md` says; it
fails nothing. `pnpm security:all` does not exist until B50.

## Notes for the reviewer

- _(Rewritten in round 2, R2-2 and R2-3; it said the planted cold start runs "the formerly random cold path" and that `tenant.ts`'s line says which start a run took.)_ In every `db` job the planted test opens the replication-down window: Realtime's replication connection ended under a live `realtime_connect` pool, then Realtime's back-off recovery. That is not CI's cold start (no pool: the join starts Connect and its replication), which only the `beforeAll` wait meets, on whatever start the run has; on this machine that path found its slot at the first poll (158 to 175 ms). What the plant proves is the wait's handling of a missing slot: a join answered with no slot, and a broadcast that would be lost. The harness's `realtime ready:` line names the start a run met; `tenant.ts`'s line says only what its own probe did.
- _(Rewritten in round 2, R2-5.)_ The planted test depends on Realtime's back-off (5 s to 5 min, random exponential); its waits were 5.3 to 13.8 s in the 15 runs of rounds 1 and 2 (a reviewer saw 14.6 s), under the 15 s top of the first delay. Its own bound, 90 s (decision 12), covers one failed replication start after the plant (15 s + the ~30 s connect + 45 s); a second failure, or a Realtime that never makes its slot, fails loudly as "Realtime replication not ready after 90 s". The `beforeAll` wait keeps 30 s. If Realtime ever needs longer, the suite fails as "Realtime replication not ready after 30 s", which is a real failure, not a flake to retry.
- A side finding, not fixed here: after `docker restart supabase_realtime_cousj`, `tenant.ts` can read and set the tenant row before Realtime's own seed rewrites it (private_only false), and then waits 90 s on accepted probes and fails. CI's `supabase db reset` path did not show it (every CI log has the `realtime-tenant:` line), but a re-read of the row while probes are accepted would close it. For the student to decide whether it gets a follow-up.
- "Late" and "never" are not told apart for CI's cold start (the cascade hid it); the readiness wait handles both, and the new log step will show Realtime's side the next time a `db` job fails.
