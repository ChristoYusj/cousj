# Contributing to CoUSJ

This guide lets a developer work on CoUSJ without any AI tool: how to install, how a change is made, what the hooks and the CI check, and how to fix a red one (design 09 §9.2). It is part of the handover pack (`docs/handover/`). The design sections it cites are in `docs/design/`; where a design file and an as-built document differ, the as-built document wins ([`docs/design/README.md`](docs/design/README.md)).

The repository is being built step by step (`docs/steps.md`). Some commands and checks below arrive in later steps; each one names the step that adds it. This file is re-read against the final repository at B113.

## 1. Install

Follow the Installation guide, [`docs/ig/`](docs/ig/README.md) (design 09 §9.2; it is drafted at B52 and proven by the stranger test at B107). Until then, the short version is in [`README.md`](README.md): Node 24 LTS and Git, pnpm through Corepack, `pnpm install` (which also points Git at the hooks in `.githooks/`), then `pnpm dev:doctor`. From B03a the local backend runs in Docker: `pnpm dev:up` starts the Supabase CLI stack and the sidecar, `pnpm dev:down` stops them, and `pnpm db:reset` rebuilds the local database from the migrations.

## 2. How a change is made

Every change follows the same loop (design 09 §3.1, §10.1).

1. **One step, one pull request.** Take the next step in `docs/steps.md`; a step starts only when the previous one is merged. Its card is in `docs/design/BUILD-STEPS.md`. Aim for under about 600 changed lines (excluding generated files, lockfiles, fixtures and generated pgTAP); a step that will clearly exceed that is split before it starts (design 09 §1.3).
2. **A branch** from an up-to-date `main`: `step/<step>-<slug>`, `fix/<step>-<slug>` or `docs/<slug>`, for example `step/b33-requests-invites` (design 09 §2.4, §2.9). Nothing is pushed to `main` directly.
3. **Tests first** (design 09 §4.2). Write the tests from the step card's "done when" and the design's acceptance checks, run them, and show them failing for the right reason (the missing behaviour, not a syntax error). The first commit of a step is `test(<scope>): add failing tests for <behaviour>`. Then write the smallest change that makes them pass. A test changes after this point only if the step card or the design was wrong, with the reason in the pull request. A bug fix starts with a test that reproduces the bug.
4. **Review** the diff against the step card and the design sections it implements. Every finding is proven by a failing test or a real command output before it changes code (design 09 §3.1; index S0-146).
5. **Verify**: `pnpm verify`, the step's compatibility tier (design 09 §4.9), the accessibility checks (§4.10), `pnpm security:all` and the step's row of design 08 §23. Until `pnpm verify` and `pnpm security:all` exist (TODO(docs): the steps that add them), `pnpm verify:fast` is the local check.
6. **Document**: the docs of design 09 §3.6, the regenerated docs, `docs/rcm.yaml`, `docs/steps.md` and a line under "Unreleased" in `CHANGELOG.md`.
7. **Open the pull request** as a draft from the template (`.github/PULL_REQUEST_TEMPLATE.md`, design 09 §2.10), tick every Definition of Done item with evidence, then mark it ready. CI runs only on ready pull requests (design 09 §5.2).
8. **Merge**: squash only, with a pull request title that is itself a valid Conventional Commit (it becomes the commit on `main`), once `ci-ok` is green and the Definition of Done is complete (design 09 §2.8, §2.9). Before it leaves draft, the branch is rebased on `main`, never merged into it; a step branch may be force-pushed with `--force-with-lease`, `main` never.

TODO(docs): who merges after the handover; in v1, the merge rules are index S0-148 and design 09 §2.9.

### The Definition of Done

The pull request template carries this list (design 09 §3.2). Each item is ticked with evidence (a pasted output, a link or a file path) or marked N/A with a one-line reason; "not done" is never allowed at merge. Design 09 §3.3 says which items apply to which kind of step.

- **A. Scope**
  - [ ] A1 The step issue carries the step card.
  - [ ] A2 The diff touches only what the step needs: no drive-by refactor, rename or reformat.
  - [ ] A3 No new dependency without an ADR, a licence line on the allow-list (design 09 §3.2 A3) and, if paid, a cost row.
  - [ ] A4 The design is followed; a deviation is recorded (an ADR or `docs/decisions-log.md`) and the design doc updated in the same pull request.
