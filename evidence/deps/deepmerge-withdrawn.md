# Dependency security pass: deepmerge-withdrawn

<!--
Made from evidence/steps/TEMPLATE.md, kept short (the student's Q56: half a page of prose; real outputs are
never cut). A security pass taken at once in its own deps/… branch, like osv-december (CLAUDE.md, "Commits and
pull requests"): the last advisory exception expires on Thu 3 Dec 2026. Every output here is pasted from a
real run.
-->

## Step

Step: B02b · Scanners (the footer of every commit is `Step: B02b`, as in #98)
Issue: none (this pass is named by its record, as osv-december was)
Design: 08 §18.1, §18.4; ADR 0005
Lanes on the pull request: none. No native code, lockfile or app file changes, so D3 does not apply; no `e2e`
(C2 relies on the nightly).

## Goal and scope

GitHub withdrew GHSA-gcqx-w48m-w2h4 (deepmerge >= 4.2.0, <= 4.3.1) on Mon 16 Nov 2026. Its exception in
`osv-scanner.toml` and pnpm's `audit.ignore` hides nothing now and would block every pull request once it
expires on Thu 3 Dec 2026. So the exception is removed instead of renewed (manual task A9 closed: no renewal).
The student approved the two assertion changes this needs (Questions tab Q13, Thu 26 Nov 2026). Left out:
nothing else changes in the lockfile or the scanners.

The withdrawal, read on Thu 26 Nov 2026 from the public APIs (no token):

```text
$ curl -s https://api.github.com/advisories/GHSA-gcqx-w48m-w2h4   (fields picked)
{ "ghsa": "GHSA-gcqx-w48m-w2h4", "withdrawn_at": "2026-11-16T18:55:38Z", "severity": "low",
  "summary": "Withdrawn Advisory: deepmerge mergeObject() allows prototype poisoning of returned objects" }
$ curl -s https://api.osv.dev/v1/vulns/GHSA-gcqx-w48m-w2h4        (fields picked)
{ "id": "GHSA-gcqx-w48m-w2h4", "withdrawn": "2026-11-16T18:55:38Z", "modified": "2026-11-16T19:15:06.547209697Z" }
```

## Tests first (pass 1)

Red test commit: af93980 (the branch sits on `origin/main` 603f3e9, so no rebase moved it)

`fixed-advisories.test.ts` gains a "withdrawn advisories keep no exception" block. In the same commit,
`advisory-exceptions.test.ts` accepts an empty list (Q13): every table, if any, is `[[IgnoredVulns]]` (was:
the tables are exactly `{[[IgnoredVulns]]}`), and `osv.length > 0` is dropped, while "the two lists are equal"
stays. A new assertion replaces the dropped guard: the reader must find one entry per table, so an empty list
cannot come from a parse that found nothing.

```text
 ❯ tools/checks/fixed-advisories.test.ts (7 tests | 1 failed)
   ❯ withdrawn advisories keep no exception (08 §18.4) (1)
     × GHSA-gcqx-w48m-w2h4: no exception is kept for it
AssertionError: expected [ 'GHSA-gcqx-w48m-w2h4' ] to not include 'GHSA-gcqx-w48m-w2h4'
 ❯ tools/checks/fixed-advisories.test.ts:88:26
 Test Files  1 failed | 1 passed (2)
      Tests  1 failed | 10 passed (11)
```

Planted failure for the new length assertion (a comment that writes the table name with its brackets, run
on the fix commit, then removed):

```text
     × holds only [[IgnoredVulns]] tables, if any: a package-wide ignore would have no expiry (review round 1)
AssertionError: expected [ { id: '', ignoreUntil: '', …(1) } ] to have a length of +0 but got 1
      Tests  3 failed | 1 passed (4)
```

The scanners after the fix (both lists empty):

```text
$ node tools/ci/osv.ts
Loaded filter from: C:\dev\cousj-wt\osv-scanner.toml
No issues found
osv: OK (no known vulnerability in pnpm-lock.yaml)
$ pnpm audit --audit-level high
No known vulnerabilities found
```

Verified commit: 973b8e0. `pnpm verify` did not finish in one local run: five runs each stopped on a fault of
the PC's setup, none on this change (stale local audit-chain rows before a `db:reset`; the Semgrep container
blocked on Docker's Windows file share, twice; Vitest workers timing out under load; Deno missing in the new
worktree). The student's decision in the chat, Thu 26 Nov 2026: when the local failure is the setup and not the
code, `ci-ok` on GitHub stands in, so the PR is opened and `ci-ok` on its head is the merge gate. What passed
locally on 973b8e0, in the fourth run (one package at a time), every step up to `functions:test`:

```text
native-guard: OK   no-skipped-tests: OK (160 test files)   migrations-immutable, gitleaks-branch: passed
semgrep: OK (6 findings, none blocking)
osv: OK (no known vulnerability in pnpm-lock.yaml)        pnpm audit: No known vulnerabilities found
licences: OK (868 packages)   sql-conventions: OK (9 migrations)   stack-parity: OK   rpc-coverage: OK
packages: 7 + 465 + 5 + 11 + 71 tests passed   apps/mobile: 336 passed (35 suites)   tools: 1268 passed (55 files)
mobile:bundle: exported   console build: check-dist OK   rls:gen --check: OK (32 generated files)
supabase test db: Result: PASS   config-check, matrix-coverage, inventory-check: OK   db:types: OK
```

Not run locally (left to `ci-ok`): `functions:test`, `int:test`, `erd --check`, the canary, `db:lint`,
`db:advisors`, `idp:test`. None reads the files this change touches.

## Pass log

- [x] Pass 1 build: tests red, then green
- [x] Pass 2 review, round 1: `/code-review high` and the independent Claude reviewer
- [x] Pass 2 review, round 2 (security-critical: `osv-scanner.toml`, `pnpm-workspace.yaml`, `tools/checks/**`)
- [x] Pass 2 `/security-review` with the independent cross-check
- [x] Pass 3 verify: partly local (above), the rest by `ci-ok` on the PR, on the student's decision
- [x] Pass 4 docs and evidence

Review record (two rounds, then a targeted check of the round-2 fix; CLAUDE.md allows no third round):

- **Round 1** (`/code-review high` and the independent Claude reviewer, both before any fix):
  1. Important, found by both: with the list empty, an inline key (`IgnoredVulns = [...]` or
     `PackageOverrides = [...]`) hid an advisory from every check. The reviewer proved osv-scanner 2.6.0
     honours both forms on a scratch lodash 4.17.15 lockfile ("Filtered 1 vulnerability from output";
     "Package npm/lodash/4.17.15 has been filtered out"). A plant on the branch left both test files green
     (11 passed). Fixed test-first: 9f54199 (red, 7 tests: `osvConfigProblems is not a function`, and a
     comment naming the table read as an entry), then c844197.
  2. Pre-existing: `osvExceptions` split on the table name anywhere, comments included. Fixed in c844197
     (split on header lines only; the test in 9f54199).
  3. Nit: this record did not exist yet. Written in pass 4.
- **Round 2** (a fresh reviewer and `/security-review`, each finding cross-checked by an agent told to
  refute it): one important finding, found by both and confirmed by both cross-checks. A multi-line `reason`
  (`"""` or `'''`) could hold decoy `ignoreUntil` and `reason` lines: `osvConfigProblems` returned [] and
  `osvExceptions` read the decoy expiry (2026-11-01, or 2026-12-03), while osv-scanner read the real key
  (2099-01-01) or none ("filtered out because: Development only…", no expiry). It predates the branch, but
  round 1's function claimed to close it. Fixed test-first: 10c3f52 (red: `expected [] to not deeply equal
[]`, 2 tests), then a3c2ac6 (only the exact one-line forms, each key once). The three bypass files of the
  round now give 3, 2 and 2 problems.
- **Targeted check of a3c2ac6** (not a round: the fix's own check, by one agent told to break it): one
  important finding. With /m, JavaScript's `^` and `$` also end a line at U+2028 and U+2029, which TOML keeps
  as plain text, so a decoy `id` or `ignoreUntil` after one, in a comment or a `reason`, was read by
  `osvExceptions` alone, while osv-scanner filtered the advisory with no expiry (plants P1 to P4). Fixed
  test-first: a7377cd (red: 3 tests, among them `expected [ { id: 'GHSA-2222-3333-4444', …(2) } ]`), then
  973b8e0: one line splitter for both readers (at the newline only), whole-line regexes, and no control
  character, U+2028 or U+2029.
- **Check of 973b8e0** (the same agent): no bypass in 40 new plants (NEL, a mid-file BOM, vertical tab, form
  feed, Unicode spaces, header variants, a capital `IgnoreUntil`, which osv-scanner honours and the check
  refuses); no false positive (é, §, « », Arabic, CJK, an emoji, a tab in the reason, CRLF, a leading BOM); the
  three test files pass (28 tests). Left as follow-ups for B01c, the upkeep card (Q55), both failing closed
  (osv-scanner refuses the file and exits 130, so `osv.ts` goes red): a Unicode space before a comment passes
  `osvConfigProblems`, because `trim()` strips it and TOML does not; `ignoreUntil = 2026-02-30` is not checked
  as a real date. Also proposed there: `osvVerdict` could name "Ignored invalid config file" rather than only
  the exit code.
- `/security-review` notes, no finding: the withdrawal is true (GitHub and osv.dev, withdrawn 18:55:38 UTC;
  osv.dev's query for deepmerge 4.3.1 returns `{}`). If the advisory came back, osv-scanner (any severity)
  would fail `static` and `pnpm verify`; `pnpm audit --audit-level high` never blocked a low advisory, so
  the `audit.ignore` entry never mattered to that gate. Only the root `osv-scanner.toml` applies (`osv.ts`
  passes no `--config`).

## Definition of Done (09 §3.2)

- [x] A1 N/A: no issue, as for osv-december (the record names the pass). A2 only the advisory files, their
      checks and the logs. A3 no new dependency. A4 08 §18.4 followed; the Q13 answer is in the decisions log
- [x] B1 unit tests (`advisories.test.ts`, `advisory-exceptions.test.ts`, `fixed-advisories.test.ts`). B2 to B6
      N/A: no database, RPC, flow or golden data
- [x] C1 `pnpm verify` partly green locally (above); `ci-ok` on the PR head is the gate, on the student's decision. C2 the nightly on `main`. C3 no test deleted or
      skipped; the two assertions of Q13 changed with the student's yes, and the checks around them are
      stronger
- [x] D1 to D5 N/A: no app, native, network or backend change
- [x] X1 to X4 N/A: no UI
- [x] F1 N/A: `security:all` exists from B50. F2 no table, function, write path, permission or personal data.
      F4 security-critical: two rounds, `/security-review` with its cross-check, and the checks of the fixes
- [x] G1 no generated doc changes. G2 CHANGELOG, decisions log, AI-USAGE, a dated line in osv-december; no
      `steps-status.yaml` change (B02b is done). G3 N/A
- [x] H1 N/A (no UI). H2 every output here is pasted from a real run
