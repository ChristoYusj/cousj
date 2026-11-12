# Step record

<!--
The step record (S0-163; design 09 §3.2). Copy this file to evidence/steps/<step id, lower case>/record.md on
the step branch, for example evidence/steps/b33/record.md, and fill it in while the step is built. It holds
what the pull request body held before S0-163: the red and the green output, the pass log, the review record
and the Definition of Done. The pull request body only names this file, so nothing is pasted or ticked there.
Every output here is pasted from a real run. Fictitious data only.

record.md is the record of the step's own pull request. Another pull request that carries the same Step: id
uses evidence/steps/<step id, lower case>/<short-slug>.md, and the grouped dependency pass uses
evidence/deps/<gate, lower case>.md (design 09 §2.4). Items that do not apply are marked N/A with a reason.

Rebase the branch on main before pass 3's pnpm verify, and write both SHAs below after that rebase: they are
commits of the branch as it is pushed. If the branch is rebased or rewritten later (main moved, a rewrite),
run pnpm verify again and update both SHAs and the green output before the pull request is opened or the fix
is pushed; the red output stays, only its SHA changes. After the merge a record is never rewritten: a later
correction is appended at its end as a dated line, with the reason.
-->

## Step

Step: B05b · Theme, primitives and gallery, part 1 of 5: the theme, the text roles, the icons and the lint rails (this file; `record.md` is kept for the step's last PR)
Issue: #73
Design: 07 UI-1, UI-6, §3.1, §3.3, §4, §11.1, §11.4; 05 §1.3, D4; 09 §4.12; BUILD-STEPS B05 (the split, S0-164)
Lanes on the pull request: none (no flow changes; the gallery and its screenshots come in part 2)

## Goal and scope

The React Native Paper theme from the tokens and the first pieces every screen draws with: `cousjTheme` and `AppThemeProvider` at the root layout, `AppText` with the 13 text roles, `AppIcon` on the semantic icon map `packages/design-tokens/icons.ts`, `IconTile`, the `ui` barrel and `src/ui/OVERRIDES.md`, and the lint rails that keep Paper, the icon set and colour literals inside `src/ui` and `src/theme`. In plain words: the app now has its colours, its text sizes and its icons in one place, and a lint check stops a screen from using a raw colour or Paper directly.

Also recorded here: the student's UD-READY signature (Wed 11 Nov 2026, `docs/decisions-log.md`), so B00 is done.

Left out, each for a named later part: the gallery and spike S-UI-1 with the Inter ExtraBold brand font and `AppText`'s two `font.brand` styles (part 2: the spike finds the family name each platform gives the embedded file, ADR 0010); the 48 dp touch-target test helper (part 3, with the first control); the 44 dp list-row icon tile (with `TripRow`, part 4); the Lucide check (B18). `AboutScreen` is not restyled (no card line asks).

## Brief and concept rows

None: no row of `docs/rcm.yaml` names B05 or B05b.

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): `70a7265f6a3c787c3a6458cc2a189f19a37a7941` (`test(mobile): the theme, text roles, icons and UI lint rails`; before the rebase of pass 3)

Red output of that commit (trimmed to the failing assertions). Run on Wed 11 Nov 2026 with the commit's tree checked out and no implementation file present; `node_modules` already held the packages of the next commit (`react-native-paper`, `@expo/vector-icons`, the `@cousj/design-tokens` link), so every app suite fails on our own missing module:

