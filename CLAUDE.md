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

The student approved this loop on Fri 27 Nov 2026 (decisions log). It is frozen until the submission: a change to
it is a council decision and needs the student's yes (the decision needs the student's yes; the merge of the PR that
carries it out follows step 10).

**The order of work.** First close what is open, in this order: the finished security fix, this rules change, the
cheaper `pr-checks` (one stack start per run, no restart when a label is added), the docs clean-up. Then the app:
the core loop on the student's phone (sign in, first run, the tabs, the map and pin, publish a trip, search, trip
detail and request, accept or decline, chat, notifications, edit and cancel), recorded on video the day it works;
then what is around it (the staging host, report and block with one console page, the trip day with live location,
the iOS simulator video). The feature freeze is Thu 31 Dec 2026; after it, only the documents, the deck and the
rehearsals. A list of what would be "designed, not built in v1" is proposed in the decisions log (Fri 27 Nov 2026)
and waits for the student's answer: until then nothing on it is cut, it only comes after the core loop.

**Never idle.** Helpers that read, write and review run in parallel freely. Each lane that writes code has its own
git worktree and step branch, and one lane at a time uses the local database (S0-166). Before a heavy job (the
local stack, an emulator, `pnpm verify:fast`, `pnpm verify`) Claude reads the free memory and what is running, and
runs as much as fits; it holds a job back only when starting it would make the PC hang, and does other work
meanwhile (the student, Fri 27 Nov 2026: decide smartly, on no fixed number, and do not hold back). Every long local
command runs with a time limit. The local stack runs only for database, Edge Function, sign-in and phone work, and
is stopped after. Never stop another project's process. A question to the student never stops the work: it goes in
the manual-tasks doc and something else is built.

1. Take a step from `docs/steps.md`, in the order above. Open the step issue from the step card (design 09 §10); a
   fix, a dependency pass or a CI change has no issue. No long plan document before the code: a few lines in the
   issue or the pull request are enough.
2. Decide or ask. Claude decides technical and small choices and logs them. A mid or big decision (scope, design,
   process, risk) gets one council round first: Gemini Neon on high reasoning and one Claude reviewer. Gemini is
   given a written brief and the files copied beside it, never the repository folder or a folder that holds an
   `.env`, and nothing it is given holds a secret, a real person's name or a real e-mail address (the fictitious `.test`
   personas are fine). Then Claude decides, logs the
   arguments and the result in `docs/decisions-log.md`, and goes on. These stay the student's and go in the Questions tab of the manual-tasks
   doc, each with a suggestion: a new dependency or service, who can see which data, a field that holds personal
   data, anything that makes a check weaker, a design (UX) change, money, accounts, secrets, cutting scope, legal
   and privacy choices, anything sent to USJ, and any claim in the deck or the docs. They always wait for the
   student's answer: the piece of work that needs one waits, and other work goes on. Any other product question
   that is still open when its step starts takes its suggestion, only when the choice is easy to undo and is not
   shown in the live demo, and it goes on the doc's "Decided for you" list. At most five questions are open at a
   time.
3. Branch `step/<id>-<slug>` from an up-to-date `main`.
4. Write the tests first and run them. Keep the red output (failing for the right reason): it goes in the pull
   request's description, since it cannot be made again later.
5. Write the smallest change that makes them pass. Stay inside the step: no drive-by refactors, renames or
   reformatting.
6. Review, before the pull request is opened. The files the diff touches decide the size, not judgement:
   - **Small:** every changed file is on this list: `README.md`, `CHANGELOG.md`, `evidence/**`, and `docs/**`
     except `docs/concept/**`, `docs/design/**`, `docs/data-inventory.yaml` and `docs/rcm.yaml`. Claude's own
     read. Several small changes travel in one pull request. A change that meets a critical test below is critical
     even when every file is on this list.
   - **Normal:** anything that is neither small nor critical: screens, components and other app code, and the docs
     the small list leaves out. One independent Claude reviewer, one round; a second round only when the first led
     to a fix in code that is not a test, a comment or a doc. A normal change that ships a control named in its
     step's row of design 08 §23 says in one line how it is met.
   - **Critical:** the diff touches a `security-critical` path of `.github/labeler.yml`; or its card's header says
     security-critical; or its subject is in the list under "Commits and pull requests"; or it changes a rule file
     (`CLAUDE.md`, design 08 and 09, `CONTRIBUTING.md`); or it changes what a check checks, or makes any check
     weaker, whatever its path (a script of the root `package.json`, a lint, type or format config, `tools/docs/**`,
     `docs/data-inventory.yaml`, `docs/rcm.yaml`). Two rounds, and `/security-review` with an independent
     reviewer's cross-check of every finding (design 09 §3.4). A critical change also meets its row of design 08
     §23 and the checklist of §23.1, and its description says so. Where it can be, a feature is built as two pull
     requests: its database part (critical) and its screen. A card's header marks the step's database and server
     part: the screen part is critical only when a labeler path or the subject list makes it so.

   A finding counts only with proof: a failing test, a command's output, or a concrete way to misuse it. It is
   fixed in this pull request only if this change caused it or made it worse, or if it is an access gap in the code
   being changed. An older problem that can really be misused gets its own pull request, first; one that fails
   closed becomes a GitHub issue with its proof, and those issues are emptied at each milestone. A fix made after
   the last round gets one targeted check, and one more if that check finds a fault the fix itself made; if it is
   still not clean, stop and ask. No security fix is merged unreviewed. "Misuse" means an attacker or our own
   mistake, not someone hiding things inside our own repository.

