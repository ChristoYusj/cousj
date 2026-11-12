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

Step: B05b · Theme, primitives and gallery, part 3 of 5: the action and input primitives (this file; `theme.md` is part 1, `record.md` is kept for the step's last PR)
Issue: #73
Design: 07 §5.1, §5.2, §3.4, §3.8, §4, §11.3, §11.4; 05 §4.6; BUILD-STEPS B05 (S0-60, S0-66, S0-68, S0-164); the B05 plan's slice B05e
Lanes on the pull request: none (no screen and no flow changes; the gallery and its clip come in part 2)

## Goal and scope

The controls every form is drawn with, in `apps/mobile/src/ui`: `AppButton` (our composite on Paper's `Surface` and `TouchableRipple`; `primary`, `secondary`, `tertiary`, `text`, `destructive`; `md` 48 and `lg` 56 as minimum heights; the label wraps and is never cut; loading keeps the label with a 16 dp spinner and is busy; a 2 dp focus ring; no emergency variant), `AppIconButton` (48 dp, its name required by the type), `ActionBar` in the form without a map (the white slab with the 1 dp line, the student's choice of Wed 11 Nov 2026), `AppTextField` (outlined, radius 16, 2 dp primary while focused, the label always visible, the helper as the hint, a linked error, the counter under the end edge, multiline), `NoteField` (200 characters, the count heard at 180 and 200), `SeatStepper` (adjustable, 1 to 4), `ToggleChip` (a checkbox), `AttestationItem` (`Checkbox.Item`, `mode="android"` on both phones, a 56 dp row) and `RouteCard` (two pressable rows with captions, the dotted line, the 48 dp swap button that flips the direction and says the new order). With them the 48 dp touch-target helper `src/test/touch-target.ts`, three glyphs of the icon map (`route.swap`, `stepper.decrease`, `stepper.increase`), 18 i18n keys and five rows of `src/ui/OVERRIDES.md`. In plain words: the buttons, fields and pickers of the forms now exist, each with tests that find it the way a screen reader does and check that a finger can hit it.

Left out, each for a named later place: the gallery and its screenshots (part 2); `ActionBar` moving above the keyboard and its map form (the first form screen with a field under the bar, M16 or M22; B27 for the map form); `NoteField`'s soft mask of phone numbers and links (07 §5.2, research 06 F-F: with the first screen that holds a note); `RouteCard`'s empty point prompt and the driver's own car mark (S0-100: drawn with M16). Not done: a Reanimated press animation; press feedback is Paper's ripple as 07 §3.8 says ("Paper applies them"), so nothing animates layout, colour or elevation and `scheduleOnRN` is not needed (no worklet calls back to JS; `runOnJS` is not used).

About 1,940 changed lines (1,004 of them tests), over the ~600 guide, inside the five-part split the B05b plan already made (its estimate for this slice was 1,550 with the gallery, which moved to part 2).

## Brief and concept rows

None: no row of `docs/rcm.yaml` names B05 or B05b.

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): `da202e93ce09ccfe72937b46abd711128692af7e` (`test(mobile): the action and input primitives and the 48 dp helper`; after the rebase on main of Thu 12 Nov 2026)

Red output of that commit (trimmed to the failing assertions). Run on Thu 12 Nov 2026 with the commit's tree and no implementation file present (stashed, then restored); the helper's own six tests pass, as it is test code:

