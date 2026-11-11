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

Step: B08a · Sign-in plumbing
Issue: #72
Design: 01 §6.2, §8.2; 05 §2, §6.1 (MOB-02), §7.1, §7.6; 08 §5.2–§5.4, §5.7, §5.12 item 1, §16.2; 09 §2.6; ADR 0006, ADR 0008; index S0-165
Lanes on the pull request: none (`ios-lane`: B06, the iOS simulator lane, is not built yet; see D3)

## Goal and scope

The sign-in plumbing of B08, with no screen: GoTrue's built-in `keycloak` provider on the local realm `usj-dev` (`supabase/config.toml`), scopes `openid profile email` only, e-mail, phone and anonymous sign-up refused; the app's Supabase client through the new `@cousj/api-client` (PKCE with an S256 challenge, `detectSessionInUrl: false`); LargeSecureStore (expo-crypto AES-256-GCM, the key in SecureStore `WHEN_UNLOCKED_THIS_DEVICE_ONLY`) dropping the provider tokens (T-AUTH-UNIT-02); the boot state machine and the `get_public_config()` reader as pure logic; integration tests in the CI `idp` job, which now starts the Supabase stack. In plain words: a fictitious student can sign in through the local stack exactly as the app will, the session would be stored encrypted on the phone, and every other way to create an account is refused.

Left out (B08b, after B05b): screens M01–M04, the system browser and the callback route, sign-out, Maestro `auth-01` and `auth-03`, the phone clip, the Sign-out-everywhere decision (08 §5.7), the iOS privacy-manifest data types of sign-in (ADR 0008), and the boot runner that calls `get_my_account_state()` (which comes with B09/B11).

## Brief and concept rows

F-01 (evidence `supabase/config.toml` and `tools/keycloak/gotrue.int.test.ts` added), S-01 (now in progress, same evidence).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): `3e84f49370b9962d966cc1bc0eeadd76d26ea56d` (`test(auth): the sign-in plumbing tests, red`; before any rebase). It also carries the four new packages (ADR 0008), so the tests fail on the missing code, not on a missing package.

Red output of that commit (trimmed to the failing assertions):

```text
=== 1. apps/mobile: npx jest src/lib/large-secure-store.test.ts src/lib/supabase.test.ts src/features/auth src/features/boot ===
FAIL src/features/boot/__tests__/boot-machine.test.ts
    Cannot find module '../boot-machine' from 'src/features/boot/__tests__/boot-machine.test.ts'
FAIL src/lib/supabase.test.ts
    Cannot find module './large-secure-store' from 'src/lib/supabase.test.ts'
FAIL src/features/boot/__tests__/public-config.test.ts
    Cannot find module '../public-config' from 'src/features/boot/__tests__/public-config.test.ts'
FAIL src/features/auth/__tests__/sign-in.test.ts
    Cannot find module '../../../lib/large-secure-store' from 'src/features/auth/__tests__/sign-in.test.ts'
FAIL src/lib/large-secure-store.test.ts
    Cannot find module './large-secure-store' from 'src/lib/large-secure-store.test.ts'
Test Suites: 5 failed, 5 total

=== 2. pnpm --filter @cousj/tools exec vitest run ci/gate-wiring.test.ts ===
     × keeps Expo SDK 57's set: an app package Expo pins is ignored for majors, and for minors when Expo pins the minor (#39 to #42)
     × leaves expo and every package Expo pins to `expo install --fix`, patches included (#45)
     × leaves SSO the only way in through supabase/config.toml (design 09 B03, B08a; 01 §6.2)
     × points GoTrue's keycloak provider at the local realm usj-dev (01 §6.2, §8.2; B08a)
     × allows the development build's redirect, exactly (08 §5.3; 05 §6.1 step 2)
     × starts the Supabase CLI stack, then Keycloak, before the sign-in tests: GoTrue's keycloak provider needs both
AssertionError: expected [ …(2) ] to deeply equal []
AssertionError: expected [ …(3) ] to deeply equal []
AssertionError: expected 'false' to be 'true' // Object.is equality
AssertionError: expected undefined to be '"cousj-supabase"' // Object.is equality
AssertionError: expected '["https://127.0.0.1:3000"]' to contain '"cousj-dev://auth/callback"'
AssertionError: expected -1 to be greater than -1
      Tests  6 failed | 32 passed (38)

=== 3. pnpm idp:test (pnpm dev:up on main's config.toml) ===
     × asks Keycloak for openid, profile and email only, never offline_access (08 §5.2)
     × signs a persona in: the PKCE code exchange yields a session with the flat claims
     × refuses a code exchange with the wrong verifier (PKCE, PT-AUTH-04)
     × publishes keycloak as the one sign-in method in /auth/v1/settings (08 §5.3)
     ✓ serves get_public_config() to the signed-out app, with auth.provider keycloak (05 §6.1, M01)
     ✓ refuses an e-mail sign-up (PT-AUTH-01)
     ✓ refuses an anonymous sign-in (PT-AUTH-02)
     ✓ refuses a magic link or an e-mail one-time code (08 §5.3)
Error: ENOENT: no such file or directory, open 'C:\dev\cousj-wt-b08a\apps\mobile\src\features\auth\sign-in.ts'
AssertionError: expected [] to deeply equal [ 'keycloak' ]
      Tests  4 failed | 56 passed (60)
```

