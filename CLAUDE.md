# CoUSJ: instructions for Claude Code

## What this repository is

CoUSJ is a closed carpool app for the USJ community (students, teachers and PSG staff), built for the USJ student
competition (the brief: `docs/concept/00-brief-verbatim.md`). Version 1 covers trips between a member's area (a
pin) and any one USJ campus, to it or from it, including repeating commutes; no campus-to-campus trips and no free
destinations. The `campuses` table holds the list, so opening or closing a campus is configuration, not code. It
looks like a taxi app but works as a carpool: a passenger only joins trips drivers already make, and a driver is
never dispatched. Everything is in English (the app, the docs, the code), except the French parts of the docs that
design 09 §9.4 requires: the bilingual docs index, each PDF's French « Synthèse », the member quick-start and the
FR/EN glossary. Every visible string is an i18n key so French and Arabic can be added later. A solo student builds it
with you as the AI pair.
This is a personal project: workflows, commands and files from other projects or from an employer do not apply
here and must never be copied in.

## Sources of truth, highest first

1. `docs/concept/00-brief-verbatim.md`: the brief.
2. `docs/concept/APP-CONCEPT.md` (v2): every product decision.
3. `docs/design/`: the technical design. 01 architecture (environments, hosts, identifiers, secrets), 02 data
   model (table, column, enum and policy names), 03 domain logic (RPC behaviour, settings keys, error codes, time
   rules), 04 matching, maps and pricing, 05 mobile app, 06 console, 07 UI design system, 08 security and privacy,
   09 engineering workflow (this process and the step sequence).
4. `docs/steps.md`: the ordered step list and the current step.
5. `docs/presentation/demo-script.md`: the acceptance spec for the demo.
   When two sources disagree, the higher one wins. Tell the student and propose the design fix in the same PR.

## The step loop: how every change is made

1. Take the next step in `docs/steps.md`. One step at a time; a step starts only when the previous one is merged.
2. Open the step issue from the step card (design 09 §10). If scope, UX or data is left open, ask the student one
   to four questions before writing anything. Do not invent requirements.
3. Branch `step/<id>-<slug>` from an up-to-date `main`.
4. Write the tests first and run them. Paste the red output (failing for the right reason) into the step record,
   `evidence/steps/<step id, lower case>/record.md`, made from `evidence/steps/TEMPLATE.md` and committed on the
   step branch. It is written while the step is built and holds the red and green outputs, the pass log, the
   review record and the Definition of Done (S0-163).
5. Write the smallest change that makes them pass. Stay inside the step: no drive-by refactors, renames or
   reformatting.
6. Pass 2, one round by default: `/code-review high` on the diff and a second review by an independent Claude
   reviewer (design 09 §3.1, S0-146; Codex until S0-162). Prove every finding with a test or a command before
   changing code, write it with its proof in the step record, then fix it. A second round, on the fixed diff,
   and `/security-review` with that reviewer's cross-check are required when the step is security-critical (the
   `security-critical` paths of `.github/labeler.yml`), and whenever round 1 led to a fix in code that is not a
   test, a comment or a doc. At most two rounds (S0-163).
7. Pass 3: `pnpm verify`, the step's compatibility tier, the accessibility checks, `pnpm security:all`, and the
   step's row of design 08 §23.
8. Pass 4: the docs (design 09 §3.6), regenerated docs, `docs/rcm.yaml`, `docs/steps.md`, `CHANGELOG.md`, and
   the demo clip for UI steps. Finish the step record: every Definition of Done item ticked with evidence (or
   N/A with a reason), and the commit `pnpm verify` ran green on (the last commit that changes anything but the
   record and the other docs of pass 4).
9. Only once passes 1 to 4 are done locally, push the branch and open the PR from the short template, not as a
   draft: the step, the link to the step record, `Closes #<issue>` and the labels' reasons. Nothing is pasted or
   ticked in the PR body, so it is not edited after it is opened.
10. Merge (squash, `gh pr merge <n> --squash`) only when the review is clean (both rounds when a second one was
    required), every finding is proven and fixed or recorded, `pnpm verify` is green and the newest `pr-checks`
    run on the head commit has completed with `ci-ok` green (S0-148; B02a review). A step is done only once its
    PR is merged. The student approves the staging deploy when the backend, console or infra changed.
    Dependabot's security-update PRs and the grouped dependency pass follow the same review, CI and merge rules
    (S0-150, S0-163).

## Hard rules: refuse and ask if a request conflicts with one

- Never push to `main`, never push or create tags, never create a release, never force-push `main`. Merge a PR only
  through step 10 above (S0-148). Force-push only your own step branch, with `--force-with-lease`.
- Never deploy. `deploy-staging` and `release` run in GitHub Actions after the student approves them. Never run
  `supabase db push`, `supabase secrets set` or a deploy workflow yourself.