7. Check locally, after a rebase on `main`: `pnpm verify:fast` (the hook runs it, or a narrower scope for docs-only or package-only pushes), the tests of the files
   changed, and the fast checks of `pnpm verify` that need no Docker (`pnpm format:check`, no-skipped-tests,
   migrations-immutable, licences, sql-conventions, stack-parity, rpc-coverage, `pnpm rls:gen --check`). A
   database, Edge Function or sign-in change also runs its own suites on the local stack (`pnpm db:test`,
   `pnpm functions:test`, `pnpm int:test`, `pnpm idp:test`, as they apply). A UI step is run on the phone or the
   emulator, with its accessibility checks. The whole `pnpm verify` is not required for a pull request: it runs
   once per milestone on a free PC, to prove it still works.
8. Paperwork, the minimum. The pull request's description carries the step, the red output, the review findings
   with their proofs and, for a UI step, what was seen on the device: at most 40 lines for a normal change, at most
   150 for a critical one. In `docs/steps-status.yaml` set the step's `status` (`done` with its last part; the
   squash merge makes it true) and run `pnpm docs:gen`; add the `CHANGELOG.md` line, and a few "notes as built"
   lines where the design and the code now differ. No step record file, no full docs chapter and no audit of merged
   work: the documentation, the guides and the evidence for the jury are written after the freeze, from the working
   app, by helpers in parallel.
