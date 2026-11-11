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

Left out, each for a named later part: the gallery and spike S-UI-1 with the Inter ExtraBold brand font and `AppText`'s two `font.brand` styles (part 2: the spike finds the family name each platform gives the embedded file, ADR 0008); the 48 dp touch-target test helper (part 3, with the first control); the 44 dp list-row icon tile (with `TripRow`, part 4); the Lucide check (B18). `AboutScreen` is not restyled (no card line asks).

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

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `103ebfe63ef6796d24eaa2f7a3ae2c8555e47d94` (`feat(mobile): the Paper theme, AppText, AppIcon and the icon tile`; before the rebase of pass 3)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
VERIFY_PENDING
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
- [ ] Pass 2 review, round 1: Claude `/code-review high` on the diff and an independent Claude reviewer's second review (S0-162); every finding proven by a test or a command, then fixed or recorded (list them below)
- [ ] Pass 2 review, round 2 on the fixed diff: required, this PR is security-critical by path (`.github/dependabot.yml` under `.github/**`, `tools/ci/eslint-config.test.ts` under `tools/ci/**`; design 09 §3.4)
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical)
- [ ] Pass 3 verify: regression, compatibility, accessibility, security (below)
- [x] Pass 4 document and evidence: 07 §3.1, §4, §11.1 dated notes and the six Lucide markers; 05 §1.3's Paper and icon-set rows; ADR 0008; `docs/decisions-log.md` (the UD-READY signature and six B05b rows); `docs/steps-status.yaml` (B00 done, B05b in progress) and `docs/steps.md` regenerated; `CHANGELOG.md`; `docs/AI-USAGE.md`; this record
- Review record (one round, or two; never more): not run yet (pass 2 is the next job).
- Found while building, before the red commit (each made a test pass that was failing for a real reason): the reduce-motion hook lost a change heard before the OS's first answer (fixed: a change heard first wins); `AppText`'s `role` clashed with React Native Text's ARIA `role` prop (fixed: that prop is left out of `AppTextProps`).

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#73, with the five-PR plan)
- [x] A2 Only files this part needs; no drive-by refactor (the app rules of `packages/config/eslint.js` are hoisted into `APP_IMPORTS` and `APP_SYNTAX`, unchanged, so the rails can repeat them; ESLint replaces a rule's options in a later config). About 1,290 changed lines of code and tests: the B05b plan's estimate for this part was 1,250, over the ~600 guide, in the split the plan already made
- [x] A3 New dependencies: ADR 0008 with a licence line and a $0 cost row each (`react-native-paper` 5.15.3 exact, `@expo/vector-icons` 15.1.1, Paper's `@callstack/react-theme-provider` 3.0.9, `color` 3.2.1, `deepmerge` 3.3.0)
- [x] A4 Design followed; deviations recorded with the design updated: 07 §11.1 (reduced motion), §3.1 (the lint rule's form), §4 (the Lucide check at B18, `IconTile`), 05 §1.3; `docs/decisions-log.md`

### B. Tests

- [x] B1 Unit tests (Jest + RNTL, Vitest): `src/theme/theme.test.ts`, `src/theme/AppThemeProvider.test.tsx`, `src/ui/AppText.test.tsx`, `src/ui/AppIcon.test.tsx`, `src/ui/IconTile.test.tsx`, `src/ui/icons.test.ts`, `src/test/render.test.tsx`, `src/__tests__/router.test.tsx`, `tools/ci/eslint-config.test.ts`
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 N/A: no RPC
- [x] B4 N/A: no user-visible flow changes (the root layout gains the theme; the About stub is drawn as before)
- [x] B5 Negative tests: 14 planted lint violations refused in a feature file and accepted in `src/ui` and `src/theme`; a caller's font size refused by the type and overridden at run time; decorative icons hidden; two planted failures above
- [x] B6 Golden data: no token, contrast pair or golden file changed

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit: VERIFY_PENDING (not run in this part's build; the allowed checks above are green)
- [ ] C2 Latest nightly on main green (link): to check before the PR opens
- [x] C3 No test deleted, skipped or weakened (the render and router tests gain cases; none removed)

### D. Compatibility (tier: T-min)

- [ ] D1 Borrowed Android phone: N/A for this part, no screen changes; the development build must be remade before part 2's spike (no native change in this part: `app.config.ts` is unchanged)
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

- [x] F1 N/A: `pnpm security:all` does not exist until B50; `pnpm verify`'s audit, osv and licence steps run with VERIFY_PENDING
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [x] F3 N/A: no row of 08 §23 covers the UI foundations
- [ ] F4 Security-critical by path (`.github/**`, `tools/ci/**`): the second review round and `/security-review` with the cross-check, in pass 2

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (no data code)
- [x] No new permission or tracker; the new dependencies have ADR 0008 (licence, cost, no trackers)
- [x] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs (test strings are "Pickup", "Offline", "Outer words")
- [x] Logs and notifications checked for personal data (nothing logs)
- [x] Dossier section and the 08 §2 matrix evidence path: N/A, no security control added

### G. Docs

- [x] G1 Docs per 09 §3.6 (07, 05, ADR 0008 and its index, the decisions log); `docs/steps.md` regenerated with `pnpm docs:gen`
- [x] G2 `docs/rcm.yaml`: no row names the step; `docs/steps-status.yaml` (B00 done, B05b in progress), `docs/steps.md`; CHANGELOG "Unreleased"
- [x] G3 No visible string added (icon labels are passed by the caller); `pnpm i18n:check` green

### H. Evidence

- [x] H1 N/A: no screen is drawn yet; the gallery and its clip come in part 2
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no screen changed in this part.

## Notes for the reviewer

- The UD-READY signature is recorded from the student's chat words ("i sign ud ready", Wed 11 Nov 2026). Item 5 of 07 §12.6 (the hallway test) has no recorded result; the decisions log asks the student to state whether it was done.
- Claude's readings to be confirmed by the student (decisions log): the three header roles, the 48 dp tile only, `rating` left out of `icons.ts` until X4.
- `AppThemeProvider` reads reduced motion with React Native's `AccessibilityInfo`; 07 §11.1's form does not work on Paper 5.15.3 (proof 1).