The four refusal tests of run 3 were already green on main, where every sign-up was off; they keep that true now that GoTrue's global switch is on. One assertion changed after the red commit: "refuses an e-mail sign-up" expected HTTP 422, and GoTrue answers 400 `email_provider_disabled` once its global switch is on; the test now asserts exactly that status and code (to be confirmed by the student, as B07's 401 → 400 was).

Proofs taken while building (local stack, Wed 11 Nov 2026):

```text
--- GoTrue's global sign-up switch refuses a first SSO sign-in (provider on, enable_signup = false):
cousj-dev:auth/callback [ [ 'error', 'access_denied' ], [ 'error_code', 'signup_disabled' ],
  [ 'error_description', 'Signups not allowed for this instance' ] ]
--- An unset env() in config.toml reaches GoTrue as literal text (why the local values are literal):
302 http://127.0.0.1:54321/env(KEYCLOAK_ISSUER_URL)/protocol/openid-connect/auth?client_id=env%28KEYCLOAK_CLIENT_ID%29&...
GOTRUE_EXTERNAL_KEYCLOAK_CLIENT_ID=env(KEYCLOAK_CLIENT_ID)
--- Planted: LargeSecureStore writes the value without dropProviderTokens():
  ● LargeSecureStore (05 §6.1; 08 §5.7) › T-AUTH-UNIT-02: never writes the provider tokens (08 §5.7)
  ● exchangeCode (05 §6.1 step 5) › T-AUTH-UNIT-02: drops the provider tokens from memory, storage and every log line
Tests:       2 failed, 13 passed, 15 total
--- Planted: exchangeCode returns data.session as it came:
  ● exchangeCode (05 §6.1 step 5) › T-AUTH-UNIT-02: drops the provider tokens from memory, storage and every log line
Tests:       1 failed, 3 passed, 4 total
```

Green before `pnpm verify` (Wed 11 Nov 2026, on `2a92c7e`):

```text
pnpm lint: exit 0 · pnpm typecheck: exit 0 · pnpm format:check: All matched files use Prettier code style!
pnpm test:
  packages/i18n test:       Tests  5 passed (5)
  packages/design-tokens test:       Tests  465 passed (465)
  apps/mobile test: Lines        : 100% ( 78/78 )   Branches     : 95.23% ( 60/63 )
  apps/mobile test: Test Suites: 12 passed, 12 total   Tests:       68 passed, 68 total
  tools test:       Tests  536 passed (536)   Lines        : 96.16% ( 1353/1407 )   Branches     : 90.62% ( 967/1067 )
pnpm idp:test:  ✓ keycloak/gotrue.int.test.ts (8 tests)  ✓ keycloak/claims.int.test.ts (52 tests)   Tests  60 passed (60)
pnpm db:test: Files=4, Tests=133 · Result: PASS
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 399 TODO(docs) stubs)
i18n: OK (6 keys, 15 source files) · tokens: OK (dist/ is what tokens.json builds)
cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
native-guard: OK (staging and production native files and merged release manifests; ios skipped: Expo generates it on macOS and Linux only)
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `2a92c7e0676ed539f10c991a6e330f1693922cf6` (before any rebase)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
VERIFY_PENDING
```

