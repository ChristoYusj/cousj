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

Green before `pnpm verify`, first build (Wed 11 Nov 2026, on `2a92c7e`):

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

Green before `pnpm verify`, after both review rounds (Wed 11 Nov 2026, on `1cf2388`):

```text
pnpm lint: exit 0 · pnpm typecheck: exit 0 · pnpm format:check: All matched files use Prettier code style!
pnpm test:
  packages/i18n test:       Tests  5 passed (5)
  packages/design-tokens test:       Tests  465 passed (465)
  apps/mobile test: Lines        : 100% ( 86/86 )
  apps/mobile test: Test Suites: 12 passed, 12 total   Tests:       71 passed, 71 total
  tools test:       Tests  537 passed (537)   Lines        : 96.16% ( 1353/1407 )
pnpm idp:test:  Tests  60 passed (60)
pnpm db:test: Files=4, Tests=133 · Result: PASS
docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 399 TODO(docs) stubs)
cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)
native-guard: OK (staging and production native files and merged release manifests; ios skipped: Expo generates it on macOS and Linux only)
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `1cf2388552ede8fbf38144227cba747f16aec2e8` (before any rebase; it was `2a92c7e` before the review fixes)

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
`pnpm verify` on ff74dd9 (the branch head; nothing but the record changed after it), Wed 11 Nov 2026, with nothing else running on the PC:
tokens: OK (dist/ is what tokens.json builds)
licences: OK (826 packages, 501 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/mobile test: Tests:       71 passed, 71 total
tools test:       Tests  537 passed (537)
Files=4, Tests=133,  1 wallclock secs ( 0.10 usr  0.05 sys +  0.09 cusr  0.15 csys =  0.39 CPU)
Result: PASS
db:advisors: OK (splinter fccca4b, 8 lints, none blocking)
      Tests  60 passed (60)
```

## Pass log

