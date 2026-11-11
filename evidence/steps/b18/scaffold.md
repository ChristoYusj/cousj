# Step record

<!--
The step record (S0-163; design 09 §3.2), from evidence/steps/TEMPLATE.md. B18 is built in parts; this file is
the record of part 1, the console scaffold. The next part of B18 (the hosting half) has its own file here.
Every output here is pasted from a real run. Fictitious data only.
-->

## Step

Step: B18 · Console scaffold and hosting, part 1: the console scaffold
Issue: #75
Design: 06 §3.1, §3.2, §3.3, §6.2 (the nonce pipeline, steps 1, 2 and 4), §6.4, §7.2, §8.1, §13.2, R-1, R-2, R-5, R-6, R-12; 07 §10; 09 §2.2, §2.5, §2.6, §4.12, §5.2
Lanes on the pull request: none

## Goal and scope

**Out of order, in its own lane (S0-166):** B18 starts before B16 and B17 have merged, by the student's decision of Wed 11 Nov 2026: "full, never will change, just keep working at night all day, in parallel" (the B18 row of `docs/decisions-log.md`).

Part 1 (this pull request) creates `apps/console` (`@cousj/console`): React 19.2.3, Vite 8 and React Router 7's data router (one lazy chunk per page), Tailwind CSS v4 on the shadcn/ui variables that `@cousj/design-tokens` writes into `dist/tokens.css`, Inter self-hosted (07 §10); the shell of 06 §8.1 (top bar with "CoUSJ Console" and the environment badge, the sidebar that a menu button opens under 1024 px, the content area, "Page not found" for every route no step has built); `src/config.ts`, the zod-checked `VITE_*` values (names only in its errors); the style nonce (`html.cspNonce`, `scripts/inject-nonce.mjs`, get-nonce in `main.tsx`); `scripts/check-dist.mjs` (no inline script, the nonce meta tag, no other Caddy template action, no forbidden string of R-1); `pnpm console:build` in `pnpm verify` and the `unit` job; the console's ESLint rules (06 R-2, R-5, R-6, logical classes). In plain words: the staff console now exists as an empty, themed shell that builds, refuses to start on a bad setting, and cannot be made to write a table, keep data in the browser or render HTML from data without failing the lint.

Left out, for the next parts of B18:

- **Hosting (waits for B16):** the console site in `infra/caddy/Caddyfile.tmpl` (06 §6.2's headers, `connect-src` without `wss://`), the `console-headers` and `console-e2e` jobs (Playwright in three browsers, axe, the CSP listener), the console part of `deploy-staging`, the deploy.
- **`get_public_config()` (06 §7.2):** the RPC and `@cousj/api-client` arrive with B08; `main.tsx` names the place.
- **GlitchTip wiring** (`@sentry/react` with 01 §14.3's scrubbing; its staging project comes with B17).
- **shadcn/ui's components and the shared components of 06 §8.2** (DataTable … ErrorMessage), with their packages, and the shell's role-filtered items, the « MODE TEST » banner, the staff name and Sign out (they need `whoami`, `get_public_config` and B19).

## Brief and concept rows

None: no row of `docs/rcm.yaml` names B18 or the console scaffold.

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): `f2049075947cadd9b6218401aae26b176ae8393a` (`test(console): the scaffold's unit, lint and gate tests, failing`; not yet rebased, main is still 20c3b8a)

Red output of that commit (trimmed to the failing assertions):

```text
=== 1. apps/console: npx vitest run ===
 FAIL  scripts/check-dist.test.ts [ scripts/check-dist.test.ts ]
Error: Failed to resolve import "./inject-nonce.mjs" from "scripts/check-dist.test.ts". Does the file exist?
 FAIL  scripts/inject-nonce.test.ts [ scripts/inject-nonce.test.ts ]
Error: Failed to resolve import "./inject-nonce.mjs" from "scripts/inject-nonce.test.ts". Does the file exist?
 FAIL  src/build-config.test.ts [ src/build-config.test.ts ]
Error: Failed to resolve import "../vite.config" from "src/build-config.test.ts". Does the file exist?
 FAIL  src/config.test.ts [ src/config.test.ts ]
Error: Failed to resolve import "./config" from "src/config.test.ts". Does the file exist?
 FAIL  src/nonce.test.ts [ src/nonce.test.ts ]
Error: Failed to resolve import "./nonce" from "src/nonce.test.ts". Does the file exist?
 FAIL  src/components/Shell.test.tsx [ src/components/Shell.test.tsx ]
Error: Failed to resolve import "../i18n" from "src/components/Shell.test.tsx". Does the file exist?
 Test Files  6 failed (6)
      Tests  no tests

=== 2. pnpm --filter @cousj/tools exec vitest run ci/gate-wiring.test.ts ci/eslint-config.test.ts ===
     × has console:dev and console:build at the root (09 §2.2)
     × runs the console build in pnpm verify, after the app bundle
     × runs it in the unit job as a step that can fail: the command alone, no `if`
     × type-checks the console in pnpm typecheck
     × refuses an insert on a table: every write is an admin_* RPC (R-2)      (and update, delete, upsert)
     × refuses localStorage: no token or personal data in the browser (R-5)   (and window.localStorage,
                                                                                indexedDB, window.indexedDB, document.cookie)
     × refuses dangerouslySetInnerHTML: no HTML rendering of data (R-6)       (and innerHTML)
     × refuses raw JSX text: every visible string is an i18n key              (and an aria-label, an alt text)
     × refuses the physical ml-2: logical start/end only                      (and pr-4, text-left, border-l, marginLeft)
     × refuses console output and @supabase/supabase-js
     × accepts keys, logical classes, RPC calls and the other uses of from, delete and storage words
     × apps/console/src/main.tsx gets the type-checked, React hooks and console rules
     × apps/console/src/config.ts gets the type-checked, React hooks and console rules
AssertionError: expected 'tsc -b && tsc -p apps/mobile/tsconfig…' to contain 'tsc -p apps/console/tsconfig.json --n…'
AssertionError: expected -1 to be greater than 17
AssertionError: expected [] to deeply equal [ StringMatching /admin_\* RPC/ ]
AssertionError: expected [] to deeply equal [ StringMatching /R-5/ ]
AssertionError: expected [ { ruleId: null, fatal: true, …(4) } ] to deeply equal []   (no JSX parser for the console yet)
TypeError: Cannot read properties of undefined (reading 'rules')
 Test Files  2 failed (2)
      Tests  27 failed | 80 passed (107)
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `d444ccfa6fef0c10a0cacb27e31cfac7168f98ee` (`feat(console): the scaffold, its lint rules and its build gate`; not yet rebased)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
VERIFY_PENDING
```

The checks this lane could run on d444ccf (Wed 11 Nov 2026, Windows PC; not `pnpm verify`):

```text
$ pnpm lint                  -> eslint . --max-warnings 0 (exit 0, no output)
$ pnpm typecheck             -> tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit (exit 0)
$ pnpm format:check          -> All matched files use Prettier code style!
$ pnpm test
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:  Test Files  6 passed (6)
apps/console test:       Tests  36 passed (36)
apps/console test: Lines        : 91.04% ( 61/67 )
apps/mobile test: Tests:       29 passed, 29 total
tools test:       Tests  562 passed (562)
tools test: Lines        : 96.16% ( 1353/1407 )
$ pnpm console:build
✓ 151 modules transformed.   (vite v8.3.4; index.html 0.50 kB, index CSS 9.04 kB, index JS 417.12 kB, 7 Inter woff2 files)
inject-nonce: dist/index.html carries the Caddy nonce
check-dist: OK (12 files, no inline script, no forbidden string)
$ pnpm env:check             -> env:check: OK (5 example files, 131 names, no values)
$ pnpm i18n:check            -> i18n: OK (12 keys, 19 source files)
$ node tools/checks/licences.ts -> licences: OK (851 packages, 566 shipped in the app or the console)
                                   for review (data, style or font licence): @fontsource-variable/inter@5.3.0 OFL-1.1
$ node tools/checks/no-skipped-tests.ts -> no-skipped-tests: OK (58 test files)
$ pnpm profile-guard         -> profile-guard: OK (5 example files)
$ pnpm tokens:check          -> tokens: OK (dist/ is what tokens.json builds)
$ node tools/checks/stack-parity.ts -> stack-parity: OK
$ pnpm audit --audit-level high -> All found vulnerabilities were already reviewed and decided to be ignored (4 ignored)
$ actionlint                 -> exit 0, no output
$ zizmor --no-progress --offline .github -> No findings to report. Good job! (9 suppressed)
$ pnpm docs:gen; pnpm docs:check -> docs:check: OK (rcm 115 rows, 32 features, generated docs up to date)
```

The built `dist/index.html` (the nonce pipeline end to end, Vite's own output):

```text
<meta property="csp-nonce" nonce="{{placeholder "http.request.uuid"}}">
<script type="module" crossorigin src="/assets/index-CaOYBB7M.js" nonce="{{placeholder "http.request.uuid"}}"></script>
<link rel="stylesheet" crossorigin href="/assets/index-BZcddUAT.css" nonce="{{placeholder "http.request.uuid"}}">
```

## Pass log

- [x] Pass 1 build: tests red → green (red above; 36 console tests and the 27 new tool tests green)
- [ ] Pass 2 review, round 1: pending (the review lane; not run by the build lane)
- [ ] Pass 2 review, round 2 on the fixed diff: pending; required, the step is security-critical (the card's header; `apps/console/src/**` in `.github/labeler.yml`)
- [ ] Pass 2 `/security-review` with the independent cross-check: pending; required (security-critical)
- [ ] Pass 3 verify: pending (`pnpm verify`, `pnpm security:all`; not allowed in the build lane)
- [x] Pass 4 document and evidence: 06 §3.1 amended (dated note); ADR 0009; `docs/decisions-log.md` (the B18 row); `docs/steps-status.yaml` and `docs/steps.md`; `CHANGELOG.md`; `docs/AI-USAGE.md`; this record
- Review record (one round, or two; never more): pending

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#75)
- [x] A2 Only files this step needs; no drive-by refactor (32 files and the lockfile, 1,096 lines added without the lockfile; `packages/config/eslint.js` moves the app's syntax rules into `sharedSyntax(visibleProps)` so the console reuses them, which re-indents them; the app's rules are unchanged, its tests green)
- [x] A3 New dependencies: ADR 0009 (`docs/adr/0009-console-dependencies.md`), a licence line and a cost row each; all MIT except Inter (OFL-1.1, a font); all $0; versions past the 7-day release age
- [x] A4 Design followed; deviations recorded and 06 §3.1 amended: React 19.2.3 (not 19.3) and React Router 7 (8 needs React 19.2.7) for one React in the workspace; the theme imports `@cousj/design-tokens/tokens.css` instead of a copy in `src/theme/`; R-2, R-5 and R-6 are ESLint rules until our Semgrep rules exist

### B. Tests

- [x] B1 Unit tests (Vitest + RTL): `src/config.test.ts`, `src/nonce.test.ts`, `src/build-config.test.ts`, `src/components/Shell.test.tsx`, `scripts/inject-nonce.test.ts`, `scripts/check-dist.test.ts` (36 tests, 91 % of lines); `tools/ci/eslint-config.test.ts` and `tools/ci/gate-wiring.test.ts` (27 new tests)
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 N/A: no RPC path (`get_public_config()` comes with B08)
- [x] B4 N/A: no app flow; the console's Playwright specs come with the hosting part
- [x] B5 Negative tests: every refused value of the config (missing, not a URL, credentials in the URL, a secret key, a JWT, plain HTTP outside local, unknown environment, bad end-session JSON or provider); each lint refusal; each dist refusal
- [x] B6 N/A: no golden data

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit: VERIFY_PENDING (pass 3)
- [x] C2 N/A: no lane on this pull request; the console's E2E job does not exist yet
- [x] C3 No test deleted, skipped or weakened (`no-skipped-tests: OK`)

### D. Compatibility (tier: T-min / T-std / T-full)

- [x] D1 N/A: no app screen changed
- [x] D2 N/A: no Maestro flow changed
- [x] D3 N/A: no app screen; the console's three-browser matrix (06 §13.3) runs with the hosting part
- [x] D4 N/A: no network call yet
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 Role and accessible name on every control (the menu button with `aria-expanded` and `aria-controls`, the named navigation, the banner and main landmarks, `lang="en"`); the shell's tests query by role and name
- [x] X2 Menu button at least 48 px (`min-h-12 min-w-12`); `pnpm tokens:check` green; the environment badge is text, never colour alone
- [x] X3 N/A: no app screen (TalkBack is for the app)
- [x] X4 N/A in part 1: axe and the CSP listener run in `console-e2e` behind Caddy (06 §13.3, §16: the CSP is invisible in `vite dev`), which the hosting part adds

### F. Security and privacy

- [ ] F1 `pnpm security:all` green: pending (pass 3; it needs Docker, not allowed in the build lane)
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [x] F3 N/A: no row of 08 §23 names B18 (P1.1 to P1.8 cover the repo, sign-in, roles, the database, Realtime, maps, staging and iOS); the console's own checks of 06 §13.4 delivered here: the bundle scan for `service_role`, `sb_secret_`, `eyJhbGci` (`check-dist.mjs`) and the banned APIs (ESLint `consoleRules`); the header and nonce test with the hosting part
- [ ] F4 Security-critical: pending (pass 2 round 2 and `/security-review` with the cross-check)

- [x] Tests written first; the failing run is pasted (the passing run of `pnpm verify` is VERIFY_PENDING)
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added (ESLint refuses `.from(…).insert/update/delete/upsert` in the console); no `user_metadata`, e-mail or domain in any authorization decision (no authorization yet)
- [x] No new permission, SDK or dependency without an ADR (ADR 0009; no tracker: GlitchTip is not wired yet)
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures, screenshots or logs (fixtures: `sb_publishable_0000000000000000`, `.test` hosts, a nil-like tenant id)
- [x] Logs and notifications checked for personal data (the config error names variables only; no logging)
- [x] Dossier section and the 08 §2 matrix evidence path: N/A, the console's dossier section comes with the headers and sign-in (hosting part, B19)

### G. Docs

- [x] G1 Docs per 09 §3.6: the CHANGELOG, ADR 0009, 06 §3.1's dated note; `pnpm docs:gen` run, `pnpm docs:check` green; the console's AG chapter and FS card come with its first page
- [x] G2 rcm.yaml: N/A (no row); `docs/steps-status.yaml` B18 `in-progress` with the S0-166 note, `docs/steps.md` regenerated; CHANGELOG "Unreleased" line
- [x] G3 All strings are i18n keys (six `console.*` keys in `packages/i18n/en.json`); `pnpm i18n:check` green

### H. Evidence

- [x] H1 N/A in part 1: an empty shell with no data; the console's demo clip comes with its first page
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: the console is a web page; no app change.

## Notes for the reviewer

- **Needs the student (decisions):**
  1. 07 §10's open question "before the console is built (B18)": the console's `--background` is the `surface` token (`#FFFFFF`, as the row is written and as built here, so page and cards are both white) or the `background` token (`#F6F7FB`, the app's page tone: one line of `packages/design-tokens/scripts/build.ts` and its test). Not changed here.
  2. 06 §8.1 draws STAGING amber, but 07 §10 gives the console no amber variable (`warningContainer` / `onWarningContainer` exist in `tokens.json` but not in `dist/tokens.css`). The badge is grey (`muted`) for LOCAL and STAGING until the student picks: proposed, add `--warning` and `--warning-foreground` from `warningContainer` (#FFDEA6) and `onWarningContainer` (#281800) to 07 §10 and the generator.
- **Ran beyond the build lane's list:** `pnpm console:build` (a local `vite build`, to prove the nonce pipeline against Vite's real output) and `pnpm audit` (read-only); nothing else outside the list.
- The `index` route renders nothing until the Overview (C02) merges; the sidebar has no item until its pages exist.
- `jsdom` is 30.1.3 because 31.0 was under 7 days old.