- Never create, read, edit or print a secret or an `.env` file. Add variable names to `.env.example` only; the
  student sets the values.
- Never fake a result. Every "passed" in a step record or a PR is pasted from a real run. Never delete, skip or
  weaken a test, a policy or a check to get green. Never change golden data to match a wrong result.
- Fictitious data only, everywhere (code, seeds, fixtures, screenshots, clips): the `.test` e-mail domains, the fake
  tenant ids, sentinel `X` plates, no phone numbers. Never use or create a real USJ account; never touch USJ's Entra
  tenant.
- Security testing only against our own `local` stack and our `staging` host, within design 08 §25's rules.
- No new dependency or paid service without an ADR, a licence line and a cost row.
- Never sign up, pay, send e-mails or contact anyone. Draft; the student acts.
- Ask before anything destructive: deleting files outside your change, resetting any database other than local,
  rewriting history.

## Database and security rules

- RLS on every table in every schema we own; `anon` gets nothing; no client INSERT, UPDATE or DELETE on any
  table. Every state change is a `SECURITY DEFINER` RPC with `set search_path = ''`, schema-qualified names, a caller
  check, `revoke all ... from public, anon` and `grant execute ... to authenticated` (design 03 §1.1).
- The caller is always `(select auth.uid())`. Authorisation never reads `user_metadata`, e-mail, UPN or domain.
- No string-built SQL. Dynamic SQL only through `format()` with `%I` and `%L`.
- Table, column, function and policy changes are test-first: rows in `security/rls-matrix.yaml` and
  `security/rpc-matrix.yaml` (the student decides each cell) → `pnpm rls:gen` → pgTAP → migration. Every column gets
  a row in `docs/data-inventory.yaml`.
- Migrations are forward-only, expand-then-contract, never edited after merge: `<YYYYMMDDHHMMSS>_<step>_<slug>.sql`.
- Jobs take `p_now timestamptz`; nothing depends on the session time zone; business time is Asia/Beirut.
- Errors use the design 03 §1.3 codes; every code has an English `errors.<code>` string.
- Never store or log a live-location coordinate. Never log tokens, e-mails, message bodies or coordinates.
- Money (extra 6): integer minor units, the append-only double-entry ledger, MockWallet only, « MODE TEST » on every
  wallet screen and console page, no card field, never a USJ-held balance.
- Prices (extra 3) are computed only by the server. A client never sends a price or a fuel consumption.
- Location: foreground only. No background-location or geofencing API anywhere in the app, the live-location
  module included (08 L-2; the CI guard fails otherwise).

## App and console rules

- Expo SDK 57, development builds; no Expo Go; no over-the-air updates; profiles `development`, `e2e`, `staging`,
  `production` (design 05 §18) with the identifiers of design 01 §7.3; never build `lb.edu.usj.cousj` ourselves.