9. Push the branch and open the pull request, not as a draft, with a Conventional Commit title. Pass no label when
   a labeler path matches: the labeler adds `security-critical`. When the change is critical only by its card, its
   subject, a rule file or a check, add the label by hand. The description is final when the pull request opens,
   since an edit starts `pr-checks` again: what comes later (the cause of a red check, a late review round, a
   lane's run link) is a comment. `ci-ok` green on the head commit is the proof. A red check is never simply run
   again: write its cause first. At most two pull requests are open at once, and one line a week in the
   manual-tasks doc gives the GitHub minutes used. After the `label` job, read the labels: if the pull request
   carries `security-critical` and was not reviewed as critical, do the missing round and `/security-review`
   before any merge. Make the same check again after any later push: a push can add a `security-critical` path,
   and the labeler only adds labels.
10. Merge (squash only, by hand or by the safe auto-merge below, `gh pr merge <n> --squash`) when the review is clean, every finding is proven and fixed
    or recorded, and the newest `pr-checks` run on the head commit has completed with `ci-ok` green (S0-148). Auto-merge is allowed only after a clean different-model critique: Claude may arm `gh pr merge --auto --squash --match-head-commit <sha>` on a PR that is not critical (not labelled `security-critical` and not changing the rules, hooks, checks, workflows or `.claude/settings.json`), needs no `e2e` or `ios-lane` lane and carries out no decision the student has not answered (student's choice, 9 Dec 2026). Everything except waiting for `ci-ok` must hold before arming (step 7's local checks green, step 8's paperwork done, the labels checked after the `label` job ran on that head commit). Before any new push Claude runs `gh pr merge --disable-auto`, and re-arms only after a fresh critique. Never arm a Dependabot PR or any PR another account may push to; if the head changes while armed, disarm and re-critique. Critical PRs are merged by hand after their full review. A step that needs a lane that runs only on GitHub (`e2e`, `ios-lane`) is merged only once
    that lane is green: those runs are not part of `ci-ok`. Since Wed 9 Dec 2026 Claude merges every pull request
    itself, without asking, and tells the student in one line after (the student, Wed 9 Dec 2026: "I don't want you
    to stop at each merge and hold everything."). The merge also needs a clean critique by an independent reviewer
    of a different model: Fable, Opus, Sonnet or Codex, a model other than the one that wrote the diff. The reviewer
    model and verdict are recorded on the PR (the template's Critique line, or a PR comment if the critique ran later). Clean
    means no open high or medium finding, and each fix is proven by a test or a re-run. If no such reviewer is
    available, the pull request waits for one, not for the student. For a critical change this critique adds to the two
    review rounds and `/security-review` of step 6; it replaces neither. A pull request that changes the rules,
    hooks, checks, workflows or `.claude/settings.json` is critical: it gets the two review rounds and
    `/security-review` plus the different-model critique, and it merges without the student (the student's choice of
    Wed 9 Dec 2026, so the old wait for the student is dropped on purpose). One exception: a pull request that carries out
    a decision the student has not answered on any of these items of step 2's list waits for the student's answer: a new
    paid dependency or account, money or billing, secrets, legal, cutting scope, the staging host and deploys. A
    question that qualifies for the doc's "Decided for you" list does not wait. A pull request that makes a check weaker
    is refused, not held (hard rules below). A step is done only once its PR is merged. The student approves the staging
    deploy when the backend, console or infra changed. Dependabot's security-update PRs and the grouped dependency pass
    follow the same review, CI and merge rules (S0-150). At every big checkpoint (a milestone, the core loop working), a
    quick audit realigns the plan, the docs and the open work.

## Hard rules: refuse and ask if a request conflicts with one

- Never push to `main`, never push or create tags, never create a release, never force-push `main`. Merge a PR only
  through step 10 above (S0-148). Force-push only your own step branch, with `--force-with-lease`.
- Never deploy. `deploy-staging` and `release` run in GitHub Actions after the student approves them. Never run
  `supabase db push`, `supabase secrets set` or a deploy workflow yourself.
- Never create, read, edit or print a secret or an `.env` file. Add variable names to `.env.example` only; the
  student sets the values.
- Never fake a result. Every "passed" in a PR, a log or a record is pasted from a real run. Never delete, skip or
  weaken a test, a policy or a check to get green. Never change golden data to match a wrong result.
- Fictitious data only, everywhere (code, seeds, fixtures, screenshots, clips): the `.test` e-mail domains (and the
  refused look-alike persona `lookalike@usj.edu`, 08 T-HOOK-BUC-04), the fake tenant ids, sentinel `X` plates, no phone numbers. Never use or create a real USJ account; never touch USJ's Entra
  tenant.
- Security testing only against our own `local` stack and our `staging` host, within design 08 §25's rules.
- No new dependency or paid service without an ADR, a licence line and a cost row.
- Never sign up, pay, send e-mails or contact anyone. Draft; the student acts.
- Ask before anything destructive: deleting files outside your change, resetting any database other than local,
  rewriting history.

## Database and security rules

- RLS on every table in every schema we own; `anon` gets nothing but `get_public_config()` (02 DM-2); no
  client INSERT, UPDATE or DELETE on any table. Every state change is a `SECURITY DEFINER` RPC with `set search_path = ''`, schema-qualified names, a caller
  check, `revoke all ... from public, anon` and `grant execute ... to authenticated` (design 03 §1.1).
- The caller is always `(select auth.uid())`. Authorisation never reads `user_metadata`, e-mail, UPN or domain.
  One exception, accepted by the student on Thu 12 Nov 2026 (decisions log; noted here Mon 16 Nov 2026): B09's
  Before User Created hook reads the provider's claims from `user_metadata.custom_claims`, since GoTrue sends it no
  identity yet; every token then re-checks `auth.identities` (08 §5.5).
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
- Server calls go through `@cousj/api-client` and are parsed with `@cousj/schemas` (the package arrives with B08b).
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

| Command                                                                 | Use                                                                                                                                              |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev:up`, `pnpm dev:down`, `pnpm dev:doctor`                       | start or stop the local stack (CLI + Keycloak + OSRM + tiles); check the setup                                                                   |
| `pnpm mobile:dev`, `pnpm mobile:bundle`, `pnpm android:device`          | Expo dev server (APP_ENV=development, --localhost); the Android bundle check; install the development build on the connected phone               |
| `pnpm db:reset`, `pnpm demo:reset --target local`                       | reset the local database and demo data (`demo:reset` from B23)                                                                                   |
| `pnpm verify:fast`                                                      | lint, typecheck, unit tests, docs and env checks (before every push; the hook runs it, or a narrower scope for docs-only or package-only pushes) |
| `pnpm verify`                                                           | the whole CI suite, locally (with `PR_TITLE`): once per milestone on a free PC, and to debug a red `ci-ok`                                       |
| `pnpm db:test`, `pnpm int:test`, `pnpm functions:test`                  | pgTAP; integration; Deno                                                                                                                         |
| `pnpm e2e:android -- --suite <name>`, `pnpm e2e:console`                | Maestro on the running emulator or phone; Playwright (`e2e:console` from a later B18 part)                                                       |
| `pnpm rls:gen`, `pnpm golden:gen`, `pnpm db:types`, `pnpm tokens:build` | regenerate after changing their sources (`golden:gen` from B15)                                                                                  |
| `pnpm docs:gen`, `pnpm docs:check`                                      | regenerate and check the docs                                                                                                                    |
| `pnpm security:all`                                                     | every local security tool; report in `security/reports/<date>/` (from B50)                                                                       |

## Environment notes: Windows PC, no Mac

- Git Bash or PowerShell. `tools/` scripts are Node 24 TypeScript run with plain `node`, so they work in both.
  Bash exists only in `infra/scripts/` and runs on Linux hosts.
- Docker runs in WSL2 with a 4 GB memory cap: the PC has 16 GB and is shared with other work (design 01 §5.2.1's
  8 GB is not used). Run one emulator at a time; the student's Android phone is the second device. The phone, GoTrue and Keycloak must share one issuer host (`sslip.io`, 01 §5.2.3).
- iOS is tested only on cloud simulators (the Codemagic lane, `ios-lane` label). Never claim iOS behaviour that no
  lane video shows.

## Commits and pull requests

- Conventional Commits in English: `type(scope): subject`, footer `Step: <id>`. The first commit of a step is
  `test(...)` with the failing tests.
- One PR per step or per part of a step, from the short template, opened last and not as a draft. The PR title is
  a valid Conventional Commit (it becomes the squash commit). The evidence is in the PR's description (step 8).
- Records: no new step record is written (the student's decision of Fri 27 Nov 2026). The records of merged work
  under `evidence/steps/` and `evidence/deps/` stay as they are and are never rewritten: a later correction is
  appended as a dated line (S0-163).
- Security-critical PRs (auth, migrations, policies, Edge Functions, wallet, pricing, live location, console, host
  scripts, workflows that hold secrets) carry the `security-critical` label, set by a `.github/labeler.yml` path or
  by hand, and need the second review round and `/security-review` with an independent reviewer's cross-check of
  every finding, recorded in the PR's description (S0-146, S0-162, S0-163). Never remove that label.
- Dependabot opens no PR for a routine version update. Its security updates still open theirs; in practice they
  exist for the npm lockfiles only (GitHub raises none for a container image or for an Action pinned by SHA). Nothing
  is pushed to the bot's branch of a security-update PR, and its description is the bot's, so its review record is
  a PR comment. Routine updates are taken in one grouped dependency pass per milestone (before each
  gate: G-F, G-C, G-Q, each G-X, G-FREEZE), in its own PR from `deps/<gate, lower case>`, with the 7-day release-age
  rule; `images.lock` and the action SHA pins are updated by hand in that pass. The monthly advisory review (ADR 0005) stays; it also checks the container images of `infra/compose/images.lock` and the pinned Actions for
  security releases, and takes a security fix at once in a `deps/…` PR (S0-163).
- A planted-failure proof ("a planted X turns the check red") is a test in the step, or a local run whose output
  is pasted in the PR's description. Never open a PR only to show a check going red (S0-163).

## Stop when

For the first three, stopping means this piece of work waits and other work goes on; what needs the student goes
in the Questions tab. For a P0 bug and a red nightly it is the other way round: other work waits until the fix is
merged.

- the step card, the design and the code disagree on something that is the student's to decide (step 2); a
  technical disagreement is Claude's to settle, with the design fix in the same PR;
- a test already on `main` would have to check less;
- anything needs an account, a payment, a secret, an e-mail or an outside person;
- a P0 bug appears (stop the line and fix it first, with a regression test);
- the nightly on `main` is red (the next PR is its fix or revert).

A step that will clearly exceed about 600 changed lines is split by Claude at a natural seam, where each part is
useful and green on its own.

## Logging

- One line per session in `docs/AI-USAGE.md`: date, step, what you did.
- Decisions go in `docs/decisions-log.md` or an ADR, never silently.
