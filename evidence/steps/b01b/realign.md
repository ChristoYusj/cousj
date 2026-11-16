# Step record

<!--
The step record (S0-163; design 09 §3.2). This is "another pull request that carries the same Step: id"
(design 09 §2.4): B01b (the docs) is merged, so this docs pull request, the realign after the audit of
Fri 13 Nov 2026, uses evidence/steps/b01b/realign.md, not record.md.
-->

## Step

Step: B01b · Docs (the realign after the audit of Fri 13 Nov 2026)
Issue: # (not opened yet; the student opens it, or Claude does when the lane is pushed)
Design: 09 §1.1, §2.4, §3.1, §4.4, §8, §10.1 and the "New names" table; 07 §12.6; 08 §5.1; TD 13; `BUILD-STEPS.md`;
`docs/decisions-log.md`; the audit of Fri 13 Nov 2026 (`C:\dev\cousj-archive\drafts\audit-2026-11-13.md`), §3, §4, §7, §8
Lanes on the pull request: none (docs and records only, no app or native change)

Security-critical: to be checked against the `label` job when the pull request is open. The diff touches no code,
policy, migration, function or workflow. It changes `CLAUDE.md` (the rules file); whether that path is in
`.github/labeler.yml` is read from the PR's labels before any merge (CLAUDE.md step 9).

## Goal and scope

The student decided on Mon 16 Nov 2026, in the chat: (a) "Yes, accept all" of Claude's delegated technical
decisions so far; (b) CLAUDE.md step 1 says the step order is flexible, based on the project and the scope decided,
and work runs in parallel as much as possible when the parallel pieces do not interfere with each other; (c) the
audit's small CLAUDE.md notes. This lane writes those decisions down and fixes the audit's docs and record problems
that Claude owns (problems 5, 14, 15, 16, 17, 18, 19, 20, 22, 24, 25, 28, 29, 30, 31 in part, and 33).

Left out on purpose:

- The demo script and the step list are not marked accepted: the student has not accepted them (audit problem 13).
- No review is run in this lane, and `pnpm verify` is not run here (one shared local database; Claude runs it later,
  one lane at a time).
- #83's broken code fences in its `pnpm verify` paste and its last commit `85bcec6` with no recorded review (audit
  problem 31, first half), and the review gaps of problem 32: the task for this lane did not list them.
- The open choices that are not Claude's technical choices: the `places` and `legal_documents` seed rows, a retry of
  a 401 or 403 in B13b, B06b, whether `TOKEN` joins the env-check words, the hallway test's date and testers, the B07
  question, the process questions of section 8 item 12, and the PowerShell deny rules (X1).

## Brief and concept rows

None advanced (docs and records only).

## Tests first (pass 1)

N/A: this lane changes only docs and records, and no check needs a new test. The docs check (`pnpm docs:check`)
already guards the generated `docs/steps.md` against `docs/steps-status.yaml`, and it is green below.

Red test commit: N/A (no test).