- [x] Pass 1 build: tests red → green (red above; 68 app tests, 536 tools tests and 60 live sign-in and claim tests green)
- [x] Pass 2 review, round 1: two findings (1 medium, 1 low), both proved, both fixed test-first (review record below)
- [x] Pass 2 review, round 2 on the fixed diff (security-critical: the card's header, and the paths `supabase/**`, `tools/keycloak/**`, `apps/*/src/**/auth/**`): the whole `git diff origin/main...HEAD`, with the security review below; one finding confirmed and fixed test-first, six refuted or recorded
- [x] Pass 2 `/security-review`: done as round 2, by a Claude session separate from the builder and the round-1 reviewer (security review below); whether the student wants a further cross-check of its findings is the student's call
- [x] Pass 3 verify: `pnpm verify` green (above)
- [x] Pass 4 document and evidence: ADR 0008; `BUILD-STEPS.md` B08 (the split); index S0-165; `docs/decisions-log.md`; `docs/steps-status.yaml` and `docs/steps.md`; `docs/rcm.yaml` (F-01, S-01); `infra/keycloak/README.md`; CHANGELOG; `docs/AI-USAGE.md`
- Review record (two rounds; never more): below

## Review record

### Round 1 (on `0416a1a`; independent Claude reviewer, `/code-review high`)

**R1-F1 (medium), `apps/mobile/src/lib/supabase.ts`: no test proved that `getSupabase()` installs the Web Crypto shim.** On Hermes that one call keeps PKCE on S256; without it supabase-js 2.118 quietly falls back to `code_challenge_method=plain` (the challenge equals the verifier) with a `Math.random` verifier (`@supabase/auth-js` `lib/helpers.js`, `generatePKCEChallenge` checks `typeof crypto.subtle` at call time). Jest runs on Node's Web Crypto, so deleting `installWebCrypto(globalThis);` left every test green.
Proof (reviewer): a scratch Jest config pointing `lib/supabase` at a mutant without the line gave `Tests: 11 passed, 11 total`; a scratch Hermes-like test printed `method=plain warned=1` on the mutant and `method=s256 warned=0` on the branch. Not refuted: the check runs at call time, and Expo 57 provides no `crypto.subtle`.
Fix (`e08e5d5`, test only; the code was right): `lib/supabase.test.ts` "getSupabase on a runtime without Web Crypto, as Hermes" removes `globalThis.crypto`, gives expo-crypto node:crypto's SHA-256 and random numbers, loads `./supabase` and `sign-in` in an isolated module registry (so the cached client of the earlier test is not reused) and asserts an `s256` method, a 43-character challenge and no "WebCrypto API is not supported" warning.

```text
--- mutant: getSupabase() without installWebCrypto(globalThis)
    Expected: "s256"
    Received: "plain"
Tests:       1 failed, 7 passed, 8 total
--- branch
    √ installs the shim, so the authorise URL carries an S256 challenge and supabase-js never warns (90 ms)
Tests:       8 passed, 8 total
```

**R1-F2 (low), `apps/mobile/src/features/auth/sign-in.ts`: the provider tokens still reached every `onAuthStateChange` subscriber.** auth-js broadcasts the raw token answer (`_notifyAllSubscribers('SIGNED_IN', data.session)`) before `exchangeCode()` can delete anything, so T-AUTH-UNIT-02's "no memory" held only for the returned session and the store; B08b's boot machine subscribes (05 §6.1).
Proof (reviewer): a scratch test with a subscriber printed `SIGNED_IN events=1 carries provider_token=true`; the storage and return-value parts were sound (mutants without `dropProviderTokens` or without the two deletes were killed). Low because B08a registers no subscriber and the scopes give no Graph access.
Fix, the stronger option: tests first (`e08e5d5`), then `9769bc1`. `createSupabase()` now always hands supabase-js `withoutProviderTokens(fetch)`, the given fetch or `globalThis.fetch` at call time, which drops `provider_token` and `provider_refresh_token` from every successful `/auth/v1/token` answer (the PKCE exchange and each refresh) with the existing `dropProviderTokens()`, before supabase-js reads it; every other answer passes untouched. The deletes in `exchangeCode()` and `LargeSecureStore` stay as defence in depth.

```text
--- red, before 9769bc1
  ● createSupabase › strips the IdP's provider tokens from GoTrue's token answers before supabase-js sees them (08 §5.7; B08a review F2)
    Expected substring: not "fictitious-provider-token-0d01"
  ● exchangeCode (05 §6.1 step 5) › T-AUTH-UNIT-02: no onAuthStateChange subscriber sees the provider tokens, on the exchange or a refresh (B08a review F2)
    Expected substring: not "fictitious-provider-token-0d00"
Tests:       2 failed, 12 passed, 14 total
--- green, on 9769bc1
Test Suites: 2 passed, 2 total
Tests:       14 passed, 14 total
```

### Round 2 (on `9769bc1`; the whole diff, security first; the step's `/security-review`)

Each finding was proved, then a refutation was tried. Live probes ran on the local stack only (`pnpm dev:up`, a scratch script outside the repository that prints statuses and error codes, never a token, key or e-mail).

**R2-1 (low), confirmed, fixed: with `enable_signup = true`, nothing pinned Web3, third-party JWT issuers, passkeys or the OAuth server off.** The global switch used to refuse every sign-up whatever else was on; now each other way in must stay off by itself, and B03's test checked only e-mail, phone, anonymous, manual linking and `auth.external.*`. Proof: a mutant `config.toml` with `[auth.web3.solana] enabled = true` passed all 38 gate-wiring tests (GoTrue's Web3 grant creates a user when sign-up is allowed). Refutation tried: B09's hook rule B1 would refuse the `web3` provider, but only once B09 lands, and only for user creation. Fix (`1cf2388`, test only): a new gate-wiring test requires every `auth.external.*`, `auth.web3.*`, `auth.third_party.*`, `auth.passkey` and `auth.oauth_server` section but `auth.external.keycloak` to be off.

```text
--- mutant: [auth.web3.solana] enabled = true
     × keeps every other sign-in method off: Web3, third-party JWTs, passkeys, the OAuth server (B08a)
+   "auth.web3.solana",
      Tests  1 failed | 38 passed (39)
--- branch
      Tests  39 passed (39)
```