```text
=== apps/mobile: npx jest --ci ===
    Cannot find module '../theme/theme' from 'src/__tests__/router.test.tsx'
    Cannot find module '../theme/theme' from 'src/test/render.test.tsx'
    Cannot find module './AppText' from 'src/ui/AppText.test.tsx'
    Cannot find module './AppThemeProvider' from 'src/theme/AppThemeProvider.test.tsx'
    Cannot find module './theme' from 'src/theme/theme.test.ts'
    Cannot find module '@cousj/design-tokens/icons' from 'src/ui/AppIcon.test.tsx'
    Cannot find module '@cousj/design-tokens/icons' from 'src/ui/IconTile.test.tsx'
    Cannot find module '@cousj/design-tokens/icons' from 'src/ui/icons.test.ts'
FAIL src/__tests__/router.test.tsx
FAIL src/test/render.test.tsx
FAIL src/theme/AppThemeProvider.test.tsx
FAIL src/theme/theme.test.ts
FAIL src/ui/AppIcon.test.tsx
FAIL src/ui/AppText.test.tsx
FAIL src/ui/IconTile.test.tsx
FAIL src/ui/icons.test.ts
Test Suites: 8 failed, 5 passed, 13 total
Tests:       27 passed, 27 total

=== pnpm --filter @cousj/tools exec vitest run ci/eslint-config.test.ts ===
     × refuses Paper or the icon set through an import in a feature file
     × refuses Paper or the icon set through a subpath in a feature file
     × refuses Paper or the icon set through a dynamic import in a feature file
     × refuses Paper or the icon set through require in a feature file
     × refuses Paper or the icon set through the icon set in a feature file
     × refuses a hex colour in a feature file
     × refuses a short hex in another key in a feature file
     × refuses a hex with alpha in a feature file
     × refuses an rgb() colour in a feature file
     × refuses a named colour in a feature file
     × refuses a template colour in a feature file
     × refuses an asserted colour in a feature file
     × refuses a colour prop in a feature file
     × refuses a colour prop in braces in a feature file
AssertionError: expected [] to deeply equal [ StringMatching /@\/ui|src\/ui/ ]
AssertionError: expected [] to deeply equal [ StringMatching /tokens/ ]
      Tests  14 failed | 48 passed (62)
```

The Dependabot rule (an existing test, `tools/ci/gate-wiring.test.ts`), red once `@expo/vector-icons` was installed and before its ignore rule was written:

```text
     × leaves expo and every package Expo pins to `expo install --fix`, patches included (#45)
AssertionError: expected [ …(2) ] to deeply equal []
+   "@expo/vector-icons version-update:semver-minor",
+   "@expo/vector-icons version-update:semver-patch",
      Tests  1 failed | 34 passed (35)
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `62cdac75d6cf4f80fa7249792af21c73709d61b0` (`test(mobile): a reduce-motion change heard before the first answer`, the last commit of review round 2; before the rebase of pass 3). The build's own candidate was `103ebfe` (`feat(mobile): the Paper theme, AppText, AppIcon and the icon tile`)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
`pnpm verify` on f55492c (the branch head; nothing but the record changed after it), Wed 11 Nov 2026, with nothing else running on the PC:
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  39 passed (39)
apps/mobile test: Tests:       157 passed, 157 total
tools test:       Tests  616 passed (616)
Files=4, Tests=133,  1 wallclock secs ( 0.04 usr  0.01 sys +  0.04 cusr  0.01 csys =  0.10 CPU)
Result: PASS
db:advisors: OK (splinter fccca4b, 8 lints, none blocking)
      Tests  60 passed (60)
```

The checks this part could run (Wed 11 Nov 2026, on `103ebfe`), pasted:

```text
$ pnpm lint                 $ eslint . --max-warnings 0                        (exit 0, no output)
$ pnpm format:check         All matched files use Prettier code style!
$ pnpm typecheck            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit   (exit 0)
$ pnpm tokens:check         tokens: OK (dist/ is what tokens.json builds)
$ pnpm i18n:check           i18n: OK (6 keys, 15 source files)
$ pnpm cleartext-guard      cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
$ pnpm native-guard         native-guard: OK (staging and production native files and merged release manifests; ios skipped: Expo generates it on macOS and Linux only)
$ pnpm docs:check           docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 399 TODO(docs) stubs)
$ pnpm test
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/mobile test: Statements   : 100% ( 75/75 )
apps/mobile test: Lines        : 100% ( 70/70 )
apps/mobile test: Tests:       114 passed, 114 total
tools test:       Tests  552 passed (552)
```

Proofs (planted failures, run on Wed 11 Nov 2026 with the file changed in the working tree and then put back):