Verified commit: fce5756ae728d17871e16ddf0979f040ad70a925, after the rebase on `357c260` (#98) on Mon 16 Nov 2026; a
fresh local stack, `pnpm dev:up` then `pnpm db:reset`. The rebase stopped on `docs/decisions-log.md`,
`CHANGELOG.md` and `docs/AI-USAGE.md`; each kept both sides (#98's `deps` rows first, as on `main`), and the
duplicate B05b rows were dropped. The first verified commit, `73971d27c9d7bc6470ad110367897b212eac9c46` (on
`15523dd`), is kept here as a dated line: it was green before #98 merged.

Green output of `pnpm verify` on that commit (trimmed to the summary lines):

```text
packages/i18n test:       Tests  5 passed (5)
packages/push test:       Tests  11 passed (11)
packages/design-tokens test:       Tests  465 passed (465)
packages/api-client test:       Tests  7 passed (7)
apps/console test:       Tests  71 passed (71)
tools test:       Tests  987 passed (987)
Result: PASS
      Tests  21 passed (21)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
verify-exit=0
```

The second `Result: FAIL` is the canary run, which must fail; `canary: OK` follows it. Three earlier runs on the same
commit were not green, and none failed on this lane's files: Docker Desktop was not running (the first); Deno 2.1.4
was not installed for `pnpm functions:test` (the second; then installed with `node tools/ci/fetch-tool.ts deno`,
checksum verified); `ci/fetch-tool.test.ts` "extracts one member from a .tar.gz" timed out at 9.4 s under load (the
third; it passes alone). That timeout and the i18n `checkRepo` one go to clean-up part 2 (the flaky tests). After the rebase on `357c260`, one run on
`fce5756` was not green either, on three timeouts in files this lane does not touch, while the part 2 agents ran tests
on the same PC: the i18n `checkRepo` test, the Prettier CLI header test and the composite-actions test. The green run
above followed on a quiet PC.

## What changed

1. `81ec2a3` docs(docs): the flexible step order, pass 4 status and confirmations
   - CLAUDE.md step 1, in the student's words (S0-166, Mon 16 Nov 2026); CONTRIBUTING step 1 and 09 §1.1, §8 and
     §10.1 match it, with dated amendments (09 l.131 keeps its text and gains the Mon 16 Nov 2026 line).
   - CLAUDE.md step 8 and 09 §3.1, §8: pass 4 sets the step's `status` to `done` (the squash merge makes it true).
   - CLAUDE.md: the dated exception note for the B09 hook's read of `user_metadata.custom_claims` (decisions log,
     Thu 12 Nov 2026), and "from Bnn" marks on the four listed commands that do not exist yet: `security:all`
     (B50), `demo:reset` (B23), `golden:gen` (B15; Claude's reading) and `e2e:console` (a later B18 part).
   - The decisions log: two rows for the student's "Yes, accept all" (every technical row marked "to be confirmed
     by the student" or "for the student to confirm": B05b, B09, B10 with its `service_role` default EXECUTE, B11a's
     T-GRANT-1 change, B11c, B13a's uuid ids and HMAC wake, B13b's three new rows, its one-PR size and its zip-to-rar
     test example, and the 17 BUILD-STEPS lines); the S0-166 row of Mon 16 Nov 2026; the CLAUDE.md notes row; the
     real sign-ins row; the clean-up row.
   - The decisions log, cleaned: the two B05b `ActionBar` rows of Thu 12 Nov 2026 that the B10 squash (18ea093)
     had copied again at the end are removed (the originals stay); the deps row and the S0-166 row of Wed 11 Nov 2026
     move into date order, their words unchanged.
   - 09 §4.4 and the test-files row of 09's "New names" (the audit's l.795 and l.2514): real sign-ins replace
     `tests/integration/helpers/jwt.ts`, with dated amendments.
   - 09 §2.4: the naming sentence for the records of a step built in parts.
2. `3b45a9a` docs(docs): set the six merged steps to done in the step list
   - `docs/steps-status.yaml`: B10, B11a, B11b, B11c, B12, B13a `done` (with B11 `done`); B13 and B13b stay
     `in-progress` for B13c. `docs/steps.md` regenerated (`pnpm docs:gen`). (Round 1, finding 1: B13b is merged
     too, so it is `done` in `9a22ebd`; only B13 waits for B13c, and seven merged steps were left `in-progress`.)
3. `1221877` docs(docs): owners for the orphan follow-ups and the audit amendments
   - `BUILD-STEPS.md`: each of the 17 "to be confirmed by the student" lines gains a dated "Confirmed by the student,
     Mon 16 Nov 2026" note, its words kept. New carried lines: the shared ripple helper (B05b part 5), the shared
     psql launcher, `rls-gen --docs`, the 08 §5.3 config-check rules, UD-READY item 3 (B05b part 2), the trustPolicy
     proof (`deps/g-f`), C14's artboard (B68, Claude's delegated choice: its Refs already name 06 C12–C14, and X3
     comes before X7), the 11 `settings.*.help` strings, and `expo-animation` re-pointed to B27. The stubs-rule
     pointers on B55 and B110, and the B06 line's source (#47 body l.194). (Round 2, finding 1: the migrations store
     92 help keys, not 11, because B11b builds 81 of them; fixed in `bd87d28`.)
   - 08 §5.1 l.351: a dated amendment that adds `net.demo.usj.test`.
   - 07 §12.6 item 10: the canvas files sit in `design/canvas/project/`.
   - TD 13: the measured CI times (runs 43127033734 and 43409152876; 5 of 45 runs over 600 s). (Round 1, finding 5:
     8 of the 45 runs, 5 of the 42 first attempts; fixed in `d84695c`.)
   - `docs/handover/accounts-inventory.md`: rows for Firebase (`cousj-nonprod`, 01 §10.3) and the Azure Blob
     backups (01 AR-3, §13.1).