**R2-2, recorded, not fixed (B09's scope): before B09 any identity of the realm becomes a GoTrue user.** Proof: the four edge personas that B09 must refuse each got a session through the app's PKCE flow: `foreign.tenant`, `guest.acct1`, `lookalike`, `no.oid`: `exchange 200, access_token yes` (and `karim.haddad`). Not refuted: this is what `enable_signup = true` opens until the Before User Created hook (08 §5.5 B1–B9) and the Custom Access Token hook (C1–C3) exist. Reason not fixed: the hooks are B09's card. A user created now stays in the local `auth.users` after B09, but C1/C2 run on every token, refreshes included, so it gets no new token then.

**R2-3, refuted as a new way in, recorded for B09: GoTrue's ID-token grant accepts the `keycloak` provider.** Proof: `POST /token?grant_type=id_token {provider: keycloak, id_token: x.y.z}` → 400 "Bad ID token", while an unknown provider gets `Custom OIDC provider "nonexistent" not allowed`. Refutation: it needs a Keycloak ID token for `cousj-supabase`, which only a persona's password gives, the same identities as the code flow; 08 §5.5 C2 already names the ID-token grant as the path that skips hook B. B09 must test it.

**R2-4, refuted, recorded: a signed-in member can set a password and edit `user_metadata`.** Proof: `PUT /auth/v1/user {password}` → 200 and `{data}` → 200, but the password grant then answers 422 `email_provider_disabled`. Refutation: no way in while the e-mail provider is off (now pinned by B03's test and R2-1's), and no authorisation reads `user_metadata` (CLAUDE.md; 08 §23.1).

**R2-5, refuted: an unlisted `redirect_to`.** Proof: `redirect_to=https://evil.test/cb` → after sign-in GoTrue sends the code to `http://127.0.0.1:3000/` (`site_url`), never to the unlisted host; the code is useless without the PKCE verifier, which stays in the app.

**R2-6, recorded, not fixed (not B08a's change): the local stack listens on every interface.** Proof: `docker ps`: Kong `0.0.0.0:54321`, Keycloak `0.0.0.0:8080`, Postgres `0.0.0.0:54322`. The phone needs the first two on the LAN (01 §5.2.3); Postgres with the CLI's default password is the larger exposure, and it predates this step. Recorded for the student: a LAN guest is the attacker described in the security review below.

**R2-7, refuted: the provider tokens on the wire.** GoTrue still returns them in the token answer (`provider_token_in_answer: true` for every persona), as Supabase documents; after R1-F2 the app drops them before supabase-js reads the answer, and GoTrue does not keep them.

## Security review (round 2, the whole B08a diff)

- **PKCE S256.** `flowType: 'pkce'` (T-AUTH-UNIT-01); the authorise URL carries `code_challenge_method=s256` and a 43-character challenge on Node and on a runtime without Web Crypto (R1-F1); `installWebCrypto()` refuses any digest but SHA-256. Live: a wrong verifier and a used code give no session (PT-AUTH-04). GoTrue → Keycloak is the confidential client with its secret and no PKCE, as 01 §8.2 and S-AUTH-1 (a) decide.
- **Scopes.** `SIGN_IN_SCOPES = 'openid profile email'`; live, Keycloak's authorise request has exactly `email openid profile`, never `offline_access`.
- **The session only in secure storage.** supabase-js's only store is `LargeSecureStore`: a fresh AES-256-GCM key per write in SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), the ciphertext in AsyncStorage, `allowBackup: false`; the PKCE verifier goes through it too; no other code writes AsyncStorage. The provider tokens never reach it (R1-F2, three layers).
- **No token or e-mail in a log.** No `console.*` in the app's non-test code; T-AUTH-UNIT-02 captures every console level during the exchange; the live tests print key names and status codes only.
- **Sign-up and anonymous refused; only keycloak creates a user.** Live, signed out: e-mail sign-up 400 `email_provider_disabled`, a magic link 422 `email_provider_disabled`, anonymous 422 `anonymous_provider_disabled`, the password grant 422 `email_provider_disabled`, Web3 422 `web3_provider_disabled`, SAML `/sso` 404 `saml_provider_disabled`, `azure`, `google`, `github` and `apple` authorise 400, the admin API with the publishable key 403, manual linking 404 `manual_linking_disabled`; `/auth/v1/settings` lists `keycloak` alone (phone off: no phone number is ever used, so this is its proof). In config: e-mail, SMS, anonymous, manual linking, MFA, Web3, third-party issuers and the OAuth server off, now all pinned (R2-1). The ID-token grant reaches the same keycloak provider (R2-3).
- **The hooks of B09.** `config.toml` has no `[auth.hook.*]` yet; 08 §5.5 makes the Before User Created hook (B1 provider, B3 `tid`, B4 `oid`, B5 `acct`, B6 domain, B7 `xms_edov`, B8 ban, B9 one link) the place that refuses a non-USJ identity at creation, and the Custom Access Token hook (C1–C3) the check on every token, including the ID-token grant and the users created before B09.
- **What an attacker can do with `enable_signup = true` before B09 (local stack only).** Whoever reaches the PC's Kong (54321) and Keycloak (8080) ports, from the PC or the LAN (R2-6), and knows a persona's password (`cousj-demo`, documented, fictitious; Keycloak has no self-registration and no admin account) can create a GoTrue user for any persona, the four edge personas included (R2-2), and receive an `authenticated` session. With it they can: read the 10 `public` rows of `app_settings` (the same as `get_public_config()` gives anon; no `member` row exists yet), list Storage buckets (none), set a password and `user_metadata` on that user (R2-4). They cannot: insert or update `app_settings` (403, `42501`), call a private function (`verify_audit_chain` 404), reach any table with personal data (none exists), sign in another way, link an identity or use the admin API. Staging and production are untouched: they run the self-host compose, not this file (B16).
- **The two blocked Android permissions.** `USE_BIOMETRIC` and `USE_FINGERPRINT` are in `blockedPermissions`; nothing sets `requireAuthentication`; native-guard is green on the merged release manifests.
- **No WebView.** No `react-native-webview` or `WebView` in the app and no new WebView package in the lockfile diff (`@expo/dom-webview` predates the step); the browser comes with B08b as the system browser.
- **New dependencies.** Published (npm `time`): `@supabase/supabase-js` and `@supabase/auth-js` 2.118.0 on 15 Oct 2026, `expo-crypto` 57.0.4 on 12 Oct 2026, `expo-secure-store` 57.0.4 on 11 Sep 2026, `@react-native-async-storage/async-storage` 2.2.0 on 5 Jun 2025, `@supabase/phoenix` 0.4.5 on 15 Jul 2026, `iceberg-js` 0.8.1 on 5 Dec 2025: all over 7 days old, and pnpm's `minimumReleaseAge: 10080` with no new exclusion enforces it. Every package of the lockfile diff, the transitive ones included, is MIT (npm `license`), as ADR 0008's table and its licence and cost lines say.
- **The local client secret in `config.toml`.** `cousj-local-dev` is the realm's dev value, already in `infra/compose/docker-compose.dev.yml` and listed as "dev defaults (not secret; local only)" in 01 §6.3; gitleaks passes. It is the student's call (below).

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#72)
- [x] A2 Only files this step needs; no drive-by refactor (B03's sign-up test now reads `config.toml` through a shared helper, `configSections()`, for its two new siblings; nothing else outside the step)
- [x] A3 New dependencies with ADR + licence line + cost row: ADR 0008 (`@supabase/supabase-js`, `expo-crypto`, `expo-secure-store`, `@react-native-async-storage/async-storage`; all MIT, $0)
- [x] A4 Design followed; deviations recorded: the B08 split (S0-165); GoTrue's global sign-up switch on (`supabase/config.toml`, its test, this record: 01 §6.2 asks only e-mail, phone and anonymous off); literal local provider values in `config.toml` instead of `env(KEYCLOAK_*)` (proof above; staging keeps the 01 §6.2 names in the compose override, B16); the Web Crypto shim for S256 PKCE and the blocked biometric permissions (ADR 0008); `@cousj/api-client` started so the app never imports supabase-js (09 §2.6 rule 3)

### B. Tests

- [x] B1 Unit tests (Jest): `lib/large-secure-store.test.ts`, `lib/supabase.test.ts` (T-AUTH-UNIT-01), `features/auth/__tests__/sign-in.test.ts` (T-AUTH-UNIT-02 on a real supabase-js client, its auth subscribers included), `features/boot/__tests__/boot-machine.test.ts`, `features/boot/__tests__/public-config.test.ts`; Vitest: `tools/ci/gate-wiring.test.ts` (config.toml, every non-SSO sign-in method off, the idp job)
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job
- [x] B3 Integration test for the RPC path the app calls: `get_public_config()` as the signed-out app calls it, and GoTrue's authorise, callback and PKCE token paths (`tools/keycloak/gotrue.int.test.ts`)
- [x] B4 N/A: no user-visible flow (Maestro `auth-01` and `auth-03` are B08b's)
- [x] B5 Negative tests: a wrong verifier, a used code, e-mail sign-up, anonymous sign-in, a magic link, `offline_access`, a non-SHA-256 digest, a malformed or late config, a tampered ciphertext, a missing key, a runtime without Web Crypto, an auth subscriber, a Web3 mutant of `config.toml`
- [x] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head commit is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: https://github.com/ChristoYusj/cousj/actions/runs/42980936625 (success, 2026-11-11, 90e446f)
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
- [x] F3 (this step's share; the rest is named with its step) 08 §23's P1.2 row (sign-in): PT-AUTH-01/02/04 on local delivered here (`tools/keycloak/gotrue.int.test.ts`); the hooks, T-HOOK-\* and the line-by-line reading are B09's, so the row is partly delivered
- [x] F4 Security-critical: round 2 and the security review are recorded above; a further cross-check of their findings is the student's call

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column: N/A, none
- [x] New function: N/A, no database function
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (the boot machine reads only the account state the server returns)
- [x] No new permission, SDK or dependency without an ADR (ADR 0008; the two biometric permissions are blocked)
- [x] No secret, real person, phone number, plate or coordinate in code, fixtures or logs: the fictitious persona `karim.haddad`, `.test` e-mail domains, the realm's dev client secret (not a secret, 01 §6.3), no phone number (the phone sign-up refusal is proved by `/auth/v1/settings` instead)
- [x] Logs checked for personal data: T-AUTH-UNIT-02 asserts no provider token in any console line or auth event; the new code logs nothing
- [x] (this step's share; the rest is named with its step) Dossier section and the 08 §2 matrix evidence path: BR-01.1's `config-check.json` and `evidence/pentest/auth.txt` come with `security/config-check.ts` (B10) and the pentest; not updated here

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

- **Waiting for the student's confirmation:**
  1. **B03's test changed, and `enable_signup = true`.** `tools/ci/gate-wiring.test.ts` "leaves SSO the only way in" now expects `auth.enable_signup = true` (it expected `false`), because the global switch refuses every first SSO sign-in (`signup_disabled`, proof above). Before B09, any persona of the realm, the edge ones included, can create a local user (round 2, R2-2 and the security review); round 2 added a test that pins every other sign-in method off (R2-1).
  2. **One of this step's own tests changed after its red commit.** "refuses an e-mail sign-up (PT-AUTH-01)" expected 422 and now asserts GoTrue's real 400 `email_provider_disabled`.
  3. **Local dev values in `config.toml` instead of the 01 §6.2 names.** `[auth.external.keycloak]` holds the local realm's literal values (`cousj-supabase`, the dev secret `cousj-local-dev`, the issuer and the callback), not `env(KEYCLOAK_ENABLED)`, `env(KEYCLOAK_CLIENT_ID)`, `env(KEYCLOAK_SECRET)` and `env(KEYCLOAK_ISSUER_URL)`, because the CLI passes an unset `env()` to GoTrue as literal text (proof above); staging keeps the names (B16).
  4. **The boot machine cases the design left open** (05 §6.1 is silent): no session and no server answer while online → `unreachable` (the sign-in button needs `auth.provider`); a session, offline, with no cached account state → `unreachable` (Try again), never the tabs; the version and maintenance checks run only with a session, as the diagram draws them.
- Also the student's call: the split (S0-165).
- `parsePublicConfig()` sits in `features/boot` until `@cousj/schemas` exists; `@cousj/api-client` holds only the client factory and types so far.
- supabase-js falls back to `plain` PKCE without Web Crypto; `installWebCrypto()` and its wiring in `getSupabase()` are proved by unit tests, the wiring on a Jest runtime with `globalThis.crypto` removed (R1-F1): B08b's phone run is the first proof on Hermes itself.
- Round 2's live probes left local-only rows in the local database: users for the five personas signed in (four edge ones), one with a password and `user_metadata` set by R2-4's probe. `pnpm db:reset` clears them; it was not in this session's allowed commands.
- The step is about 1,600 changed lines outside the lockfile (code and config about 450, tests about 1,050, the rest docs), over 09 §1.3's ~600-line guide even after the split.

## After the pull request was opened (Thu 12 Nov 2026)

CI's Semgrep gate refused the scan of 0f11e3c: `scan error: Syntax error at line apps/mobile/src/lib/supabase.test.ts:95`.
Semgrep's TypeScript parser cannot read `typeof import('...')` as a type argument, and a scan error blocks (08 §18.1).
Fix 8dfcb39: the six type-import expressions became four `import type * as …` lines; no assertion changed
(`Tests: 9 passed, 9 total` for the file). `node tools/ci/semgrep.ts` on 8dfcb39: `semgrep: OK (5 findings, none
blocking)`. `pnpm verify` on 8dfcb39, the new verified commit:

```text
tokens: OK (dist/ is what tokens.json builds)
licences: OK (826 packages, 501 shipped in the app or the console)
packages/i18n test:       Tests  5 passed (5)
packages/design-tokens test:       Tests  465 passed (465)
apps/mobile test: Tests:       71 passed, 71 total
tools test:       Tests  537 passed (537)
Files=4, Tests=133 ... Result: PASS
db:advisors: OK (splinter fccca4b, 8 lints, none blocking)
      Tests  60 passed (60)
verify-exit=0
```

_Thu 12 Nov 2026 (security cross-check, B01b):_ the independent security cross-check skipped on this pull request (audit §3.4) was run against `main` at `792e9b4`. Every recorded finding's fix (R1-F1, R1-F2, R2-1) is present and correct; R2-2 and R2-3 are now covered by B09's hooks in config; the refutations hold. No new finding. Full result: `evidence/steps/b01b/crosscheck-2026-11-12.md`.