```text
=== apps/mobile: npx jest --ci src/ui src/test/touch-target ===
PASS src/test/touch-target.test.tsx (14.83 s)
FAIL src/ui/icons.test.ts (15.947 s)
FAIL src/ui/RouteCard.test.tsx
    Cannot find module './RouteCard' from 'src/ui/RouteCard.test.tsx'
FAIL src/ui/AttestationItem.test.tsx
    Cannot find module './AttestationItem' from 'src/ui/AttestationItem.test.tsx'
FAIL src/ui/SeatStepper.test.tsx
    Cannot find module './SeatStepper' from 'src/ui/SeatStepper.test.tsx'
FAIL src/ui/NoteField.test.tsx
    Cannot find module './NoteField' from 'src/ui/NoteField.test.tsx'
FAIL src/ui/ToggleChip.test.tsx
    Cannot find module './ToggleChip' from 'src/ui/ToggleChip.test.tsx'
FAIL src/ui/AppButton.test.tsx
    Cannot find module './AppButton' from 'src/ui/AppButton.test.tsx'
FAIL src/ui/AppTextField.test.tsx
    Cannot find module './AppTextField' from 'src/ui/AppTextField.test.tsx'
FAIL src/ui/ActionBar.test.tsx
    Cannot find module './ActionBar' from 'src/ui/ActionBar.test.tsx'
FAIL src/ui/AppIconButton.test.tsx
    Cannot find module './AppIconButton' from 'src/ui/AppIconButton.test.tsx'
PASS src/ui/AppText.test.tsx (49.881 s)
PASS src/ui/AppIcon.test.tsx (50.122 s)
PASS src/ui/IconTile.test.tsx (53.99 s)
Test Suites: 10 failed, 4 passed, 14 total
Tests:       1 failed, 74 passed, 75 total

=== the one failed test, src/ui/icons.test.ts ===
    × holds the controls' glyphs of B05b part 3, app only (07 §5.2) (2 ms)
    Expected: {"lucide": null, "mdi": "swap-vertical", "mirrorInRtl": false}
    Received: undefined
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `4d9080dc46e69655664cf04d6f4eb3964e138a30` (`feat(mobile): the ActionBar draws its low action as a soft md pill`, the student's decision of Thu 12 Nov 2026; after the rebase on main of Thu 12 Nov 2026). The build's own candidate was `6d52566` (`feat(mobile): AppButton, the text fields, RouteCard and four controls`)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
`pnpm verify` on ce571e980f2985de4e0895047ddf70a1885aede5 (the branch head; nothing but the record changed after it), Thu 12 Nov 2026, with nothing else running on the PC:
```

$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm db:test && pnpm db:lint && pnpm db:advisors && pnpm idp:test
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test: Tests 5 passed (5)
packages/design-tokens test: Tests 465 passed (465)
apps/console test: Tests 39 passed (39)
apps/mobile test: Tests: 248 passed, 248 total
tools test: Tests 616 passed (616)
Files=4, Tests=133, 1 wallclock secs ( 0.09 usr 0.04 sys + 0.09 cusr 0.12 csys = 0.34 CPU)
Result: PASS
Tests 60 passed (60)
verify-exit=0

```

```