## Pass log

- [x] Pass 1 build: tests red → green (red above; 68 app tests, 536 tools tests and 60 live sign-in and claim tests green)
- [ ] Pass 2 review, round 1: not run in this session (the orchestrator runs it)
- [ ] Pass 2 review, round 2 on the fixed diff: required (security-critical: the card's header, and the paths `supabase/**`, `tools/keycloak/**`, `apps/*/src/**/auth/**`); not run in this session
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical); not run in this session
- [ ] Pass 3 verify: `pnpm verify` is run by the orchestrator (VERIFY_PENDING above)
- [x] Pass 4 document and evidence: ADR 0008; `BUILD-STEPS.md` B08 (the split); index S0-165; `docs/decisions-log.md`; `docs/steps-status.yaml` and `docs/steps.md`; `docs/rcm.yaml` (F-01, S-01); `infra/keycloak/README.md`; CHANGELOG; `docs/AI-USAGE.md`
- Review record (one round, or two; never more): none yet

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#72)
- [x] A2 Only files this step needs; no drive-by refactor (B03's sign-up test now reads `config.toml` through a shared helper, `configSections()`, for its two new siblings; nothing else outside the step)
- [x] A3 New dependencies with ADR + licence line + cost row: ADR 0008 (`@supabase/supabase-js`, `expo-crypto`, `expo-secure-store`, `@react-native-async-storage/async-storage`; all MIT, $0)
- [x] A4 Design followed; deviations recorded: the B08 split (S0-165); GoTrue's global sign-up switch on (`supabase/config.toml`, its test, this record: 01 §6.2 asks only e-mail, phone and anonymous off); literal local provider values in `config.toml` instead of `env(KEYCLOAK_*)` (proof above; staging keeps the 01 §6.2 names in the compose override, B16); the Web Crypto shim for S256 PKCE and the blocked biometric permissions (ADR 0008); `@cousj/api-client` started so the app never imports supabase-js (09 §2.6 rule 3)

### B. Tests

- [x] B1 Unit tests (Jest): `lib/large-secure-store.test.ts`, `lib/supabase.test.ts` (T-AUTH-UNIT-01), `features/auth/__tests__/sign-in.test.ts` (T-AUTH-UNIT-02 on a real supabase-js client), `features/boot/__tests__/boot-machine.test.ts`, `features/boot/__tests__/public-config.test.ts`; Vitest: `tools/ci/gate-wiring.test.ts` (config.toml, the idp job)
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 Integration test for the RPC path the app calls: `get_public_config()` as the signed-out app calls it, and GoTrue's authorise, callback and PKCE token paths (`tools/keycloak/gotrue.int.test.ts`)
- [x] B4 N/A: no user-visible flow (Maestro `auth-01` and `auth-03` are B08b's)
- [x] B5 Negative tests: a wrong verifier, a used code, e-mail sign-up, anonymous sign-in, a magic link, `offline_access`, a non-SHA-256 digest, a malformed or late config, a tampered ciphertext, a missing key
- [x] B6 N/A: no golden data

### C. Regression

- [ ] C1 `pnpm verify` on the verified commit: VERIFY_PENDING (run by the orchestrator)
- [ ] C2 Latest nightly on main: not checked in this session (no GitHub access here)
- [x] C3 No test deleted or skipped. Two assertions changed, both disclosed and to be confirmed by the student: B03's `auth.enable_signup = false` became `true`, with manual linking off and keycloak as the only external provider added to the same test (the proof above shows `false` refuses every first sign-in); the e-mail sign-up status 422 became GoTrue's real 400 with its exact error code

### D. Compatibility (tier: T-std; nothing on screen yet)

- [x] D1 N/A: no screen; the phone check comes with B08b's screens
- [x] D2 N/A: no Maestro flow
- [x] D3 Native-affecting (new native modules): native-guard green on the merged release manifests (the biometric permissions blocked); no `ios-lane` run, since the iOS lane does not exist yet (B06 planned); small screen, font 2.0, landscape: N/A, no screen
- [x] D4 Offline and slow network: the boot machine's offline and unreachable states and the 10 s config timeout are unit-tested; no flow on screen yet
- [x] D5 Backend change compatible with the last tagged app build: no tagged app build exists; GoTrue's settings only add the keycloak provider and one redirect

### E. Accessibility

- [x] X1 N/A: no control drawn
- [x] X2 N/A: nothing drawn; `tokens:check` green
- [x] X3 N/A: no screen
- [x] X4 N/A: no console page

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist yet (no such script in `package.json`)
- [x] F2 Section 08 §23.1 checklist (below) ticked
- [ ] F3 08 §23's P1.2 row (sign-in): PT-AUTH-01/02/04 on local delivered here (`tools/keycloak/gotrue.int.test.ts`); the hooks, T-HOOK-\* and the line-by-line reading are B09's, so the row is partly delivered
- [ ] F4 Security-critical: the second review round and `/security-review` with the cross-check are not run in this session

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (the boot machine reads only the account state the server returns)
- [x] No new permission, SDK or dependency without an ADR (ADR 0008; the two biometric permissions are blocked)
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures or logs: the fictitious persona `karim.haddad`, `.test` e-mail domains, the realm's dev client secret (not a secret, 01 §6.3), no phone number (the phone sign-up refusal is proved by `/auth/v1/settings` instead)
- [x] Logs checked for personal data: T-AUTH-UNIT-02 asserts no provider token in any console line; the new code logs nothing
- [ ] Dossier section and the 08 §2 matrix evidence path: BR-01.1's `config-check.json` and `evidence/pentest/auth.txt` come with `security/config-check.ts` (B10) and the pentest; not updated here

### G. Docs

- [x] G1 Docs per 09 §3.6 (ADR 0008 and its index, `BUILD-STEPS.md`, the design index, `infra/keycloak/README.md`); `docs/steps.md` regenerated (`pnpm docs:gen`)
- [x] G2 `docs/rcm.yaml` F-01 and S-01 evidence; `docs/steps-status.yaml` (B08, B08a in progress; B08b depends on B05b); CHANGELOG "Unreleased"
- [x] G3 N/A: no visible string (`i18n:check` green)

### H. Evidence

- [x] H1 N/A: no UI (the clip is B08b's)
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no screen; the development build cannot sign in before B08b.

## Notes for the reviewer

- To be confirmed by the student: the split (S0-165); GoTrue's global sign-up switch on (B03's test changed); the 422 → 400 assertion; the literal local provider values in `config.toml`.
- The boot machine's choices where 05 §6.1 is silent: no session and no server answer while online → `unreachable` (the sign-in button needs `auth.provider`); a session, offline, with no cached account state → `unreachable` (Try again), never the tabs; the version and maintenance checks run only with a session, as the diagram draws them.
- `parsePublicConfig()` sits in `features/boot` until `@cousj/schemas` exists; `@cousj/api-client` holds only the client factory and types so far.
- supabase-js falls back to `plain` PKCE without Web Crypto; `installWebCrypto()` is proved by unit tests only, since Jest runs on Node's Web Crypto: B08b's phone run is the first proof on Hermes.
- The step is about 1,600 changed lines outside the lockfile (code and config about 450, tests about 1,050, the rest docs), over 09 §1.3's ~600-line guide even after the split.