```text
PROOF 1: 07 §11.1's reduced-motion form (the scale passed to PaperProvider) fails the provider's tests.
$ (AppThemeProvider.tsx: <PaperProvider theme={theme}> with no inner ThemeProvider)
$ npx jest --ci src/theme/AppThemeProvider --verbose
    √ gives Paper's components cousjTheme, animations on by default
    × sets animation.scale to 0 when reduce motion is on
    × follows the setting when it changes while the app runs
    √ feeds Expo Router's navigation theme from cousjTheme (adaptNavigationTheme)
Tests:       2 failed, 2 passed, 4 total

PROOF 2: without the iOS strip, Paper's default letter spacing stays.
$ (theme.ts: themeFonts returns configureFonts' result on iOS too)
$ npx jest --ci src/theme/theme.test.ts --verbose
    × on iOS no theme.fonts variant keeps Paper's default letter spacing
Tests:       1 failed, 10 passed, 11 total
```

## Pass log

- [x] Pass 1 build: tests red → green (red above; 114 app tests, 62 ESLint-config tests and 35 gate-wiring tests green on `103ebfe`)
- [x] Pass 2 review, round 1: an independent Claude reviewer (S0-162) on the whole diff; 1 finding, proven by a command, fixed test-first (the review record below)
- [x] Pass 2 review, round 2 on the fixed diff: required, this PR is security-critical by path (`.github/dependabot.yml` under `.github/**`, `tools/ci/eslint-config.test.ts` under `tools/ci/**`; design 09 §3.4). A fresh Claude reviewer on `git diff origin/main...HEAD`, with twelve planted mutants: 1 finding fixed test-first, 3 recorded, 4 refuted (below)
- [x] Pass 2 `/security-review` with the independent cross-check: done in round 2 by the same fresh reviewer (below); no security finding
- [x] Pass 3 verify: `pnpm verify` green (above)
- [x] Pass 4 document and evidence: 07 §3.1, §4, §11.1 dated notes and the six Lucide markers; 05 §1.3's Paper and icon-set rows; ADR 0010; `docs/decisions-log.md` (the UD-READY signature, six B05b rows and the student's answers of Wed 11 Nov 2026: S0-164 confirmed, the hallway test moved to December); `docs/steps-status.yaml` (B00 done, B05a done with #71, B05b in progress) and `docs/steps.md` regenerated; `CHANGELOG.md`; `docs/AI-USAGE.md`; this record
- Review record (two rounds; never more): below, under "Review record".
- Found while building, before the red commit (each made a test pass that was failing for a real reason): the reduce-motion hook lost a change heard before the OS's first answer (fixed: a change heard first wins); `AppText`'s `role` clashed with React Native Text's ARIA `role` prop (fixed: that prop is left out of `AppTextProps`).

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#73, with the five-PR plan)
- [x] A2 Only files this part needs; no drive-by refactor (the app rules of `packages/config/eslint.js` are hoisted into `APP_IMPORTS` and `APP_SYNTAX`, unchanged, so the rails can repeat them; ESLint replaces a rule's options in a later config). About 1,290 changed lines of code and tests: the B05b plan's estimate for this part was 1,250, over the ~600 guide, in the split the plan already made
- [x] A3 New dependencies: ADR 0010 with a licence line and a $0 cost row each (`react-native-paper` 5.15.3 exact, `@expo/vector-icons` 15.1.1, Paper's `@callstack/react-theme-provider` 3.0.9, `color` 3.2.1, `deepmerge` 3.3.0)
- [x] A4 Design followed; deviations recorded with the design updated: 07 §11.1 (reduced motion), §3.1 (the lint rule's form), §4 (the Lucide check at B18, `IconTile`), 05 §1.3; `docs/decisions-log.md`

### B. Tests

- [x] B1 Unit tests (Jest + RNTL, Vitest): `src/theme/theme.test.ts`, `src/theme/AppThemeProvider.test.tsx`, `src/ui/AppText.test.tsx`, `src/ui/AppIcon.test.tsx`, `src/ui/IconTile.test.tsx`, `src/ui/icons.test.ts`, `src/test/render.test.tsx`, `src/__tests__/router.test.tsx`, `tools/ci/eslint-config.test.ts`
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 N/A: no RPC
- [x] B4 N/A: no user-visible flow changes (the root layout gains the theme; the About stub is drawn as before)
- [x] B5 Negative tests: 14 planted lint violations refused in a feature file and accepted in `src/ui` and `src/theme`; a caller's font size refused by the type and overridden at run time; decorative icons hidden; two planted failures above
- [x] B6 Golden data: no token, contrast pair or golden file changed

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head commit is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: https://github.com/ChristoYusj/cousj/actions/runs/42980936625 (success, 2026-11-11, 90e446f)
- [x] C3 No test deleted, skipped or weakened (the render and router tests gain cases; none removed)

### D. Compatibility (tier: T-min)

- [x] D1 Borrowed Android phone: N/A for this part, no screen changes; the development build must be remade before part 2's spike (no native change in this part: `app.config.ts` is unchanged)
- [x] D2 N/A: no Maestro flow changed
- [x] D3 N/A: no screen changed; no native change
- [x] D4 N/A: no flow
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 `AppText` gives the title roles the header role; `AppIcon` is hidden beside a label and an image with its name when alone; `IconTile` is hidden; tests query by role and name
- [x] X2 N/A for targets (no control in this part; the 48 dp helper comes with the first control); the tokens contrast test is unchanged and green (465 tests)
- [x] X3 N/A: no screen changed
- [x] X4 N/A: no console page

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist until B50; `pnpm verify`'s audit, osv and licence steps run with (above)
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [x] F3 N/A: no row of 08 §23 covers the UI foundations
- [x] F4 Security-critical by path (`.github/**`, `tools/ci/**`): the second review round and `/security-review` with the cross-check are done (the review record below)

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (no data code)
- [x] No new permission or tracker; the new dependencies have ADR 0010 (licence, cost, no trackers)
- [x] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs (test strings are "Pickup", "Offline", "Outer words")
- [x] Logs and notifications checked for personal data (nothing logs)
- [x] Dossier section and the 08 §2 matrix evidence path: N/A, no security control added

### G. Docs

- [x] G1 Docs per 09 §3.6 (07, 05, ADR 0010 and its index, the decisions log); `docs/steps.md` regenerated with `pnpm docs:gen`
- [x] G2 `docs/rcm.yaml`: no row names the step; `docs/steps-status.yaml` (B00 done, B05a done with #71, B05b in progress), `docs/steps.md`; CHANGELOG "Unreleased"
- [x] G3 No visible string added (icon labels are passed by the caller); `pnpm i18n:check` green

### H. Evidence

- [x] H1 N/A: no screen is drawn yet; the gallery and its clip come in part 2
- [x] H2 Every output above is pasted from a real run

## Review record

### Round 1 (an independent Claude reviewer, S0-162; Wed 11 Nov 2026)

1. **Medium, confirmed and fixed.** `packages/config/eslint.js`, the colour rail of `appUiRails`: it matched a colour literal only as the direct child of the property or the JSX attribute, so a literal inside a conditional or a `??` / `||` fallback, and a template in a JSX prop, linted clean in a feature file, while `eslint-plugin-react-native`'s `no-color-literals`, which the rail stands in for, catches a conditional's literal branch (`lib/util/stylesheet.js`, read by the reviewer). **Proof:** the reviewer ran the branch's real ESLint config on `apps/mobile/src/features/fixture.tsx`: `{ color: active ? '#232C69' : '#FFFFFF' }`, `{ backgroundColor: custom ?? 'white' }`, `<ActivityIndicator color={busy ? '#232C69' : '#FFFFFF'} />`, `<View style={{ borderColor: ok ? 'green' : 'red' }} />` and a hex template in `tintColor` were all CLEAN; the direct `{ color: '#232C69' }` was refused. **Fix:** test `c423655` adds five rows to `COLOURS` (the `INSIDE` case reuses them, so `src/ui` and `src/theme` still accept them) and one case that a conditional between two theme colours stays accepted. Red:

```text
     × refuses a conditional colour in a feature file 19ms
     × refuses a fallback colour in a feature file 5ms
     × refuses a conditional hex in another key in a feature file 5ms
     × refuses a conditional colour prop in a feature file 5ms
     × refuses a template colour prop in a feature file 4ms
AssertionError: expected [] to deeply equal [ StringMatching /tokens/ ]
      Tests  5 failed | 63 passed (68)
```

Fix `db654a1`: four more selectors in the rail's one `:matches()` (a conditional's or a fallback's direct literal branch under a colour key, a hex branch in any property or JSX prop, a hex template in a JSX prop). Green: `pnpm exec vitest run tools/ci/eslint-config.test.ts` gives `Tests  68 passed (68)`, and `eslint apps/mobile/src packages/config` is clean.

### Round 2 (a fresh Claude reviewer on the whole diff, with the security review; Wed 11 Nov 2026)

Method: `git diff origin/main...HEAD` read in full; twelve mutants planted in a scratch copy of `apps/mobile` (`git archive HEAD`, `node_modules` linked), each run against its tests; a lint probe of the colour rail's edges; Paper 5.15.3's `Portal.tsx` and `PaperProvider.tsx` read in `node_modules`.

Mutants (each one changed, its tests run, the file put back): the role's style before the caller's (1 test failed), no header roles (3), an icon never decorative (1), no right-to-left mirror (1), the tile not hidden (1), another default icon colour (1), no `ext` colours in the theme (2), no navigation theme (5), the root layout without `AppThemeProvider` (1), the selected glyph ignored (1), no Android `Surface` (1), and **useReduceMotion without its "a change heard first wins" guard: 0 failed**.

1. **Confirmed and fixed (test coverage).** No test held the reduce-motion guard that the build notes above list as found while building. **Proof:** the mutant `if (live) setReduced(enabled);` passed all four provider tests. **Fix:** test `62cdac7` (`keeps a change heard before the first answer, which is older`): the listener reports `true` before `isReduceMotionEnabled` answers `false`. On the mutant:

```text
    × keeps a change heard before the first answer, which is older (7 ms)
    Expected: 0
    Received: 1
Tests:       1 failed, 4 passed, 5 total
```

On the code as it is: `Tests:       5 passed, 5 total`. The code needed no change.

2. **Confirmed, recorded, not fixed.** The rail's hex pattern is anchored at the start only, so a non-colour string that begins like one is refused in any object: `{ tag: '#beach' }` and `{ id: '#12345' }` are FLAGGED by the probe. Not fixed: it fails loud (a lint error the author sees), never lets a colour through, and no file of the app holds such a string; a step that needs one narrows the pattern then.
3. **Confirmed, recorded, not fixed.** The rail reads one level of conditional: `{ color: a ? (b ? '#FFFFFF' : x) : y }` is CLEAN, as are `const NAVY = '#232C69'` and `<ActivityIndicator color="white" />`. Not fixed: `no-color-literals` reads the same one level and misses the other two as well (round 1's reading of its source), and review catches the rest.
4. **Confirmed, recorded, not fixed.** `AppText` spreads the caller's props after its own `accessibilityRole` and `dynamicTypeRamp`, and passes `allowFontScaling` through, so a caller could turn OS font scaling off, which 07 §3.3 keeps on for every text. Not fixed: no caller does, the default is tested (`keeps OS font scaling on`), and `maxFontSizeMultiplier` must stay open for the three places §3.3 caps; the first control part (part 3) can take the prop out of `AppTextProps` if the student wants it enforced.

Refuted: (a) a Paper `Portal` (dialogs, menus, snackbars) escapes the inner `ThemeProvider` and gets the scale of 1: no, Paper 5.15.3's `Portal` gives its children the theme of the place it is declared (`src/components/Portal/Portal.tsx`, line 58, `<ThemeProvider theme={theme}>`). (b) The new `@expo/vector-icons` ignore rule clashes with the major-only `@expo/*` rule: no, Dependabot applies every matching ignore rule, and `tools/ci/gate-wiring.test.ts` checks the result. (c) `react-native-paper` has no Dependabot rule: no, `react-native-*` ignores its three update levels (security updates still come). (d) `deepmerge` 3.3.0 falls in GHSA-gcqx-w48m-w2h4: no, the range is 4.2.0 to 4.3.1 (ADR 0010).

### Security review (round 2)

- Workflows: none changed; `.github/dependabot.yml` gains one ignore rule (version updates only, so security updates still open their PRs). `zizmor --offline .github/dependabot.yml .github/workflows` (1.32.0): "No findings to report. Good job! (9 suppressed)"; `actionlint`: exit 0, no output. No secret, token, permission or Action pin added or changed.
- Dependencies: `react-native-paper` exact at 5.15.3 and `@expo/vector-icons` at Expo's `^15.1.1` (locked 15.1.1), both with ADR 0010's licence and cost rows; `pnpm-workspace.yaml` is unchanged (`minimumReleaseAge: 10080`, `trustPolicy: no-downgrade`, no new exclusion), so the 7-day age held at install. `node tools/checks/licences.ts`: "licences: OK (816 packages, 499 shipped in the app or the console)".
- Secrets: `node tools/checks/gitleaks-branch.ts`: "7 commits scanned", "no leaks found" (run before the record commit). No `.env` read or written.
- Untrusted input, CSP and browser storage: N/A; this part reads no network, form or deep-link input and adds no web page (the console starts at B18).
- Tests that can fail: the twelve mutants above, eleven killed before this round and the twelfth by `62cdac7`; `node tools/checks/no-skipped-tests.ts`: "no-skipped-tests: OK (58 test files)".

The allowed checks after round 2 (Wed 11 Nov 2026, on `62cdac7` with this record's edits in the tree), pasted; `pnpm verify` is still (above) above:

```text
$ pnpm lint                 $ eslint . --max-warnings 0                        (exit 0, no output)
$ pnpm format:check         All matched files use Prettier code style!
$ pnpm typecheck            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit   (exit 0)
$ pnpm docs:check           docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check           i18n: OK (6 keys, 15 source files)
$ pnpm tokens:check         tokens: OK (dist/ is what tokens.json builds)
$ node tools/checks/cleartext-guard.ts   cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
$ node tools/checks/native-guard.ts      native-guard: OK (staging and production native files and merged release manifests; ios skipped: Expo generates it on macOS and Linux only)
$ pnpm test
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/mobile test: Lines        : 100% ( 70/70 )
apps/mobile test: Tests:       115 passed, 115 total
tools test:       Tests  558 passed (558)
```

## Phone check (over USB)

N/A: no screen changed in this part.

## Notes for the reviewer

- The UD-READY signature is recorded from the student's chat words ("i sign ud ready", Wed 11 Nov 2026). Item 5 of 07 §12.6 (the hallway test) was "moved to December" by the student on Wed 11 Nov 2026 (decisions log, `## UD-READY signature`). The student confirmed the B05 split and B05a's early start (S0-164) the same day; every place of this branch that said "to be confirmed" for S0-164 now says so.
- Claude's readings to be confirmed by the student (decisions log): the three header roles, the 48 dp tile only, `rating` left out of `icons.ts` until X4.
- `AppThemeProvider` reads reduced motion with React Native's `AccessibilityInfo`; 07 §11.1's form does not work on Paper 5.15.3 (proof 1).

_Correction Thu 12 Nov 2026 (audit, B01b):_ the commits named above (red `70a7265f6a3c787c3a6458cc2a189f19a37a7941`, verified `62cdac75d6cf4f80fa7249792af21c73709d61b0`) were rewritten by a later rebase of the branch and are not on `main`. In the pull request as merged, the red commit is `e8716fa824e9eb3d59464c84cc3ba4d42242aa74` and the verified commit `08730b92ac40fa8eac89fb8a19ead1e150d936c4`; the pull request's head was `a64af3411b20fb7c4af12e96383cef8927489297`, whose `pr-checks` run passed with `ci-ok` green: https://github.com/ChristoYusj/cousj/actions/runs/43130561941. The merged commit is `365e142ea44ccc8baad37f7a1bd5c0d4b74a4f3a` (#78). The `pnpm verify` output above was not re-run on the rewritten commits.
