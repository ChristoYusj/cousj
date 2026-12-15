# ADR 0008: the sign-in plumbing's dependencies (B08a)

- **Status:** accepted, Wed 11 Nov 2026 (Claude, under the student's standing instruction). The B08 split it belongs to was confirmed by the student that day, and on Mon 16 Nov 2026 the student accepted all of Claude's delegated technical decisions so far ("Yes, accept all"; decisions log)
- **Step:** B08a (sign-in plumbing)
- **Design:** 05 §1.3, §2, §6.1, §7.1, §7.6; 08 §5.4, §5.7, §16.2; 09 §2.6; ADR 0005, ADR 0006

## Context

B08a builds the app's Supabase client, LargeSecureStore and the code exchange. 05 §1.3 names their packages,
and ADR 0006 replaced `aes-js` and `react-native-get-random-values` with `expo-crypto`'s AES-GCM. The
repository rule asks for an ADR, a licence line and a cost row for each package that ships. Three findings of
the install shaped the decision: supabase-js makes its PKCE challenge with Web Crypto, which Hermes lacks;
`expo-secure-store` adds two biometric permissions to the Android manifest; and the shared ESLint rule of 09
§2.6 lets only `@cousj/api-client` import supabase-js.

## Decision

These packages, at the versions pnpm's 7-day `minimumReleaseAge` chose; the lockfile is the source of truth.
The three Expo ones came through `node tools/expo.ts development install` at Expo 57's own versions. All are
MIT and cost $0.

| Package                                     | Version (locked) | Where                                    | Used for                                                                            | Licence | Cost |
| ------------------------------------------- | ---------------- | ---------------------------------------- | ----------------------------------------------------------------------------------- | ------- | ---- |
| `@supabase/supabase-js`                     | 2.118.0          | `@cousj/api-client` (the app through it) | the API, Auth (PKCE) and later Realtime client (05 §7.1)                            | MIT     | $0   |
| `expo-crypto`                               | 57.0.4           | app                                      | AES-256-GCM for LargeSecureStore; random numbers and SHA-256 for PKCE (ADR 0006)    | MIT     | $0   |
| `expo-secure-store`                         | 57.0.4           | app                                      | the AES key in the Keychain or Keystore, `WHEN_UNLOCKED_THIS_DEVICE_ONLY` (08 §5.7) | MIT     | $0   |
| `@react-native-async-storage/async-storage` | 2.2.0            | app                                      | the encrypted session blob (05 §7.6)                                                | MIT     | $0   |

supabase-js brings its own `@supabase/auth-js`, `functions-js`, `postgrest-js`, `realtime-js`, `storage-js`
(2.118.0) and `phoenix` (0.4.5), and `iceberg-js` (0.8.1); async-storage brings `merge-options` (3.0.4) and
`is-plain-obj` (2.1.0). All MIT.

- **`@cousj/api-client`** starts here as the workspace package that alone imports supabase-js (09 §2.6 rule 3,
  already enforced by the shared ESLint config). It re-exports `createClient` and the auth types; the app's
  `lib/supabase.ts` keeps the options of 05 §7.1. The generated database types and the typed RPC wrappers join
  the package with their steps.
- **S256 PKCE on the phone.** supabase-js 2.118 builds the challenge with `crypto.subtle.digest` and, when the
  runtime has no Web Crypto, falls back to the `plain` method with a `Math.random` verifier
  (`@supabase/auth-js` `lib/helpers.js`). Hermes has neither. `lib/supabase.ts` therefore gives the runtime
  `crypto.getRandomValues` and a SHA-256-only `crypto.subtle.digest` from `expo-crypto` before the client is
  made, only where they are missing. The encryption stays the operating system's (ADR 0006).
- **No `expo-secure-store` config plugin.** Its plugin adds a Face ID usage text and Android backup rules;
  CoUSJ never sets `requireAuthentication` and already has `allowBackup: false`. Its library still declares
  `USE_BIOMETRIC` and `USE_FINGERPRINT`, which 08 §16.2 does not list, so `app.config.ts` blocks both
  (native-guard's merged-manifest check found them).
- **iOS privacy manifest:** async-storage ships one with FileTimestamp C617.1, already in the app's union (ADR
  0006); `expo-crypto` and `expo-secure-store` ship none. No data type is added yet: the app cannot sign in
  before B08b's screens, which add Name, EmailAddress and UserID.
- Dependabot ignores async-storage's version updates like the other packages Expo pins (`.github/dependabot.yml`;
  the test in `tools/ci/gate-wiring.test.ts` asked for it).

## Consequences

- `@supabase/supabase-js` stays on the 2.x line (05 §1.3: v3 is `next` only).
- The polyfill must stay until Hermes or Expo provides Web Crypto; a test refuses any digest but SHA-256.
- A later step that needs biometric unlock reopens the blocked permissions with an ADR.

## Amended Sat 28 Nov 2026 (B08b; the student's answer Q77)

The student approved the sign-in browser package on Sat 28 Nov 2026 (Questions tab Q77): sign-in uses the
small package the design already names, with its record. It came through
`node tools/expo.ts development install expo-web-browser@57.0.3`, the version 05 §1.3 names, inside Expo
57's own set (`~57.0.3`). It is native code, so the phone needs one new install of the development build.

| Package            | Version (locked) | Where | Used for                                                                                                  | Licence | Cost |
| ------------------ | ---------------- | ----- | --------------------------------------------------------------------------------------------------------- | ------- | ---- |
| `expo-web-browser` | 57.0.3           | app   | `openAuthSessionAsync`: sign-in in Custom Tabs or `ASWebAuthenticationSession`, never a WebView (08 §5.4) | MIT     | $0   |

- It brings no other package. Its Android manifest adds a Custom Tabs `<queries>` entry and a non-exported
  proxy activity, and no permission. It ships no iOS privacy manifest.
- Its config plugin is listed in `app.config.ts`, as 05 §18.2 lists it; with no props it changes nothing.
- Dependabot already ignores its version updates (`expo-*` in `.github/dependabot.yml`).