The checks this part could run (Thu 12 Nov 2026, on `29d0de3` with this record's round-1 and round-2 edits in the tree), pasted:

```text
$ pnpm lint                 $ eslint . --max-warnings 0                        (exit 0, no output)
$ pnpm format:check         All matched files use Prettier code style!
$ pnpm typecheck            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (exit 0)
$ pnpm tokens:check         tokens: OK (dist/ is what tokens.json builds)
$ pnpm i18n:check           i18n: OK (30 keys, 42 source files)
$ pnpm docs:check           docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ node tools/checks/cleartext-guard.ts    cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
$ node tools/checks/native-guard.ts       native-guard: OK (staging and production native files and merged release manifests; ios skipped: Expo generates it on macOS and Linux only)
$ node tools/checks/no-skipped-tests.ts   no-skipped-tests: OK (80 test files)
$ pnpm test
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  39 passed (39)
apps/mobile test: Statements   : 99.58% ( 242/243 )
apps/mobile test: Lines        : 100% ( 223/223 )
apps/mobile test: Tests:       246 passed, 246 total
tools test:       Tests  616 passed (616)
```

## Pass log

- [x] Pass 1 build: tests red → green (red above; 243 app tests green on `6d52566`, 246 on `29d0de3` after review round 1)
- [x] Pass 2 review, round 1: `/code-review high` on `a64af34..HEAD` (run as a forked skill; its findings were not returned to this session, so none is recorded from it), a second pass on the whole diff with six planted mutants, all killed, and an independent Claude reviewer (S0-162) on the whole diff: 2 findings, each proven by a command, fixed test-first (`06b3355` red, `29d0de3` green; below)
- [x] Pass 2 review, round 2: required, because round 1 changed code (not security-critical: the diff touches no `security-critical` path of `.github/labeler.yml`: `apps/mobile/src/ui/**`, `apps/mobile/src/test/**`, `packages/design-tokens/icons.ts`, `packages/i18n/en.json`, docs; the card's header and 09 §3.4's list do not name it). A fresh look at `a64af34..HEAD` with three mutants on the fixes, all killed: no finding fixed, 2 recorded, 1 refuted (below)
- [x] Pass 2 `/security-review` with the independent cross-check: N/A, not security-critical (the same reasons)
- [x] Pass 3 verify: `pnpm verify` green (above)
- [x] Pass 4 document and evidence: 07 §5.1 (the forms' `ActionBar`, dated), §4 (the three glyphs), §14 (`ToggleChip`, the helper, the new keys); 05 §4.6 (05's names aligned to 07's: `AppButton`, `AppTextField`, `NoteField`, `SeatStepper`); the B05 card in BUILD-STEPS and 09 §10 (dated note); `docs/decisions-log.md` (one row); `docs/steps-status.yaml` and `docs/steps.md` regenerated; `CHANGELOG.md`; `docs/AI-USAGE.md`; `src/ui/OVERRIDES.md`; this record
- Review record (two rounds; never more): below, under "Review record".
- Found while building, before the red commit (each made a test pass that was failing for a real reason): Paper's `IconButton` sizes only its `Surface` (the iOS `Surface` puts the size on an outer layer), so the pressable itself is now 48 × 48; Paper's multiline `TextInput` gives the native input no height, so `contentStyle` holds the 48 dp minimum; React Native's Jest preset mocks `announceForAccessibilityWithOptions` itself, so the tests clear its calls before each test.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#73, with the five-PR plan)
- [x] A2 Only files this part needs; no drive-by refactor (`src/ui/index.ts` gains the new exports; no existing component changed)
- [x] A3 No new dependency (Paper, the icon set and `react-native-safe-area-context` were already installed; Paper's `color` is not imported, `src/ui/colour.ts` does the one alpha)
- [x] A4 Design followed; deviations recorded with the design updated: 07 §5.1 (the forms' `ActionBar`, the student's choice), §4, §14; 05 §4.6; the B05 card; Claude's readings in `docs/decisions-log.md` (Thu 12 Nov 2026)

### B. Tests

- [x] B1 Unit tests (Jest + RNTL): `AppButton`, `AppIconButton`, `ActionBar`, `AppTextField`, `NoteField`, `SeatStepper`, `ToggleChip`, `AttestationItem`, `RouteCard` (`src/ui/*.test.tsx`), `src/test/touch-target.test.tsx`, `src/ui/icons.test.ts`: by role and name with the spec's `accessibility*` props, 48 dp on `minHeight` / `minWidth` / `hitSlop`, the states, a long label, the pseudo-locale where the part has its own strings
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 N/A: no RPC
- [x] B4 N/A: no user-visible flow changes (no screen uses the controls yet)
- [x] B5 Negative tests: disabled and loading buttons ignore a press; the 201st character is refused; no announcement at 179, 181 or 199, nor when a paste leaves the text unchanged; the stepper refuses 0 and 5; `@ts-expect-error` for an icon button without a name, an `emergency` variant, a second primary and a list of text buttons; the helper fails a 47 dp target and a 20 dp control centred in a 48 dp box; a field error is not announced twice on Android; six planted mutants in round 1 and three in round 2 (below)
- [x] B6 Golden data: no token, contrast pair or golden file changed (the icon map gains three rows; `tokens:check` green)

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head commit is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: https://github.com/ChristoYusj/cousj/actions/runs/42980936625 (success, 2026-11-11, 90e446f; the last link read, part 1's)
- [x] C3 No test deleted, skipped or weakened (`icons.test.ts` gains a case; none removed)

### D. Compatibility (tier: T-min)

- [x] D1 Borrowed Android phone: N/A for this part, no screen draws the controls yet (the gallery, part 2, shows them on the phone)
- [x] D2 N/A: no Maestro flow changed
- [x] D3 N/A: no screen changed; no native change (`app.config.ts` unchanged, native-guard green)
- [x] D4 N/A: no flow
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 Every control has a role and a name: buttons, an adjustable stepper with increment and decrement and its value read as "2 seats", checkboxes with `checked`, fields found by their label with the helper or the error as the hint; the route card's rows say their end and their action and the swap says the new order; the marks, icons and spinner are hidden; tests query by role and name
- [x] X2 Every control is at least 48 dp (`expectTouchTarget`): buttons 48 / 56, icon buttons 48 × 48, the chip by its `hitSlop`, the attestation row 56, the route rows 64; the tokens contrast test is unchanged and green (465 tests); no state by colour only (the chip's check, the error icon and text)
- [x] X3 N/A: no screen changed (the TalkBack pass comes with the screens)
- [x] X4 N/A: no console page

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist until B50; `pnpm verify`'s audit, osv and licence steps run with it
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [x] F3 N/A: no row of 08 §23 covers the UI primitives
- [x] F4 N/A: not security-critical (no `security-critical` path of `.github/labeler.yml`; the card's header and 09 §3.4's list do not name it); to be checked against the PR's labels before any merge (09 §2.9)

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (no data code)
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs (test strings are "Publish trip", "Car model", "Kia Picanto", "Gemmayzeh, near the stairs" (07 §5.2's own example, a neighbourhood), the campus short name "CST Mar Roukoz" as a fixture value, never in the component)
- [x] Logs and notifications checked for personal data (nothing logs; the announcements say a count or the route the member is choosing)
- [x] Dossier section and the 08 §2 matrix evidence path: N/A, no security control added

### G. Docs

- [x] G1 Docs per 09 §3.6 (07, 05, 09 §10, BUILD-STEPS, the decisions log, `src/ui/OVERRIDES.md`); `docs/steps.md` regenerated with `pnpm docs:gen`
- [x] G2 `docs/rcm.yaml`: no row names the step; `docs/steps-status.yaml` (B05b's notes: part 3), `docs/steps.md`; CHANGELOG "Unreleased"
- [x] G3 Every visible and spoken string of the components is an i18n key (18 new keys in `packages/i18n/en.json`; the labels are the caller's); `pnpm i18n:check` green

### H. Evidence

- [x] H1 N/A: no screen draws the controls yet; the gallery and its clip come in part 2
- [x] H2 Every output above is pasted from a real run

## Review record

### Round 1 (Thu 12 Nov 2026)

`/code-review high` ran on `a64af34..HEAD` as a forked skill; it returned no findings text to this session, so nothing is recorded from it and nothing was changed for it. The second pass read the whole diff against 07 §5.1 and §5.2 and Paper 5.15.3's sources (`Button`, `IconButton`, `TextInput`, `Outline`, `HelperText`, `Chip`, `CheckboxItem`, `TouchableRipple`), and planted six mutants, each run against its tests and put back:

```text
MUTANTS 1-3 (AttestationItem without mode="android"; SeatStepper's − never disabled; NoteField announcing whenever the length is 180 or 200):
    × draws Paper's Android box on iOS too: an empty box, visible while unchecked (S0-68) (20 ms)
    × steps with − and +, 48 dp each, − disabled at 1 and + at 4 (27 ms)
    × announces 200 once when a paste goes past it, and nothing when the text stays the same (41 ms)
Tests:       3 failed, 15 passed, 18 total

MUTANTS 4-6 (AppButton pressable while loading; RouteCard's value with no line limit; AppTextField's input capped by Paper's 1.5):
    × draws captions in the caption role and the values in body, two lines at most (36 ms)
    × lets the OS text size grow its text without a cap (07 §3.3; 05 §4.6 asks at least 2) (24 ms)
    × keeps the label while loading, is busy and disabled, and ignores a press (565 ms)
Tests:       3 failed, 40 passed, 43 total
```

Neither of these two passes confirmed a finding. The independent reviewer (S0-162) found two, each proven in a scratch copy of the branch (`git archive HEAD`, the worktree untouched) and fixed test-first: red `06b3355` (`test(mobile): a sized control in a 48 dp box, and the iOS field error`), green `29d0de3` (`fix(mobile): the 48 dp climb stops at a sized node; iOS hears an error`).

1. **Medium, confirmed and fixed.** `apps/mobile/src/test/touch-target.ts`: `touchTarget` climbed to every parent the control alone holds and took that parent's size, as if the control filled it, without checking. A control with a small size of its own, centred in a 48 dp parent, read 48 × 48, so `SeatStepper`'s "48 dp each" and `RouteCard`'s "48 dp swap button" checks, which rest on `expectTouchTarget` alone, did not guard the size; every later step uses the helper as its X2 gate. **Proof:** a probe (`<Pressable style={{ width: 20, height: 20 }} />` centred in a 48 × 48 `View` that has a sibling) gave `{"height":48,"width":48}` and `expectTouchTarget` did not throw; the mutant `contentStyle={{ width: 20, height: 20 }}` in `AppIconButton.tsx` passed SeatStepper's and RouteCard's checks, caught only by AppIconButton's own `toHaveStyle`. **Fix:** the climb stops at a node with a numeric size of its own (it need not fill its parent). Red, then green, then the reviewer's mutant replayed on `29d0de3` (Thu 12 Nov 2026):

```text
=== 06b3355: npx jest --ci --verbose src/test/touch-target src/ui/AppTextField ===
    × fails a 20 dp control centred in a 48 dp box it alone holds (a sized control does not fill its parent) (33 ms)
    -   "height": 20,
    -   "width": 20,
    +   "height": 48,
    +   "width": 48,
Tests:       2 failed, 19 passed, 21 total
=== 29d0de3: the same ===
    √ fails a 20 dp control centred in a 48 dp box it alone holds (a sized control does not fill its parent) (54 ms)
Tests:       21 passed, 21 total
=== 29d0de3: npx jest --ci src/ui src/test ===
Test Suites: 15 passed, 15 total
Tests:       159 passed, 159 total
=== 29d0de3 with AppIconButton's contentStyle at 20 × 20 (put back): src/ui/AppIconButton src/ui/SeatStepper src/ui/RouteCard ===
    × is a button named by its label, 48 × 48 dp (181 ms)
    × steps with − and +, 48 dp each, − disabled at 1 and + at 4 (37 ms)
    × has rows of at least 64 dp and a 48 dp swap button (31 ms)
Tests:       3 failed, 20 passed, 23 total
```

2. **Low, confirmed and fixed.** `apps/mobile/src/ui/AppTextField.tsx`: its header said the error "is announced when it appears", which held on Android only: the one mechanism was `accessibilityLiveRegion="polite"`, which React Native documents as Android-only, so VoiceOver said nothing when an error appeared and the member heard it only by refocusing the field. 05's 4.1.3 row pairs `accessibilityLiveRegion` on Android with `announceForAccessibility` on iOS. **Proof:** a probe with `Platform.OS` `ios` and a field whose error appears past 3 characters: after `fireEvent.changeText(field, 'Picanto')` the error was on screen and the announcement spies had received `[]`. **Fix:** an effect announces each new error on iOS (`announceForAccessibilityWithOptions(error, { queue: true })`); Android keeps the live region and is not announced twice; the header says both. Red, then green (Thu 12 Nov 2026):

```text
=== 06b3355 ===
      × is announced politely on iOS when it appears, once (57 ms)
      √ is left to the live region on Android, not announced twice (28 ms)
    - Array [
    -   Array [
    -     "Write the model in 40 characters or fewer",
    -     Object {
    -       "queue": true,
    -     },
    -   ],
    - ]
    + Array []
=== 29d0de3 ===
      √ is announced politely on iOS when it appears, once (46 ms)
      √ is left to the live region on Android, not announced twice (21 ms)
```

### Round 2 (Thu 12 Nov 2026)

Required because round 1 changed code. A fresh look at the whole diff `a64af34..HEAD` (every component of `src/ui` this part adds, the helper, the keys and the docs), trying to refute each fix and to find what round 1 missed. Three mutants on the fixes, each run and put back, all killed:

```text
MUTANT 7 (AppTextField announces on every platform):  × is left to the live region on Android, not announced twice (34 ms)   Tests: 1 failed, 13 passed, 14 total
MUTANT 8 (AppTextField's effect runs at mount only):  × is announced politely on iOS when it appears, once (70 ms)           Tests: 1 failed, 13 passed, 14 total
MUTANT 9 (the reviewer's AppIconButton at 20 × 20):   3 failed, 20 passed, 23 total (round 1's block above)
```

1. **Plausible, now fixed (below).** The helper's other direction: it takes the largest box among the control and everything it holds, so a control with a fixed size holding a larger child reads the child's size. **Proof:** a probe, `<Pressable style={{ width: 20, height: 20 }}><View style={{ width: 48, height: 48 }} /></Pressable>`, gave `{"height":48,"width":48}`. Not fixed: whether the overflowing part takes the touch depends on the platform and the architecture (a touch there bubbles to the pressable where the OS hit-tests outside its bounds), which no lane here can show, and no component of this part has a child larger than a fixed-size control. For the student: fix it in the helper now (a fixed `height` or `width` caps what the children add) or leave it to review.
   **Item 1 now fixed (Thu 12 Nov 2026, student's call).** A control whose own style gives a numeric `height` (or `width`) is measured by that size on that axis (its `minHeight` still counts); a child cannot make it larger, and a minimum alone still lets a child grow it. Test first, commit `cf81130`; red output of `pnpm exec jest src/test`:

```text
  (20 x 20 Pressable holding a 48 x 48 View)   Expected  - 2 / Received  + 2:  -"height": 20, -"width": 20, +"height": 48, +"width": 48
  (height: 20 only, child 64 x 48)             Expected  - 1 / Received  + 1:  -"height": 20, +"height": 48, "width": 64
  Test Suites: 1 failed, 1 passed, 2 total      Tests: 2 failed, 9 passed, 11 total
```

Fix commit `d20c3eb`; green, `pnpm exec jest src/test src/ui`: `Test Suites: 15 passed, 15 total`, `Tests: 161 passed, 161 total`. Mutant 10 (`AppIconButton`'s `size` 20 instead of `theme.size.touchMin`, run and put back with `git checkout --`), killed by the fixed helper:

```text
FAIL src/ui/AppIconButton.test.tsx   ● AppIconButton (07 §5.1) › is a button named by its label, 48 × 48 dp
FAIL src/ui/RouteCard.test.tsx       ● RouteCard (07 §5.2) › has rows of at least 64 dp and a 48 dp swap button
FAIL src/ui/SeatStepper.test.tsx     ● SeatStepper (07 §5.2) › steps with − and +, 48 dp each, − disabled at 1 and + at 4
Test Suites: 3 failed, 12 passed, 15 total      Tests: 3 failed, 158 passed, 161 total
```

2. **Confirmed, recorded, not fixed.** Round 1's fix fails safe: the climb also stops at a node with only a minimum size or only one axis (a control with `minHeight: 48` and no width, stretched across a wide parent, reads 0 dp wide). Every control of this part gives both axes, and such a false failure shows in the test that uses it. The iOS announcement also speaks an error that is already present when the field first draws, as TalkBack does for a live region that appears; left as it is, because 05's row asks the error to be announced and draws no line between the two cases.
3. **Refuted.** `AppIconButton` falls back to an empty glyph (`icons[icon].mdi ?? ''`) for an icon with no MDI glyph; the only three such names are the console's role badges (`badge.*`, Lucide only), and no role is shown anywhere in the app.

## Student decision, Thu 12 Nov 2026

After the HTML mockup of the bar (`actionbar-pill.html`, kept outside the repo, option 1), the student decided the
form `ActionBar`'s low-emphasis action, one of Claude's readings above ("the text button centred under the primary
one"). Their words, in the chat: "lets do it like above publish in a little pill 'save draft'", then "Soft pill".
The action ("Save draft") is a soft-filled pill centred under the full-width primary button: `AppButton` variant
`secondary` (contained-tonal, `secondaryContainer` fill, `onSecondaryContainer` ink), size `md` (at least 48 dp
high, the `full` radius `AppButton` already uses), not the `text` variant. The prop keeps its name, `text`: a
rename to `secondary` would collide with the type test that says there is no second primary, and there is no
caller yet.

**A test changes after it was written, authorised by this decision.** The ActionBar test "holds at most one text
button, under the primary one" expected the `text` variant's `ext.link` ink; the student changed the product
decision, so its expectation changes with it: "holds at most one low-emphasis action: a soft md pill centred under
the primary one" checks the `secondaryContainer` fill and the full radius, the `buttonMd` minimum height, the
`onSecondaryContainer` ink, the centred row and the 48 dp touch target. No other test changes. Recorded in 07 §5.1
(_Amended Thu 12 Nov 2026 (student)_) and in the decisions log.

Red (`c137c4e`, the new expectation only; `npx jest src/ui/ActionBar.test.tsx` in `apps/mobile`), failing for the
right reason, the pill still drawn as a transparent text button:

```text
FAIL src/ui/ActionBar.test.tsx (25.539 s)
  ActionBar (07 §5.1)
    √ holds one primary lg button (175 ms)
    × holds at most one low-emphasis action: a soft md pill centred under the primary one (119 ms)
    √ takes no second primary button and no list of text buttons (by its type) (2 ms)
    √ is the white slab: surface, a 1 dp outlineVariant top line, no shadow (S0-66) (84 ms)
    √ runs its white down over the bottom inset: 12 + the button + 12 + the inset (47 ms)
    √ passes loading and disabled to its primary button (1363 ms)
    √ keeps a long label whole (13 ms)

  ● ActionBar (07 §5.1) › holds at most one low-emphasis action: a soft md pill centred under the primary one

    expect(instance).toHaveStyle()

    - Expected
    + Received

    - backgroundColor: "#DFE0FF";
    + backgroundColor: "transparent";
      borderRadius: 999;

      42 |     ).toEqual(['Publish trip', 'Save draft']);
      43 |     const pill = screen.getByRole('button', { name: 'Save draft' });
    > 44 |     expect(pill.parent).toHaveStyle({
         |                         ^
      45 |       backgroundColor: sys.secondaryContainer,
      46 |       borderRadius: tokens.radius.full,
      47 |     });

      at Object.toHaveStyle (src/ui/ActionBar.test.tsx:44:25)

Test Suites: 1 failed, 1 total
Tests:       1 failed, 6 passed, 7 total
Snapshots:   0 total
Time:        27.7 s, estimated 31 s
Ran all test suites matching /src\\ui\\ActionBar.test.tsx/i.
```

Green (`4d9080d`, `AppButton variant="secondary" size="md"` in a centred row):

```text
PASS src/ui/ActionBar.test.tsx (19.165 s)
  ActionBar (07 §5.1)
    √ holds one primary lg button (152 ms)
    √ holds at most one low-emphasis action: a soft md pill centred under the primary one (28 ms)
    √ takes no second primary button and no list of text buttons (by its type) (1 ms)
    √ is the white slab: surface, a 1 dp outlineVariant top line, no shadow (S0-66) (16 ms)
    √ runs its white down over the bottom inset: 12 + the button + 12 + the inset (14 ms)
    √ passes loading and disabled to its primary button (402 ms)
    √ keeps a long label whole (12 ms)

Test Suites: 1 passed, 1 total
Tests:       7 passed, 7 total
Snapshots:   0 total
Time:        20.127 s, estimated 22 s
Ran all test suites matching /src\\ui\\ActionBar.test.tsx/i.
```

Then, on `4d9080d` with the docs of this section: `npx jest src/ui src/test` 15 suites, 161 tests passed (jest's
"A worker process has failed to exit gracefully" warning shows at the end; exit 0); `pnpm lint`, `pnpm typecheck`,
`pnpm format:check` exit 0; `pnpm i18n:check` "i18n: OK (30 keys, 42 source files)"; `pnpm docs:check`
"docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)".

### Review of the decision change, round 1 (an independent Claude reviewer, S0-162; Thu 12 Nov 2026)

On the commits after `7aa415d` (`c137c4e`, `4d9080d`, `6bd5608`): **no finding**. The reviewer edited and committed
nothing. What it checked:

- The decision is what was built: `ActionBar.tsx` draws `AppButton variant="secondary" size="md"` in a centred row
  (`alignSelf: 'center'`, `action-bar-text-row`); `secondary` is the `secondaryContainer` fill with
  `onSecondaryContainer` ink, the `full` radius, a `buttonMd` minimum height and a `touchMin` minimum width. 07 §5.1's
  amendment, the decisions-log row and this record agree.
- Role, name and 48 dp: the pill is found by `getByRole('button', { name: 'Save draft' })` and passes
  `expectTouchTarget`.
- Logical styles and tokens: a grep of `ActionBar.tsx` for `marginLeft/Right`, `paddingLeft/Right`, `left:`, `right:`
  and hex colours found nothing.
- The test change is only what the decision needs: one test file, one test replaced (with its header comment and the
  unused `ext` import); the test is not vacuous (the red above fails on `transparent` against `#DFE0FF`).
- No caller other than the `index.ts` export (`git grep ActionBar`); 05 names no screen with a text second action;
  "one primary per screen" still holds, the pill is not a primary.
- Not covered: the mockup itself (`actionbar-pill.html` is outside the repo); checked against the student's quoted
  words and the 07 amendment instead.
- Notes, not findings: 07 §5.1's first sentence still says "at most one `text` button", overridden by the appended
  amendment (the doc's append-only convention); the bar-height sentence (12 + 56 + 12 + inset) covers the bar without
  the second action, which with the pill is 12 + 56 + 8 + 48 + 12 + inset. Left for the student to add to the
  amendment if wanted.

This session's own re-run on `6bd5608` (`npx jest src/ui/ActionBar.test.tsx src/ui/AppButton.test.tsx` in
`apps/mobile`):

```text
PASS src/ui/ActionBar.test.tsx (27.027 s)
PASS src/ui/AppButton.test.tsx (27.333 s)

Test Suites: 2 passed, 2 total
Tests:       27 passed, 27 total
```

No code changed for this review, so no second round is required for it.

## Phone check (over USB)

N/A: no screen draws these controls yet; the gallery (part 2) is checked on the phone.

## Notes for the reviewer

- The student's choice for the forms' `ActionBar` (Wed 11 Nov 2026, "Same white slab and line") is recorded in 07 §5.1, the B05 card (BUILD-STEPS and 09 §10) and the decisions log.
- Claude's readings, to be confirmed by the student (decisions log, Thu 12 Nov 2026): the text button centred under the primary one (decided by the student the same day: a soft `secondary` `md` pill, see "Student decision, Thu 12 Nov 2026"); `ToggleChip` drawn as Material 3's filter chip (32 dp pill, `hitSlop` to 48, the `chip` role, the check on); the stepper's value in `body`, with − and + as outlined icon buttons; press feedback left to Paper's ripple (07 §3.8) instead of a Reanimated animation; the English of the 12 keys 05 §13.3 does not give (the rows' spoken names, the announcement after a swap, the counter, the seats).
- Open design points, no token yet: the route card's 1 dp line between the rows is drawn `#ECECF2` and is `outlineVariant` (`#DCDCE6`) here; the 1 dp and 2 dp line widths are written in the components (no stroke token); the 16 dp spinner and the 32 dp chip take `space.4` and `space.7`.
- `AppTextField`, `NoteField` and `AttestationItem` pass `maxFontSizeMultiplier` 0 (no cap), where Paper caps at 1.5 (07 §3.3; `src/ui/OVERRIDES.md`).

- _Thu 12 Nov 2026, after B09 (#80) merged:_ `main` was merged into this branch (`c22ff2d`; conflicts only in `docs/AI-USAGE.md` and `docs/decisions-log.md`, both sides kept). `pnpm verify` ran on a fresh local stack on `8bd198c`, a rebase of the same commits whose tree is byte-identical to `c22ff2d` (`git diff --quiet 8bd198c c22ff2d`): `verify-exit=0`.

  ```
  packages/i18n test:       Tests  5 passed (5)
  packages/design-tokens test:       Tests  465 passed (465)
  apps/console test:       Tests  39 passed (39)
  apps/mobile test: Tests:       248 passed, 248 total
  tools test:       Tests  628 passed (628)
  Files=7, Tests=388,  6 wallclock secs ( 0.37 usr  0.38 sys +  0.21 cusr  0.42 csys =  1.38 CPU)
  Result: PASS
  Tests  69 passed (69)
  ```