4. `7f7b222` docs(docs): dated correction lines in nine step records
   - Appended lines only: the pre-rebase to PR SHA maps of #83 and #89, B05b part 4 (with its "pending" line), B10,
     B12 and B13a (their red-commit fields); B11b's F2 checklist that was never written, and its "to come" line;
     B11c's stale pass-log lines; B13a's `svc` line; B09's leftover cross-check line.
5. The last commit of this lane: the ADR index row for 0002 (B16, not "TODO(docs): step"); the demo-script header's
   wrong "scratch folder" line, corrected with a dated note (the script stays "Not reviewed, not accepted");
   `CHANGELOG.md`; `docs/AI-USAGE.md`; this record.

### B04c's red SHA (no record file to append to)

B04c has no record file on `main`: it predates S0-163, so its record is the #47 body, which cannot be edited. This
section stands in for the dated line, as `crosscheck-2026-11-12.md` does for B04d.

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ #47 names its red test commit as `35a1880`
"test(mobile): add failing tests for the native check". That SHA is from before the branch was rebased on `main`.
The same patch in the pull request as merged is `affc049`, and the squash commit on `main` is `099c9dd`:

```text
$ git patch-id --stable < <(git show 35a1880)
77e6b004888aeae729f9a85e632bd93ddc8b1a59 35a18809d11bfcaf9ee4a5fd62083d965a621bde
$ git patch-id --stable < <(git show affc049)
77e6b004888aeae729f9a85e632bd93ddc8b1a59 affc049bc71d502b794718f81b04573fcbf942b5
```

## Checks (real outputs)