- Every visible string is an i18n key. Logical styles only (`marginStart`, never `marginLeft`).
- No member role is shown anywhere (the role is stored for console totals only). Another member's full name shows
  in every ride context; only the map chips and the stop list shorten it ("Maya K."). The "✓ Verified" mark is
  a milestone, like Instagram's check: one completed ride, or one drive in which someone rode, and it stays for
  good (a no-show, a report or a sanction never removes it). The server stores it once; a DTO carries only the
  boolean `verified`, and nothing shows when it is false (no "New" tag). USJ membership is plain text ("Signed in
  with a USJ account"), never a badge. Faculty is optional, entered by the member on their own profile, shown to
  riders on the person card only, never on cards. On-screen copy says "USJ community", never "students".
  Screenshots and clips use student personas only.
- Never hard-code a campus: take it from the `campuses` table (`campus_id`, `code`); every trip has exactly one
  campus and one direction (`to_campus` or `from_campus`).
- Colours, type and spacing come only from `packages/design-tokens`; `pnpm tokens:test` must stay green.
- Every control has an accessibility role and name; touch targets are at least 48 dp; tests query by role and name.
- Server calls go through `@cousj/api-client` and are parsed with `@cousj/schemas`.
- The console never writes a table directly (only `admin_*` RPCs), keeps no token or personal data in browser
  storage, and never shows a member's coordinate (design 06 §2).
- Every extra except X2 is behind its `features.*` flag, OFF until its mini-gate passes (X2 is behind the setting `traffic.provider`, `none` by default; S0-58).

### Expo overrides (research 13; B04b): these win over any Expo skill or template

- Routes live in `apps/mobile/src/app` and follow 05 §3.2's route table; a route file only re-exports a screen
  from `src/features` (05 §2). Never put a test file under `src/app` (it would become a page).
- Development builds only, never Expo Go. Never run `expo@latest`, `create-expo-app` without
  `--template default@sdk-57`, `eas update`, `eas submit`, `npx submit-expo-feedback` or `@expo/agent-cli` (the
  vendored `expo-router` skill's feedback command, which sends a report to Expo).
- The vendored skills in `.claude/skills` are upstream text, never edited (`vendored-skills.test.ts`); where they
  disagree with this block, this block wins. File names follow 09 §2.4 (components and screens `PascalCase.tsx`,
  hooks `useThing.ts`, other modules `kebab-case.ts`, route files as 05 §3.2 names them), not the skill's blanket
  kebab-case.
- No `Link.Preview`. Reanimated 4: `scheduleOnRN`, never `runOnJS` or `reanimated@^3`.
- The spec's `accessibility*` props win over RNTL's ARIA preference, unless an ADR records the change.
- Icons are MDI; colours only from the tokens (above).
- In SDK 57, `renderRouter` returns React Native Testing Library 14's render promise with expo-router's helpers
  attached: keep the returned object and await it (`src/__tests__/router.test.tsx`).
- Cleartext: only the development build allows HTTP (sslip.io and the local bundler); `cleartext-guard` must stay
  green for staging and production (01 §5.2.4).

## Commands

| Command                                                                 | Use                                                                                                                                |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev:up`, `pnpm dev:down`, `pnpm dev:doctor`                       | start or stop the local stack (CLI + Keycloak + OSRM + tiles); check the setup                                                     |
| `pnpm mobile:dev`, `pnpm mobile:bundle`, `pnpm android:device`          | Expo dev server (APP_ENV=development, --localhost); the Android bundle check; install the development build on the connected phone |
| `pnpm db:reset`, `pnpm demo:reset --target local`                       | reset the local database and demo data                                                                                             |
| `pnpm verify:fast`                                                      | lint, typecheck, unit tests, docs and env checks (before every push; the hook runs it)                                             |
| `pnpm verify`                                                           | the whole required CI suite, locally (before the PR is opened; the step record names the commit it ran green on)                   |
| `pnpm db:test`, `pnpm int:test`, `pnpm functions:test`                  | pgTAP; integration; Deno                                                                                                           |
| `pnpm e2e:android -- --suite <name>`, `pnpm e2e:console`                | Maestro on the running emulator or phone; Playwright                                                                               |
| `pnpm rls:gen`, `pnpm golden:gen`, `pnpm db:types`, `pnpm tokens:build` | regenerate after changing their sources                                                                                            |
| `pnpm docs:gen`, `pnpm docs:check`                                      | regenerate and check the docs                                                                                                      |
| `pnpm security:all`                                                     | every local security tool; report in `security/reports/<date>/`                                                                    |

## Environment notes: Windows PC, no Mac

- Git Bash or PowerShell. `tools/` scripts are Node 24 TypeScript run with plain `node`, so they work in both.
  Bash exists only in `infra/scripts/` and runs on Linux hosts.
- Docker runs in WSL2 with the memory cap of design 01 §5.2.1. Run one emulator at a time; the borrowed Android
  phone is the second device. The phone, GoTrue and Keycloak must share one issuer host (`sslip.io`, 01 §5.2.3).
- iOS is tested only on cloud simulators (the Codemagic lane, `ios-lane` label). Never claim iOS behaviour that no
  lane video shows.

## Commits and pull requests

- Conventional Commits in English: `type(scope): subject`, footer `Step: <id>`. The first commit of a step is
  `test(...)` with the failing tests.
- One PR per step, from the short template, opened last and not as a draft. The PR title is a valid Conventional
  Commit (it becomes the squash commit). The evidence is in the step record, never pasted in the PR body.
- Security-critical PRs (auth, migrations, policies, Edge Functions, wallet, pricing, live location, console,
  host scripts, workflows that hold secrets) carry the `security-critical` label and need the second review
  round and `/security-review` with an independent reviewer's cross-check of every finding, recorded in the step
  record (S0-146, S0-162, S0-163). Never remove that label.
- Dependabot opens PRs for security updates only. Routine updates are taken in one grouped dependency pass per
  milestone (before each gate: G-F, G-C, G-Q, each G-X, G-FREEZE), in its own PR, with the 7-day release-age
  rule; `images.lock` and the action SHA pins are updated by hand in that pass. The monthly advisory review
  (ADR 0005) stays (S0-163).
- A planted-failure proof ("a planted X turns the check red") is a test in the step, or a local run whose output
  is pasted in the step record. Never open a PR only to show a check going red (S0-163).

## Stop and ask when

- the step card, the design and the code disagree;
- a test would have to change after it was written;
- a step will clearly exceed about 600 changed lines (ask whether to split; a split follows only a natural seam
  where each part is useful and green on its own);
- anything needs an account, a payment, a secret, an e-mail or an outside person;
- a P0 bug appears (stop the line and fix it first, with a regression test);
- the nightly on `main` is red (the next PR is its fix or revert).

## Logging

- One line per session in `docs/AI-USAGE.md`: date, step, what you did.
- Decisions go in `docs/decisions-log.md` or an ADR, never silently.
