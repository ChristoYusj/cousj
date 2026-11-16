# Step record

<!--
The step record (S0-163; design 09 §3.2). This is evidence/steps/b05b/display-lists.md: another pull request
that carries the Step: id B05b (design 09 §2.4); record.md is kept for the step's last PR. Every output here
is pasted from a real run. Fictitious data only.
-->

## Step

Step: B05b · Theme, primitives and gallery, part 4 of 5: the display and list primitives (this file; `theme.md` is part 1, `actions-inputs.md` part 3, `record.md` is kept for the step's last PR)
Issue: #73
Design: 07 §5.5 (`TripCard`'s states, `TripRow`, S0-69, S0-71), §5.7 (`VerifiedBadge`, `CountBadge`, `StatusChip`, S0-35, S0-38, S0-62, S0-69), §5.13 (`Avatar`), §3.4 (`size.iconTile`, 44 dp in list rows), §11.3, §11.4; 05 §4.6 (`Card`, `ListRow`, `Avatar`, the badges, `TripRow`); BUILD-STEPS B05 (S0-69, S0-71, S0-164); the B05 plan's slice B05f
Lanes on the pull request: none (no screen and no flow changes; the gallery and its screenshots come with part 2)

## Goal and scope

The primitives that show things and list them, in `apps/mobile/src/ui`: `Card` (Paper's elevated `Card`, white, radius 16 set explicitly, padding 16; with `onPress` the whole card is one button whose name the type requires; disabled at 38 %), `ListRow` (56 dp with one line, 72 with two, its one name composed from its visible text, a decorative leading node, a chevron), `Avatar` (Paper's `Avatar.Text`, the initials of the full name, 32 / 40 / 64, hidden beside the name), `CountBadge` (Paper's `Badge`; red, `error` with `onError`, 16 dp on Android and 18 pt on iOS, or the card's navy tint; the number in the `chip` role; "9+" at most; read by its name, or hidden when the tab or the bell reads the count), `VerifiedBadge` (inline: the 18 dp teal check named "Verified", or hidden inside a row read as one; card: the check, the word and `person.verifiedExplainer`; nothing at all when `verified` is false), `StatusChip` (no pill: the 18 dp icon and the word in the state's ink, six inks; text, never a button) and `TripRow` (a white card per trip: the 44 dp tile, the place, the time over the person with the check kept with the last word, or over the passengers, a chevron, the state centred under a 1 dp line; one button with one composed name; preformatted strings only). With them `IconTile`'s 44 dp row size (`inRow`), three i18n keys (`common.count.overflow`, `common.verified`, `person.verifiedExplainer`) and three rows of `src/ui/OVERRIDES.md`. In plain words: the cards, rows, badges and the Trips list's row now exist, each tested the way a screen reader finds it.

Left out, each for a named later place: the gallery's display page with the long-name cases and its screenshots in the four settings (the gallery, `features/dev` and `e2e/maestro/gallery.yaml`, does not exist on `main` yet: it is part 2; the long-name cases are tests here: a 40-character name in `ListRow` and `TripRow`, the check kept with the last word); the exhaustive `Record<Status, StatusVisual>` table of 07 §5.7 (with the status enums and `@cousj/schemas`); the "Late" suffix of a passenger's cancellation (with that table); the X1 photo `Avatar.Image` (X1); `PersonRow`, `TripCard` and the seats chip (their own steps). `pnpm verify` is not run in this lane (other lanes share the PC; the verify block below is left for the lane that opens the PR).

About 1,150 changed lines expected by the plan; this branch (about 1,250 with this record and the docs, 515 of them tests), over the ~600 guide, inside the five-part split the B05b plan already made.

## Brief and concept rows

None: no row of `docs/rcm.yaml` names B05 or B05b.

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA on the branch after its rebase on `main` (Thu 12 Nov 2026; it was `3f7e083` before): `cbdab7a91c5f95282234e2b32f14e86b6175fbc1` (`test(mobile): the display and list primitives, B05b part 4`)

Red output of that commit (trimmed to the failing assertions). Run on Thu 12 Nov 2026 in the worktree, with no implementation file present:

```text
=== apps/mobile: npx jest --ci src/ui/Card src/ui/ListRow src/ui/Avatar src/ui/CountBadge src/ui/VerifiedBadge src/ui/StatusChip src/ui/TripRow src/ui/IconTile ===
FAIL src/ui/Avatar.test.tsx
    Cannot find module './Avatar' from 'src/ui/Avatar.test.tsx'
FAIL src/ui/StatusChip.test.tsx
    Cannot find module './StatusChip' from 'src/ui/StatusChip.test.tsx'
FAIL src/ui/CountBadge.test.tsx
    Cannot find module './CountBadge' from 'src/ui/CountBadge.test.tsx'
FAIL src/ui/Card.test.tsx
    Cannot find module './Card' from 'src/ui/Card.test.tsx'
FAIL src/ui/ListRow.test.tsx
    Cannot find module './ListRow' from 'src/ui/ListRow.test.tsx'
FAIL src/ui/TripRow.test.tsx
    Cannot find module './TripRow' from 'src/ui/TripRow.test.tsx'
FAIL src/ui/VerifiedBadge.test.tsx
    Cannot find module './VerifiedBadge' from 'src/ui/VerifiedBadge.test.tsx'
FAIL src/ui/IconTile.test.tsx (164.099 s)
Test Suites: 8 failed, 8 total
Tests:       1 failed, 5 passed, 6 total

=== the one failed test, src/ui/IconTile.test.tsx ===
    × in a list row is 44 dp, the same radius (07 §3.4, §4; B05b part 4) (5 ms)
    - height: 44;
    - width: 44;
    + height: 48;
    + width: 48;
```

Two test commits follow the red one, and neither changes an assertion (see "Open questions for the student", item 1): `ba0a70bab46226a6b192c4c17ebe25e94634b233` (`test(mobile): the long-name fixture is 40 characters, as its test says`: the fixture `LONG` was 41 characters, and the `ListRow` test's own `toHaveLength(40)` caught it on the first green run: `Expected length: 40, Received length: 41`; one letter fewer in `ListRow.test.tsx` and the same string in `TripRow.test.tsx`), and, inside the implementation commit, the tests' visible strings moved into constants (`HINT` in `Card.test.tsx`, `CONFIRMED` in `StatusChip.test.tsx`) and `TripRow.test.tsx`'s no-break space written as `String.fromCharCode(0xa0)`, because the lint rails (`no-restricted-syntax`, the i18n rail; `no-irregular-whitespace`) refused them.

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA on the branch after its rebase on `main`: `32b1e5c51435de7f65338b674b86c8d2247e4307` (`fix(mobile): card badge named by its words, width grows with text`, the round 2 fix; before it `dfd39587`, the student's decisions of Thu 12 Nov 2026; it was `873282b` before the review and `c79da19`, the round 1 fix, before the decisions)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
`pnpm verify` on df1223a (the branch head; nothing but the record changed after it), Thu 12 Nov 2026, with nothing else running on the PC:
```

$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm db:test && pnpm db:lint && pnpm db:advisors && pnpm idp:test
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test: Tests 5 passed (5)
packages/design-tokens test: Tests 465 passed (465)
apps/console test: Tests 39 passed (39)
apps/mobile test: Test Suites: 35 passed, 35 total
apps/mobile test: Tests: 331 passed, 331 total
tools test: Tests 669 passed (669)
Files=7, Tests=388, 1 wallclock secs ( 0.08 usr 0.04 sys + 0.07 cusr 0.10 csys = 0.29 CPU)
Result: PASS
Tests 69 passed (69)
verify-exit=0

```

```

The checks this lane could run (Thu 12 Nov 2026, on `873282b` with this record's docs in the tree), pasted:

```text
$ npx jest --ci src/ui src/test          (apps/mobile)
Test Suites: 22 passed, 22 total
Tests:       215 passed, 215 total
$ the same with coverage of src/ui (text reporter, the new files)
 Avatar.tsx          |     100 |       75 |     100 |     100 | 20-30
 Card.tsx            |     100 |      100 |     100 |     100 |
 CountBadge.tsx      |     100 |      100 |     100 |     100 |
 IconTile.tsx        |     100 |      100 |     100 |     100 |
 ListRow.tsx         |     100 |    92.85 |     100 |     100 | 75
 StatusChip.tsx      |     100 |      100 |     100 |     100 |
 TripRow.tsx         |     100 |      100 |     100 |     100 |
 VerifiedBadge.tsx   |     100 |      100 |     100 |     100 |
$ pnpm lint                 $ eslint . --max-warnings 0                        (no output)
$ pnpm typecheck            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output)
$ pnpm format:check         All matched files use Prettier code style!
$ pnpm i18n:check           i18n: OK (33 keys, 49 source files)
$ pnpm tokens:check         tokens: OK (dist/ is what tokens.json builds)
$ pnpm docs:check           docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
```

Three planted mutants, each run against its tests and put back (Thu 12 Nov 2026, on `873282b`): `VerifiedBadge` drawing the word when `verified` is false, `TripRow`'s name without "Verified", `COUNT_MAX` at 10:

```text
    × inline, not earned: nothing renders, no "Verified" and no "New" (26 ms)
    × card, not earned: nothing renders, no "Verified" and no "New" (22 ms)
    × shows 10 as "9+" (53 ms)
    × shows 12 as "9+" (17 ms)
    × riding, Verified: one button with the composed name, at least 72 dp (332 ms)
    × keeps a 40-character name in full in the name, on two lines at most on screen (28 ms)
Tests:       6 failed, 16 passed, 22 total
```

One run of `src/ui src/test` printed React's "An update to Animated(View) inside a test was not wrapped in act(...)" once; two runs of the eight new suites alone printed none (`grep -c` 0 and 0), so it comes from an existing suite (Paper's animated components) and is not this part's; noted, not chased.

## Pass log

- [x] Pass 1 build: tests red → green (red above; 59 tests of the eight suites green on `873282b`, 215 in `src/ui` and `src/test`)
- [x] Pass 2 review, round 1: the independent Claude reviewer's round is done and its findings fixed or recorded (below); `/code-review high` done Thu 12 Nov 2026: five findings confirmed and fixed test-first, nine refuted ("Pass 2, /code-review high, Thu 12 Nov 2026", below)
- [x] Pass 2 review, round 2: required, because round 1 led to a fix in code that is not a test, a comment or a doc (`c79da19`, S0-163); done, no finding (below) (not security-critical: the diff touches no `security-critical` path of `.github/labeler.yml`: `apps/mobile/src/ui/**`, `packages/i18n/en.json`, docs; the card's header and 09 §3.4's list do not name it)
- [x] Pass 2 `/code-review high`, round 2: required, because its finding 1 changed code that is not a test, a comment or a doc (`252c772`, S0-163); done Thu 12 Nov 2026 by an independent Claude reviewer on the fixed diff: four findings confirmed and fixed test-first (`fb8d2b4`, `1cadc95`, `35800076`), one refuted ("Round 2, an independent Claude reviewer on the fixed diff, Thu 12 Nov 2026", below); the last round S0-163 allows
- [x] Pass 2 `/security-review` with the independent cross-check: N/A, not security-critical (the same reasons)
- [x] Pass 3 verify: `pnpm verify` green (above)
- [x ] Pass 4 document and evidence: `CHANGELOG.md`, `docs/AI-USAGE.md`, `docs/steps-status.yaml` (B05b's notes: part 4) and `docs/steps.md` regenerated, `src/ui/OVERRIDES.md` and this record done; after the student's decisions (Thu 12 Nov 2026) the decisions log has nine rows, one per question, and 07 §3.3, §3.4, §5.5, §5.7 and §15 have dated notes (below); pass 3 verify is green (above)
- Review record:

### Round 1, an independent Claude reviewer, Thu 12 Nov 2026

The reviewer read `git diff origin/main...HEAD` (`3f7e083..668b015`) read-only and sent three findings. Each was checked before any code changed; the fixes are `2bc0c81` (the red test) and `c79da19` (the fix). No existing test changed.

1. **MEDIUM, tokens only: `ListRow` hard-coded 56 / 72 and said "no token holds them", but the tokens exist.** Confirmed by a command:

   ```text
   $ grep -n "cardPadding\|listRowOneLine\|listRowTwoLine" packages/design-tokens/dist/tokens.ts apps/mobile/src/ui/AttestationItem.tsx
   packages/design-tokens/dist/tokens.ts:527:    "cardPadding": 16,
   packages/design-tokens/dist/tokens.ts:530:    "listRowOneLine": 56,
   packages/design-tokens/dist/tokens.ts:531:    "listRowTwoLine": 72,
   apps/mobile/src/ui/AttestationItem.tsx:40:        minHeight: tokens.layout.listRowOneLine,
   ```

   No red test is possible: the tokens hold the literals' values (56, 72, 16), so every height and padding assertion passes before and after. The proof is the grep above, and the existing assertions (`ListRow` 56 and 72, `TripRow` at least 72, `Card`'s padding 16) show the values did not move. Fix in `c79da19`: `ListRow`'s `minHeight` is `tokens.layout.listRowOneLine` / `listRowTwoLine` (the two constants and the "no token" comment are gone), `TripRow`'s `ROW_MIN` is `tokens.layout.listRowTwoLine`, and `Card` pads with `tokens.layout.cardPadding`. Open question 4 below is corrected. `src/ui/OVERRIDES.md` has no `ListRow` row (it is our own composite, not a Paper override), so nothing there claimed "no token". The 44 dp row tile and `CountBadge`'s 16 / 18 really have no token and stay in question 4.

2. **LOW, visual: `CountBadge` erased Paper's line height while its comment said it kept it.** `{ ...textStyle('chip', …), lineHeight: undefined }` comes last in Paper's style array, and flattening copies the undefined key over Paper's `lineHeight: size / fontScale`. Proved by a new test in `CountBadge.test.tsx` (`2bc0c81`), red on the old code:

   ```text
   $ npx jest --ci src/ui/CountBadge.test.tsx          (apps/mobile, on 2bc0c81)
       × keeps Paper's line height, which centres the number, not the chip role's (8 ms)
     ● CountBadge (07 §5.7) › keeps Paper's line height, which centres the number, not the chip role's
       expect(received).toBeDefined()
       Received: undefined
         at Object.toBeDefined (src/ui/CountBadge.test.tsx:67:24)
   Tests:       1 failed, 11 passed, 12 total
   ```

   Fix in `c79da19`: the role's style is copied and its `lineHeight` deleted (`delete chip.lineHeight`), so the key is absent and Paper's own stays. The reviewer's destructuring form (`const { lineHeight: _x, ...chip }`) was refused by the lint rail (`@typescript-eslint/no-unused-vars`). Green:

   ```text
   $ npx jest --ci src/ui/CountBadge.test.tsx          (apps/mobile, on c79da19)
       √ keeps Paper's line height, which centres the number, not the chip role's (8 ms)
   Tests:       12 passed, 12 total
   ```

3. **LOW, a design question, not a code defect: `ListRow` never cuts its title, where 07 §3.3 says names and place labels wrap to 2 lines, then an ellipsis; `TripRow`'s place has no limit either.** Confirmed by reading: `ListRow.test.tsx` asserts `numberOfLines` is undefined on a 40-character name, `TripRow.tsx` sets `numberOfLines={2}` on the person only, and 07 §3.3 (`docs/design/07-ui-design-system.md:495`) states the rule. Not fixed: the change turns a written test the other way, which is the student's call (CLAUDE.md "Stop and ask"), and neither the card nor 07 says whether a `ListRow` title is ever a member name or a place. Recorded as open question 9 below; the code stays as it is (no text is cut), the most conservative choice until the student decides.

Checks after the fix (Thu 12 Nov 2026, on `c79da19`), pasted:

```text
$ npx jest --ci src/ui/CountBadge.test.tsx src/ui/ListRow.test.tsx src/ui/Card.test.tsx src/ui/TripRow.test.tsx   (apps/mobile)
Test Suites: 4 passed, 4 total
Tests:       29 passed, 29 total
$ npx jest --ci src/ui src/test          (apps/mobile)
Test Suites: 22 passed, 22 total
Tests:       216 passed, 216 total
$ npx eslint --max-warnings 0 apps/mobile/src/ui/{Card,ListRow,TripRow,CountBadge}.tsx   (no output)
$ pnpm typecheck            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output)
$ pnpm format:check         All matched files use Prettier code style!
$ pnpm tokens:check         tokens: OK (dist/ is what tokens.json builds)
$ pnpm i18n:check           i18n: OK (33 keys, 49 source files)
```

Round 1 led to a fix in code that is not a test, a comment or a doc (`c79da19`), so a second round on the fixed diff is required (S0-163).

### Round 2, an independent Claude reviewer, Thu 12 Nov 2026

The reviewer read the fixed diff on `046ba5c` (7 commits ahead of `origin/main`, after `git fetch`) read-only and sent no finding. It checked that the three new token reads (`tokens.layout.cardPadding`, `listRowOneLine`, `listRowTwoLine`) are real keys holding 16, 56 and 72; that no new literal, left or right property or literal colour came in; that the 48 dp minimums, roles, names, hidden nodes and the Verified mark are untouched; and that `CountBadge` copies the role's style before `delete chip.lineHeight`, so the shared style from `textStyle()` is not changed. It noted a 126-character comment line in `ListRow.tsx` and did not report it: 12 lines of `apps/mobile/src/ui/*.tsx` already exceed 110 characters, no max-len or printWidth rule applies, and `format:check` and eslint are green. Round 1's finding 3 stays open question 9 and was not re-reported.

No finding, so no code changed in round 2. The targeted run on `046ba5c`, pasted:

```text
$ npx jest --ci src/ui/CountBadge.test.tsx src/ui/ListRow.test.tsx src/ui/Card.test.tsx src/ui/TripRow.test.tsx   (apps/mobile)
PASS src/ui/Card.test.tsx (19.19 s)
PASS src/ui/CountBadge.test.tsx (19.503 s)
PASS src/ui/ListRow.test.tsx (19.5 s)
PASS src/ui/TripRow.test.tsx (19.723 s)
Test Suites: 4 passed, 4 total
Tests:       29 passed, 29 total
```

Round 2 was the last round allowed (at most two, S0-163); the review is clean.

## Student decisions applied, Thu 12 Nov 2026

The open questions 1 to 9 below are decided: the student delegated the technical-only choices to Claude (Thu 12 Nov 2026) and the design answers the rest. Each is a row of `docs/decisions-log.md` and is marked "Decided" under its question. Applied test-first: the red commit `a86426d49fbef2d5ee8f18b677b6fc1d4ec05c02` (`test(mobile): the student's decisions for the display primitives`), then the fix `dfd39587c5c793989e849568f0758430a00520c3` (`fix(mobile): tokens v1.12 sizes, card badge words, two-line titles`).

What changed:

- Tokens v1.12 (`packages/design-tokens/tokens.json`, `dist/tokens.ts` rebuilt by `pnpm tokens:build`; `tokens.css` and `map-colors.json` unchanged): `size.iconTileRow` 44 and `size.countBadge` (`android` 16, `ios` 18), with a changelog entry; `build.test.ts`'s documented-values test gains the two expectations, none removed. No colour, type or contrast pair changed; no text role added.
- `StatusChip`: the word takes `font.role.sectionTitle`, which holds exactly 05 §4.6's "secondary size, semibold" (14/20 500 on Android, 15/20 600 on iOS); `accessibilityRole="text"` keeps it from being read as a header (`AppText` marks `sectionTitle` as one).
- `IconTile`'s row tile reads `size.iconTileRow`; `CountBadge`'s red badge reads `size.countBadge`.
- `CountBadge` `card`: the count with its words, `common.count.requests_one` / `_other` ("1 request", "3 requests"), navy tint, the `chip` role, `size.badgeHeight` high with `space.2` side padding, never capped, read by its words when no name is given; nothing at 0.
- `ListRow`'s title and `TripRow`'s place: `numberOfLines={2}`.
- Docs: 07 §3.3 (`sectionTitle` row), §3.4 (`size.iconTile` row, a `size.countBadge` row), §5.5 (`TripRow`: `#ECECF2` is not a token, so `outlineVariant`; `pin.driver`; the readings), §5.7 (`CountBadge`, `StatusChip`), §15 (a tokens v1.12 row), all dated Thu 12 Nov 2026; `src/ui/OVERRIDES.md`'s `CountBadge` row; `CHANGELOG.md`; `docs/AI-USAGE.md`.

Tests that changed, disclosed (CLAUDE.md "a test would have to change after it was written"; each change was decided and makes the test stricter or matches the design):

- `ListRow.test.tsx`: the long-name test expected `numberOfLines` undefined; it now expects 2, and its title says so (decision 9).
- `CountBadge.test.tsx`: "on a card: the navy tint" found the text "3"; it now finds "3 requests" (decision 5), with the same colour assertions. In the fix commit one more change, for the lint rail only: `pnpm lint` failed on round 1's line-height test (`@typescript-eslint/no-unsafe-assignment` on `StyleSheet.flatten(...props.style)`, present since `2bc0c81`; round 1 had linted the components, not the tests), so the style is cast to `StyleProp<TextStyle>` first; no assertion changed.
- `build.test.ts`: two keys added to an expectation, and its title names §5.7.

Red output of `a86426d` (Thu 12 Nov 2026, in the worktree, trimmed to the failing assertions):

```text
$ npx jest --ci src/ui/CountBadge src/ui/StatusChip src/ui/TripRow src/ui/ListRow src/ui/IconTile   (apps/mobile)
FAIL src/ui/IconTile.test.tsx (25.225 s)
  ● IconTile (07 §4) › in a list row takes its size from size.iconTileRow (tokens v1.12, B05b decision 4)
    Expected: 44
    Received: undefined
FAIL src/ui/StatusChip.test.tsx (25.23 s)
  ● StatusChip (07 §5.7) › on ios the word is the secondary size, semibold: sectionTitle’s style (05 §4.6), not a header
      fontSize: 15;
    - fontWeight: "600";
    + fontWeight: "400";
      lineHeight: 20;
  ● StatusChip (07 §5.7) › on android the word is the secondary size, semibold: sectionTitle’s style (05 §4.6), not a header
      fontSize: 14;
    - fontWeight: "500";
    + fontWeight: "400";
      lineHeight: 20;
FAIL src/ui/ListRow.test.tsx (26.037 s)
  ● ListRow (05 §4.6) › keeps a 40-character name in full in its name, on two lines at most on screen (07 §3.3)
    Expected: 2
    Received: undefined
FAIL src/ui/CountBadge.test.tsx (26.074 s)
  ● CountBadge (07 §5.7) › red on ios: its height is the size.countBadge token (tokens v1.12, B05b decision 4)
    Expected: {"android": 16, "ios": 18}
    Received: undefined
  ● CountBadge (07 §5.7) › red on android: its height is the size.countBadge token (tokens v1.12, B05b decision 4)
  ● CountBadge (07 §5.7) › on a card: the count with its words in the navy tint (07 §5.5, §5.7)
    Unable to find an element with text: 3 requests
  ● CountBadge (07 §5.7) › on a card: the chip role, at the badges’ height (size.badgeHeight)
  ● CountBadge (07 §5.7) › on a card shows 1 as "1 request": plural words, no "9+"
  ● CountBadge (07 §5.7) › on a card shows 9 as "9 requests": plural words, no "9+"
  ● CountBadge (07 §5.7) › on a card shows 12 as "12 requests": plural words, no "9+"
  ● CountBadge (07 §5.7) › on a card without a name it is read by its words, not hidden
FAIL src/ui/TripRow.test.tsx (26.201 s)
  ● TripRow (07 §5.5) › keeps a long place in full in the name, on two lines at most on screen (07 §3.3)
    Expected: 2
    Received: undefined
Test Suites: 5 failed, 5 total
Tests:       13 failed, 36 passed, 49 total

$ pnpm tokens:test
       × layout and size have the documented values (07 §3.4, §5.7, §5.12) 26ms
AssertionError: expected { touchMin: 48, iconSm: 18, …(19) } to match object { touchMin: 48, iconSm: 18, …(18) }
-   "countBadge": {
-     "android": 16,
-     "ios": 18,
-   },
-   "iconTileRow": 44,
 Test Files  1 failed | 1 passed (2)
      Tests  1 failed | 464 passed (465)
```

Green output on `dfd3958` (Thu 12 Nov 2026, in the worktree), pasted:

```text
$ pnpm tokens:build
tokens: wrote packages/design-tokens/dist/tokens.ts
tokens: wrote packages/design-tokens/dist/tokens.css
tokens: wrote packages/design-tokens/dist/map-colors.json
$ npx jest --ci src/ui/CountBadge src/ui/StatusChip src/ui/TripRow src/ui/ListRow src/ui/IconTile   (apps/mobile)
Test Suites: 5 passed, 5 total
Tests:       49 passed, 49 total
$ npx jest --ci src/ui src/theme          (apps/mobile; after the lint cast)
PASS src/theme/theme.test.ts (45.535 s)
PASS src/ui/Avatar.test.tsx (73.436 s)
PASS src/ui/AppButton.test.tsx (75.854 s)
PASS src/ui/AttestationItem.test.tsx (74.332 s)
PASS src/ui/AppIconButton.test.tsx (74.787 s)
PASS src/ui/RouteCard.test.tsx (75.56 s)
PASS src/ui/StatusChip.test.tsx (74.911 s)
PASS src/ui/AppText.test.tsx (74.526 s)
PASS src/ui/TripRow.test.tsx (74.97 s)
PASS src/ui/ListRow.test.tsx (75.256 s)
PASS src/ui/ActionBar.test.tsx (76.463 s)
PASS src/ui/NoteField.test.tsx (77.485 s)
PASS src/theme/AppThemeProvider.test.tsx (80.884 s)
PASS src/ui/AppTextField.test.tsx (78.595 s)
PASS src/ui/icons.test.ts
PASS src/ui/CountBadge.test.tsx (80.601 s)
PASS src/ui/SeatStepper.test.tsx (38.369 s)
PASS src/ui/VerifiedBadge.test.tsx (9.696 s)
PASS src/ui/IconTile.test.tsx (8.854 s)
PASS src/ui/Card.test.tsx (8.635 s)
PASS src/ui/AppIcon.test.tsx (8.638 s)
PASS src/ui/ToggleChip.test.tsx (8.821 s)
Test Suites: 22 passed, 22 total
Tests:       233 passed, 233 total
$ pnpm tokens:test
 Test Files  2 passed (2)
      Tests  465 passed (465)
$ pnpm lint                 $ eslint . --max-warnings 0                        (no output; before the cast: 1 error, CountBadge.test.tsx 66:11 @typescript-eslint/no-unsafe-assignment)
$ pnpm typecheck            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output)
$ pnpm format:check         All matched files use Prettier code style!
$ pnpm docs:check           docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check           i18n: OK (35 keys, 49 source files)
$ pnpm tokens:check         tokens: OK (dist/ is what tokens.json builds)
```

`pnpm verify` is not run in this lane ((above) above stays). These changes touch code that is not a test, a comment or a doc after review round 2, the last round S0-163 allows; whether they need a review pass of their own is for the lane that opens the PR.

## Pass 2, /code-review high, Thu 12 Nov 2026

`/code-review high` ran on the step's diff; each candidate went to an adversarial verifier. Five findings were confirmed, nine refuted. Fixed test-first: the red commit `4980877d7bc5838cc4024af93c1c7641eb57764d` (`test(mobile): pass 2 findings, badge growth, row dimming, tabular time`), then the fix `252c772df6ad907cd3a0e0ab46f042956519e06a` (`fix(mobile): badges grow with text, row dims at 38 %, tabular time`).

### Confirmed findings

1. **MEDIUM, `CountBadge.tsx`: neither variant grows with the text.** Paper's `Badge` (`node_modules/react-native-paper/src/components/Badge.tsx`) sets `height: size`, `lineHeight: size / fontScale`, `numberOfLines={1}` and `overflow: 'hidden'`, against 07 §5.7 ("min-height 24 dp (`size.badgeHeight`) that grows with the text") and 07 §3.3 (scaling stays on; `maxFontSizeMultiplier = 1.5` only for "Android tab labels, chips inside the map and the stop-number glyph", so 07 names no cap for badges). `textStyle()` also drops the `chip` role's iOS `dynamicTypeRamp`, and `CountBadge` never set it. **Proof:** a probe with `useWindowDimensions` mocked to `fontScale: 2` printed Paper's flattened style for the red badge: `{"height":18,"lineHeight":9,"fontSize":12,"overflow":"hidden","numberOfLines":1}`: a 12 pt number scaled to 24 inside a fixed 18 pt box with its overflow hidden, so it is clipped. **Red:** five new tests in `CountBadge.test.tsx` ("at 200 % text"): `expect(style.height).toBeUndefined()` received 18 (red, iOS), 16 (red, Android), 24 and 24 (card); the iOS ramp test received `undefined` for `caption1`. **Fix:** `CountBadge` keeps Paper's `Badge` and overrides `height` (unset), `minHeight: size`, the chip role's own line height centred by `paddingVertical: (size − lineHeight) / 2` (1 on iOS and 0 on Android for the red badge, 4 for the card), `borderRadius: radius.full` so the pill stays a pill when it grows, `numberOfLines={0}`, and `dynamicTypeRamp` from `font.role.chip.ios` on iOS. **Existing tests changed, flagged for the student (CLAUDE.md "a test would have to change after it was written"):** five assertions of this step's own `CountBadge.test.tsx` asserted the fixed height the finding removes; `height` became `minHeight` with the same token (`size.countBadge.ios` 18, `.android` 16, both through the token test, and `size.badgeHeight` 24), and the round-1 test "keeps Paper's line height, which centres the number, not the chip role's" became "centres the number: the chip role's line height, padded to the badge's size" (it asserts the role's line height and the padding), with a comment naming the change. No assertion was dropped. `src/ui/OVERRIDES.md`'s `CountBadge` row says the same.
2. **MEDIUM, `ListRow.test.tsx`: "may lead with a hidden tile" passed with `leading` dropped.** **Proof (planted, local run, reverted):** with `ListRow.tsx`'s leading node replaced by `{null}`, the old test passed: `√ ends with a hidden chevron and may lead with a hidden tile`, `Tests: 4 skipped, 1 passed`. **Strengthened (test only):** the `IconTile` gets `testID="row-tile"`; the test asserts it is drawn (`getByTestId('row-tile', { includeHiddenElements: true })` and its glyph with hidden elements) and keeps the negative check that the screen reader skips it. With the same planted change the new test fails: `× ends with a hidden chevron and may lead with a hidden tile`, `Unable to find an element with testID: row-tile`. Green on the real component.
3. **LOW, `ListRow` disabled state.** Only the title and the supporting line turned `onSurfaceDisabled`; the leading node and the chevron stayed at full ink, unlike `Card` (07 §3.8 "Disabled content 38 %"). **Red:** "disabled: its whole content, the tile and the chevron too, at 38 %" and "enabled: its content at full opacity": `Unable to find an element with testID: list-row-content`. **Fix:** the row's content `View` (`list-row-content`) holds the tile, the texts and the chevron and takes `opacity: DISABLED` (0.38) when disabled, as `Card.tsx` does; the texts keep their normal inks (`onSurfaceDisabled` under the opacity would dim them twice).
4. **LOW, `TripRow.tsx`: the time line had no tabular figures** (07 §3.3: "Numbers that align (times, ETAs, amounts, seat counts, counters) use `fontVariant: ['tabular-nums']`"). **Red:** "the time line uses tabular figures": `fontVariant: ["tabular-nums"]` expected, not received. **Fix:** the time `AppText` adds `fontVariant: ['tabular-nums']` to its style (`fontVariant` is not one of the typography keys the role owns).
5. **LOW, reuse: `RIPPLE = 0.12` and the hidden-node props are copied across `Card`, `ListRow`, `AppButton`, `RouteCard`, `ToggleChip`, `IconTile`.** No shared constant existed in `src/ui` or `src/theme` (`colour.ts` holds only `withAlpha`). **Fix:** a new `src/ui/state.ts` holds `RIPPLE`, `DISABLED` and `hiddenFromAccessibility`, used by `Card` and `ListRow` only (the files of this step's diff); a refactor, so no red test: the suites of both stay green. **Follow-up (not done here, outside the step's diff):** `AppButton.tsx` (`RIPPLE`), `RouteCard.tsx`, `ToggleChip.tsx` and `IconTile.tsx` (their own ripple values or `hidden` objects) still keep their copies; move them to `state.ts` in a later step.

### Refuted candidates (one line each)

1. `TripRow.tsx` l.90, the Verified check cut by the two-line ellipsis of a long name: 07 §3.3 asks for the truncation and "the check stays with the last word" is a wrap rule the NBSP meets; the full name and "Verified" stay in the accessible name; no layout proof in Jest.
2. `VerifiedBadge.tsx` l.26, nested Text spans ignore accessibility props: the only nested use (`TripRow`) is `decorative` and the row's name says "Verified"; the failure needs a hypothetical future caller.
3. `CountBadge.tsx` l.42, a caller's label can replace the card's words, and NaN: negatives already show nothing; NaN and the label override are out-of-contract input or hypothetical misuse, with no caller in the diff.
4. `CountBadge.tsx` l.45, the card badge inherits Paper's `alignSelf: 'flex-end'` and takes no style: neither 07 §5.5 nor §5.7 places the badge, and no caller exists yet (the driverTrip card is B36); a wrapper `View` places it.
5. `StatusChip.tsx` l.34, no "Late" suffix: the suffix belongs to the `cancelled_by_passenger` row of the status table, deferred with that table to a named later step (recorded here); no caller needs it.
6. `TripRow.tsx` l.91, the same ellipsis-cuts-the-check claim as 1: refuted for the same reasons (the design's truncation rule; the accessible name keeps the mark).
7. `CountBadge.tsx` l.45, the card badge cannot grow: this verifier read 07 §5.7's min-height sentence as the custom badges' rule and the `CountBadge` row as the specific one; confirmed finding 1 (07 §3.3's scaling rule and the fontScale-2 probe) was fixed anyway, so the card badge now grows too.
8. `Card.test.tsx` l.86, "cannot be pressable without a name" proves the opposite at runtime: it is a type-level test enforced by `tsc` in `typecheck` (an unused `@ts-expect-error` is TS2578); the runtime assertion only gives it a body.
9. `CountBadge.tsx` l.33, NaN or non-integer counts render: no caller passes a count yet, and server data reaches the app only through `@cousj/api-client` parsed by `@cousj/schemas`; defensive hardening, not a defect.

### Red, on `4980877` (failures only)

```text
$ npx jest --ci src/ui/CountBadge.test.tsx src/ui/ListRow.test.tsx src/ui/TripRow.test.tsx   (apps/mobile)
FAIL src/ui/ListRow.test.tsx
    Unable to find an element with testID: list-row-content      (disabled at 38 %)
    Unable to find an element with testID: list-row-content      (enabled at full opacity)
FAIL src/ui/TripRow.test.tsx
    - fontVariant: [ "tabular-nums" ]                            (the time line)
FAIL src/ui/CountBadge.test.tsx
    expect(received).toBeUndefined()  Received: 18               (red, iOS, fontScale 2)
    expect(received).toBeUndefined()  Received: 16               (red, Android)
    expect(received).toBeUndefined()  Received: 24               (card, iOS)
    expect(received).toBeUndefined()  Received: 24               (card, Android)
    Expected: "caption1"  Received: undefined                    (the iOS ramp)
Test Suites: 3 failed, 3 total
Tests:       8 failed, 32 passed, 40 total
```

### Green, on `252c772`

```text
$ npx jest --ci src/ui src/theme   (apps/mobile)
Test Suites: 22 passed, 22 total
Tests:       241 passed, 241 total        (233 before pass 2, plus the 8 new tests)
$ pnpm tokens:test
 Test Files  2 passed (2)
      Tests  465 passed (465)
$ pnpm lint                 $ eslint . --max-warnings 0   (no output)
$ pnpm typecheck            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output)
$ pnpm format:check         All matched files use Prettier code style!
$ pnpm docs:check           docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check           i18n: OK (35 keys, 50 source files)
```

`pnpm verify` is not run in this lane ((above) stays). Finding 1 changed code that is not a test, a comment or a doc; whether `/code-review high` needs a second round on the fixed diff is for the lane that opens the PR (S0-163 allows at most two).

### Round 2, an independent Claude reviewer on the fixed diff, Thu 12 Nov 2026

Required, because finding 1 above changed code that is not a test, a comment or a doc (S0-163). An independent Claude reviewer read the fixed diff (to `7ae8aee`); each candidate went to an adversarial verifier. Four findings were confirmed, one refuted. Fixed test-first: the red commit `fb8d2b4c86447f21cbc4941c625810e17a453a8f` (`test(mobile): round 2 findings, card name, badge width, centring`), a second test commit `1cadc95328c7162f15d0e098ef1564141ea07798` (`test(mobile): the 200 % badge block mocks the window it claims`), then the fix `3580007613f2a5b116099e5d70435ac365d83919` (`fix(mobile): card badge named by its words, width grows with text`).

#### Confirmed findings

1. **MEDIUM, `CountBadge.tsx` l.44: on a card, a caller's `accessibilityLabel` replaced the visible words** (`name = accessibilityLabel ?? words`), against 07 §5.7's amendment (a card badge is "read by its words") and WCAG 2.5.3 (the visible "3 requests" is not part of the name "3 new requests", so "tap 3 requests" by voice control finds nothing). The test "on a card: the count with its words in the navy tint" passed exactly that mismatched pair and checked no name. No caller exists yet (latent; the driverTrip card is B36). **Proof:** the code path above; the test rendered `<CountBadge count={3} variant="card" accessibilityLabel={NAME} />` with `NAME = '3 new requests'`. **Red:** a new test "on a card a name cannot replace its words" (with `@ts-expect-error` on the label): `Expected: "3 requests"`, `Received: "3 new requests"`; and `tsc` on the red commit: `CountBadge.test.tsx(122,7): error TS2578: Unused '@ts-expect-error' directive.` **Fix:** `CountBadgeProps` is a discriminated union: `variant: 'card'` has `accessibilityLabel?: never`; at runtime a card's name is always its words (`name = red ? props.accessibilityLabel : words`). **A test written in this step changed to match the design (disclosed, CLAUDE.md "a test would have to change after it was written"):** "on a card: the count with its words in the navy tint" no longer passes a name and now also asserts the badge's `accessibilityLabel` is `'3 requests'` (stricter; same colour assertions).
2. **LOW, `CountBadge.tsx` l.58: the width floor stayed Paper's `minWidth: size`** while the height grows with the text, so a one-digit red badge at large text was an upright lozenge (about 20 × 32 on Android at fontScale 2) under `radius.full`. **Proof:** Paper 5.15.3's `Badge.tsx` sets `minWidth: size`; `CountBadge`'s style (merged after it) never set `minWidth`. **Red:** "on ios / on android the width floor grows with the text: a one-digit badge stays a circle" (fontScale 2): `Expected: 34, Received: 18` (iOS) and `Expected: 32, Received: 16` (Android). **Fix:** `minWidth: Math.max(size, line × fontScale + 2 × padding)`, with `fontScale` from `useWindowDimensions()`; at 100 % it stays `size` (new tests "at 100 % the width floor is the size", iOS and Android).
3. **LOW, `CountBadge.test.tsx` l.69: centring tested on iOS only, the card padding not at all, and the 200 % spy changed nothing the tests checked.** **Proof:** no `jest.replaceProperty(Platform, 'OS', …)` in that test; no `paddingVertical` assertion for the card; Paper's `lineHeight: size / fontScale` is overridden by the chip role's line height either way. Verifying the fix showed more than the finding said: the spy never reached the components at all. `jest.spyOn(ReactNative, 'useWindowDimensions')` on `import * as ReactNative` replaces the function on the test file's namespace copy, while `CountBadge` and Paper call the module's own; and Jest's React Native window already has `fontScale: 2`. A probe printing `fontScale` inside `CountBadge` under `atScale(1)` printed `FS 2`, and the new "at 100 %" tests failed against the fix (`Expected: 18, Received: 34`; `Expected: 16, Received: 32`) until the helper changed. (So pass 2's fontScale-2 probe above saw scale 2 from Jest's default window, not from its mock; its result stands.) **Fix (tests only):** the centring test runs on iOS and Android and asserts the card's padding too ((24 − 16) / 2 = 4); a new check "the chip role's line height fits in every badge size (the padding is never clamped)" asserts `chip[os].lineHeight ≤ size.countBadge[os]` and `≤ size.badgeHeight`; `atScale` now mocks `Dimensions.get` (the one object `useWindowDimensions` reads), in its own commit `1cadc95`, and the 200 % block now asserts the width floor, which depends on fontScale. The two new parametrised checks (centring on Android, the line-height invariant) pass on the old code too: they guard today's correct values, so they have no red.
4. **LOW, `src/ui/OVERRIDES.md` l.17: the `CountBadge` row did not list every override.** **Proof:** the diff adds `borderRadius: theme.radius.full` (Paper: `size / 2`, `Badge.tsx` l.99) and the row did not name it; its "Why" gave only the half-size / `onError` reason. (The verifier refuted the claim that the growth itself was unlisted: the row did say it.) **Fix (doc):** the row lists `minHeight`, the role's line height with `paddingVertical`, `numberOfLines` 0, the new `minWidth`, `borderRadius` `radius.full`, the iOS `dynamicTypeRamp` and the card's typed-out name, and its "Why" adds 07 §3.3 / §5.7 (growth) and 07 §5.7 / WCAG 2.5.3 (the card's name).

#### Refuted candidate

1. `state.ts` l.7, `RIPPLE = 0.12` cites 07 §3.8, which says pressed is 10 %: §3.8's sentence ends "Paper applies them", 07 §15 source 52 and the S0-60 fix round already take Paper's 12 % (`TouchableRipple/utils.ts:39`), `state.ts` names Paper as the source, and the constant was moved unchanged from `Card` and `ListRow`; at most a wording note for 07 §3.8, older than this step.

#### Red, on `fb8d2b4` (failures only)

```text
$ npx jest --ci src/ui/CountBadge.test.tsx   (apps/mobile)
    × on a card a name cannot replace its words (07 §5.7; WCAG 2.5.3)
      × on ios the width floor grows with the text: a one-digit badge stays a circle
      × on android the width floor grows with the text: a one-digit badge stays a circle
    Expected: "3 requests"
    Received: "3 new requests"
    Expected: 34
    Received: 18
    Expected: 32
    Received: 16
Tests:       3 failed, 30 passed, 33 total
$ npx tsc -p apps/mobile/tsconfig.json --noEmit
apps/mobile/src/ui/CountBadge.test.tsx(122,7): error TS2578: Unused '@ts-expect-error' directive.
```

On `1cadc95` with the old `CountBadge.tsx` the same three tests fail with the same values (`Tests: 3 failed, 30 passed, 33 total`).

#### Green, on `35800076`

```text
$ npx jest --ci src/ui src/theme   (apps/mobile)
Test Suites: 22 passed, 22 total
Tests:       249 passed, 249 total        (241 before round 2, plus the 8 new tests)
$ pnpm tokens:test
 Test Files  2 passed (2)
      Tests  465 passed (465)
$ pnpm lint                 $ eslint . --max-warnings 0   (no output)
$ pnpm typecheck            $ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit   (no output)
$ pnpm format:check         All matched files use Prettier code style!
$ pnpm docs:check           docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check           i18n: OK (35 keys, 50 source files)
```

Round 2 was the last round S0-163 allows (at most two). `pnpm verify` is not run in this lane ((above) stays); the fix changed code that is not a test, a comment or a doc, so the verified commit and the green output are for the lane that opens the PR.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#73, with the five-PR plan)
- [x] A2 Only files this part needs; no drive-by refactor (`IconTile` gains the optional `inRow`; `src/ui/index.ts` gains the new exports)
- [x] A3 No new dependency (Paper's `Card`, `Badge`, `Avatar.Text` and `TouchableRipple` were installed)
- [x] A4 Design followed: the open questions are decided (Thu 12 Nov 2026), applied test-first and recorded in `docs/decisions-log.md` and 07's dated notes (see "Student decisions applied")

### B. Tests

- [x] B1 Unit tests (Jest + RNTL): `Card`, `ListRow`, `Avatar`, `CountBadge`, `VerifiedBadge`, `StatusChip`, `TripRow` (`src/ui/*.test.tsx`) and a case in `IconTile.test.tsx`: by role and name, 48 dp with `expectTouchTarget`, 56 / 72 with `touchTarget`, the states, a 40-character name
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 N/A: no RPC
- [x] B4 N/A: no user-visible flow changes (no screen uses the primitives yet)
- [x] B5 Negative tests: a disabled card and row ignore a press; not earned renders nothing, no "Verified" and no "New" (both variants, and in `TripRow`); 0 shows no badge; 10 and 12 read "9+"; `@ts-expect-error` for a pressable card without a name and an ink outside the six; three planted mutants (above)
- [x] B6 Golden data: no contrast pair or golden file changed; tokens v1.12 adds two sizes (`size.iconTileRow`, `size.countBadge`) with their `build.test.ts` expectations, no value changed

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head commit is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43155247811 on 365e142 (success)
- [x] C3 No test deleted, skipped or weakened (`IconTile.test.tsx` gains a case; the fixture and lint changes above change no assertion). Two tests written in this step changed with the student's decisions, both stricter and now matching the design: `ListRow`'s long-name test expects `numberOfLines` 2 (was undefined; decision 9) and `CountBadge`'s card test finds "3 requests" (was "3"; decision 5); `build.test.ts` gains two size expectations, none removed; one cast in `CountBadge.test.tsx` for the lint rail (no assertion changed) (see "Student decisions applied")

### D. Compatibility (tier: T-min)

- [x] D1 Borrowed Android phone: N/A for this part, no screen draws the primitives yet (the gallery, part 2, shows them on the phone)
- [x] D2 N/A: no Maestro flow changed
- [x] D3 N/A: no screen changed; no native change
- [x] D4 N/A: no flow
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 Every control has a role and a name: the card and the rows are buttons named by their text (`ListRow` composes it, `Card` requires it, `TripRow` composes "place, time, person, Verified, state"); the inline check is an image named "Verified" or hidden inside a named row; the badge is read by its name or hidden; the status is text; avatars, tiles and chevrons are hidden
- [x] X2 Targets: the card 48, the rows 56 and 72, `TripRow` 72 (`expectTouchTarget`, `touchTarget`); no state by colour only (the status has its word, the badge its number, the mark its name)
- [x] X3 N/A: no screen changed (the TalkBack pass comes with the screens)
- [x] X4 N/A: no console page

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist until B50
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [x] F3 N/A: no row of 08 §23 covers the UI primitives
- [x] F4 N/A: not security-critical (the reasons above); to be checked against the PR's labels before any merge (09 §2.9)

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run is pasted (the passing `pnpm verify` is pending)
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (no data code)
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate in code or fixtures: 02 §14.3's personas (Karim Haddad, Maya Khoury, Léa Azar, Jad Tannous), a made-up long name ("Marie-Joëlle Abou Jaoudé El Khoury Sfeir"), the campus short name "CST Mar Roukoz" as a fixture value only; no role shown anywhere
- [x] Logs and notifications checked for personal data (nothing logs)
- [x] Dossier section and the 08 §2 matrix evidence path: N/A, no security control added

### G. Docs

- [x] G1 Docs per 09 §3.6: `src/ui/OVERRIDES.md`, `docs/steps.md` regenerated; the decisions log (nine rows) and 07's dated notes (§3.3, §3.4, §5.5, §5.7, §15) after the student's decisions; 07 §14's names are unchanged (no component was added or renamed)
- [x] G2 `docs/rcm.yaml`: no row names the step; `docs/steps-status.yaml` (B05b's notes: part 4), `docs/steps.md`; CHANGELOG "Unreleased"
- [x] G3 Every visible and spoken string of the components is an i18n key (3 new keys; the rows' and the states' words are the caller's); `pnpm i18n:check` green

### H. Evidence

- [x] H1 N/A: no screen draws the primitives yet; the gallery's display page and its screenshots come with part 2
- [x] H2 Every output above is pasted from a real run

## Open questions for the student (decided Thu 12 Nov 2026)

1. **A test changed after it was written** (CLAUDE.md "Stop and ask"). The long-name fixture of the red commit was 41 characters; the test's own length check caught it, and `ba0a70b` takes one letter off it (no assertion changes). The lint rails then made three test files move their visible strings into constants and write the no-break space as `String.fromCharCode(0xa0)` (in `873282b`; no assertion changes). Keep these as they are, or should the red commit be rewritten (a history rewrite of this unpushed branch)? **Decided (Thu 12 Nov 2026):** kept as it is; no assertion changed and no history is rewritten; this record discloses it.
2. **The gallery's display page** (the plan's `features/dev/pages/DisplayPage.tsx`, `e2e/maestro/gallery.yaml` and the four-setting screenshots) is not built: the gallery is part 2 and is not on `main`. Most conservative choice taken: the long-name cases are tests here, the page joins part 2's gallery. Confirm. **Decided:** confirmed; the gallery page, `gallery.yaml` and the screenshots move to B05b part 2.
3. **`StatusChip`'s word is in `secondary` at 400**, where 07 §5.7 asks the secondary size semibold (500 Android, 600 iPhone): no text role holds that weight, `AppText` lets no caller set one, and a new role is a token change (`build.test.ts` lists the roles). Add a role (the error `StatusStrip` of S0-71 needs the same one)? **Decided:** the existing `font.role.sectionTitle` holds exactly 05 §4.6's values (Android 14/20 500, iOS 15/20 600; it was missed when this was asked), so no role is added: the word takes it with `accessibilityRole="text"`, so it is not read as a header; 07 §3.3's `sectionTitle` row and §5.7 carry dated notes.
4. **Sizes with no token**, written in the components with a comment: the 44 dp row tile (`size.iconTile − space.1`) and `CountBadge`'s 16 / 18 (taken as `space.4` and `size.iconSm`). Add tokens (`size.iconTileRow`, `size.badgeSmall`)? Each changes `build.test.ts`'s size list. (Corrected after review round 1: `ListRow`'s 56 and 72 and `TripRow`'s 72 do have tokens, `layout.listRowOneLine` and `layout.listRowTwoLine`, and now use them.) **Decided:** tokens v1.12 adds `size.iconTileRow` (44) and `size.countBadge` (`android` 16, `ios` 18) with their `build.test.ts` expectations; `IconTile` and `CountBadge` read them; no literal size remains.
5. **`CountBadge`'s card variant**: 07 §5.5 draws a "3 requests" count badge in the navy tint on the driver's card. Here it is the number alone at the tab badge's size in the navy tint; whether it carries the word, and its size (24 like §5.7's badges?), are open with the `driverTrip` card. **Decided:** on a card the badge shows the count with its words ("3 requests", `common.count.requests_one` / `_other`), in the navy tint, the `chip` role, at `size.badgeHeight` 24, never capped and read by its words; the tab and bell variant stays the red number, "9+" at most.
6. **`TripRow`'s 1 dp line** is `outlineVariant` (`#DCDCE6`) where S0-71 draws `#ECECF2`, as part 3's route card did (no token). **Decided:** `outlineVariant` stays; 07 §5.5 notes that `#ECECF2` is not a token.
7. **`TripRow`'s driving glyph** is `pin.driver` (MDI `car`, 07's glyph) because the icon map has no list name for "the member drives"; a `trip.driving` / `trip.riding` pair in `icons.ts` would read better. **Decided:** `pin.driver` stays.
8. **Claude's readings** to confirm: the place in `cardTitle` (07 says "the name role", which no role is called); the `ListRow` title in `body` and its supporting line in `secondary`; `CountBadge` renders nothing at 0; the initials are the first letters of the first and the last word ("Marie-Joëlle Abou Jaoudé" → "MJ"); `TripRow` reads the time as the caller's `timeSpoken` ("pickup 07:39 to 07:43") and otherwise as shown ("Leaves 17:30"). **Decided:** all confirmed.

9. **Names and places in rows: cut at two lines?** 07 §3.3 says names and place labels wrap to 2 lines, then an ellipsis, with the full value in the accessibility label. `TripRow` cuts the person at 2 lines but not the place (`cardTitle`); `ListRow` never cuts its title, and its test asserts that on a 40-character name. Can a `ListRow` title be a member name or a place? If yes, both get `numberOfLines={2}` (and the `ListRow` test is turned around: a test changed after it was written); if no, the fixture and the test's title stop calling it a name. Left as it is until you decide (review round 1, finding 3). **Decided:** yes, 07 §3.3 applies: `ListRow`'s title and `TripRow`'s place take `numberOfLines={2}` (the person already had it), the full value staying in the accessibility label; the `ListRow` test written in this step changes to expect 2 (stricter, it now matches the design), and `TripRow` gains a test for the place.

## Phone check (over USB)

N/A: no screen draws these primitives yet; the gallery (part 2) is checked on the phone.

## Notes for the reviewer

- `Card` puts no `onPress` on Paper's `Card`: Paper's `Pressable` takes no role or name, so a `TouchableRipple` inside the card is the one button (`src/ui/OVERRIDES.md`).
- The Verified check in `TripRow` is nested in the name's `Text` after a no-break space, so it wraps with the last word; it is hidden there because the row's name says "Verified".
- `CountBadge` keeps Paper's line height (it centres the number) and takes the rest of the `chip` role.

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ in the 08 §23.1 copy, "(the passing `pnpm verify` is pending)" is out of date: the green output is under "Verified commit" above. Most review SHAs in this record are from before the rebase on `main` and are not in the pull request as merged. The same patches (`git patch-id --stable`) in PR #85: `3f7e083` is `cbdab7a`, `ba0a70b` is `8179582`, `873282b` is `6d4a8ec`, `2bc0c81` is `5289f88`, `c79da19` is `04afbf7`, `046ba5c` is `3f5afb2`, `a86426d` is `b47c5db`, `dfd3958` is `1eba900`, `4980877` is `54e8ddc`, `252c772` is `c0e7969`, `7ae8aee` is `0dda891`, `fb8d2b4` is `9fbe9e0`, `1cadc95` is `b1a012a` and `3580007613f2a5b116099e5d70435ac365d83919` is `32b1e5c`.