The decisions log, after the clean-up: no row dated earlier than the row above it, and no duplicate row (a short
`node -e` script over every dated row, comparing each date with the one above and each row's text with all others):

```text
checked
```

(The script prints "out of order l.N" or "dup l.N of l.M" for each problem; it printed none.)

`pnpm format:check`, `pnpm docs:check`, `pnpm lint`, `pnpm env:check` and `pnpm i18n:check` on this branch, with
every change of this lane in the working tree (run Mon 16 Nov 2026, before the last commit):

```text
$ prettier --check .
Checking formatting...
All matched files use Prettier code style!
$ node tools/docs/check.ts
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
$ eslint . --max-warnings 0
lint exit 0
$ node tools/checks/env-check.ts
env:check: OK (5 example files, 128 names, no values)
$ node tools/checks/i18n.ts
i18n: OK (46 keys, 60 source files)
```

The stubs count is 400, two more than the audit's 398: the two `TODO(docs)` cells of the new Firebase and Azure
Blob rows in the accounts inventory (which account, and the transfer path, are the student's to give).

## Round 1, /code-review high

Seven findings, each proven before the fix. The lane changes docs only, so the red and green proof is one
read-only `node` check script (kept outside the repo, not committed; it reads the files named below and prints `OK`
or `FAIL` per finding). Ten other claims of the review were refuted by its own checks (the SHA maps, the log
clean-up, the "from Bnn" marks, TD 13's job times, the CLAUDE.md copy in 09 §8, the section citations, the `svc`
line, the record corrections, `docs:check` and prettier, and the labeler paths); nothing changes for them.

1. **`docs/steps-status.yaml` l.155 (medium): B13b is merged (#97) but left `in-progress`.** Proof:
   `git log --oneline origin/main` shows `15523dd feat(push): B13b, the dispatch functions and the fake Expo server
(#97)`; B13c is its own step id, so only B13 waits for it. The CHANGELOG, 09 §3.1 and the decisions log said "six
   merged steps"; it is seven. Check: B13b's `status` is `done`, and no file says "six merged steps". Fix:
   `9a22ebd` (B13b `done`, `docs/steps.md` regenerated with `pnpm docs:gen`, "seven" in the three files).
2. **`CLAUDE.md` l.56 (low): the pass-4 status rule has no exception for a step built in parts.** Proof: B05b parts
   1, 3 and 4 (#78, #81, #85) and B18 part 1 (#77) are merged, and both steps are rightly `in-progress`. Check: CLAUDE.md
   step 8, its copy in 09 §8 and the 09 §3.1 row each name "built in parts" and "last part", and the 09 §8 copy of
   step 8 stays identical to CLAUDE.md. Fix: `9a22ebd` ("a step built in parts under one step id stays
   `in-progress` until its last part", in all three places).
3. **`docs/decisions-log.md` l.218 (low): the "Yes, accept all" row confirms the text button, which the student
   replaced.** Proof: the next B05b row of Thu 12 Nov 2026 records the student's "Soft pill", `AppButton`
   `secondary`, "not the `text` variant"; `apps/mobile/src/ui/ActionBar.tsx:50` has `variant="secondary"`. Check: the
   row does not list "(the text button" as confirmed, and says the student replaced it. Fix: `d84695c`.
4. **`docs/design/BUILD-STEPS.md` l.279 (low): the confirmed B09 line still says the JWT helper comes with B10.**
   Proof: 09 §4.4 (amended in this lane) says no JWT helper is written and `tests/integration/helpers/jwt.ts` is
   withdrawn. Check: the B09 line on the helper says it is withdrawn. Fix: `d84695c` (a dated withdrawal note; the
   decisions-log row on the helper now names the BUILD-STEPS B09 line too).
5. **`docs/td/13-quality-and-testing.md` l.23 (low): "5 of the 45 runs" is out of 42 first attempts; 8 of the 45
   took over 600 s.** Proof (`gh run list --workflow pr-checks.yml --limit 200 --json
databaseId,createdAt,updatedAt,attempt`, runs created Tue 10 to Fri 13 Nov 2026, Beirut time):

   ```text
   runs Tue 10 to Fri 13 Nov (Beirut): 45 attempt 2: 3
   over 600 s: 8 first attempts over 600 s: 5
   42857296837 attempt 2 895 s
   42902233495 attempt 1 613 s
   43127033734 attempt 1 656 s
   43263209345 attempt 1 604 s
   43327621303 attempt 1 630 s
   43348588879 attempt 1 623 s
   43371358559 attempt 2 6426 s
   43382455073 attempt 2 892 s
   ```

   Check: TD 13 says "8 of the 45", not "5 of the 45". Fix: `d84695c` (8 of the 45; the three re-runs with their
   times; the five first attempts as 5 of the 42).

6. **`docs/design/BUILD-STEPS.md` l.241 (low): the ripple and hidden-node helper line misses three copies.** Proof:
   `grep -n "hiddenFromAccessibility\|no-hide-descendants\|rippleColor" apps/mobile/src/ui/*.tsx` shows
   `Avatar.tsx:40-41` with the props spelled out and `AppIcon.tsx:50-51`, `CountBadge.tsx:66-67` with them behind a
   flag; only `Card.tsx` and `ListRow.tsx` import `./state`. Check: every `src/ui` component that has `rippleColor`
   or `no-hide-descendants` and does not import `./state` is named in the line. Fix: `d84695c`.
7. **`docs/design/BUILD-STEPS.md` l.748 (low): the new delegated owners have no decisions-log row.** Proof:
   `grep -n 'expo-animation\|C14\|trustPolicy\|psql launcher\|rls-gen --docs' docs/decisions-log.md` found none of
   them; CLAUDE.md, Logging: decisions go in the log, never silently. Check: a Mon 16 Nov 2026 "Decided by Claude
   (delegated)" row names C14, `expo-animation` and B27, trustPolicy, the psql launcher, `rls-gen --docs`, 08 §5.3,
   `settings.*.help`, the ripple helper and UD-READY item 3. Fix: `d84695c` (one row, after the other Mon 16 Nov
   2026 rows, "For the student to confirm").

The same script also checks that the decisions log stays in date order with no duplicate row.

Red, on `92e8152` (before the fixes):

```text
FAIL F1a: steps-status.yaml B13b status is in-progress
FAIL F1b: files that still say "six merged steps": CHANGELOG.md, docs/design/09-engineering-workflow.md, docs/decisions-log.md
FAIL F2: CLAUDE.md step 8 names the multi-part exception
FAIL F2: 09 §8 copy names the multi-part exception
FAIL F2: 09 §3.1 row names the multi-part exception
OK   F2c: 09 §8 copy of step 8 is identical to CLAUDE.md
FAIL F3: the "Yes, accept all" row does not list the text button as confirmed
FAIL F4: the B09 line on the JWT helper says it is withdrawn
FAIL F5: TD 13 says 8 of the 45 runs, not 5 of the 45
FAIL F6: copies not named in the carried line: AppIcon.tsx, Avatar.tsx, CountBadge.tsx
FAIL F7: delegated choices with no Mon 16 Nov 2026 row: C14, expo-animation, B27, trustPolicy, psql launcher, rls-gen --docs, 08 §5.3, settings.*.help, ripple, UD-READY item 3
OK   log: decisions log order and duplicates: none
```

The F3 check changed after it was written. Its first form failed on any "the text button" in the row, so it also
failed on the fix's own words ("the student replaced the text button"). It now checks the real claim: the text button
is not in the confirmed list, and the row says the student replaced it. The new form, run on the tree before and
after `d84695c` (`git stash`, then `git stash pop`):

```text
FAIL F3: the "Yes, accept all" row does not list the text button as confirmed, and says the student replaced it
OK   F3: the "Yes, accept all" row does not list the text button as confirmed, and says the student replaced it
```

The decisions log's text column was kept under its widest row, so prettier did not pad the whole table again (a
first wording of the F3 fix did, and was shortened before the commit).

Green, on `d84695c`:

```text
OK   F1a: steps-status.yaml B13b status is done
OK   F1b: files that still say "six merged steps": none
OK   F2: CLAUDE.md step 8 names the multi-part exception
OK   F2: 09 §8 copy names the multi-part exception
OK   F2: 09 §3.1 row names the multi-part exception
OK   F2c: 09 §8 copy of step 8 is identical to CLAUDE.md
OK   F3: the "Yes, accept all" row does not list the text button as confirmed, and says the student replaced it
OK   F4: the B09 line on the JWT helper says it is withdrawn
OK   F5: TD 13 says 8 of the 45 runs, not 5 of the 45
OK   F6: copies not named in the carried line: none
OK   F7: delegated choices with no Mon 16 Nov 2026 row: none
OK   log: decisions log order and duplicates: none
```

The other checks on `d84695c`:

```text
$ prettier --check .
Checking formatting...
All matched files use Prettier code style!
$ node tools/docs/check.ts
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
env:check: OK (5 example files, 128 names, no values)
i18n: OK (46 keys, 60 source files)
$ eslint . --max-warnings 0
lint exit 0
```

## Round 2, independent review

The independent Claude reviewer ran on the diff after round 1's fixes (`a513db0`). Four findings, each proven
before the fix. As in round 1, the red and green proof is one read-only `node` check script, kept outside the repo
and not committed. Seven other claims were refuted by the reviewer's own checks (B13b `done` and the count of
seven, the 09 §8 copy of step 8, the 17 BUILD-STEPS lines, the facts of the delegated-owner row, the TD 13
re-count, the accounts-inventory sources, prettier); nothing changes for them.

1. **`docs/design/BUILD-STEPS.md` l.612 (medium): the B45 line says 11 `settings.*.help` keys have no string; the
   count is 92.** Proof: `grep -rhoE "settings\.[a-z_.]+\.help" supabase/migrations | sort -u | wc -l` gives 11 (the keys
   written out in B03b and B13a). `supabase/migrations/20261113100000_b11b_private_helpers.sql` l.395-397 builds
   `description_key` as `'settings.' || r.key || '.help'` for each row of its VALUES list (l.399-480), and that list
   has 81 rows, from `features.vehicles` to `notify.max_attempts`. No key is in both sets, so 92 keys in all;
   `grep -c help packages/i18n/en.json` gives 0, and no later migration sets `description_key`. A search for the key
   text misses the 81, so B45 would get about an eighth of the work. Check: the script reads every migration, counts
   the written-out keys and the keys built from a VALUES list (92), and checks that the B45 carried line and the
   delegated-owner row in the decisions log name that number and not 11, and that this record's "What changed"
   item 3 carries the correction. Fix: `bd87d28` (the B45 line names the 92 keys, where the 81 come from and why a
   search misses them, with a dated correction; the log row says 92); item 3 above gains a Round 2 note in this
   record's commit.
2. **`docs/design/08-security-privacy.md` l.437 and l.439 (low): the two B09 amendments of §5.5 still say "to be
   confirmed by the student".** Proof: `grep -rn "to be confirmed by the student" docs/design/0[1-9]*.md` finds 08
   l.437 and l.439 with no confirmation. The decisions log records both as confirmed: l.147, "The creation-hook
   exception, accepted by the student on Thu 12 Nov 2026" (l.437), and l.218, "Yes, accept all", which names "B6 and
   B7 again in the token hook" (l.439). Design 08 ranks above the log, so it contradicted it. Check: no line of
   `docs/design/0[1-9]*.md` that says "to be confirmed by the student" is left without a dated "confirmed by the
   student" note or a later settlement on the same line. Fix: `bd87d28` (l.437 gains "confirmed by the student, Thu
   12 Nov 2026, decisions log"; l.439 "confirmed by the student, Mon 16 Nov 2026, decisions log"; their words kept,
   as on the BUILD-STEPS lines).
3. **`docs/decisions-log.md` l.218 (low): round 1's F3 fix points to "next row" for the text button, the wrong
   row.** Proof: `grep -n "next row" docs/decisions-log.md` matches only l.218; l.219 is "The same answer,
   continued" (B13a, B13b, the 17 BUILD-STEPS lines) and says nothing of the text button. The student's
   replacement is l.151, the B05b row of Thu 12 Nov 2026 with "Soft pill". Check: the "Yes, accept all" row does not
   say "next row" and names the "Soft pill". Fix: `bd87d28` ("the "Soft pill" replaced the text button"). The text
   column was kept under its widest row, so prettier re-padded only the two changed rows.
4. **`CLAUDE.md` l.58 (nit): round 1's F2 fix left a line of 190 characters in step 8, and its 09 §8 copy at
   l.1325.** Proof: `awk 'length>120{print FNR": "length}' CLAUDE.md` reports `58: 190`; no other line of steps 1 to
   10 is over 120; in 09, `awk 'NR>=1271 && length>120 && /Finish the step record/'` reports `1325 190`. Prettier
   does not re-wrap prose, so no check catches it. Check: no line of the step loop is over 120 characters in
   CLAUDE.md or in the 09 §8 copy, and the copy of step 8 stays identical to CLAUDE.md. Fix: `bd87d28` (step 8
   re-wrapped at 120, the same words, in both files).

The F2 check changed after it was written. Its first form failed on every "to be confirmed by the student" line with
no dated confirmation, so it also flagged two 07 lines that are settled later on the same line: 07 l.683 (the text
button, replaced by `*Amended Thu 12 Nov 2026 (student):*`, the "Soft pill") and 07 l.1531 (OQ-UI-3, `*Settled
Thu 8 Oct 2026 (S0-56, the student):*`). Those are not open, and the finding does not name them. The check now also
accepts a `*Settled` or an `(student):*` amendment on the same line. First form, on `a513db0`:

```text
FAIL F2: design lines still "to be confirmed" with no confirmation note: 07-ui-design-system.md:683, 07-ui-design-system.md:1531, 08-security-privacy.md:437, 08-security-privacy.md:439
```

Red, on `a513db0` (before the fixes), with the narrowed F2 check:

```text
FAIL F1a: the B45 carried line names all 92 stored help keys
FAIL F1b: the delegated-owner row names 92 help strings
FAIL F1c: the record's "What changed" corrects the count of 11
FAIL F2: design lines still "to be confirmed" with no confirmation note: 08-security-privacy.md:437, 08-security-privacy.md:439
FAIL F3: the "Yes, accept all" row names the "Soft pill" row, not "next row"
FAIL F4a: CLAUDE.md step loop lines over 120: 1
FAIL F4b: 09 §8 copy step loop lines over 120: 1
OK   F4c: 09 §8 copy of step 8 is identical to CLAUDE.md
```

Green, on `bd87d28` with this record's change in the working tree (F1c reads this record):

```text
OK   F1a: the B45 carried line names all 92 stored help keys
OK   F1b: the delegated-owner row names 92 help strings
OK   F1c: the record's "What changed" corrects the count of 11
OK   F2: design lines still "to be confirmed" with no confirmation note: none
OK   F3: the "Yes, accept all" row names the "Soft pill" row, not "next row"
OK   F4a: CLAUDE.md step loop lines over 120: 0
OK   F4b: 09 §8 copy step loop lines over 120: 0
OK   F4c: 09 §8 copy of step 8 is identical to CLAUDE.md
```

The other checks, on the same tree:

```text
$ prettier --check .
Checking formatting...
All matched files use Prettier code style!
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 400 TODO(docs) stubs)
$ eslint . --max-warnings 0
lint exit 0
env:check: OK (5 example files, 128 names, no values)
i18n: OK (46 keys, 60 source files)
```

No second round is required by these fixes: they change docs and this record only, and no changed file is a
`security-critical` path of `.github/labeler.yml`.

## Pass log

- [x] Pass 1 build: N/A for tests (docs only); the changes above
- [x] Pass 2 review: `/code-review high` (seven findings) and the independent reviewer (four findings, "Round 2,
      independent review" above), all fixed. No second round is required by the fixes: they change docs only, and
      no changed file is a `security-critical` path
- [x] Pass 3 verify: rebased on `main` (`357c260`, #98), `pnpm verify` green on `fce5756` (above);
      `pnpm security:all` does not exist until B50
- [x] Pass 4 document and evidence: CHANGELOG, AI-USAGE, this record

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

Only the items that apply to a docs lane are filled; the others are N/A (no code, no screen, no schema).

- [ ] A1 Step issue carries the step card: not opened yet
- [x] A2 Only files this step needs: the docs and records the audit names
- [x] A3 No new dependency
- [x] A4 Design followed; each change is a dated amendment or a dated line
- B1–B6 N/A: no code
- [x] C1 `pnpm verify` green on the verified commit `fce5756` (Tests first, above)
- C2, C3, D1–D5, X1–X4 N/A: no code, no screen, no test changed
- F1 N/A: `pnpm security:all` does not exist until B50. F2: no code, policy or secret is touched. F3 N/A: no step
  row of 08 §23. F4 N/A: no changed file matches a `security-critical` glob of `.github/labeler.yml` (checked
  with minimatch against its 39 globs), and the card is not security-critical
- [x] G1 Docs per 09 §3.6; `docs/steps.md` regenerated
- [x] G2 `docs/steps.md` (from `docs/steps-status.yaml`); CHANGELOG
- G3 N/A: no string added
- H1 N/A: no UI
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

- The decisions-log rows of Mon 16 Nov 2026 list what "Yes, accept all" confirms; check that no row the student
  must still decide is listed as confirmed.
- TD 13's table gives 653 s for run 43127033734 (from its jobs), and its paragraph gives 656 s (the run's creation
  to last update, as the audit measured it). Both are kept, with what each measures.