- **B. Tests (written first)**
  - [ ] B1 Unit tests for new logic and components.
  - [ ] B2 pgTAP for every new table, policy, grant, RPC, trigger and job; the matrix rows added and the generated tests in sync.
  - [ ] B3 An integration test for every RPC path the app calls.
  - [ ] B4 A Maestro flow for every new or changed user-visible flow.
  - [ ] B5 Negative tests: forbidden personas, invalid inputs, boundaries, rate limits, idempotent replay.
  - [ ] B6 Golden data changed only with a written reason, never to match a wrong result.
- **C. Regression**
  - [ ] C1 `ci-ok` green on the final commit.
  - [ ] C2 The latest nightly on `main` is green, or this pull request ran the E2E smoke.
  - [ ] C3 No test deleted, skipped or weakened; quarantine only per design 09 §4.11.
- **D. Compatibility**
  - [ ] D1 The changed screens checked on the borrowed Android phone.
  - [ ] D2 The changed Maestro flows green on the emulator.
  - [ ] D3 Tier T-std for native-affecting steps, including the iOS simulator lane.
  - [ ] D4 Offline and poor-network behaviour of the changed flows.
  - [ ] D5 The backend change works with the last tagged app build, or `app.min_version` is raised.
- **E. Accessibility**
  - [ ] X1 A role and an accessible name on every control; tests query by role and name.
  - [ ] X2 Targets of at least 48 dp; `tokens:test` green; no information by colour alone.
  - [ ] X3 A TalkBack pass on the changed screens.
  - [ ] X4 Console pages: axe 0 serious or critical; 0 CSP violations.
- **F. Security and privacy**
  - [ ] F1 `pnpm security:all` green.
  - [ ] F2 Design 08 §23.1's checklist (in the template) ticked.
  - [ ] F3 The step's row of design 08 §23 delivered.
  - [ ] F4 Security-critical pull requests: the security review attached, each finding cross-checked (design 09 §3.4).
- **G. Docs**
  - [ ] G1 Docs updated per design 09 §3.6; generated docs regenerated and committed.
  - [ ] G2 `docs/rcm.yaml` evidence paths, `docs/steps.md` and the `CHANGELOG.md` "Unreleased" line.
  - [ ] G3 Every user-visible string is an i18n key.
- **H. Evidence**
  - [ ] H1 UI steps: a demo clip of at most 60 s, listed with its SHA-256 in `evidence/index.md`.
  - [ ] H2 Every output in the pull request is pasted from a real run.

### Security-critical pull requests

Sign-in, hooks and roles; any migration that changes a table, policy, grant, function, trigger or job; Realtime and Storage policies; Edge Functions; the wallet; the price computation; live location and arrival; console role gates and staff RPCs; host scripts and the Caddy configuration; workflows that hold secrets. They carry the `security-critical` label (set by path, or by hand; never removed) and need a security review with every finding cross-checked and recorded in the pull request (design 09 §3.4).

## 3. What the hooks and CI check, and how to fix a red one

### Git hooks (design 09 §2.7)

`pnpm install` activates `.githooks/`; there is no hook framework.

