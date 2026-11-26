# Dependency security pass: osv-december

<!--
Made from evidence/steps/TEMPLATE.md. Design 09 §2.4 names evidence/deps/<gate, lower case>.md for the
grouped dependency pass taken before a gate. This pass is not that one: it is a security pass, taken at once
in its own deps/… branch (CLAUDE.md, "Commits and pull requests"; ADR 0005's advisory review), because the
four advisory exceptions in osv-scanner.toml expire on Thu 3 Dec 2026. After that date osv-scanner refuses
every pull request and the nightly. So the record is named after that pass, osv-december, not after a gate.
Every output here is pasted from a real run.
-->

## Step

Step: B02b · Scanners (a dependency security pass; the footer of every commit is `Step: B02b`, as in #70)
Issue: none yet (the student opens one, or the PR names this record)
Design: 08 §18.1, §18.4; 09 §2.4, §4.14; ADR 0005
Lanes on the pull request: none can run yet. The pass is native-affecting (Expo 57.0.27 to 57.0.32 moves
native modules and the prebuild tools; see D3), so D3 asks for `ios-lane`, but the iOS simulator lane does
not exist yet (B06 planned), as in B08a. No `e2e`: C2 relies on the nightly, and no E2E smoke exists yet
(no `e2e-smoke` job in `.github/workflows`)

## Goal and scope

The four accepted exceptions in `osv-scanner.toml` (and pnpm's `audit.ignore`) expire on Thu 3 Dec 2026.
Dependabot alerts 10, 11, 12 and 14 are the same four advisories. For each one: fix it now if a fixed version
can be used without breaking Expo SDK 57's tools; if not, keep the entry and write a renewal for the student
to approve.

| Alert | Advisory            | Package and range                 | Outcome                                                                                       |
| ----- | ------------------- | --------------------------------- | --------------------------------------------------------------------------------------------- |
| 10    | GHSA-mrhx-c7xc-m3w5 | zod < 4.6.6 (high)                | Fixed: Expo 57.0.32's CLI (`@expo/cli` 57.0.33) no longer uses zod 3                          |
| 12    | GHSA-3g3m-2fjr-6pw4 | glob >= 9.0.0, <= 14.0.1 (medium) | Fixed: Expo 57.0.32 uses glob 14.0.4; an override moves `@expo/fingerprint`'s glob 13 too     |
| 14    | GHSA-g3hv-75wg-m249 | minimatch >= 7.0.0, < 11.0.1      | Fixed: an override moves every minimatch 10 to 11.0.5                                         |
| 11    | GHSA-gcqx-w48m-w2h4 | deepmerge >= 4.2.0, <= 4.3.1      | Not fixable: no fixed version exists. Entry kept; a renewal is proposed below for the student |

Left out on purpose:

- Expo 57.0.33 (published Thu 12 Nov 2026) is newer, but the 7-day release age (`minimumReleaseAge`) refuses
  it until Thu 19 Nov 2026. 57.0.32 (Thu 5 Nov 2026) is the newest one allowed, and it is enough.
- `@expo/fingerprint` 0.20.16 (Thu 12 Nov 2026, drops glob) and `@eslint/config-array` 0.23.6 (Fri 13 Nov
  2026, moves to minimatch 11) are too new for the release age too. The overrides do their job in the
  meantime.
- The `xcode>uuid` override (B04b) is now unused: Expo 57.0.32 moves to xcode 4.0.0, which has no uuid
  dependency. pnpm accepts the unused override. It stays (removing it changes the lockfile); since the
  independent review of round 1, its comment and ADR 0005 say it is unused. It goes in the next grouped
  pass, with a dated line in ADR 0005; see the notes for the reviewer.
- No minimumReleaseAgeExclude entry was needed: every new version is older than the 7-day limit.

## How each advisory was traced (pnpm why)

On `main` (15523dd), the lockfile held zod 3.25.76, glob 13.0.6, minimatch 10.2.6 and deepmerge 4.3.1.
On this branch, `pnpm why -r` gives:

```text
=== zod
zod@4.6.7
├── @cousj/console@1.0.0 (dependencies)
├── @cousj/mobile@1.0.0 (dependencies)
├─┬ eslint-plugin-react-hooks@7.1.1
│ └── cousj@0.0.0 (devDependencies)
└─┬ zod-validation-error@4.0.2
  └── eslint-plugin-react-hooks@7.1.1 [deduped]
Found 1 version of zod
=== glob
glob@7.2.3          (Jest 29: @jest/reporters, jest-config, jest-runtime, test-exclude)
glob@14.0.4         (@expo/cli 57.0.33, @expo/config 57.0.11, @expo/fingerprint 0.20.15 through the override)
=== minimatch
minimatch@3.1.5     (glob 7.2.3 and test-exclude 6.0.0, Jest 29's coverage)
minimatch@11.0.5    (eslint 10.13.0, @eslint/config-array 0.23.5, @typescript-eslint/typescript-estree, @expo/fingerprint 0.20.15)
=== deepmerge
deepmerge@3.3.0
└─┬ @callstack/react-theme-provider@3.0.9
  └─┬ react-native-paper@5.15.3
    └── @cousj/mobile@1.0.0 (dependencies)
deepmerge@4.3.1
└─┬ jest-config@29.7.0
  ├─┬ @jest/core@29.7.0
  │ ├── jest@29.7.0
  │ └── jest-cli@29.7.0
  ├─┬ create-jest@29.7.0
  │ └── jest-cli@29.7.0 [deduped]
  └── jest-cli@29.7.0 [deduped]
Found 2 versions of deepmerge
```

(The glob and minimatch trees are long; their direct users are written in brackets.) glob 7.2.3 is outside
GHSA-3g3m-2fjr-6pw4's range (>= 9.0.0), minimatch 3.1.5 is outside GHSA-g3hv-75wg-m249's (>= 7.0.0), and
deepmerge 3.3.0 is outside GHSA-gcqx-w48m-w2h4's (>= 4.2.0). The ranges are read from GitHub's advisory
database through the Dependabot alerts (read only):

```text
{"ghsa":"GHSA-mrhx-c7xc-m3w5","n":10,"pkg":"zod","sev":"high","vulns":[{"f":"4.6.6","p":"zod","r":"< 4.6.6"}]}
{"ghsa":"GHSA-gcqx-w48m-w2h4","n":11,"pkg":"deepmerge","sev":"low","vulns":[{"f":null,"p":"deepmerge","r":">= 4.2.0, <= 4.3.1"}]}
{"ghsa":"GHSA-3g3m-2fjr-6pw4","n":12,"pkg":"glob","sev":"medium","vulns":[{"f":"14.0.2","p":"glob","r":">= 9.0.0, <= 14.0.1"}]}
{"ghsa":"GHSA-g3hv-75wg-m249","n":14,"pkg":"minimatch","sev":"medium","vulns":[{"f":"11.0.1","p":"minimatch","r":">= 7.0.0, < 11.0.1"}]}
```

## What changed

- `apps/mobile/package.json`: `expo` ~57.0.32 and the Expo packages it brings to their 57.0 patches
  (`expo-build-properties`, `expo-constants`, `expo-dev-client`, `expo-linking`, `expo-router`,
  `expo-splash-screen`, `jest-expo`). They all stay on SDK 57.
- `pnpm-workspace.yaml`: two overrides, `'@expo/fingerprint>glob': 14.0.4` and `'minimatch@10': 11.0.5`,
  with their reason. The three ids leave `audit.ignore`.
- `osv-scanner.toml`: the zod, glob and minimatch entries are gone. The deepmerge entry is kept as it is.
- `pnpm-lock.yaml`: the new resolution. Only one package name is new, `@isaacs/nonrecursive-glob-match`
  1.1.0 (BlueOak-1.0.0, a dependency of minimatch 11.0.5, by minimatch's author); none is dropped.
- `tools/checks/fixed-advisories.test.ts`: the new check (commit `561e3ae`), then one change that reads the
  lockfile once instead of once per test (commit `b4aa4a7`). No assertion changed.
- `tools/checks/lib/advisories.ts` and its test (review round 1): one reader for `osv-scanner.toml`'s
  entries and pnpm's `audit.ignore`, used by `fixed-advisories.test.ts` and `advisory-exceptions.test.ts`.

Commits on `deps/osv-december` (before the rebase on main): `561e3ae` test(deps): the fixed zod, glob and
minimatch advisories stay fixed; `b4aa4a7` test(deps): the fixed-advisories check reads the lockfile once;
`6b23021` fix(deps): Expo 57.0.32 fixes the zod, glob and minimatch advisories; then this record and the logs.
Review round 1: `0ca57e2` test(deps), `619060c` refactor(deps), `9a0b94c` fix(deps), then its record section.

Why the overrides are safe: the left-behind users call only `glob()` (`@expo/fingerprint`'s
`ProjectWorkflow.js`), `new Minimatch(...)` and `minimatch()` (ESLint's own `lib/eslint/eslint-helpers.js`,
which also calls `.match(path, true)`, a partial match; `@eslint/config-array`; typescript-eslint's
`useProgramFromProjectService.js`; `@expo/fingerprint`'s `utils/Path.js`). glob 14.0.4 and minimatch 11.0.5
still export all three (ESLint's caller was added in review round 1, with the reviewer's run that compares
minimatch 10 and 11 on the repo's patterns):

```text
11.0.5 function function     (minimatch: typeof minimatch, typeof Minimatch)
14.0.4 function function     (glob: typeof glob, typeof globSync)
```

Every new version was published before the 7-day limit (npm's `time` field):

```text
expo@57.0.32 2026-11-05T09:33:34.724Z
@expo/cli@57.0.33 2026-11-05T09:34:03.899Z
glob@14.0.4 2026-11-06T03:47:55.681Z
minimatch@11.0.5 2026-11-05T23:30:59.365Z
@expo/fingerprint@0.20.15 2026-11-05T09:34:18.108Z
expo-router@57.0.30 2026-11-05T09:32:42.882Z
jest-expo@57.0.6 2026-10-12T14:25:09.011Z
expo-dev-client@57.0.21 2026-11-05T09:35:05.002Z
expo-constants@57.0.23 2026-11-05T09:37:13.929Z
expo-build-properties@57.0.23 2026-11-05T09:34:50.455Z
expo-linking@57.0.13 2026-10-14T16:32:00.305Z
expo-splash-screen@57.0.11 2026-11-05T09:31:41.138Z
@isaacs/nonrecursive-glob-match 1.1.0 2026-11-05T21:38:25.286Z
xcode 4.0.0 2026-10-20T09:34:44.560Z
```

The app's other Expo packages match Expo 57.0.32's own list (`expo/bundledNativeModules.json`): the only
differences are ranges that already hold the locked version (`expo-application` ~57.0.0 locks 57.0.3,
`expo-status-bar` ~57.0.0 locks 57.0.1, `@expo/vector-icons` ^15.1.1).

## Proposed renewal for the student (GHSA-gcqx-w48m-w2h4, deepmerge)

Not applied. The current entry stays until Thu 3 Dec 2026. deepmerge 4.3.1 is the newest release (no fixed
version exists), and Jest 30's `jest-config` still asks for `deepmerge ^4.3.1`, so a newer Jest does not help
either. Replacing deepmerge with another package by an override would change how Jest merges its config, which
is not a safe swap.

What changed since the last reason: Expo's config tooling no longer uses deepmerge (`@expo/config` 57.0.10
asked for `^4.3.1`; 57.0.11 has no deepmerge). Only Jest's config loader is left. Review round 1 already
corrected the current reason in `osv-scanner.toml` and the comment in `audit.ignore` to say so; the date was
not changed. The renewal below changes the date and adds the Jest 30 and deepmerge 3.3.0 facts.

Proposed entry, if the student approves:

```toml
[[IgnoredVulns]]
id = "GHSA-gcqx-w48m-w2h4"
ignoreUntil = 2026-12-16
reason = "deepmerge 4.3.1, low (prototype poisoning from a malicious source object), no fixed version: 4.3.1 is the newest release, and Jest 30 asks for it too. Only Jest's config loader (jest-config 29.7.0) uses it, to merge our own configuration objects on the development machine and in CI; never in the app's bundle, never untrusted input. The app's own deepmerge 3.3.0 (react-native-paper's theme) is outside the advisory's range."
```

The date: the task asked for a date at most 60 days away, but design 08 §18.4 (as amended by S0-157) says
every entry expires within 30 days, and `tools/checks/advisory-exceptions.test.ts` refuses a date more than
31 days away. The design wins, so the proposal is 30 days from today (Mon 16 Nov 2026). If the student approves
on a later day, the date moves to 30 days after that day. `audit.ignore` keeps the id, with the comment
round 1 corrected (`deepmerge, Jest's config only`).

## Tests first (pass 1)

Red test commit (the first commit of the pass, `test(deps)`), full SHA:
561e3ae5d6ebff89b77ad3082c1ce186ba28ea5d (pass 3's `git rebase origin/main` on Mon 16 Nov 2026 found the branch
up to date on `15523dd`, so the SHA did not change)

Red output of that commit (the fix stashed, so the tree was exactly 561e3ae; trimmed to the failing
assertions):

```text
 ❯ checks/fixed-advisories.test.ts (6 tests | 6 failed)
   ❯ the fixed advisories stay fixed (08 §18.4) (6)
     × GHSA-mrhx-c7xc-m3w5: no zod version in its range is locked
     × GHSA-mrhx-c7xc-m3w5: no exception is kept for it
     × GHSA-3g3m-2fjr-6pw4: no glob version in its range is locked
     × GHSA-3g3m-2fjr-6pw4: no exception is kept for it
     × GHSA-g3hv-75wg-m249: no minimatch version in its range is locked
     × GHSA-g3hv-75wg-m249: no exception is kept for it

 FAIL  ... > GHSA-mrhx-c7xc-m3w5: no zod version in its range is locked
AssertionError: expected [ '3.25.76' ] to deeply equal []
 FAIL  ... > GHSA-mrhx-c7xc-m3w5: no exception is kept for it
AssertionError: expected [ 'GHSA-mrhx-c7xc-m3w5', …(3) ] to not include 'GHSA-mrhx-c7xc-m3w5'
 FAIL  ... > GHSA-3g3m-2fjr-6pw4: no glob version in its range is locked
AssertionError: expected [ '13.0.6' ] to deeply equal []
 FAIL  ... > GHSA-3g3m-2fjr-6pw4: no exception is kept for it
AssertionError: expected [ 'GHSA-mrhx-c7xc-m3w5', …(3) ] to not include 'GHSA-3g3m-2fjr-6pw4'
 FAIL  ... > GHSA-g3hv-75wg-m249: no minimatch version in its range is locked
AssertionError: expected [ '10.2.6' ] to deeply equal []
 FAIL  ... > GHSA-g3hv-75wg-m249: no exception is kept for it
AssertionError: expected [ 'GHSA-mrhx-c7xc-m3w5', …(3) ] to not include 'GHSA-g3hv-75wg-m249'

 Test Files  1 failed (1)
      Tests  6 failed (6)
exit=1
```

Green output of the same check on the fix, with the exception check beside it:

```text
 ✓ checks/advisory-exceptions.test.ts (3 tests)
 ✓ checks/fixed-advisories.test.ts (6 tests)

 Test Files  2 passed (2)
      Tests  9 passed (9)
exit=0
```

Verified commit: 1d29a790470cb454cba3fe3b4c850ecf5ab64896 (on `15523dd`, the tip of `main`; a fresh local stack,
`pnpm dev:up` then `pnpm db:reset`, Mon 16 Nov 2026).

Green output of `pnpm verify` on the verified commit:

```text
$ pnpm lint && pnpm format:check && pnpm typecheck && ... && pnpm db:advisors && pnpm idp:test
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
env:check: OK (5 example files, 128 names, no values)
i18n: OK (46 keys, 60 source files)
cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
native-guard: OK (staging and production native files and merged release manifests; ios skipped: Expo generates it on macOS and Linux only)
no-skipped-tests: OK (158 test files)
licences: OK (868 packages, 574 shipped in the app or the console)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  71 passed (71)
apps/mobile test: Tests:       331 passed, 331 total
tools test:       Tests  987 passed (987)
Exported: ../../node_modules/.cache/mobile-export
rls:gen --check: OK (32 generated files up to date)
Files=48, Tests=3061, 17 wallclock secs
Result: PASS
inventory-check: OK (163 columns, each with its docs/data-inventory.yaml entry)
db:types: OK (packages/api-client/src/database.types.ts matches the database)
ok | 38 passed | 0 failed (3s)
      Tests  21 passed (21)
erd: OK (docs/generated/erd.md matches the database)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 29 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

Trimmed to the summary lines. The second `Result: FAIL` is the canary run, which must fail; `canary: OK`
follows it. `38 passed` is `pnpm functions:test` (Deno 2.1.4, installed with `node tools/ci/fetch-tool.ts deno`,
checksum verified), `21 passed` is `pnpm int:test`, `69 passed` is `pnpm idp:test`. Two earlier `pnpm verify` runs
on the same tree are not the green run and are recorded honestly: the first stopped at the tools suite on
`checks/i18n.test.ts` "checkRepo ... is clean", which timed out at 5 s under load (6.1 s; it passes alone); the
second was the same run with no Deno on this PC for `functions:test`. Neither touched this pass's files. The
i18n and fetch-tool timeouts go to clean-up part 2 (the flaky tests).

## Checks run on the fix (before pass 3)

`pnpm install --frozen-lockfile`:

```text
Scope: all 10 workspace projects
Already up to date
install exit=0
```

The OSV list (the data osv-scanner reads), asked through its public API about every package version in the
lockfile, on `main` and on this branch. osv-scanner itself is not installed on this Windows PC:
`tools/ci/versions.json` pins only its linux-x64 binary, and CI runs it in the `static` job and the nightly.
The script sends only public package names and versions to `api.osv.dev/v1/querybatch`.

```text
== main 15523dd
1036 package versions checked
GHSA-3g3m-2fjr-6pw4 glob@13.0.6
GHSA-g3hv-75wg-m249 minimatch@10.2.6
GHSA-gcqx-w48m-w2h4 deepmerge@4.3.1
GHSA-mrhx-c7xc-m3w5 zod@3.25.76
== worktree
1035 package versions checked
GHSA-gcqx-w48m-w2h4 deepmerge@4.3.1
```

`pnpm audit` (all levels), then `pnpm audit --audit-level high` as `pnpm verify` runs it:

```text
All found vulnerabilities were already reviewed and decided to be ignored
1 ignored: 1 low
exit=0
audit-level-high exit=0
```

The tools that use the changed packages:

```text
lint exit=0                 $ eslint . --max-warnings 0          (ESLint on minimatch 11.0.5)
format:check exit=0         All matched files use Prettier code style!
typecheck exit=0            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
docs:check exit=0           docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
env:check exit=0            env:check: OK (5 example files, 128 names, no values)
i18n:check exit=0           i18n: OK (46 keys, 60 source files)
licences exit=0             licences: OK (868 packages, 574 shipped in the app or the console)
cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
```

`pnpm test` (every workspace unit suite; the mobile one is Jest with coverage, on glob 7 and minimatch 3):

```text
packages/i18n test:       Tests  5 passed (5)
packages/push test:       Tests  11 passed (11)
packages/api-client test:       Tests  7 passed (7)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  71 passed (71)
apps/mobile test: Statements   : 99.67% ( 303/304 )
apps/mobile test: Branches     : 95.62% ( 306/320 )
apps/mobile test: Functions    : 100% ( 80/80 )
apps/mobile test: Lines        : 100% ( 280/280 )
apps/mobile test: Test Suites: 35 passed, 35 total
apps/mobile test: Tests:       331 passed, 331 total
tools test:  Test Files  52 passed (52)
tools test:       Tests  981 passed (981)
test exit=0
```

Expo's config, its bundle and its fingerprint tool (the user of both overrides):

```text
$ node tools/expo.ts staging config --type public
config exit=0
  name: 'CoUSJ Staging',
  slug: 'cousj',
  sdkVersion: '57.0.0',
    bundleIdentifier: 'app.cousj.staging',
    package: 'app.cousj.staging',
installed: expo 57.0.32, @expo/cli 57.0.33

$ pnpm mobile:bundle
bundle exit=0
› android bundles (1):
_expo/static/js/android/entry-07aff0306a7f316d38606c3505d9dcbb.hbc (3.4MB)
Exported: ../../node_modules/.cache/mobile-export

$ node node_modules/@expo/fingerprint/bin/cli.js fingerprint:generate .   (in apps/mobile)
hash 2ca348cdeff2f8fafb463ebabc9782454237e85d sources 63 dirs 56
exit=0
```

The native guard. Inside `pnpm test`, `tools/checks/native-guard.test.ts` passed, including "the app as it
stands (expo prebuild, staging and production) > generates clean native files". The standalone
`pnpm native-guard` did not finish on this PC. Its Gradle step (the merged release manifest) failed, because
no Java 17 toolchain is installed and Gradle could not download one (from the Gradle daemon log):

```text
FAILURE: Build failed with an exception.
Could not determine the dependencies of task ':gradle-plugin:settings-plugin:compileKotlin'.
> Cannot find a Java installation on your machine (Windows 11 10.0 amd64) matching: {languageVersion=17,
  vendor=any vendor, implementation=vendor-specific, nativeImageCapable=false}. Some toolchain resolvers
  had provisioning failures: foojay (Unable to download toolchain ...)
```

This comes from the PC, not from this change: `@react-native/gradle-plugin` is 0.86.3 on `main` and on this
branch, and it asks for `jvmToolchain(17)` in both. A second run tried the same download again, so its shell was
stopped. Its Gradle client and daemon (Java processes 30928 and 38820) were still running when this was
written; the student may stop them (`gradlew --stop`, or Task Manager). `pnpm verify` (pass 3) and CI run
the native guard again.

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: `/code-review high` on the diff, three findings fixed (see "Round 1,
      /code-review high" below), and the independent Claude reviewer's review (S0-162), two findings fixed
      (see "Round 1, independent review (Mon 16 Nov 2026)" below; it ran after round 2)
- [x] Pass 2 review, round 2 on the fixed diff: required, because the pass is security-critical
      (`osv-scanner.toml` and `pnpm-workspace.yaml` are `security-critical` paths of `.github/labeler.yml`).
      Done with the independent review: one finding, fixed (see "Round 2, independent review and
      /security-review" below)
- [x] Pass 2 `/security-review` with the independent cross-check: required (security-critical). Done in
      round 2, with the same one finding
- [x] Pass 3 verify: rebased on `main` (`15523dd`, no change), `pnpm verify` green on `1d29a79` (above);
      `pnpm security:all` does not exist until B50 (F1)
- [x] Pass 4 document and evidence: this record, the decisions log, the AI-usage log, the changelog
- Review record: "Round 1, /code-review high", "Round 1, independent review (Mon 16 Nov 2026)" and "Round 2,
  independent review and /security-review" below

## Round 1, /code-review high

Three findings, all low. Each was proven by a command before any change; the fix of finding 3 is test-first.
The review also tried eleven other claims and refuted them, each with a run (below the findings).

### Finding 1: the minimatch note and caller list leave out ESLint itself

The note on when the `'minimatch@10'` override can go named only `@expo/fingerprint` and typescript-eslint.
ESLint core also asks for minimatch 10 and calls `new Minimatch(...).match(path, true)`. The caller list in
"How each advisory was traced" and "Why the overrides are safe" left it out too. If the next pass followed the
note, ESLint would bring minimatch 10 back.

Proof (run in this worktree):

```text
$ node -e "...require('./node_modules/eslint/package.json')..."
eslint 10.13.0 minimatch ^10.2.5
installed minimatch for eslint: 11.0.5
$ grep -n "Minimatch\|\.match(.*true)" node_modules/eslint/lib/eslint/eslint-helpers.js
32:const Minimatch = minimatch.Minimatch;
210:	const matcher = new Minimatch(patternToUse, MINIMATCH_OPTIONS);
214:			return !found && matcher.match(entry.path, true);
290:		return new Minimatch(patternToUse, MINIMATCH_OPTIONS);
305:			if (!matchers.some(matcher => matcher.match(entry.path, true))) {
$ npm view eslint@latest version dependencies.minimatch
version = '10.15.0'
dependencies.minimatch = '^11.0.5'
$ npm view eslint time --json | grep '"10\.1[3-5]\.'
  "10.13.0": "2026-10-16T14:24:10.765Z",
  "10.14.0": "2026-10-30T14:12:27.179Z",
  "10.15.0": "2026-11-13T21:33:34.115Z"
$ npm view eslint@10.14.0 dependencies.minimatch
^10.2.6
```

The override itself is safe for ESLint: the reviewer compared minimatch 10.2.6 and 11.0.5 on the 80 patterns
of `eslint.config.js` and `@expo/fingerprint`'s default ignore paths, 1705 repo paths, partial match on and
off, and `flipNegate`: 545600 checks, 0 differences (the reviewer's run, not repeated here).

Red output: none. This is a sentence in this record, not code, so no test can show it. The check that guards
the result already exists: `fixed-advisories.test.ts` turns red if minimatch 10 comes back.

Fix: commit `9a0b94c`. ESLint 10.13.0 is in the minimatch 11 caller list, in "Why the overrides are safe"
(with its partial match), and in the note for the reviewer, with the ESLint 10.15.0 range and date.

### Finding 2: the deepmerge exception still names Expo's config

The `audit.ignore` comment (`pnpm-workspace.yaml`) and the `osv-scanner.toml` reason said Expo's config uses
deepmerge. After this pass it does not. The proposed renewal fixed the reason but kept the stale comment.

Proof (run in this worktree):

```text
$ node -e "...require('./node_modules/@expo/config/package.json')..."
@expo/config 57.0.11 deepmerge undefined
$ awk (every snapshot in pnpm-lock.yaml that depends on deepmerge)
  '@callstack/react-theme-provider@3.0.9(react@19.2.3)': ->       deepmerge: 3.3.0
  jest-config@29.7.0(@types/node@24.19.2)(supports-color@8.1.1): ->       deepmerge: 4.3.1
$ grep -n "Expo's config" pnpm-workspace.yaml osv-scanner.toml
pnpm-workspace.yaml:65:    - GHSA-gcqx-w48m-w2h4 # deepmerge, Expo's config and Jest only
osv-scanner.toml:11:reason = "deepmerge 4.3.1, low (...), no fixed version. Expo's config tooling and Jest's config merge only our own configuration objects, ..."
```

Red output: none. These are a comment and a reason, not behaviour, so no test can show them; the exception
check (`advisory-exceptions.test.ts`) still checks the id, the reason's length and the expiry.

Fix: commit `9a0b94c`. The comment is now `deepmerge, Jest's config only`, and the reason now starts "Only
Jest's config loader uses it (Expo's config dropped it in 57.0.11)". The id and the expiry (2026-12-03) did
not change, so this is not the renewal: that still waits for the student. The proposed renewal above now says
the comment was corrected.

### Finding 3: two checks parse the exception files with their own code

`fixed-advisories.test.ts` read the `osv-scanner.toml` ids and `audit.ignore` with its own regex and yaml
parse. `advisory-exceptions.test.ts` already did both (`osvEntries()` and `pnpmIgnore`). Duplication only,
not a bug: both ran green (9 passed, in "Tests first" above).

Fix, test first. Commit `0ca57e2` adds `tools/checks/lib/advisories.test.ts` for a shared reader. Red output
(the module does not exist yet):

```text
 FAIL  checks/lib/advisories.test.ts [ checks/lib/advisories.test.ts ]
Error: Cannot find module './advisories.ts' imported from C:/dev/cousj-wt-deps/tools/checks/lib/advisories.test.ts
 ❯ checks/lib/advisories.test.ts:2:1
      1| import { describe, expect, it } from 'vitest';
      2| import { auditIgnore, osvExceptions } from './advisories.ts';
       | ^

 Test Files  1 failed (1)
      Tests  no tests
exit=1
```

Commit `619060c` adds `tools/checks/lib/advisories.ts` (`osvExceptions()` and `auditIgnore()`), and both
checks use it. No assertion changed. One small difference: `fixed-advisories.test.ts` now reads ids only
inside `[[IgnoredVulns]]` tables, not anywhere in the file. An id outside such a table ignores nothing in
osv-scanner, and `advisory-exceptions.test.ts` refuses any other table, so no real exception is missed.

Green output (the three files):

```text
 ✓ checks/advisory-exceptions.test.ts (3 tests) 7ms
 ✓ checks/lib/advisories.test.ts (5 tests) 24ms
 ✓ checks/fixed-advisories.test.ts (6 tests) 8ms

 Test Files  3 passed (3)
      Tests  14 passed (14)
exit=0
```

A planted run shows the checks still go red after the change: an `[[IgnoredVulns]]` entry for
GHSA-mrhx-c7xc-m3w5 was added to `osv-scanner.toml`, the checks run, and the file restored with
`git checkout` (never committed):

```text
 ❯ checks/advisory-exceptions.test.ts (3 tests | 1 failed) 13ms
     × osv-scanner and pnpm audit ignore the same advisories 7ms
 ❯ checks/fixed-advisories.test.ts (6 tests | 1 failed) 13ms
     × GHSA-mrhx-c7xc-m3w5: no exception is kept for it 6ms
AssertionError: expected [ 'GHSA-gcqx-w48m-w2h4' ] to deeply equal [ 'GHSA-gcqx-w48m-w2h4', …(1) ]
AssertionError: expected [ 'GHSA-gcqx-w48m-w2h4', …(1) ] to not include 'GHSA-mrhx-c7xc-m3w5'
 Test Files  2 failed (2)
      Tests  2 failed | 7 passed (9)
exit=1
```

### Checks run after the three fixes (on `9a0b94c`)

```text
install exit=0              pnpm install --frozen-lockfile: Already up to date
lint exit=0
typecheck exit=0
format exit=0               All matched files use Prettier code style!
docs exit=0                 docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
```

`pnpm --filter @cousj/tools test` did not pass on this PC:

```text
 FAIL  checks/i18n.test.ts > checkRepo: the repository as it stands > is clean
Error: Test timed out in 5000ms.
 FAIL  checks/native-guard.test.ts > the app as it stands (expo prebuild, staging and production) > generates clean native files
Error: EPERM, Permission denied: \\?\C:\dev\cousj-wt-deps\node_modules\.cache\native-guard\staging
 Test Files  2 failed | 51 passed (53)
      Tests  2 failed | 984 passed (986)
```

Neither file is touched by this round. Run alone, `checks/i18n.test.ts` passes (`Tests  58 passed (58)`,
exit=0). The native guard could not delete its cache folder. The cause was not confirmed; the Gradle Java
processes 30928 and 38820 from the earlier native-guard run are still running and may hold it. They were not
stopped. The rest of the suite, without the native guard:

```text
$ npx vitest run --exclude "checks/native-guard.test.ts" --exclude "**/*.int.test.ts"
 Test Files  52 passed (52)
      Tests  949 passed (949)
exit=0
```

The whole suite (with coverage and the native guard) runs again in `pnpm verify` (pass 3).

### Refuted in round 1 (each with the reviewer's run)

- minimatch 11.0.5 changes matching for ESLint, `@eslint/config-array`, typescript-eslint or
  `@expo/fingerprint`: no, 0 differences in 545600 checks (finding 1).
- A caller needs `makeRe`, `matchOne`, `.set` or `.regexp`, which minimatch 11 changed: no caller uses them.
- glob 14 changes `@expo/fingerprint`'s `glob('**/.gitignore', ...)`: glob 13.0.6 and 14.0.4 give the same
  lists for `apps/mobile` and the repo root.
- `@expo/cli` 57.0.33 still bundles zod 3: no, its package.json has no zod.
- The `^id = ...$` regex misses ids on CRLF checkouts: no, `.gitattributes` sets `eol=lf`.
- `startsWith('glob@')` also matches `glob-parent`: no, the prefix includes `@`.
- The Expo packages were not moved as one set: they match Expo 57.0.32's `bundledNativeModules.json`, with
  the three exceptions this record names.
- Other lockfiles still hold the affected versions: only the root `pnpm-lock.yaml` is read by Dependabot and
  osv-scanner.
- More than one package name is added: no, only `@isaacs/nonrecursive-glob-match`.
- The branch is not on `main`: its merge-base is `origin/main` 15523dd.
- The fixed-advisories check is not wired in: it runs green with the exception check.

## Round 1, independent review (Mon 16 Nov 2026)

Round 1's second review by an independent Claude reviewer (09 §3.1, S0-146, S0-162). It ran after round 2,
because the earlier workflow ran `/code-review high` alone in round 1. So the reviewer saw the diff as it
stood after both rounds (on `8941343`). Two findings, both confirmed by a second, independent verifier that
tried to refute each one with its own runs. Each was proven by a command before any change.

### Finding 1 (medium): the record calls a native change "no native code" and puts it at T-min

The record said "Lanes on the pull request: none (no native code, no screen changes)", put section D at
tier T-min and marked D3 N/A. The Expo 57.0.27 to 57.0.32 set moves native modules that ship in the app and
the prebuild tools. Design 09 §3.2 D3 lists "build config" and native modules as native-affecting, which
means tier T-std with the iOS simulator lane on the pull request. And the standalone `pnpm native-guard`
did not finish here (no Java 17), so no complete local Android native build ran.

Proof (run in this worktree):

```text
$ git diff origin/main...HEAD -- pnpm-lock.yaml | grep -E "^-  '?(expo-modules-core|xcode|expo-dev-client|@expo/prebuild-config|expo-build-properties)@"
-  '@expo/prebuild-config@57.0.17':
-  expo-build-properties@57.0.22:
-  expo-dev-client@57.0.19:
-  expo-modules-core@57.0.21:
-  xcode@3.0.1:
(then the matching snapshot lines, trimmed here)
$ ... | grep -E "^\+  '?(expo-modules-core|xcode|expo-dev-client|@expo/prebuild-config|expo-build-properties)@"
+  '@expo/prebuild-config@57.0.20':
+  expo-build-properties@57.0.23:
+  expo-dev-client@57.0.21:
+  expo-modules-core@57.0.25:
+  xcode@4.0.0:
(then the matching snapshot lines, trimmed here)
$ ls node_modules/expo-modules-core | grep -E "^(ios|android)$"
android
ios
```

The verifier also found expo-modules-jsi 57.1.1 to 57.1.3, expo-dev-launcher 57.0.20 to 57.0.22,
expo-splash-screen 57.0.10 to 57.0.11, expo-constants 57.0.21 to 57.0.23, expo-glass-effect 57.0.4 to
57.0.5, `@expo/ui` 57.0.22 to 57.0.26, expo-router 57.0.25 to 57.0.30 and `@expo/config-plugins` 57.0.10 to
57.0.12, and native fixes in expo-modules-core's CHANGELOG for 57.0.22 to 57.0.25 (Android and iOS).
docs/design/09 line 662 (D3) names "build config" and "a new native module"; line 904 defines T-std.

One line of the verifier's cross-check does not hold here: it says an `ios-sim.yml` runs on a push to
`main`. No such workflow exists; `weekly.yml` names `ios-sim` only as a job still to come, and `docs/steps.md`
lists B06 (the iOS simulator build lane) as planned. It does not change the finding.

Test: none. The fix is a change to this record only (the lanes line and section D), with no code.

Fix: in this record's commit. The lanes line now says the pass is native-affecting and that `ios-lane`
cannot run, since the lane does not exist yet (B06 planned), as B08a recorded. `e2e` is not named: C2
relies on the nightly, and no E2E smoke job exists. Section D is at T-std; D3 lists the native modules and
the build config that moved, what ran (the prebuild file check inside `pnpm test`) and what is still open:
the standalone `pnpm native-guard` with its Gradle merge, which needs a JDK 17 this PC lacks
(`C:/Program Files/Java` and `C:/Program Files/Eclipse Adoptium` do not exist). It runs in pass 3 on a
machine with a JDK 17, and CI's `static` job runs it for `ci-ok`. D3 stays unticked until then.

### Finding 2 (low): the unused `xcode>uuid` override is still described as a fix in force

Expo 57.0.32 resolves xcode 4.0.0, which has no uuid dependency, so `'xcode>uuid': 11.1.1` matches nothing.
Three lines in files this diff touches said otherwise: the `pnpm-workspace.yaml` comment ("xcode 3 ... pins
uuid ^7"), ADR 0005 item 2 (the uuid override listed as a fix), and ADR 0005 and the workspace comment on
decode-uri-component ("pnpm then fails on the unused override and patch"), while this pass shows pnpm
installs with an unused override and no error. The round 2 ADR check only needs each override named, so it
stays green with a dead one.

Proof (run in this worktree):

```text
$ grep -n -A3 '^  xcode@4.0.0:' pnpm-lock.yaml
10834:  xcode@4.0.0:
10835-    dependencies:
10836-      simple-plist: 1.3.1
$ grep -n '^  uuid@' pnpm-lock.yaml
4978:  uuid@14.0.3:
10702:  uuid@14.0.3: {}
$ grep -n "xcode>uuid" pnpm-lock.yaml
8:  xcode>uuid: 11.1.1
```

`pnpm install --frozen-lockfile` exits 0 with the override still set (pasted under "Checks run after the
three fixes" above: "Already up to date").

Test: none. The fix corrects stale wording only; no code or config value changes. A test that every
override still matches a package in the lockfile would show the dead override, but making it green means
removing the override, which changes the lockfile and needs an install. That is left to the next grouped
pass, with the test (see the notes for the reviewer).

Fix: commit `4482754`. The `pnpm-workspace.yaml` comment and ADR 0005 item 2 say xcode 3 "pinned" uuid
^7, that the override is unused since Mon 16 Nov 2026 (xcode 4.0.0 has no uuid dependency, and pnpm
installs with an override that matches nothing, without an error) and that it goes in the next grouped
pass. The decode-uri-component lines say pnpm fails on the unused patch, not on an unused override alone.

### Checks run after the two fixes (on `4482754` and this record)

```text
$ pnpm --filter @cousj/tools exec vitest run checks/advisory-exceptions.test.ts checks/fixed-advisories.test.ts
 ✓ checks/fixed-advisories.test.ts (6 tests) 8ms
 Test Files  2 passed (2)
      Tests  10 passed (10)
tests exit=0
lint exit=0                 $ eslint . --max-warnings 0
typecheck exit=0            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
format exit=0               All matched files use Prettier code style!
docs exit=0                 docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
```

`format:check` and `docs:check` were run again once this section was finished, with the same results.

### Refuted in this review

None. Both candidate findings were confirmed.

## Round 2, independent review and /security-review

One finding, low. It was proven by a command before any change, and the fix is test-first. The review also
tried eleven other claims and refuted them, each with a run (below the finding).

### Finding 1: ADR 0005 does not list the two new overrides

ADR 0005, "Install rules, in `pnpm-workspace.yaml`", item 2, lists each advisory override with its reason.
CONTRIBUTING.md sends readers there for overrides. This pass added `'@expo/fingerprint>glob': 14.0.4` and
`'minimatch@10': 11.0.5` but did not touch the ADR. The decisions-log row exists, so the decision is not
silent; the gap is that the list readers are sent to no longer names every override.

Proof (the reviewer's runs, in this worktree):

```text
$ git -C C:/dev/cousj-wt-deps diff --stat origin/main...HEAD
(12 files; docs/adr/0005-mobile-dependencies.md is not one of them)
ADR 0005 lines 58-64, item 2: `xcode>uuid: 11.1.1` and `query-string>decode-uri-component: 0.5.1`,
each with its reason; nothing about glob or minimatch
CONTRIBUTING.md:92: force its fixed version with a pnpm override in `pnpm-workspace.yaml` (ADR 0005)
```

Precedent: #60 (`eddb531`) changed an override and updated item 2 in the same PR.

The new test found one more gap of the same kind: the `node-forge: 1.4.3` override (#60 and #70) was not in
item 2 either. Item 2 still said node-forge had no fixed version and was accepted until 2026-11-17, with
braces and sprintf-js, which #60 had removed. It is fixed in the same change.

Test (first, red): `tools/checks/advisory-exceptions.test.ts` gains "ADR 0005 names every override". It reads
the overrides of `pnpm-workspace.yaml` and checks that ADR 0005 holds each one as `` `selector: version` ``.
A new override, or one moved to another version, now needs its ADR line. Commit `4cf3077`.

Red output of `4cf3077` (`pnpm --filter @cousj/tools exec vitest run checks/advisory-exceptions.test.ts`,
trimmed to the failing assertion):

```text
   ❯ ADR 0005 names every override (1)
     × names each one as `selector: version`, so a new or moved override needs its ADR line
 FAIL  checks/advisory-exceptions.test.ts > ADR 0005 names every override > names each one as `selector: version`, so a new or moved override needs its ADR line
AssertionError: expected [ '`node-forge: 1.4.3`', …(2) ] to deeply equal []
- Expected
+ Received
- []
+ [
+   "`node-forge: 1.4.3`",
+   "`@expo/fingerprint>glob: 14.0.4`",
+   "`minimatch@10: 11.0.5`",
+ ]
 Test Files  1 failed (1)
      Tests  1 failed | 3 passed (4)
[ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL] Command failed with exit code 1: vitest run checks/advisory-exceptions.test.ts
```

Fix: commit `08ca84c`. Item 2 of ADR 0005 now names `node-forge: 1.4.3` (with #60 and #70),
`@expo/fingerprint>glob: 14.0.4` and `minimatch@10: 11.0.5` (with their users, the calls they make and when
each override can go), and says how accepted advisories are kept, which entries came first and how they went.
The `xcode>uuid` line is left as it is (see the notes for the reviewer).

Green output on `08ca84c`:

```text
$ pnpm --filter @cousj/tools exec vitest run checks/advisory-exceptions.test.ts
 ✓ checks/advisory-exceptions.test.ts (4 tests)
 Test Files  1 passed (1)
      Tests  4 passed (4)
```

### Checks run after the fix (on `08ca84c`)

```text
lint exit=0                 $ eslint . --max-warnings 0
typecheck exit=0            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
format exit=0               All matched files use Prettier code style!
docs exit=0                 docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
```

`pnpm --filter @cousj/tools test`, first run: one test failed, in a file this round does not touch.

```text
 FAIL  ci/fetch-tool.test.ts > checkVersions, values of the wrong type (B02c coverage) > installs the binary from a pinned .tar.gz
 Test Files  1 failed | 52 passed (53)
      Tests  1 failed | 986 passed (987)
```

Run alone, `ci/fetch-tool.test.ts` passed (`Tests  28 passed (28)`). The whole suite, run again:

```text
 Test Files  53 passed (53)
      Tests  987 passed (987)
tools=0
```

### Refuted in round 2 (each with the reviewer's run)

- Round 1's fixes are wrong or incomplete: no. Only `jest-config` 29.7.0 (deepmerge 4.3.1) and
  `@callstack/react-theme-provider` 3.0.9 (deepmerge 3.3.0) depend on deepmerge, and only those two import
  it. ESLint 10.15.0 asks for `@eslint/config-array` ^0.23.6, which asks for minimatch ^11.0.5, so upgrading
  ESLint also covers `@eslint/config-array` 0.23.5.
- The shared reader weakens `advisory-exceptions.test.ts`: no. `auditIgnore()` returns `[]` when the list is
  missing, as `pnpmIgnore ?? []` did, and no assertion changed.
- An override pins an older or unvetted version: no. glob 14.0.4 and minimatch 11.0.5 are past the fixes
  (14.0.2, 11.0.1) and the 7-day release age; `trustPolicyExclude` is unchanged; the lockfile adds no tarball
  or git source.
- A new package runs install scripts: no. None of the 80 new package versions has a preinstall, install or
  postinstall script; `strictDepBuilds` with `allowBuilds {}` is unchanged.
- xcode 4.0.0 is a hijacked or unknown major: no. The same Apache Cordova maintainer published it, from
  apache/cordova-node-xcode; its only dependency is simple-plist.
- More than one package name is added, or one is dropped: no, only `@isaacs/nonrecursive-glob-match` is added.
- The lockfile is out of sync, or `pnpm audit` is not clean: no. The frozen offline dry run says it is up to
  date, and `pnpm audit` reports only the ignored low, exit 0.
- minimatch 10 or glob 13 is still resolved somewhere: no. Every snapshot resolves minimatch 11.0.5 or 3.1.5,
  and glob 14.0.4 or 7.2.3.
- glob 14 or minimatch 11 needs a Node version CI lacks: no. Their engines allow Node 24 (`.nvmrc`).
- The other overrides broke: no. decode-uri-component 0.5.1 with its patch and node-forge 1.4.3 are still
  applied.
- Commits lack the Step footer: no. Every commit carries `Step: B02b`, and the first is `test(deps)`.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [ ] A1 Step issue carries the step card: no issue yet; the student decides whether this pass gets one
- [x] A2 Only files this pass needs; no drive-by refactor (the unused `xcode>uuid` override stays; its comment
      and ADR 0005 say it is unused)
- [x] A3 No new direct dependency. One new indirect package, `@isaacs/nonrecursive-glob-match` (BlueOak-1.0.0,
      minimatch 11's), passes the licence check; no cost
- [x] A4 Design followed (08 §18.4: fix what can be fixed now, keep the rest within 30 days). The task's
      60-day limit disagrees with 08 §18.4; the design wins (see the proposed renewal)

### B. Tests

- [x] B1 Unit test: `tools/checks/fixed-advisories.test.ts`
- [ ] B2 N/A: no table, policy, grant, RPC, trigger or job
- [ ] B3 N/A: no RPC path
- [ ] B4 N/A: no user-visible flow changes
- [x] B5 Negative tests: the check fails on an affected version in the lockfile and on a kept exception (red
      output above)
- [ ] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit `1d29a79` (above)
- [x] C2 Latest nightly on main green: run of Mon 16 Nov 2026 03:23 UTC on `15523dd`, success
- [x] C3 No test deleted, skipped or weakened

### D. Compatibility (tier: T-std; native-affecting, no screen change)

- [ ] D1 N/A: no screen changes; the Android bundle builds (above)
- [ ] D2 N/A: no Maestro flow changes
- [x] D3 T-std, native-affecting: Expo 57.0.27 to 57.0.32 moves native modules (expo-modules-core,
      expo-dev-client, expo-dev-launcher, expo-splash-screen, expo-constants, expo-glass-effect,
      expo-modules-jsi, `@expo/ui`, expo-router) and the build config (xcode 3.0.1 to 4.0.0,
      `@expo/prebuild-config`, `@expo/config-plugins`, expo-build-properties); see "Round 1, independent
      review". Small screen, font 2.0, landscape, dark mode: N/A, no screen change. Done: the prebuild file
      check inside `pnpm test` (`native-guard.test.ts`, "generates clean native files"). The standalone
      `pnpm native-guard`, with its Gradle merge of the release manifests, passed inside pass 3's `pnpm verify`
      ("native-guard: OK (staging and production native files and merged release manifests ...)"); CI's
      `static` job runs it again for `ci-ok`. No `ios-lane` run: the iOS simulator lane
      does not exist yet (B06 planned), as in B08a
- [ ] D4 N/A: no flow changes
- [ ] D5 N/A: no backend change

### E. Accessibility

- [ ] X1 to X4 N/A: no UI change

### F. Security and privacy

- [ ] F1 N/A: `pnpm security:all` does not exist until B50; its tools that exist ran inside `pnpm verify`
      (gitleaks, `pnpm audit`, licences, the canary, `db:advisors`)
- [x] F2 Section 08 §23.1 checklist (below; every line ticked or N/A with a reason)
- [ ] F3 N/A: no step row of 08 §23
- [x] F4 Security-critical: round 1 (`/code-review high`, three findings, and the independent review, two
      findings, all fixed), round 2 and `/security-review` (one finding, fixed) are done; see the three
      review sections above

- [x] Tests written first; the failing run and the passing run are pasted
- [ ] N/A: no new table or column
- [ ] N/A: no new function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [x] No new permission, SDK or dependency that needs an ADR (Expo stays on SDK 57)
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures, screenshots or logs
- [x] Logs and notifications checked for personal data: none touched
- [ ] N/A: no dossier section changes

### G. Docs

- [x] G1 Docs: the reasons in `pnpm-workspace.yaml` and `osv-scanner.toml`; `pnpm docs:check` green
- [x] G2 CHANGELOG "Unreleased"; no rcm row or step status changes (not a step of `docs/steps.md`)
- [x] G3 N/A for strings (none added); `pnpm i18n:check` green

### H. Evidence

- [ ] H1 N/A: no UI change, so no demo clip
- [x] H2 Every output above is pasted from a real run

## Notes for the reviewer

- After the merge, Dependabot alerts 10, 12 and 14 should close by themselves, because the lockfile on
  `main` no longer has an affected version. This is not checked yet (it can only be seen after the merge).
  Alert 11 (deepmerge) stays open as a reminder.
- When the release age allows them (Expo 57.0.33 and `@expo/fingerprint` 0.20.16 from Thu 19 Nov 2026,
  `@eslint/config-array` 0.23.6 from Fri 20 Nov 2026), the `'@expo/fingerprint>glob'` override can go. The
  `'minimatch@10'` override stays until ESLint, `@expo/fingerprint` and typescript-eslint all ask for
  minimatch 11. ESLint 10.13.0 (pinned in `tools/package.json`) asks for ^10.2.5; ESLint 10.15.0 (Fri 13 Nov
  2026, allowed from Fri 20 Nov 2026) asks for ^11.0.5. `@expo/fingerprint` 0.20.16 still asks for ^10.2.6.
  If one of them still asks for minimatch 10 when the override goes, minimatch 10 comes back and
  `fixed-advisories.test.ts` turns red. Both are for the next grouped pass.
- The `xcode>uuid` override no longer matches anything (xcode 4.0.0 has no uuid dependency). Its comment
  in `pnpm-workspace.yaml` and ADR 0005 item 2 say so since the independent review of round 1. Proposed for
  the next grouped pass: remove it and its comment, with a dated line in ADR 0005. The ADR check added in
  round 2 needs only that each override is in the ADR, so it stays green with an override that matches
  nothing, and pnpm does not fail on one either. Proposed with that removal: a check that every override
  still matches a package in the lockfile, so the next unused override is seen.
- ADR 0005's "Consequences" still says the SDK 58 upgrade "may let node-forge go when forge 1.4.1 ships".
  node-forge is fixed by the 1.4.3 override now. This line is outside item 2 and is left for the next pass.
- `@expo/cli` 57.0.33's own range is `glob ^14.0.3`, so it never asks for an affected glob.
- The test change after `561e3ae` only moves the lockfile read out of the helper, so the file is read and
  parsed once. No assertion changed. The red run above is of `561e3ae` as written.
- Thu 26 Nov 2026, added after the merge: the deepmerge renewal proposed above was not applied. GitHub withdrew
  GHSA-gcqx-w48m-w2h4 on Mon 16 Nov 2026, and the student chose removal (Q13); see
  `evidence/deps/deepmerge-withdrawn.md`.
