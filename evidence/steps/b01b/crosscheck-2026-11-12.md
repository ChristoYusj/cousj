# Step record

<!--
The step record (S0-163; design 09 §3.2). This is "another pull request that carries the same Step: id"
(design 09 §2.4): B01b (the docs) is merged, so this pull request for the security cross-check of
Thu 12 Nov 2026 uses evidence/steps/b01b/crosscheck-2026-11-12.md, not record.md.
-->

## Step

Step: B01b · Docs (the security cross-check of #61, #76 and #77, Thu 12 Nov 2026)
Issue: #88
Design: 09 §3.1, §3.4 (the independent cross-check of a security-critical PR); 06 R-1, R-2, R-5, R-6, §1.3, §13.4; audit of Thu 12 Nov 2026 §3.4
Lanes on the pull request: none (no app or native change)

Security-critical: **yes** (design 09 §3.4). The diff touches `tools/ci/eslint-config.test.ts`, a `security-critical` path of `.github/labeler.yml` (`tools/ci/**`). The other changed files (`packages/config/eslint.js`, `apps/console/scripts/check-dist.mjs`, the docs and records) match no labeler path. Pass 2 therefore needs two rounds and `/security-review` with the independent cross-check before the pull request is opened.

## Goal and scope

Audit §3.4 found that the independent security cross-check (09 §3.4, S0-146, S0-162) was skipped on three merged security-critical pull requests: #61 (B04d), #76 (B08a) and #77 (B18). It was run on Thu 12 Nov 2026 against `main` at `792e9b4`. This record holds, for each pull request, the check of its recorded findings and every new finding with its proof. The two B18 findings are fixed here test-first. The B04d finding is a change to `.claude/settings.json`, which waits on the student.

Left out on purpose: the `.claude/settings.json` change (the student approves it; the exact lines are below), the same gap for the other Bash-only deny rules, and the B18 items its own record left open (R2-4, R2-5).

## Brief and concept rows

None advanced (a review of merged work, with two hardening fixes to B18's checks).

## The cross-check, per pull request

Totals: 3 pull requests checked; every prior finding's fix confirmed present and correct on `main`; 3 new findings confirmed (1 medium, 2 low), 0 refuted; 2 fixed here, 1 waiting on the student.

### #61, B04d (the vendored expo-router and RNTL skills), squash `828fc4f9392df1f3cedd8e3b59c0ff01b885e19c`

B04d has **no record file on `main`** (no `evidence/steps/b04d/record.md`): the pull request predates S0-163, so its record is the #61 body, which is also the squash message of `828fc4f`. No dated line can be appended to it; this section stands in for that line.

Prior findings, checked against `main` (none of the touched files changed since `828fc4f`: `git log 828fc4f..HEAD` on them is empty):

1. The feedback command banned only in prose: fixed by `.claude/settings.json` l.36–37, `"Bash(*@expo/agent-cli*)"` and `"Bash(*submit-expo-feedback*)"`. Correct for the Bash tool only; the PowerShell tool is left open (new finding X1 below).
2. The gitleaks allowance matched any path: fixed and present. `security/gitleaks.toml` l.21–25 is a global `[[allowlists]]` with `condition = "AND"`, the anchored path `^tools/checks/vendored-skills\.test\.ts$` and an anchored regex for the two exact blob hashes.
3. The pin test skipped links and ignored folders: fixed and present. `tools/checks/vendored-skills.test.ts` l.67–89 compares `git ls-files --stage` for `.claude/skills` with the pinned list (mode `100644`, the pinned hash, no extra entry).
4. The `CLAUDE.md` file-name rule contradicted 09 §2.4: fixed and present at `CLAUDE.md` l.143–148 (a docs finding, not a security one).

The round-1 refutations hold (no second skills folder exists; the prose-only ban is superseded by the deny rule, apart from X1). The vendored text holds no hooks, scripts, settings or `allowed-tools` frontmatter; its only outbound instruction is the feedback section (`.claude/skills/expo-router/SKILL.md` l.233–239).

**X1 (medium, confirmed, still on `main`, waiting on the student).** `.claude/settings.json` l.36: the feedback-command ban is two `Bash(...)` deny rules, but this Windows PC also exposes a PowerShell tool (the primary shell), and no `PowerShell(...)` deny rule exists. The pinned skill text pushes the agent to send the report (`SKILL.md` l.236: `npx --yes @expo/agent-cli@latest feedback ...`; l.238 "Include as much relevant context as possible"; l.239, a report when an agent repeatedly fails). Through PowerShell, nothing in the settings refuses it: it would run an unpinned `@latest` package with `--yes` and send project context to Expo, against the hard rules (no contact, no new dependency) and 08's logging rules.

Proof (the reviewer's, quoted from the files; the command was not run, since running it would download the package and send the report):

- `.claude/settings.json`: the only rules for the command are l.36–37, `"Bash(*@expo/agent-cli*)"` and `"Bash(*submit-expo-feedback*)"`; a search for `PowerShell\(` finds no rule in that file. The deny list holds `Bash(...)`, `Read(...)` and `Edit(...)` entries only.
- PowerShell permissions on this PC are written in their own `PowerShell(...)` form (the user-level settings already hold `PowerShell(...)` allow entries), so a `Bash(...)` deny does not cover a PowerShell call.
- Neither user-level settings file denies `agent-cli` or `submit-expo-feedback`, and the project settings define no hook that could block it. The only stop is the prose ban in `CLAUDE.md` l.143.

Fix, **waiting on the student** (`.claude/settings.json` is the student's to change, and this branch does not touch it). The two lines that would be added to `permissions.deny`, after l.37:

```json
"PowerShell(*@expo/agent-cli*)",
"PowerShell(*submit-expo-feedback*)",
```

ideally with a test that the deny list covers both shell tools. Related, outside this finding: **every other deny rule in that list is Bash-only too** and has the same gap through PowerShell (`git push` to `main`, tags, `--no-verify`, `git -c`, `core.hooksPath`, `gh release`, `gh secret`, `gh variable`, `gh workflow run deploy-staging` and `release`, `gh api *merge*`, `supabase db push`, `supabase secrets set`, and `cat *.env`). The `.githooks` pre-push hook and branch protection still guard the pushes; the student decides whether to mirror each rule as `PowerShell(...)`.

### #76, B08a (the sign-in plumbing), squash `b74d28f`

Prior findings, checked against `main` (since `b74d28f` only B09, `d437e60`, touched these paths: `supabase/config.toml` and `tools/keycloak`, not `apps/mobile/src/lib` or `features/auth`):

- R1-F1 (Web Crypto shim, S256 PKCE): fixed and present. `apps/mobile/src/lib/supabase.ts` l.95 calls `installWebCrypto(globalThis)` before the client is built; it refuses any digest but SHA-256 and only fills what is missing. Regression test at `supabase.test.ts` l.134.
- R1-F2 (provider tokens reaching `onAuthStateChange`): fixed and present. `withoutProviderTokens` (`supabase.ts` l.63) wraps every client fetch (l.85) and strips `provider_token` and `provider_refresh_token` from `/auth/v1/token` responses; the defence-in-depth deletes stay at `sign-in.ts` l.38–39 and `large-secure-store.ts` l.107. Tests at `supabase.test.ts` l.64 and `features/auth/__tests__/sign-in.test.ts` l.135.
- R2-1 (other sign-in methods not pinned off): fixed and present. `tools/ci/gate-wiring.test.ts` l.590–595 requires every `auth.external.*`, `auth.web3.*`, `auth.third_party.*`, `auth.passkey` and `auth.oauth_server` section off except `auth.external.keycloak`.
- R2-2 (any realm identity becomes a GoTrue user before B09): now covered in config by B09's `[auth.hook.before_user_created]` (`config.toml` l.287–289) and `[auth.hook.custom_access_token]` (l.293). The hooks' logic is B09's own review, not re-checked here.
- R2-3 (id_token grant) is now gated by the `custom_access_token` hook; R2-6 (the local stack on 0.0.0.0) is unchanged and predates B08a, as recorded.
- R2-4, R2-5, R2-7 were refuted; the reasoning holds (the e-mail provider is off; an unlisted `redirect_to` falls back to `site_url` and a code is useless without the PKCE verifier; provider tokens are stripped client-side).

New findings: **none**. The local client secret `cousj-local-dev` in `config.toml` is the documented local-only default (01 §6.3).

### #77, B18 (the console scaffold), squash `e7f77c13194ce0897af721048ba203f36a02c156`

Prior findings: all 12 of the two rounds checked against `main`; every fix is correct and present (the only later change to these files is B05b's mobile UI rails in `packages/config/eslint.js`, which leaves `consoleRules` as it was). R1-1 `z.config({ jitless: true })` at `apps/console/src/config.ts` l.8; R1-2 and R2-1 the HTML sinks and parsers at `eslint.js` l.284–309; R1-3 and R2-3 the cookie and Cookie Store bans at l.272–305; R1-4 and R1-5 at `check-dist.mjs` l.21 and l.27; R1-6 and R2-2 in `PHYSICAL_CLASS` at l.248–249. R2-4 (`supabase.from()` split across statements) and R2-5 (`cva` class strings) stay recorded, not fixed, with reasons that hold; R2-6 (`sessionStorage`) stays refuted (06 R-5 and §4.3 keep the PKCE verifier there).

**X2 (low, confirmed, fixed here).** `packages/config/eslint.js` l.223 and l.259: `consoleTyped` and `consoleRules` matched only `apps/console/**/*.{ts,tsx}` and `apps/console/src/**/*.{ts,tsx}`, but `apps/console/tsconfig.json` sets `allowJs` and `checkJs` and Vite bundles `.js`, `.jsx` and `.mjs` too. A `.jsx` or `.mts` file under `apps/console/src` got no ESLint config at all; a `.js` file got only `js.recommended`. The R-2, R-5 and R-6 bans (which stand in for the Semgrep rules, 06 §1.3) could be bypassed by the file extension.

Proof (the reviewer's run on `792e9b4`, `npx eslint --stdin --stdin-filename apps/console/src/<name>`): `probe.jsx` and `probe.mts` with `localStorage.setItem` and `document.cookie` gave only `0:0 warning File ignored because no matching configuration was supplied`; `probe.js` and `probe.mjs` gave only `'document' is not defined no-undef`; `probe.js` with `globalThis.localStorage.setItem('sb-token','x'); globalThis.document.body.innerHTML='x';` gave no output and exit 0. No file of `apps/console/src` uses those extensions today, hence low.

Fix: one glob, `CONSOLE_SRC = 'apps/console/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'`, used by `consoleRules` and added to `consoleTyped` (the scripts and root config files of `apps/console` keep their current config; round 1 of the review, below, widened `consoleRules` to every console source file). Test: `tools/ci/eslint-config.test.ts`, "the console rules on every script extension (cross-check, B01b)": for each of `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts`, `.cts`, a fixture with a table write, `globalThis.localStorage`, `document.cookie` and `globalThis.document.body.innerHTML` gets exactly R-2, R-5, R-5, R-6, and the real file's config holds the type-checked, React hooks and console rules.

**X3 (low, confirmed, fixed here).** `apps/console/scripts/check-dist.mjs` l.11: R-1 asks the dist scan for "JWT-shaped strings", but `FORBIDDEN` held only the literal `eyJhbGci` (the base64 of `{"alg`). A JWT whose header starts with another key (`{"typ"`, `eyJ0eXAi`; `{"kid"`, `eyJraWQi`) or with whitespace (`{ "`, `eyAi`; `{\n`, `ewo`) went through, and base64 also hides a `"role":"service_role"` payload from the plain-text check. Design 06 §13.4 l.1056 named only the literal, so the design contradicted itself.

Proof (the reviewer's run on `792e9b4`): `checkDist` with an `a.js` holding `eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.sig` (header `{"typ":"JWT","alg":"HS256"}`, payload `{"role":"service_role"}`, fictitious) returned `[]`. Mitigations: gitleaks's JWT rule likely catches a token hard-coded in source; the remaining path is a token injected at build time through a `VITE_*` variable, which needs a misconfiguration.

Fix: `JWT_SHAPE = /e[wy][A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g`, and a match counts only when its first segment decodes (base64url) to a JSON object, so dotted base64-looking bundle text is not flagged. Any header that begins with `{` begins `ey` or `ew` in base64 (`{` then `"`, a space, a tab, a new line or a carriage return); whitespace before the `{` (`I`, `C`, `D`) was not caught, and round 1 of the review, below, replaced this pattern. The literal `eyJhbGci` stays in `FORBIDDEN` (nothing weakened). The problem names the file, never the token (`<path>: contains a JWT-shaped string (06 R-1)`), so the build log holds no secret. Design 06 §13.4 is amended to match R-1 (dated note in the row). Tests: `apps/console/scripts/check-dist.test.ts`, "checkDist, JWT-shaped strings": five headers (typ first, kid first, a space, a new line, a tab before the key) and an unsigned `alg: none` token with an empty signature in a binary-looking file are refused; the problem does not hold the token; normal bundle text (`eyeball.prototype.call`, `ewok.render.bind`, `eyJ0b2tlbg.notJson.x`, a chunk name, a version, a base64 data URI) is accepted. The real build passes: `check-dist: OK (12 files, no inline script, no forbidden string)` (below).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA after the rebase on `main` (Fri 13 Nov 2026; it was `436cd2b` as built): `fe6375939689623236ce81653a40b4a8eda10259`

Red output of that commit (trimmed to the failing assertions):

```text
$ pnpm exec vitest run --root tools ci/eslint-config.test.ts
⎯⎯⎯⎯⎯⎯ Failed Tests 12 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  ci/eslint-config.test.ts > the console rules on every script extension (cross-check, B01b) > apps/console/src/fixture.js gets the R-2, R-5 and R-6 rules
 FAIL  ... > apps/console/src/fixture.jsx gets the R-2, R-5 and R-6 rules
 FAIL  ... > apps/console/src/fixture.mjs gets the R-2, R-5 and R-6 rules
 FAIL  ... > apps/console/src/fixture.cjs gets the R-2, R-5 and R-6 rules
 FAIL  ... > apps/console/src/fixture.mts gets the R-2, R-5 and R-6 rules
 FAIL  ... > apps/console/src/fixture.cts gets the R-2, R-5 and R-6 rules
AssertionError: expected [] to deeply equal [ StringMatching /R-2/, …(3) ]
 FAIL  ... > apps/console/src/real.js gets the type-checked, React hooks and console rules
 FAIL  ... > apps/console/src/real.mjs gets the type-checked, React hooks and console rules
AssertionError: expected [ 'constructor-super', …(63) ] to deeply equal ArrayContaining{…}
 FAIL  ... > apps/console/src/real.jsx gets the type-checked, React hooks and console rules
 FAIL  ... > apps/console/src/real.cjs gets the type-checked, React hooks and console rules
 FAIL  ... > apps/console/src/real.mts gets the type-checked, React hooks and console rules
 FAIL  ... > apps/console/src/real.cts gets the type-checked, React hooks and console rules
AssertionError: expected [] to deeply equal ArrayContaining{…}
      Tests  12 failed | 116 passed (128)

$ pnpm exec vitest run scripts/check-dist.test.ts   (in apps/console)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 6 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  scripts/check-dist.test.ts > checkDist, JWT-shaped strings (06 R-1; cross-check, B01b) > refuses a JWT whose header has typ first
 FAIL  ... > refuses a JWT whose header has kid first
 FAIL  ... > refuses a JWT whose header has a space before the key
 FAIL  ... > refuses a JWT whose header has a new line before the key
 FAIL  ... > refuses a JWT whose header has a tab before the key
 FAIL  ... > refuses an unsigned JWT (alg none, empty signature) in a binary-looking file
AssertionError: expected [] to deeply equal [ Array(1) ]
- [
-   "assets/chunk-b2.js: contains a JWT-shaped string (06 R-1)",
- ]
+ []
      Tests  6 failed | 12 passed (18)
```

Fix commit: `23ecf557a38d3a50317adb6b2545f6705222e393` (`fix(console): lint every src extension, catch any JWT in dist`).

Green output on the fix commit (the touched suites and the checks the cross-check lane ran; **`pnpm verify` not run**, it is due in pass 3 after the rebase):

```text
$ pnpm exec vitest run --root tools ci/eslint-config.test.ts
 Test Files  1 passed (1)
      Tests  128 passed (128)
$ pnpm --filter @cousj/console test
 Test Files  6 passed (6)
      Tests  47 passed (47)
Lines        : 92% ( 69/75 )
$ pnpm lint
$ eslint . --max-warnings 0
lint-exit=0
$ pnpm typecheck
$ tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit
typecheck-exit=0
$ pnpm --filter @cousj/console build
✓ built in 460ms
inject-nonce: dist/index.html carries the Caddy nonce
check-dist: OK (12 files, no inline script, no forbidden string)
build-exit=0
```

Verified commit (after the rebase on `main`, pass 3): `2ff3f393d2d40a3b77674c820c2cd24bcc58b609` (the last commit that changes anything but this record and the other docs). `pnpm verify` on the branch head `14ebbac` (nothing but the record changed after it), Fri 13 Nov 2026, on a fresh local stack with nothing else running:

```
$ pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm env:check && pnpm profile-guard && pnpm tokens:check && pnpm i18n:check && pnpm cleartext-guard && pnpm native-guard && node tools/checks/no-skipped-tests.ts && node tools/checks/gitleaks-branch.ts && pnpm audit --audit-level high && node tools/checks/licences.ts && node tools/checks/sql-conventions.ts && node tools/checks/stack-parity.ts && node tools/checks/rpc-coverage.ts && pnpm test && pnpm mobile:bundle && pnpm console:build && pnpm rls:gen --check && pnpm db:test && node security/config-check.ts --db && node security/matrix-coverage.ts && node tools/security/canary.ts && pnpm db:lint && pnpm db:advisors && pnpm idp:test
tokens: OK (dist/ is what tokens.json builds)
licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/console test:       Tests  71 passed (71)
apps/mobile test: Tests:       331 passed, 331 total
tools test:       Tests  849 passed (849)
check-dist: OK (12 files, no inline script, no forbidden string)
rls:gen --check: OK (15 generated files up to date)
Files=26, Tests=1504,  4 wallclock secs ( 0.28 usr  0.06 sys +  0.38 cusr  0.26 csys =  0.98 CPU)
Result: PASS
matrix-coverage: OK (9 tables, 8 column restrictions, 3 public/svc functions)
Files=26, Tests=1504,  3 wallclock secs ( 0.26 usr  0.08 sys +  0.35 cusr  0.33 csys =  1.02 CPU)
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
No schema errors found
db:advisors: OK (splinter fccca4b, 15 lints, none blocking)
      Tests  69 passed (69)
verify-exit=0
```

## Round 1, an independent Claude reviewer, Thu 12 Nov 2026

`/code-review high` with a security lens, and an independent Claude reviewer who tried to refute each finding, on the diff `792e9b4..6101966`. Seven findings were confirmed, five of them distinct (R1-1 and R1-3 each had a duplicate); none was refuted. Every proof below is the reviewer's run on `6101966`. Each fix is test-first: red commit `2ee6a29757e2e37f17c6d407ae1d4e064160bd42`, fix commit `62d20aca9bfba3dfa1a6fbc30fbde8069c3f1673`.

**R1-1 (medium, confirmed, fixed; its low duplicate the same).** `check-dist.mjs` l.16: `hasJwt` walked `JWT_SHAPE` with `matchAll`, which goes on after the end of a failed match. A JWT right after base64url text holding `ey` or `ew` was used up by a match that started too early (`ey-eyJ…`, whose "header" is not JSON), and never retried at its own start. Proof: `checkDist` with an `a.js` holding `x="<jwt>"` (header `{"typ":"JWT","alg":"HS256"}`, fictitious) gave `a.js: contains a JWT-shaped string (06 R-1)`; with `apikey-<jwt>`, `new_<jwt>`, `ey<jwt>`, `key-<jwt>`, `x-api-key-<jwt>` and `newkey<jwt>` it gave `[]`.

**R1-2 (low, confirmed, fixed).** `check-dist.mjs` l.16: `JWT_SHAPE` took quadratic time on a long `ey`/`ew` run with no dot (the greedy `{5,}` read to the end of the run from every start). Proof: `'ey'` runs of 10,000, 20,000 and 40,000 characters took 90 ms, 363 ms and 4,638 ms; 100,000 took 29,310 ms; a random 2,000,000-character base64url string took 9,774 ms. The real dist (655 KB, 12 files) passes in 0.118 s, hence low.

**R1-3 (low, confirmed, fixed; its record duplicate the same).** `check-dist.mjs` l.12–16, this record (X3) and 06 §13.4: the comment and the record said any header begins `ey` or `ew`, and §13.4 said "whose first decodes to a JSON object". JSON.parse takes whitespace before the `{`, and ` {"typ":"JWT"}` encodes as `IHsi…`, so it was missed. Proof: tokens with the headers ` {"typ":"JWT"}` (`IHsidHlw…`) and `\n{"typ":"JWT"}` (`CnsidHlw…`) gave `[]`, while `JSON.parse` of the decoded header returned `{ typ: 'JWT', alg: 'HS256' }`.

**R1-4 (low, confirmed, fixed).** `check-dist.test.ts` l.101: "names the file, not the token, in the problem" asserted only that the joined problems do not hold the header, which an empty list also passes. Proof by reading: with `hasJwt` returning `false` the list is `[]` and `''.not.toContain(…)` passes.

**R1-5 (low, confirmed, fixed).** `packages/config/eslint.js` l.223: `consoleRules` matched only `apps/console/src/**` and skipped `*.test.{ts,tsx}`, but Vite bundles whatever `src` imports. Proof: `calculateConfigForFile` gave no `no-restricted-properties` or `no-restricted-globals` for `apps/console/lib/x.ts`, `apps/console/lib/x.js` and `apps/console/src/x.test.ts`; `npx eslint --stdin --stdin-filename apps/console/lib/probe.js` on `globalThis.localStorage.setItem('sb-token','x'); globalThis.document.body.innerHTML='x'; localStorage.setItem('a','b');` printed nothing and exited 0. Also, `**/*.test.{ts,tsx}` did not match a `src/x.test.js`, which got the full rules.

Fixes:

- R1-1, R1-2, R1-3: a new detector. `HEADER_RUN = /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]+(?=\.[A-Za-z0-9_-]+\.)/g` finds each whole base64url run that a dot, a non-empty run and a dot follow. The lookbehind lets a match start only at a run's first character, and the match takes only that run, so each run of `a.b.<jwt>` is tried. For each run, every start in its last 1,024 characters is tried: the window is decoded once per base64 alignment (4 times), the decoded bytes must end, after JSON whitespace, with `}`, and JSON.parse runs once per decoded `{` that a start can reach (a start on whitespace reaches the next `{`). A header counts when it is a JSON object with at least one member: an empty `{}` names no `alg` (RFC 7515 §4.1.1), and `e30`, its base64, is a likely minified name (accepted in the normal-text test).
  - What is caught, exactly: a base64url segment, a dot, a non-empty base64url segment and a dot (the signature may be empty), whose first segment decodes to a JSON object with at least one member, whitespace before or after it allowed, the header at the end of any base64url run and at most 1,024 characters long. The comment at `check-dist.mjs` l.12–22 and 06 §13.4 now say exactly that. (Round 2, below, lets the second segment be empty and states the limits.)
  - The time is linear in the text: the regex reads each character a bounded number of times, and each run costs at most 4 decodes of 1,024 characters and one JSON.parse of at most 768 bytes per decoded `{`. Measured: the tests' 2,000,000-character inputs take 3 to 53 ms. On a crafted worst case the scan takes about 4 to 5 µs a character, about 9 s for 2,000,000 characters; that cost is the HEADER_MAX constant and does not grow faster than the text. The exact input and the timings are under R2-6 below (round 2 replaced this round's figure of 5,937 ms, which did not reproduce, and its input, `{"a":[` "repeated 170 times", which does not fit the 768-byte window).
  - `eyJhbGci` stays in `FORBIDDEN`; nothing is weakened.
- R1-4: the test also asserts the exact list `['assets/chunk-b2.js: contains a JWT-shaped string (06 R-1)']`. Mutation proof on the fix commit (`hasJwt` made to return `false`, then restored with `git checkout`): `FAIL … names the file, not the token, in the problem` / `AssertionError: expected [] to deeply equal [ Array(1) ]`.
- R1-5: `consoleRules` now matches `CONSOLE_FILES = 'apps/console/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'`. Nothing is excluded but `dist/` and `node_modules/`, which `ignores` drops for the whole repository (round 2 found this untrue for a `src/build/`, `src/coverage/` or `src/.expo/` folder: R2-2 below); `vite.config.ts`, `vitest.config.ts` and `scripts/` pass the rules, so they keep them. Two rules cannot apply everywhere, and two blocks lift only those:
  - `consoleTestRules` (every `apps/console/**/*.test.*` and `src/test-setup.ts`) turns off `no-restricted-globals` and drops the R-5 storage entries and `innerHTML` from `no-restricted-properties`. A test reads `localStorage`, its length and `document.cookie` to prove R-5 (`Shell.test.tsx` l.80), and resets jsdom with `document.head.innerHTML = ''` (`nonce.test.ts` l.9). R-2, the other HTML sinks of R-6, and the i18n, logical-style and `no-console` rules stay on tests.
  - `consoleScripts` (`apps/console/scripts/*.mjs`) turns off `no-console` only, since the build scripts print the build log. They run in Node and read `dist/` with `node:fs`.
  - So that a lighter test file cannot carry banned code into the bundle, no console file may import a test file or the test setup: a `no-restricted-imports` pattern, plus `no-restricted-syntax` for `import()` and `require()`.
  - `consoleTyped` is unchanged.

Red output of `2ee6a29` (trimmed to the failing assertions):

```text
$ pnpm exec vitest run scripts/check-dist.test.ts   (in apps/console)
 FAIL  … review round 1 > refuses a JWT that follows apikey-
 FAIL  … > refuses a JWT that follows new_
 FAIL  … > refuses a JWT that follows ey
 FAIL  … > refuses a JWT that follows key-
 FAIL  … > refuses a JWT that follows x-api-key-
 FAIL  … > refuses a JWT that follows newkey
 FAIL  … > refuses a JWT that follows eyey (two failed starts)
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  … > refuses a JWT whose header has a space before its {
 FAIL  … > refuses a JWT whose header has a new line before its {
 FAIL  … > refuses a JWT whose header has a carriage return and a new line before its {
 FAIL  … > refuses a JWT whose header has a tab before its {
 FAIL  … > refuses a JWT whose header has whitespace on both sides before its {
AssertionError: expected [] to deeply equal [ Array(1) ]
 FAIL  … > scans a 2,000,000-character base64url blob in under 2 s
AssertionError: expected 9536.4082 to be less than 2000
 FAIL  … > scans 'ey' repeated 200,000 times in under 2 s
AssertionError: expected 245004.9945 to be less than 2000
      Tests  14 failed | 22 passed (36)
   Duration  257.62s (tests 99%, environment 1%)

$ pnpm exec vitest run --root tools ci/eslint-config.test.ts
 FAIL  … every console source file > apps/console/lib/fixture.ts gets the R-2, R-5 and R-6 rules
 FAIL  … > apps/console/lib/fixture.js gets the R-2, R-5 and R-6 rules
 FAIL  … > apps/console/fixture.jsx gets the R-2, R-5 and R-6 rules
AssertionError: expected [] to deeply equal [ StringMatching /R-2/, …(5) ]
 FAIL  … > apps/console/src/fixture.test.ts gets every console rule but the storage bans and innerHTML
 FAIL  … > apps/console/src/fixture.test.tsx gets every console rule but the storage bans and innerHTML
 FAIL  … > apps/console/scripts/fixture.test.ts gets every console rule but the storage bans and innerHTML
 FAIL  … > apps/console/src/test-setup.ts gets every console rule but the storage bans and innerHTML
AssertionError: expected [] to deeply equal [ StringMatching /R-2/, …(2) ]
 FAIL  … > apps/console/src/fixture.test.js gets every console rule but the storage bans and innerHTML
AssertionError: expected [ …(7) ] to deeply equal [ StringMatching /R-2/, …(2) ]
 FAIL  … > apps/console/src/fixture.test.js may read storage and reset the DOM to prove R-5
AssertionError: expected [ …(4) ] to deeply equal []
 FAIL  … > the build script gets the R-2, R-5 and R-6 rules and may print the build log
AssertionError: expected [] to deeply equal [ StringMatching /R-2/, …(5) ]
 FAIL  … > no console file imports a test file: import { x } from './components/Shell.test';
 FAIL  … > no console file imports a test file: import { x } from './Shell.test.tsx';
 FAIL  … > no console file imports a test file: import '../test-setup';
 FAIL  … > no console file imports a test file: import x from '../src/test-setup.ts';
 FAIL  … > no console file imports a test file: const x = await import('./fixture.test.js');
AssertionError: expected [] to deeply equal [ StringMatching /test file/ ]
 FAIL  … > apps/console/lib/real.ts gets the console rules
 FAIL  … > apps/console/src/real.test.tsx gets the console rules
 FAIL  … > apps/console/vite.config.ts gets the console rules
AssertionError: expected [ 'constructor-super', …(135) ] to deeply equal ArrayContaining{…}
 FAIL  … > apps/console/lib/real.js gets the console rules
 FAIL  … > apps/console/scripts/real.mjs gets the console rules
AssertionError: expected [ 'constructor-super', …(63) ] to deeply equal ArrayContaining{…}
      Tests  20 failed | 134 passed (154)
```

Green output of `62d20ac` (the touched suites and the checks; **`pnpm verify` not run**, it is due in pass 3 after the rebase):

```text
$ pnpm exec vitest run --root tools ci/eslint-config.test.ts
      Tests  154 passed (154)
$ pnpm --filter @cousj/console test
 Test Files  6 passed (6)
      Tests  65 passed (65)
Lines        : 93.75% ( 90/96 )
$ pnpm lint
$ eslint . --max-warnings 0
lint-exit=0
$ pnpm typecheck
typecheck-exit=0
$ pnpm format:check
All matched files use Prettier code style!
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm --filter @cousj/console build
✓ built in 487ms
inject-nonce: dist/index.html carries the Caddy nonce
check-dist: OK (12 files, no inline script, no forbidden string)
$ pnpm exec vitest run scripts/check-dist.test.ts --reporter=verbose   (the timing rows)
 ✓ … scans a 2,000,000-character base64url blob in under 2 s 14ms
 ✓ … scans 'ey' repeated 200,000 times in under 2 s 3ms
 ✓ … scans a 2,040,000-character dotted base64url blob in under 2 s 53ms
 ✓ … scans 2,000-character 'ey' runs between dots in under 2 s 10ms
```

Refuted: none.

## Round 2, an independent Claude reviewer on the fixed diff (and the /security-review cross-check), Thu 13 Nov 2026

`/code-review high` and `/security-review` on the fixed diff `792e9b4..21a3b1c`, and an independent Claude reviewer who tried to refute each finding. Seven findings were confirmed: six to act on (R2-1 to R2-6) and one informational point, folded into R2-5; one candidate was refuted. Every proof below is the reviewer's run on `21a3b1c`. Each fix is test-first: red commit `27f998ef8c5ad1ec775eca0ceba9f256042f5fa7`, fix commit `550e5a62d081bb046e48baf520f2e25c5655e308`. This is the last round S0-163 allows.

**R2-1 (medium, confirmed, fixed).** `packages/config/eslint.js` l.351: the no-test-import rule matched only a string-literal source, so `import.meta.glob` and an `import()` with a template path got past it, and Vite bundles both. Proof: `lintText` with the repo config on `apps/console/src/config.ts`: `import.meta.glob('./**/*.test.tsx', { eager: true })`, `import.meta.glob('./features/**/*.tsx', { eager: true })` and ``await import(`./${n}.test.tsx`)`` gave no message; ``import(`./Shell.test`)`` gave only `no-unsafe-return`; ``require(`./Shell.test`)`` only `no-unsafe-assignment` and `no-require-imports` (so `require` was already banned in the typed files). Controls: `import x from './Shell.test'` and `import('./nonce.test')` were flagged. No console file uses `import.meta.glob` (grep of `apps/console`), and the one `import()` of `src/router.tsx` has a string path.
Fix: in `consoleRules`, `no-restricted-syntax` now refuses any `import.meta.glob…` member (`globEager` too); any `import()` or `require()` whose path is neither a string nor a template literal without expressions ("Import a console module by a plain string path…"); and a template path without expressions that names a test file, checked by the same `TEST_PATH` as a string.

**R2-2 (medium, confirmed, fixed).** `eslint.js` l.15: the repository-wide ignores `**/build/**`, `**/coverage/**` and `**/.expo/**` also covered folders of those names under `apps/console/src`, which round 1's comment said were linted. Proof: `npx eslint --stdin` on `localStorage.setItem('t','x');` as `apps/console/src/features/build/Page.tsx` and as `apps/console/src/coverage/x.ts` printed only "File ignored because of a matching ignore pattern"; as `apps/console/src/main.tsx` it gave the R-5 `no-restricted-globals` error. The ignore patterns were already on `main`; the false comment came with round 1.
Fix: `ignores` ends with `'!apps/console/src/**'` and re-ignores `apps/console/src/**/node_modules/**`. The generated folders outside `src` (`apps/console/dist/`, `apps/console/node_modules/`, the repository's `coverage/`, `apps/mobile/build/`) stay ignored (tested). The `CONSOLE_FILES` comment now says which folders `ignores` leaves out. An extra check of the fix, a directory walk over a real file (created, then deleted): with `apps/console/src/build/zz-probe.ts` holding `localStorage.setItem('t', 'x');`, `pnpm exec eslint apps/console/src` printed `apps\console\src\build\zz-probe.ts 1:1 error Unexpected use of 'localStorage' … (design 06 R-5) no-restricted-globals`.

**R2-3 (low, confirmed, fixed).** `eslint.js` l.230: `CONSOLE_TESTS` (`apps/console/**/*.test.*`) also matched `apps/console/public/`, which Vite copies into `dist/` as it is (`vite.config.ts` sets no `publicDir`), so a `public/x.test.js` got the lighter test rules, and no import rule sees it. Proof: `npx eslint --stdin` on `localStorage.setItem("t","x"); export function f(el, d) { el.innerHTML = d; }` as `apps/console/public/x.test.js` reported nothing (exit 0); as `apps/console/public/x.js` it gave `no-restricted-globals` (R-5) and `no-restricted-properties` (R-6), exit 1.
Fix: `consoleTestRules` has `ignores: ['apps/console/public/**']`, so a `public/` file keeps the full console rules whatever its name.

**R2-4 (low, confirmed, fixed).** `apps/console/scripts/check-dist.mjs` l.23: `HEADER_RUN` needed a non-empty second segment, so a compact JWE with `alg` `dir` (an empty encrypted key) and a detached-payload JWS (`header..signature`) were never tried; only the `eyJhbGci` literal caught one, when `alg` came first. Proof: `checkDist` on an `a.js` holding a JWE with the header `{"enc":"A256GCM","alg":"dir"}` and `..iv.ct.tag`, or `{"typ":"JWT","alg":"HS256"}` then `..sig`, gave `[]`; the alg-first JWE gave only `a.js: contains eyJhbGci (06 R-1)`; the 3-segment control gave `a.js: contains a JWT-shaped string (06 R-1)`. The code matched the wording of 06 §13.4, so the spec is amended with it.
Fix: the lookahead is `(?=\.[A-Za-z0-9_-]*\.)`. A match still starts only at a run's first character, and an empty segment adds no backtracking (the `\.` fails at once inside a run), so the scan stays linear; a timing test of 2,000-character `ey` runs between two dots passes in milliseconds. Normal text with `..` (spread, `1..2`, `e30..b.c`, a non-JSON run) stays accepted (tested). The comment and 06 §13.4 say the second segment may be empty.

**R2-5 (low, confirmed; the limit kept and stated; the informational point recorded as out of scope).** `check-dist.mjs` l.25: a header longer than `HEADER_MAX` (1,024 characters) is never looked for, and a typ-first or kid-first one is not caught by the literal either. Proof: the header `{typ:'JWT',kid:'k'×800,alg:'RS256'}` (1,115 characters) then `.<payload>.sig` gave no `a.js` problem; the same with a 100-character `kid` was caught. Measured on this PC (the R2-6 input at 500,000 characters, five interleaved runs, each in a fresh process): with a 1,024-character window 1,604 / 3,423 / 3,168 / 2,066 / 1,910 ms (median 2,066); with a 4,096-character window (its run filled to 4,091 characters) 7,523 / 10,245 / 10,459 / 8,840 / 6,544 ms (median 8,840). The cost per character grows with the window, about 4 times here: raising or removing the cap keeps the scan linear but multiplies its constant, so the window stays at 1,024. The limit is now stated exactly in the comment and in 06 §13.4: a header of more than 1,024 characters (768 bytes) is found only when it starts with `alg` (the `eyJhbGci` literal). A new test pins the boundary: a 768-byte typ-first header (exactly 1,024 characters) is caught.
Informational, out of scope (now said in the comment and 06 §13.4): a header in the standard base64 alphabet (`+`, `/`) is missed unless it starts with `alg`, since `+` and `/` end the run (proof: `{"typ":"JWT","kid":"??>>??>>","alg":"HS256"}` in standard base64 gave `[]`, in base64url the leak); JWTs are base64url (RFC 7519). A token split across strings is out of scope too.

**R2-6 (low, confirmed, fixed in this record).** Round 1's line on the crafted worst case: "5,937 ms" for 2,000,000 characters did not reproduce (the reviewer measured 16,460 and 18,364 ms, then 25,164 ms), and its input, `{"a":[` repeated 170 times (1,022 bytes), does not fit the window: 1,024 base64url characters decode to 768 bytes. Round 1's line now points here. The reproducible measurement is `node worst.mjs <check-dist.mjs> 1024 <n>`, each run in a fresh Node 24.16.0 process on this PC (the script is a scratch file, not committed; its input is built as follows):

```js
const bytes = (1024 * 3) / 4; // 768, the window's bytes
// 127 nested `{"a":[` then `1}`: 764 bytes, 1,019 characters; every JSON.parse reads to the end and fails.
const run = Buffer.from('{"a":['.repeat(Math.floor((bytes - 2) / 6)) + '1}').toString('base64url');
const text = `${run}.`.repeat(Math.ceil(n / (run.length + 1))).slice(0, n);
checkDist([
  { path: 'index.html', text: `<meta property="csp-nonce" nonce="${CADDY_NONCE}">` },
  { path: 'a.js', text },
]);
```

```text
window=1024 run=1019 n=250000 ms=1700 problems=0
window=1024 run=1019 n=250000 ms=1869 problems=0
window=1024 run=1019 n=250000 ms=1993 problems=0
window=1024 run=1019 n=500000 ms=4457 problems=0
window=1024 run=1019 n=500000 ms=2087 problems=0
window=1024 run=1019 n=500000 ms=1973 problems=0
window=1024 run=1019 n=2000000 ms=9675 problems=0
window=1024 run=1019 n=2000000 ms=9058 problems=0
window=1024 run=1019 n=2000000 ms=9077 problems=0
```

So about 4 to 5 µs a character (medians 1,869 ms at 250,000, 2,087 ms at 500,000 and 9,077 ms at 2,000,000; the PC was loaded and runs vary). The scan is linear, as round 1 said, but a crafted 250,000-character text already takes about 2 s, so the tests' 2 s bound holds for real bundle text, not for a crafted input. The real dist passes in well under a second (the build below). The comment at `check-dist.mjs` gives the same figure.

Refuted (one line): the candidate that the non-empty middle segment misses a detached JWS and a `dir` JWE was refuted as outside the then-documented scope of 06 §13.4; its confirmed twin R2-4 was fixed anyway, so the scope now includes both.

Red output of `27f998e` (the touched suites, trimmed to the failing assertions):

```text
$ pnpm exec vitest run scripts/check-dist.test.ts   (in apps/console)
 FAIL  scripts/check-dist.test.ts > checkDist, JWT-shaped strings, review round 2 (06 R-1; cross-check, B01b) > refuses a compact JWE with alg dir, whose second segment is empty
 FAIL  scripts/check-dist.test.ts > checkDist, JWT-shaped strings, review round 2 (06 R-1; cross-check, B01b) > refuses a detached-payload JWS, whose second segment is empty
 FAIL  scripts/check-dist.test.ts > checkDist, JWT-shaped strings, review round 2 (06 R-1; cross-check, B01b) > refuses a detached-payload JWS after apikey-, whose second segment is empty
AssertionError: expected [] to deeply equal [ Array(1) ]
      Tests  3 failed | 39 passed (42)
$ pnpm exec vitest run ci/eslint-config.test.ts   (in tools)
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses import.meta.glob, which can bring a test file into the bundle: const m = import.meta.glob('./**/*.test.tsx', { eager: true });
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses import.meta.glob, which can bring a test file into the bundle: const m = import.meta.glob('./features/**/*.tsx');
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses import.meta.glob, which can bring a test file into the bundle: const m = import.meta.glob(['./a/*.ts', '!./a/*.test.ts']);
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses import.meta.glob, which can bring a test file into the bundle: const m = import.meta.globEager('./*.ts');
AssertionError: expected [] to deeply equal [ StringMatching /import\.meta\.glob/ ]
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses an import() or require() whose path is not a plain string: const x = await import(`./${n}.test.tsx`);
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses an import() or require() whose path is not a plain string: const x = await import(name);
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses an import() or require() whose path is not a plain string: const x = await import('./pages/' + name);
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses an import() or require() whose path is not a plain string: const x = require(`./${n}`);
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > refuses an import() or require() whose path is not a plain string: const x = require(name);
AssertionError: expected [] to deeply equal [ StringMatching /plain string/ ]
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > reads a template path without expressions as a string: const x = await import(`./Shell.test`);
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > reads a template path without expressions as a string: const x = await import(`../test-setup.ts`);
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > reads a template path without expressions as a string: const x = require(`./Shell.test.tsx`);
AssertionError: expected [] to deeply equal [ StringMatching /test file/ ]
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > apps/console/src/build/fixture.ts is linted with the console rules
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > apps/console/src/features/build/Fixture.tsx is linted with the console rules
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > apps/console/src/coverage/fixture.ts is linted with the console rules
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > apps/console/src/.expo/fixture.ts is linted with the console rules
AssertionError: expected true to be false // Object.is equality
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > apps/console/public/fixture.test.js, copied into dist/ as it is, gets the full rules
 FAIL  ci/eslint-config.test.ts > the console rules, cross-check review round 2 (B01b) > apps/console/public/sw.test.mjs, copied into dist/ as it is, gets the full rules
AssertionError: expected [] to deeply equal [ StringMatching /R-5/, …(2) ]
      Tests  18 failed | 159 passed (177)
```

Green output of `550e5a6` (the touched suites and the checks; **`pnpm verify` not run**, it is due in pass 3 after the rebase):

```text
$ pnpm exec vitest run --root tools ci/eslint-config.test.ts
      Tests  177 passed (177)
$ pnpm --filter @cousj/console test
 Test Files  6 passed (6)
      Tests  71 passed (71)
Lines        : 93.75% ( 90/96 )
$ pnpm lint
$ eslint . --max-warnings 0
lint-exit=0
$ pnpm typecheck
typecheck-exit=0
$ pnpm format:check
All matched files use Prettier code style!
$ pnpm docs:check
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm --filter @cousj/console build
$ vite build && node scripts/inject-nonce.mjs && node scripts/check-dist.mjs
✓ built in 473ms
inject-nonce: dist/index.html carries the Caddy nonce
check-dist: OK (12 files, no inline script, no forbidden string)
build-exit=0
```

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: `/code-review high` and an independent Claude reviewer on this diff, Thu 12 Nov 2026: 7 confirmed (5 distinct), 0 refuted, all fixed (below)
- [x] Pass 2 review, round 2: an independent Claude reviewer on the fixed diff, Thu 13 Nov 2026: 7 confirmed (6 to act on, 1 informational), 1 refuted, all fixed or recorded (above); the last round S0-163 allows
- [x] Pass 2 `/security-review` with the independent cross-check: run with round 2, Thu 13 Nov 2026 (above)
- [x] Pass 3 verify: `pnpm verify` green (above); `pnpm security:all` does not exist until B50 (audit §3.10)
- [x] Pass 4 document and evidence (partly): this record, the dated lines in `evidence/steps/b08a/record.md` and `evidence/steps/b18/scaffold.md`, the 06 §13.4 amendment, `CHANGELOG.md`, `docs/AI-USAGE.md`
- Review record: rounds 1 and 2 above (the cross-check findings above are the subject of this pull request, not its review)

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue: #88
- [x] A2 Only files this step needs: the two B18 checks, their tests, design 06 §13.4, the records and the logs
- [x] A3 No new dependency
- [x] A4 Design followed; 06 §13.4 amended to match R-1 (dated note)

### B. Tests

- [x] B1 Unit tests: `tools/ci/eslint-config.test.ts`, `apps/console/scripts/check-dist.test.ts`
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 N/A: no RPC path
- [x] B4 N/A: no user-visible flow
- [x] B5 Negative tests: every extension, five JWT headers, the unsigned token; normal bundle text accepted
- [x] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43155247811 on 365e142 (success); no later nightly has run yet
- [x] C3 No test deleted, skipped or weakened; the `eyJhbGci` literal stays

### D. Compatibility

- [x] D1–D5 N/A: no app, screen or backend change

### E. Accessibility

- [x] X1–X3 N/A: no UI change
- [x] X4 N/A: no console page changed

### F. Security and privacy

- [x] F1 `pnpm security:all`: N/A, the command does not exist until B50 (audit §3.10)
- [x] F2 08 §23.1: tests first (red and green above); no table, function, client write, dependency, secret or real person (the tokens in the tests are fictitious, built in the test); the build problem names a file, never a token
- [x] F3 N/A: no 08 §23 row of its own; hardens B18's R-1, R-2, R-5, R-6 checks
- [x] F4 Security-critical: round 2 and `/security-review` with the cross-check, Thu 13 Nov 2026 (above)

### G. Docs

- [x] G1 06 §13.4 amended
- [x] G2 CHANGELOG "Unreleased"; `docs/steps-status.yaml` unchanged (B01b is merged; this is a hygiene pull request)
- [x] G3 N/A: no string

### H. Evidence

- [x] H1 N/A: no UI
- [x] H2 Every output above is pasted from a real run (the X1 to X3 proofs are the independent reviewer's runs of Thu 12 Nov 2026)

## Phone check (over USB)

N/A: no app change.

## Notes for the reviewer

- **Needs the student:** X1, the two `PowerShell(...)` deny lines above in `.claude/settings.json`, and whether to mirror the other Bash-only deny rules for PowerShell.
- `packages/config/eslint.js` holds the console's security lint rules (R-2, R-5, R-6 stand in for Semgrep, 06 §1.3) but matches no `security-critical` path of `.github/labeler.yml`. Proposed, for the student: add `'packages/config/eslint.js'` to the labeler (and its gate-wiring test row), like the other files that can relax a check.
- B04d's record is the #61 body; it has no file to append to, so its cross-check line is the #61 section above.

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ the SHAs of this record's commits are from before the branch was rebased on `main`, and are not in the pull request as merged. The same patches (`git patch-id --stable`; a record commit whose text changed, by its subject) in PR #89: `6101966` is `ab436a6` (by subject), `436cd2b` is `fe63759`, `23ecf55` is `ded9952`, `21a3b1c` is `537106f` (by subject), `27f998e` is `9908a3f`, `550e5a6` is `2ff3f39`, `2ee6a29` is `29b409c` and `62d20ac` is `8115089`. The `main` SHAs it names (`792e9b4`, `828fc4f`, `b74d28f`, `d437e60`, `e7f77c1`) stay as written. The PR head was `8e695d5`, and the squash commit on `main` is `ffe01e5`.