| Hook         | Blocks when                                                                                                                                                                                                              | How to fix it                                                                                                                                                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pre-commit` | gitleaks finds a secret or personal data in the staged changes (`security/gitleaks.toml`, design 08 §22.3), or a `.gitleaksignore` exists (inline `gitleaks:allow` comments are ignored); a staged file is not formatted | Remove the value. Use fictitious data only: the `.test` e-mail domains, the sentinel `X` plates, no phone numbers. Run `pnpm format` for an unformatted file. A false positive is fixed in `security/gitleaks.toml`, with a test in `tools/checks/gitleaks-rules.test.ts`; never with an ignore file or comment |
| `commit-msg` | the message is not `type(scope): subject` with a known type and scope, the header is over 72 characters, or the `Step: <id>` footer is missing                                                                           | Rewrite the message (section 4 below)                                                                                                                                                                                                                                                                           |
| `pre-push`   | a push to `main` or of a tag; a push of anything but the checked-out commit; uncommitted or untracked files; `pnpm verify:fast` fails                                                                                    | Push a branch, never `main` (tags are the student's). Commit, stash or remove the changes. Run `pnpm verify:fast` and fix what it reports                                                                                                                                                                       |

### CI (design 09 §5.1, §5.2; from B02)

`pr-checks.yml` runs on ready pull requests to `main`, again on every push, label or edit. The one required check is `ci-ok`: it fails unless every other job succeeded, and it fails on a draft. Run the failing job's command locally first; `pnpm verify` runs the other checks in the same order; six run in CI only: the PR-title check (it needs the pull request), the JUnit skip gate (it reads the reports CI writes), Semgrep (`node tools/ci/semgrep.ts` runs it locally with Docker, slowly on Windows), and osv-scanner, actionlint and zizmor (their binaries are pinned for Linux). The table says what runs today (B02b); B02c adds the licence check and the coverage floor, B03 the real `db` job, B04a the i18n check, B04b Jest and the cleartext guard, B05 the tokens; `console-e2e` arrives with the console (TODO(docs): that step).

| Job      | What it checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | How to fix a red one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `static` | lint, format, typecheck, the pull request title (with GitHub's ` (#N)`, at most 72 characters), the docs gates, `env:check` and `profile-guard`, the i18n check (`pnpm i18n:check`: keys and banned words), `stack-parity` (the CLI's Postgres image equals `infra/compose/images.lock`), the SQL conventions of every migration (RLS on every new table; `search_path = ''` and the `revoke … from public, anon` pair on every SECURITY DEFINER function; dynamic SQL only through `format()` with %I and %L; one argument list per routine name; a comment on every`public`and`svc`function), skipped tests, gitleaks on every commit of the PR, Semgrep (dangerous code patterns: it blocks ERROR, HIGH and CRITICAL), osv-scanner and`pnpm audit`(known vulnerabilities in`pnpm-lock.yaml`), the licence check (09 A3: an OSI-approved licence, or a data, style or font licence; no GPL family in the app or the console; a `WITH` rider only through an exception), actionlint and zizmor | Run the named check locally (`pnpm verify`, or `pnpm lint`, `pnpm format`, `pnpm typecheck`, `pnpm docs:check` …) and fix the code. A gitleaks finding stays red after a removal commit, because every commit of the PR is scanned: rewrite the step branch without the value (`git rebase`, then `git push --force-with-lease`) and rotate the value if it was real. A Semgrep finding: fix the code (a false positive is recorded with a `nosemgrep` comment and its reason); a Semgrep warning (a file it could not scan) also blocks. A vulnerability: update the library (`pnpm update <name>`). osv-scanner blocks every known vulnerability for now, stricter than 08 §18.1 (High or Critical with a fix); an exception is the student's decision under 08 §18.4, and its ignore entry arrives with the first one. A licence finding: choose another library, or ask the student for an entry in `security/licence-exceptions.yaml` (package, licence, why, where it runs, a review date about six months on); `pnpm licences` runs the check alone |
| `unit`   | Vitest, with the real gitleaks for the rule tests; then no skipped or todo case in the JUnit reports, one report per workspace with tests (`junit/<folder>.xml`); the coverage floor, 90 % of the lines and branches of `tools/` (09 §4.12)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `pnpm test`; fix the code or the test that is wrong for a written reason, never by skipping. Below the floor: add tests for the logic. Only a launcher (`main()` or `if (import.meta.main)`) may carry the `/* v8 ignore next -- @preserve */` marker; `tools/checks/coverage-markers.test.ts` refuses it anywhere else                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `db`     | from B03a: the Supabase CLI stack, every migration from scratch (`pnpm db:reset`), pgTAP (`pnpm db:test`), `pnpm db:lint` (plpgsql_check) and splinter (`pnpm db:advisors`: 0 ERROR, a WARN only through `security/splinter-allow.yaml` with its exact cache_key and a reason); later steps add ( pgTAP, the generated matrix and golden tests, `db:lint`, splinter, the coverage, inventory and config checks, the types drift, Deno and the integration suites)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | from B03: `pnpm db:test`, `pnpm int:test`, `pnpm functions:test`; regenerate with `pnpm rls:gen`, `pnpm golden:gen` or `pnpm db:types` when their sources changed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### Scheduled runs and Dependabot (B02b)

- `nightly.yml` (00:00 UTC) runs `security-deep` on `main`: gitleaks over the whole history, osv-scanner and zizmor. A red nightly stops new steps: the next pull request is its fix (design 09 §4.8).
- `weekly.yml` (Sunday 04:00 UTC) builds the docs PDFs and keeps them as an artefact for 14 days.
- Dependabot opens update pull requests every Monday (npm and GitHub Actions; 7 days after a release, 30 for a major one; the Expo, React Native and React majors are never proposed). They get the same review, CI and squash merge as a step (S0-150). A title over 72 characters with its ` (#N)` is shortened before the merge (`gh pr edit <n> --title …`), which re-runs CI.

### The docs gates (design 09 §9.4)

They block in `static`, except the inventory check, which runs in `db`. Since B01b, `pnpm docs:check` runs rcm-check (with the step ids each row names), fs-coverage (the card and `rcm.yaml` parts, the shape of `docs/features.yaml`, no orphan card), the check of `docs/steps-status.yaml` (real steps, known statuses) and the generated-docs drift; it refuses an FS card whose hand markers are damaged rather than regenerate it; `env:check` is its own command; the other gates join in the steps that add their sources (TODO(docs): those steps).

| Gate                 | Fails when                                                                                                                                                                                                                        | How to fix it                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| docs-touch           | a pull request changes `apps/`, `packages/`, `supabase/` or `infra/` but not `docs/` or `CHANGELOG.md`                                                                                                                            | Update the docs design 09 §3.6 names, or add the `docs:n/a` label with a one-line reason                           |
| rcm-check            | a row of `docs/rcm.yaml` has no status, or a `done` row's evidence path does not exist                                                                                                                                            | Set the status; add or correct the evidence paths                                                                  |
| `env:check`          | a variable used in compose, functions or app config is missing from its `.env.example`, or the other way round; a public `EXPO_PUBLIC_`/`VITE_` name looks secret; code references the legacy `SERVICE_ROLE_KEY` (design 01 §6.5) | Add or remove the name (never a value) in the right `.env.example`; a secret never goes in a public build variable |
| the inventory check  | a column has no row in `docs/data-inventory.yaml`                                                                                                                                                                                 | Add the row: purpose, legal basis, visibility, retention, deletion behaviour                                       |
| generated-docs drift | a generated file differs from what its source produces                                                                                                                                                                            | `pnpm docs:gen`, then commit the result; never edit a generated file by hand                                       |
| i18n completeness    | a user-visible string has no `en` key, a key is unused, or a banned word appears (design 09 §2.6)                                                                                                                                 | Add or remove the key in `packages/i18n/en.json`; reword the banned word                                           |
| scene coverage       | a scene of `docs/presentation/demo-script.md` has no Maestro flow (design 09 §4.12)                                                                                                                                               | Add the scene's flow, tagged `scene:<demo scene id>` (design 09 §2.4)                                              |
| fs-coverage          | a `docs/features.yaml` entry has no FS card, a shipped M-id or C-id is in no card, or a card names no `rcm.yaml` row                                                                                                              | `pnpm docs:gen`, then write the card's hand parts ([`docs/fs/README.md`](docs/fs/README.md))                       |

### When `main` itself is red

- A red nightly on `main` stops new steps: the next pull request is its fix or its revert (design 09 §4.8).
- A P0 bug stops the line: the next pull request fixes it, with a regression test that fails first (design 09 §3.5).
- A flaky end-to-end flow gets an issue labelled `flaky` the same day; at most two flows are in quarantine, and every gate needs zero (design 09 §4.11). Unit, pgTAP, integration and security tests are never retried or quarantined.

## 4. Commit rules (design 09 §2.8)

- Conventional Commits 1.0, in English, imperative mood, a header of at most 72 characters: `type(scope): subject`.
- Types: `feat`, `fix`, `test`, `docs`, `refactor`, `perf`, `build`, `ci`, `chore`, `revert`.
- Scopes: `mobile`, `console`, `db`, `rls`, `auth`, `rpc`, `jobs`, `realtime`, `push`, `maps`, `routing`, `pricing`, `wallet`, `live`, `seed`, `e2e`, `infra`, `ci`, `security`, `docs`, `deps`, `i18n`, `tokens`.
- Footer: `Step: <id>` (required), `Refs: #<issue>`, and `BREAKING CHANGE:` when an RPC changes incompatibly (design 09 §6.4).
- The first commit of a step is the failing tests; the pull request keeps both the red and the green output, because `main` is squashed.
- AI assistance is disclosed in [`docs/AI-USAGE.md`](docs/AI-USAGE.md), not in commit trailers.

## 5. Regenerating the docs and the types

| Command             | What it does                                                                                                                                                                                    | Available from                                                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm docs:gen`     | Regenerates the generated docs ([`docs/generated/README.md`](docs/generated/README.md)) and the FS cards (design 09 §9.3)                                                                       | B01b (`docs/steps.md`, the FS cards, the configuration reference); later steps add the other sources and the screenshots             |
| `pnpm docs:check`   | Runs the docs gates (section 3 above)                                                                                                                                                           | B01b                                                                                                                                 |
| `pnpm docs:pdf`     | Builds the PDFs with pandoc in a pinned container, one template (cover, French « Synthèse » after the title page, contents, page numbers); Mermaid pre-rendered by mermaid-cli (design 09 §9.4) | B01b (the docs index: cover, contents, page numbers); the « Synthèse » page and Mermaid come with the first document that needs them |
| `pnpm db:types`     | Regenerates the database types in `packages/api-client/src/database.types.ts`; CI fails on any difference (design 09 §2.5)                                                                      | TODO(docs): the step that adds it                                                                                                    |
| `pnpm rls:gen`      | Regenerates the pgTAP tests from `security/rls-matrix.yaml` and `security/rpc-matrix.yaml`                                                                                                      | B10 (the persona matrix harness)                                                                                                     |
| `pnpm golden:gen`   | Regenerates the golden data tests                                                                                                                                                               | TODO(docs): the step that adds it                                                                                                    |
| `pnpm tokens:build` | Builds the themes from `tokens.json`                                                                                                                                                            | B05                                                                                                                                  |

An unwritten part of a document is marked `TODO(docs): <what>`. The core chapters may hold none at G-Q (B55), and no document may hold any at the code freeze (B110) (design 09 §9.4).

## 6. Adding a migration, a setting, a screen or a campus

TD chapter 16, [`docs/td/16-maintainability.md`](docs/td/16-maintainability.md), is the full guide (written at B51). Design 09 §3.6 lists what else must change in the same pull request. In short:

- **A migration**: `supabase/migrations/<YYYYMMDDHHMMSS>_<step>_<slug>.sql`, forward-only, expand-then-contract, never edited after merge. The matrix rows (`security/rls-matrix.yaml`, `security/rpc-matrix.yaml`) and the pgTAP tests come first; every new column gets its row in `docs/data-inventory.yaml`, and the ERD is regenerated (design 09 §2.4, §3.6).
- **A setting** (`app_settings` key): named as in design 03 §1.6, with its row in the registry of design 06 §11; the generated settings reference is regenerated, and the AG settings chapter is updated if the setting can be edited in the console (design 09 §3.6).
- **A screen or a flow**: its i18n keys, accessibility labels, a Maestro flow (which also makes the User guide screenshots), its User guide section and its FS card (design 09 §3.6).
- **A campus**: configuration only, with no code: a `campuses` row, its gate `places` and its holidays (design 09 §9.2, TD 16; index S0-30). A campus is opened or closed in the console (AG chapter 06; runbook RB-CALENDAR).
- **A dependency**: an ADR, a licence line and, if paid, a cost row (design 09 §3.2 A3); the licence report is regenerated.
- **An environment variable**: its name in the right `.env.example` (never a value), and the configuration reference regenerated (design 09 §3.6).

## 7. Security issues

Do not open a public issue. Follow [`SECURITY.md`](SECURITY.md).

## 8. `CLAUDE.md` and `.claude/`

`CLAUDE.md` and `.claude/` served the AI-assisted workflow used to build version 1; nothing else depends on them (design 09 §9.2).
