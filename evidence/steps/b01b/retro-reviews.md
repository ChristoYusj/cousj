# Step record

<!--
The step record (S0-163; design 09 §3.2), adapted. This is "another pull request that carries the same Step: id"
(design 09 §2.4): B01b (the docs) is merged, so this pull request for the retro reviews of Mon 16 Nov 2026 uses
evidence/steps/b01b/retro-reviews.md, not record.md. It is a review record for merged pull requests: its red
tests are only those of the fixes made here.
-->

## Step

Step: B01b · Docs (the retro reviews of #35, #37, #47, #80, #81, #90 and #92, Mon 16 Nov 2026)
Issue: # (to open; the student)
Design: 09 §3.1, §3.4 (the review rounds and the independent cross-check); 09 §2.6 rules (3) and (5); 07 §3.8; 02 §11, §6.1.8; 08 §5.9, §20.10; ADR 0005; the audit of Fri 13 Nov 2026 (problem 23 and the step table, l.30–48)
Lanes on the pull request: none (no native change; the app changes are in `src/ui` components, checked by Jest)

Security-critical: **yes** (design 09 §3.4). The diff touches `tools/ci/eslint-config.test.ts` (`tools/ci/**`), `tools/keycloak/auth-gucs.ts` (`tools/keycloak/**`), `tools/security/inventory-check.ts` and its test (`tools/security/**`), all `security-critical` paths of `.github/labeler.yml` (checked with minimatch, under "Notes for the reviewer"). Pass 2 on this diff therefore needs two rounds and `/security-review` with the independent cross-check before the pull request is opened. Round 1 is recorded under "Round 1, /code-review high and the independent review"; round 2 and `/security-review` under "Round 2, independent review and /security-review".

## Goal and scope

The audit of Fri 13 Nov 2026 found merged pull requests whose review of the time was missing or not recorded. On Mon 16 Nov 2026 a Claude subagent ran a retro review of each of them against `main`, and a second Claude subagent then tried to refute each finding. This record holds, for each pull request, why it was reviewed, the kind of review, the summary, each finding with its proof and verdict, what was fixed since the merge, and the refuted candidates. Then, for each finding confirmed and still on `main`: a small fix inside one area is made here test-first; a bigger one, or one that belongs to a planned step, gets a carried line in `docs/design/BUILD-STEPS.md`.

Left out on purpose: the merged step records (`evidence/steps/b09/record.md`, `evidence/steps/b05b/actions-inputs.md`, `evidence/steps/b11a/record.md`, `evidence/steps/b11c/record.md`, and the bodies of #35, #37 and #47, which have no record file): another pull request (the realign lane) edits them now, so none is touched here; `docs/decisions-log.md` (the row is proposed under "Decisions-log row, proposed"; Claude adds it after the realign pull request merges); `pnpm verify` (one shared local database on this PC; Claude runs it later, one lane at a time).

## Brief and concept rows

None advanced (a review of merged work, with hardening fixes to the lint guards, the doctor, two UI primitives and the inventory check).

## Totals

7 pull requests reviewed. 15 findings sent to the refutation pass: 13 confirmed, 2 refuted. 4 more weaknesses were already fixed on `main` since their merge. Of the 13 confirmed:

| Finding                                                               | PR  | Severity | Outcome                                                                                  |
| --------------------------------------------------------------------- | --- | -------- | ---------------------------------------------------------------------------------------- |
| F35-1 rule (3) refuses only `@supabase/supabase-js`                   | #35 | low      | fixed here, test-first                                                                   |
| F35-2 `no-console` is the only guard of rule (5)                      | #35 | low      | fixed here, test-first                                                                   |
| F37-1 `trustPolicyExclude: expo-*` matches any publisher              | #37 | low      | carried to B22 (the grouped dependency pass before G-F)                                  |
| F80-1 the role RPCs' step-up time is hard-coded                       | #80 | low      | carried to B41                                                                           |
| F80-2 the doctor copies the allow-lists of `auth-gucs.ts`             | #80 | low      | the doctor part fixed here, test-first; the copied container name carried to B22         |
| F80-4 the access-token hook reads `auth.identities` twice             | #80 | low      | carried to B47 (or the first step that re-creates the hook)                              |
| F81-2 an empty error string counts as an error                        | #81 | low      | fixed here, test-first                                                                   |
| F81-3 a disabled checked `ToggleChip` looks half active               | #81 | low      | fixed here, test-first                                                                   |
| F81-4 the ripple, hidden-node and no-cap values are copied            | #81 | low      | left to B05b part 5 (the realign pull request; `NO_CAP`: carried line l.242)             |
| F81-5 `NoteField` slices text that is already cut                     | #81 | low      | simplified here (no behaviour change, no red test)                                       |
| F90-1 every member can read `legal_documents.created_by`              | #90 | low      | carried to B45 (before `admin_publish_legal_document` writes a row), with the design fix |
| F92-1 the inventory enum check accepts a one-element list             | #92 | low      | fixed here, test-first                                                                   |
| F92-2 `tools/docs/erd.ts` and `docs/data-inventory.yaml` not labelled | #92 | low      | for the student to decide; carried to B22                                                |

Refuted: F80-3 (the lock in `admin_revoke_role`) and F81-1 (the emoji cut at the 200-character limit).

## The retro reviews, per pull request

Every review was read-only on the repository: the reviewers edited, committed and pushed nothing, and their throwaway probes lived in the session scratchpad, outside the repository. `main` was `15523dd` locally; some checks read `origin/main` at `357c260`, one commit later (#98, a dependency fix that touches none of the reviewed files). The review subagent and the refutation subagent were both Claude, on Mon 16 Nov 2026.

### #35, B04a (the i18n check and the app lint rules), squash `1595c2ec872c38113f737e380604da9936c72cb8`

**Why:** the audit of Fri 13 Nov 2026, problem 23 (and step table l.30): #35 carries the `security-critical` label, but it had no `/security-review`, and its body says "Not security-critical" (#35 l.163). B04a has no record file on `main` (it predates S0-163), so its record is the #35 body.
**Kind:** a retro security review of the PR's files against `main`.

**Summary.** The PR adds tooling only: `@cousj/i18n`, `tools/checks/i18n.ts`, the app's ESLint rules and one CI step that runs `pnpm i18n:check`. It adds no SQL, RLS, RPC, Edge Function, secret or token handling. Two low gaps in the lint guards it added are still on `main`; the console has reused the same guards since B18. Both are defence in depth: the server's RLS and RPC checks are the real boundary.

**F35-1 (low, confirmed, fixed here).** `packages/config/eslint.js` l.102 (as merged): rule (3) of 09 §2.6, "only @cousj/api-client talks to Supabase", refused only `@supabase/supabase-js` and its subpaths. The client packages it is built from (`@supabase/postgrest-js`, `auth-js`, `realtime-js`, `storage-js`) and a template-literal `import()` passed the lint in both apps. With `nodeLinker: hoisted` they sit in the root `node_modules`, so both apps can import them without declaring them. A screen could then build its own client and skip api-client's token handling, the Realtime auth binding (B12) and the `@cousj/schemas` parsing; RLS still guards the server.
Proof (the reviewer's probe, ESLint `lintText` on `main`'s config, virtual files under `apps/mobile/src` and `apps/console/src`):

```text
apps/mobile/src/probe.ts | supabase-js (control) | refused: no-restricted-imports
apps/mobile/src/probe.ts | postgrest-js | PASSES LINT
apps/mobile/src/probe.ts | auth-js | PASSES LINT
apps/mobile/src/probe.ts | realtime-js | PASSES LINT
apps/mobile/src/probe.ts | storage-js | PASSES LINT
apps/mobile/src/probe.ts | dynamic import template | PASSES LINT
apps/console/src/probe.ts | postgrest-js | PASSES LINT
apps/console/src/probe.ts | auth-js | PASSES LINT
apps/console/src/probe.ts | dynamic import template | PASSES LINT
mobile @supabase/postgrest-js -> C:\dev\cousj\node_modules\@supabase\postgrest-js\dist\index.cjs
console @supabase/realtime-js -> C:\dev\cousj\node_modules\@supabase\realtime-js\dist\main\index.js
```

No app file imports them today (a search of `apps/mobile/src` and `apps/console/src` finds none), so this is a gap in the guard, not a live misuse.
Verdict (refutation pass): **real**. Its own probe on `15523dd` gave the same rows, for `realtime-js` and `storage-js` in the console too. Only `packages/api-client/package.json` declares an `@supabase` dependency; no second guard exists (no `no-extraneous-dependencies`, dependency-cruiser or knip). The `ImportExpression` selector matched `source.value`, which a template literal does not have. One point against: 09 §2.6 rule (3) is written as "`@supabase/supabase-js` only inside `@cousj/api-client`", so the code matched the rule's words, but not its intent (its own message). Severity low.

**F35-2 (low, confirmed, fixed here).** `packages/config/eslint.js` l.177 (`appRules`) and l.344 (`consoleRules`): `no-console` was the only lint guard behind "never log tokens, e-mails, message bodies or coordinates". It reports only a direct `console.x`, so `globalThis.console.log(...)` and `const { log } = console; log(...)` passed in both apps.
Proof (the same probe):

```text
apps/mobile/src/probe.ts | console.log (control) | refused: no-console
apps/mobile/src/probe.ts | globalThis.console.log | PASSES LINT
apps/mobile/src/probe.ts | destructured console | PASSES LINT
apps/console/src/probe.ts | console.log (control) | refused: no-console
apps/console/src/probe.ts | globalThis.console.log | PASSES LINT
apps/console/src/probe.ts | destructured console | PASSES LINT
```

Verdict: **real**. Its own run through the repository's ESLint on two real file paths gave the same, and found a further bypass, `window.console.log("x")`, which also passed in both apps. No second guard exists (no local Semgrep rule defines one). Severity low: every bypass has to be written on purpose.

**Fixed since the merge:** nothing.

**Refuted candidates (the reviewer's):**

- The CI change: the new step only runs `pnpm i18n:check`; the workflow is `pull_request` (not `pull_request_target`), the token is `contents: read`, checkout uses `persist-credentials: false`, and `GH_TOKEN` is set only in the PR-title step's own env.
- Supply chain: no new outside package; `typescript ~6.0.3` in `tools/package.json` only adds a specifier for a version already resolved; no install script added.
- Injection or ReDoS in `tools/checks/i18n.ts`: the patterns come from the repository's `banned-words.json`, the `except` phrases are regex-escaped, and the check reads repository files only, with no shell or eval.
- `packages/i18n/index.ts`: `tk()` and the pseudo-locale functions are pure string functions with no sink.
- Data exposure: `en.json` gains one plain English string; no secret, personal data or coordinate.
- `verify` and `verify:fast`: adding `pnpm i18n:check` removes no check.
- `export … from '@supabase/supabase-js'`: `no-restricted-imports` refuses it (the probe's control rows).

### #37, B04b (the Expo SDK 57 app scaffold), merge `3cab00c8d70dbe25cd1df486e85b012435db743a`

**Why:** the audit of Fri 13 Nov 2026, problem 23: #37 carries the `security-critical` label, but it used the council's security angle (#37 l.166) instead of a named `/security-review` with a cross-check, which the rule of the time asked for. B04b has no record file on `main`; its record is the #37 body.
**Kind:** a retro security review of the PR's files (the CI changes, `app.config.ts`, `eas.json`, the cleartext plugin and `cleartext-guard`, `env.ts` and `buildInfo`, `tools/expo.ts`, the lint config, the `decode-uri-component` patch, the overrides, the advisory exceptions and the trust policy) against `main`. Read-only commands only (git, `gh pr view`, grep, `npm view` on public packages, one `expo config --type introspect` for the production profile).

**Summary.** One low finding is still on `main`. One real gap from the PR is already fixed, and the three advisories the PR accepted are gone from the exception lists. Everything else held.

**F37-1 (low, confirmed, carried to B22).** `pnpm-workspace.yaml` l.31: the `trustPolicyExclude` entry `expo-*` matches any unscoped npm package whose name starts with `expo-`, from any publisher, not only Expo's own. pnpm's `no-downgrade` trust check (the guard against a hijacked package) is therefore off for every future third-party `expo-*` dependency, direct or transitive. The comment above the entry and ADR 0005 rule 1 say "Expo's own packages are trusted by name" and "nothing else is let through": true of today's lockfile, not of the pattern. `@expo/*` is fine (Expo owns that scope).
Proof (the reviewer's): `pnpm-workspace.yaml` l.29–35 on `main` list `expo`, `expo-*`, `@expo/*`, `babel-preset-expo`, `jest-expo` and `semver@6.3.1` (from `3cab00c`, #37); `npm view expo-share-intent maintainers repository.url --json` shows a package matching `expo-*` published by one individual from a personal repository, not by Expo; the lockfile's `expo-*` packages are all Expo SDK 57 packages today.
Verdict: **real**, latent. The refutation pass read pnpm 11.28.5 (the pinned version): `isExcludedFromTrustPolicy` checks `meta.name` only, never the publisher, and `matcherFromPattern` turns `expo-*` into `^expo-.*$`. Its copy of those two functions, run on the names:

```text
expo-router          EXCLUDED from trust check
expo-share-intent    EXCLUDED from trust check
expo-anything-evil   EXCLUDED from trust check
@expo/cli            EXCLUDED from trust check
@evil/expo-x         checked
jest-expo            EXCLUDED from trust check
react-native         checked
```

No test or check limits which `expo-*` names the pattern lets through (`git grep -n trustPolicy -- tools tests apps packages .github` finds nothing). `minimumReleaseAge`, the frozen lockfile and the ADR rule for a new direct dependency lower the risk, but none covers a new transitive `expo-*` package. Severity low.
**Why carried, not fixed here:** the fix (exact names, or a check against an allow-list of Expo-owned names) changes what `pnpm install` resolves, and only a resolving install shows that the exact list misses no Expo package that needs the exclusion. That install belongs to the grouped dependency pass before G-F (`deps/g-f`, `Step: B22`), not to this lane, where only `pnpm install --frozen-lockfile` runs. Carried line: `docs/design/BUILD-STEPS.md` l.377 (the B22 card).

**Fixed since the merge:**

- `cleartext-guard` (`tools/checks/cleartext-guard.ts`, #37) checked permissions and cleartext only in the app's own Android manifest, before Gradle merges each library's, while it printed "08 §16.2 permissions only". `expo-application` (added in #37) brings `com.android.installreferrer:installreferrer:2.2` and with it `com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE` into the release builds, which the guard could not see. Fixed in `0303f47` (#59, B04d): `native-guard` checks Gradle's merged release manifest, `app.config.ts` blocks that permission, and a library that brings cleartext or a network security config is refused (`tools/checks/native-guard.test.ts` l.209). On `main`, `expo config --type introspect` for production shows `android:usesCleartextTraffic="false"` and `android:allowBackup="false"`.
- The advisory exceptions #37 accepted until 2026-11-17: node-forge GHSA-86w9-cpqp-85rv is fixed by an override (1.4.1 in `eddb531`, #60, then 1.4.3 in `11331a9`, #70; the lockfile holds node-forge@1.4.3); the braces GHSA-vfj7-8cjw-p6xm and sprintf-js GHSA-hp3w-g68c-fv3c exceptions were removed in `eddb531` (#60), since osv-scanner no longer flags them. `osv-scanner.toml` now holds only the deepmerge entry, which expires 2026-12-03.

**Refuted candidates:**

- Plain HTTP to `*.sslip.io` in the Android network security config and the iOS ATS exception: by design (01 §5.2.4), development profile only; the plugin gets `development: ENV === 'development'`, so e2e, staging and production are strict, and both guards check staging and production.
- e2e is not checked by `cleartext-guard`: it is built with the strict branch, and `env.ts` requires https outside development.
- `android:allowBackup=false` does not stop Android 12+ device-to-device transfer (targetSdk 36, no `dataExtractionRules`), but AsyncStorage holds only the AES-GCM ciphertext of the session and non-secret preferences, and the AES key is in SecureStore under an Android Keystore key that is never transferred (`lib/large-secure-store.ts`). Nothing secret becomes readable on the new device; only 05 §6.x's wording ("AsyncStorage is not copied by device backups") is not exact for that case.
- Shell or command injection: `app.config.ts` uses `execFileSync('git', [...])`; `cleartext-guard` and `tools/expo.ts` run Node with an argument array and no shell; `tools/expo.ts` accepts only the four profile names.
- Secrets in the app: `env.ts` accepts only `EXPO_PUBLIC_*`, the publishable key must match `^sb_publishable_`, URLs with credentials are refused, and error messages name the variable, never its value.
- CI: `pr-checks` runs on `pull_request` with `contents: read`; the new steps get no secret.
- Supply chain: `test-renderer@1.2.0` is from the RNTL maintainer's own repository and RNTL 14 declares it; the `decode-uri-component` patch changes only the export form and the module type; the `xcode>uuid` override is reviewed in ADR 0005 and unused since Expo 57.0.32.
- The About screen's data (version, build, short commit, environment name): not sensitive.

### #47, B04c (native-guard, the iOS declarations, the icon and splash), merge `099c9dd33c2a3a57ed2fbd81c608e13e7d1f890d`

**Why:** the audit of Fri 13 Nov 2026, problem 23: #47 carries the `security-critical` label, but it used the council's security angle (#47 l.168) instead of a named `/security-review` with a cross-check. B04c has no record file on `main`; its record is the #47 body.
**Kind:** a retro security review of the PR's files (native-guard, the iOS privacy and encryption declarations, the brand build tool, three new tool packages) against `main`.

**Summary.** One real weakness, already fixed on `main`, so no finding is open.

**Findings:** none still on `main`.

**Fixed since the merge:**

- `tools/checks/native-guard.ts` (`androidProblems`): a release overlay at `android/app/src/release/AndroidManifest.xml` with `<application tools:remove="android:usesCleartextTraffic"/>` or `<application tools:node="replace"/>` passed the check, since only a value other than `"false"` was refused. After the Gradle merge the release app has no `usesCleartextTraffic`, so Android 8 (minSdk 26) allows HTTP by default. Proof (the reviewer's throwaway script importing `native-guard.ts` from `main`; `androidProblems` is unchanged since `099c9dd`): the control overlay with `"true"` gives 1 problem; the `tools:remove` overlay gives `[]`; the `tools:node="replace"` overlay gives `[]`. Fixed since `0303f47` (#59, B04d): `mergedManifestProblems` refuses a merged release manifest whose `<application>` lacks the attribute ("staging: the merged release manifest does not set android:usesCleartextTraffic=\"false\""), and `pr-checks.yml` runs it in the static job (`pnpm native-guard` calls `checkRepo(true)`), which `ci-ok` needs. Gradle itself was not run (heavy, and other lanes share this PC); that the merge drops the attribute follows from how Android's documented manifest merger treats these `tools:` markers.

**Refuted candidates:**

- Supply chain, the prebuild template: `expo prebuild` takes `node_modules/expo/template.tgz` (present, 297,906 bytes, part of the locked `expo` package) and goes to npm only if that file is missing.
- Supply chain, the new packages (`@resvg/resvg-js` 2.6.2, `@xmldom/xmldom` 0.9.12, `@expo/plist`, `expo-splash-screen`): `pnpm audit --json` reports 0 advisories; `strictDepBuilds: true` and `allowBuilds: {}` mean no install script runs; each is pinned with its integrity hash.
- CI permissions: the new native-guard step has only `EXPO_NO_TELEMETRY` in its env, no secret or token; `contents: read`, `pull-requests: read`, `persist-credentials: false`.
- `tools/brand/brand.ts`: reads only the committed SVG files, refuses `<image>` and outside `href` references, renders with system fonts off; no exec, network or user-given path.
- XML parsing in native-guard: xmldom resolves no external entities (no XXE); malformed XML is a problem (fails closed); attributes are read with namespaces; comments are ignored.
- The iOS checks: ATS loosening keys, `NSExceptionDomains`, `NSUserTrackingUsageDescription`, a missing `PrivacyInfo.xcprivacy` and more than one target are refused; a plist of an unexpected shape throws (fails closed).
- `app.config.ts`: `usesNonExemptEncryption: false` and the Required Reason entries match ADR 0006; no secret or token.

**A lead outside the PR, not a finding:** `app.config.ts` on `main` still has `NSPrivacyCollectedDataTypes: []`, though members sign in since B08a. ADR 0006 says each feature pull request that collects data adds its row, and the sign-in types are already carried to B08b (`BUILD-STEPS.md` l.272, item 4), so nothing new is carried.

### #80, B09 (auth hooks, identity links and roles), merge `d437e60236ac7ccc22d9804a04230f93dcb7b47b`

**Why:** the audit of Fri 13 Nov 2026 (step table l.44): the round-1 `/code-review high` result of B09 is not recorded in `evidence/steps/b09/record.md`.
**Kind:** a retro `/code-review high` from its 8 angles on the PR's diff, each candidate checked against `origin/main` at `357c260`. The reviewer also ran `tools/keycloak/auth-gucs.test.ts` and `tools/doctor.test.ts`; in its first run `doctor.test.ts` failed its "runs its eight checks" case on a timeout, under load from other lanes, and passed alone (5 of 5). It did not use the shared database.

**Summary.** No correctness or security defect is still open. One security-relevant gap was already fixed. Four low findings were sent to the refutation pass: three confirmed, one refuted.

**F80-1 (low, confirmed, carried to B41).** `supabase/migrations/20261112090000_b09_identity_roles_hooks.sql` l.493 (`admin_grant_role`) and l.541 (`admin_revoke_role`) call `private.assert_recent_sso(interval '10 minutes')` with a fixed value. B11b has since added the editable setting `wallet.step_up_max_age` and the reader `private.setting()`, but nothing reads the setting, so changing it never changes the step-up time of the role RPCs. 08 §5.9 (l.504–505) lists both RPCs among the step-up actions and says the RPC calls `assert_recent_sso` with `wallet.step_up_max_age`; the B09 comment (l.479) says "the setting row arrives with B11".
Proof (the reviewer's, read-only on `origin/main`): l.493 and l.541 hold `perform private.assert_recent_sso(interval '10 minutes');`; the B11b migration creates `private.setting(p_key text) returns jsonb` (l.164) and seeds `('wallet.step_up_max_age', '10', …, 'staff', true, 'X6')` (l.477); `git grep step_up_max_age` finds only that seed row, the B09 comment and a key list in `10-private-helpers.test.sql` l.458.
Verdict: **real**, no harm yet. No later migration (B11c, B12, B13a, B13b, #98) redefines either RPC; no step postponed the work (nothing in the B11a–B11c records or the decisions log; its B09 row, l.143, says only "a 10-minute step-up now"). `admin_update_settings` does not exist yet, so no supported path can change the value today, and while it stays 10 the two agree. It becomes a real gap once the console's settings editor ships. Severity low.
**Why carried:** the fix is a new forward migration that re-creates both RPCs, with pgTAP, in the step that brings them into the console and already has "role changes … need step-up (pgTAP)" in its Done-when: B41, before B45's `admin_update_settings`. Carried line: `BUILD-STEPS.md` l.589.

**F80-2 (low, confirmed; the doctor part fixed here, the container name carried to B22).** `tools/doctor.ts` l.104 repeated, as `AUTH_ALLOW_LISTS`, the three setting names that `tools/keycloak/auth-gucs.ts` holds as the `AuthGucs` keys, and l.112 rebuilt the `coalesce(current_setting(...))` query that `auth-gucs.ts` exports as `readQuery()`. If a fourth allow-list were added to `auth-gucs.ts` alone, the doctor would not check it. The local container name `supabase_db_cousj` is also copied in 8 places.
Proof (the reviewer's `git grep` on `origin/main`): `auth-gucs.ts:13` exports `DB_CONTAINER`, `:65` exports `readQuery`; `doctor.ts:104` lists the same three names; `hooks.int.test.ts:27` redefines `DB_CONTAINER`, as do files of `tools/push`, `tools/realtime` and `tools/security` added after B09.
Verdict: **real**. The refutation pass found the 8 copies of the literal (`auth-gucs.ts:13`, `keycloak/hooks.int.test.ts:27`, `push/dispatch.int.test.ts:22`, `push/push-token.int.test.ts:19`, `realtime/tenant.ts:15`, `realtime/user-topic.int.test.ts:19`, `security/db.ts:5`, a second export, and `checks/advisors.ts:16`) and no test tying `AUTH_ALLOW_LISTS` to the `AuthGucs` keys. Planted-drift proof, on a `git archive` copy in the scratchpad only: with a fourth key added to `localAuthGucs()`, `authAllowListCheck(() => 'keycloak|1111...|usj.test|')` returned `{"ok":true,"detail":"set (both auth hooks can admit the local personas)"}` with the fourth value unset. Typecheck would not catch it either. Severity low (a maintenance risk in a local check).
**Fixed here:** `auth-gucs.ts` exports the list `AUTH_GUC_NAMES` (its `AuthGucs` type is built from it) and `settingsQuery(names, separator)` (which `readQuery` now uses); the doctor's `AUTH_ALLOW_LISTS` is that same list and its `ALLOW_LIST_QUERY` is `settingsQuery(AUTH_ALLOW_LISTS, "'|'")`. Tests: `tools/doctor.test.ts`, "the doctor: one list of the allow-lists".
**Carried:** the 8 copies of the container name span `tools/keycloak`, `tools/push`, `tools/realtime`, `tools/security` and `tools/checks`, and four of them are integration tests that only the database lane runs, which this lane may not use. Carried line: `BUILD-STEPS.md` l.378, item (2) (the B22 card).

**F80-3 (low, refuted).** "`admin_revoke_role` locks every admin row with `FOR UPDATE` on every call (l.550), also for a moderator revoke, which only the last-admin count needs."
Verdict: **not real**. The code fact is true, but the premise is wrong: the lock also serialises moderator revokes, and the function relies on it. The caller must hold admin (l.538), so every revoke locks the same row set. The not-held check (l.551) is a separate statement from the delete (l.570), which never checks its row count (`if not found` appears only at l.297, l.506 and l.599). Under READ COMMITTED, two admins revoking the same moderator at once: today the second waits at l.550, then its check sees the row gone and raises `invalid_state`. With the lock only for `p_role = 'admin'`, both pass the check, one deletes, the other deletes 0 rows and still writes a second `role.revoke` audit row and returns success. The cost is one short transaction on a rare, step-up-gated console action. (No two-session race was run: the shared local database is off limits; the proof is from the source and Postgres's READ COMMITTED rules.)

**F80-4 (low, confirmed, carried to B47).** The migration's l.279 and l.284: the Custom Access Token hook reads `auth.identities` twice on every token, refreshes included (a `count(*)` for rule C1, then `provider` and `identity_data`). One read could do both.
Verdict: **real**. The hook is defined only in this file (its only commit is `d437e60`). One statement keeps the behaviour: `select count(*) over ()::int, i.provider, i.identity_data into v_count, v_provider, v_data from auth.identities as i where i.user_id = v_uid limit 1;` then `if v_count is distinct from 1` (zero rows leaves `v_count` null and still refuses with the C1 log line; `into strict` would not work, as its error would be logged as `rule=error`). It also closes a small gap: under READ COMMITTED a second identity could be inserted between the two reads. Limits: the cost is tiny (both are lookups by `user_id`), and the fix is a new forward migration with its pgTAP run. Not run in a database (off limits).
**Why carried:** a migration that re-creates the hook, in a security-critical area, is bigger than this lane and needs the database lane. Carried line: `BUILD-STEPS.md` l.629 (the B47 card; the first step that re-creates the hook for another reason takes it, §0 forward references).

**Fixed since the merge:** `admin_grant_role` and `admin_revoke_role` could be run by `service_role`: B09 revoked EXECUTE only from `public` and `anon`, and the platform's default privileges gave `service_role` EXECUTE. Fixed in `18ea093` (#86, B10): `supabase/migrations/20261112100000_b10_revoke_service_role_admin.sql` revokes EXECUTE on both RPCs from `service_role`, and the default privilege in `public` and `private`.

**Refuted candidates (the reviewer's):**

- C7: `app_priv` is empty (and `app_status` says `suspended`) for an admin whose suspension ended, while `private.has_role` counts them active: already recorded as the design's rule (`evidence/steps/b09/record.md` l.215, agreed at l.304); a UI claim only, and open question (6) is with the student.
- Provisioning rows left behind when C5 or C6 refuses after first provisioning: GoTrue runs the hook inside the token transaction, and an error output aborts it; even if they stayed, the next sign-in finds a matching link.
- `clean_name` output failing `is_clean_text` and blocking sign-in for good: `clean_name` removes U+0001–U+001F and U+007F–U+009F and cuts at 60 characters; `is_clean_text` rejects a subset of those and allows 60; the `.` fallback is never empty.
- B09's error codes missing from 03 §1.3: they are listed under 06 §10 (00-DESIGN-INDEX l.387, 06 §5.3). No `errors.*` string exists yet because the i18n check rejects keys no app uses: a project-wide gap (carried to B08b, l.272), not one B09 added.
- String-built SQL in `gucStatements()`: each value is first checked against a strict shape; `ALTER DATABASE SET` takes no bind parameter; a local-only Node tool.
- `supabase_auth_admin` reaching other private functions through `grant usage on schema private`: B03a's default-privilege revoke and B09's explicit revokes leave it EXECUTE on the two hooks only.
- `last_admin` raised before `self_action_forbidden` when the only admin revokes their own role: both refuse; neither 06 §5.3 nor 03 §4.9 orders them.
- `audit_catalogue` replaced later without the `role.*` actions: only B03c and B09 define it, and B09's version holds `role.grant`, `role.revoke` and `role.bootstrap`.
- The `doctor.test.ts` failure of the first run: load, as above.

### #81, B05b part 3 (the action and input primitives), merge `39548f3e42f15a5555c7a56044f59cf34cb06ba2`

**Why:** the audit of Fri 13 Nov 2026 (step table l.37): the round-1 `/code-review high` result is not recorded in `evidence/steps/b05b/actions-inputs.md` (l.130).
**Kind:** a retro `/code-review high` from all 8 angles on the PR's diff, each candidate checked against `main` (`15523dd`). None of the source files #81 added has changed on `main` (`git diff --quiet 39548f3e origin/main` on them); the one later commit in `src/ui`, #85, only added `state.ts`. Three findings were proven by a throwaway Jest probe outside the repository, run with the repository's jest-expo config; the others by grep and reading. Items the step record already holds were left out (the helper's one-axis or minimum-only stop, the iOS announcement at first draw, the empty MDI glyph).

**Summary.** Five findings were sent to the refutation pass: four confirmed, one refuted. Not reported, because Jest cannot prove them (each needs a phone or a lane video): whether TalkBack announces a live region that mounts with its text (the `AppTextField` error `HelperText`); whether a one-side `borderStyle: 'dotted'` draws dotted on both platforms (`RouteCard`'s dots); whether TalkBack still stops on `SeatStepper`'s − and + inside its `accessible` adjustable View.

**F81-1 (medium as reported, refuted).** "The 200-character limit cuts with `text.slice(0, maxLength)` in UTF-16 code units, so a paste that crosses it can leave a lone high surrogate (`AppTextField.tsx` l.61, `NoteField.tsx` l.23)." Probe P3: `fireEvent.changeText(field, 'a'.repeat(199) + '\u{1F600}')` gave `{"length":200,"lastCodeUnit":"d83d","loneHighSurrogate":true,"wellFormed":false}`.
Verdict: **not real**. The probe feeds the JS handler directly and skips the layer that cuts on a phone: `AppTextField.tsx` also passes `maxLength` to Paper's `TextInput`, which forwards it to React Native's native input (`TextInputOutlined.tsx` l.382, through `...rest`). On iOS, `RCTBaseTextInputView.mm` l.501–513 cuts with `rangeOfComposedCharacterSequenceAtIndex:` ("make sure unicode characters that are longer than 16 bits (such as emojis) are not cut off"). On Android, `ReactTextInputManager.kt` l.617–645 installs `InputFilter.LengthFilter`, which steps back when the last kept character is a high surrogate (AOSP source, not vendored here). So the text reaches JS already cut and well formed, and the JS slice does nothing. No screen uses the fields yet. The counter counts code units, the same unit as the native limit: stricter than a code-point limit, never a rejection.

**F81-2 (low, confirmed, fixed here).** `AppTextField.tsx` l.49: an empty error string counted as an error. `error !== undefined` turned on the red state and the error row, and `error ?? helper` gave `''`, so the helper disappeared; on iOS the effect announced an empty string.
Proof (probe P2, `Platform.OS` set to ios, `<AppTextField label="Car model" value="" helper="As on the registration" error="" />`): `{"helperShown":false,"errorIconShown":true,"announced":[["",{"queue":true}]]}`.
Verdict: **real**, latent. Its own probe on `15523dd` printed `PROBE {"helperShown":false,"errorIconShown":true,"hint":"","announced":[["",{"queue":true}]]}`. No caller passes `''` today (`NoteField` passes its props through; the tests use `cond ? ERROR : undefined`). Severity low.
**Fixed here:** `AppTextField` reads `error=""` as no error. Test: `AppTextField.test.tsx`, "treats an empty error as none: the helper stays, nothing red, nothing announced".

**F81-3 (low, confirmed, fixed here).** `ToggleChip.tsx` l.64 and l.69: a disabled chip that is also checked kept the `secondaryContainer` fill and drew its check in the active `onSecondaryContainer` ink, while its label turned to `onSurfaceDisabled`, so it looked half active.
Proof (probe P1, `<ToggleChip label="Tomorrow" checked disabled />`): `{"labelColor":"rgba(27,27,33,0.38)","onSurfaceDisabled":"rgba(27,27,33,0.38)","checkColor":"#111A55","onSecondaryContainer":"#111A55","fill":"#DFE0FF"}`.
Verdict: **real**. Its own probe printed `{"fill":"#DFE0FF","border":"rgba(27,27,33,0.12)","label":"rgba(27,27,33,0.38)","checkColours":["#111A55"],…}`. This breaks 07 §3.8 (l.570): "Disabled content 38 %, disabled container 12 %." `ToggleChip.test.tsx` tested disabled only unchecked and checked no colours there. Latent (no screen uses `ToggleChip` yet). Severity low.
**Fixed here:** a checked chip that is disabled takes `surfaceDisabled` (12 %) as its fill and draws its check in `onSurfaceDisabled` (38 %), like its label. Test: `ToggleChip.test.tsx`, "greys a checked chip that is disabled: the check and the label at 38 %, the fill at 12 %".

**F81-4 (low, confirmed, left to B05b part 5).** `RouteCard.tsx` l.118 and others: #81 copied the same values in several places. The 12 % ripple is a literal `0.12` in `RouteCard` and `ToggleChip` and a local `RIPPLE` in `AppButton`; the hidden-node props are a local `hidden` object in `RouteCard` (and `IconTile`); `NO_CAP` is a local constant in `AppTextField` and `AttestationItem`. On `main`, `state.ts` (#85) exports `RIPPLE` and `hiddenFromAccessibility`, and its header admits the copies as "a follow-up, B05b pass 2".
Verdict: **real**, a reuse issue with no bug (the copies have the same values). `Card.tsx` and `ListRow.tsx` already import from `./state`.
**Why not fixed here:** this lane first moved the copies to `state.ts` (commit `dfc01c6`, with the `src/ui` suites green: 20 suites, 235 tests). The realign pull request, open at the same time, carries the same move to a planned step, B05b part 5, in a wider form (also `Avatar.tsx`, and the hidden-node props behind a flag in `AppIcon.tsx` and `CountBadge.tsx`; `evidence/steps/b05b/display-lists.md`, finding 5). A half move here would leave that line half done, so commit `5cbec8e` restores the six files as they are on `main` and leaves the whole move to B05b part 5. The one value that line does not name is `NO_CAP` (`AppTextField.tsx` l.18, `AttestationItem.tsx` l.12): B05b part 5 should move it to `state.ts` too. The realign line is not on `main` yet, so it is not edited from this lane; round 1 of this lane gave `NO_CAP` its own carried line on the B05 card, `BUILD-STEPS.md` l.242 (R1-6 below).

**F81-5 (low, confirmed, simplified here).** `NoteField.tsx` l.23 ran `text.slice(0, NOTE_MAX)` on text that `AppTextField` had already cut to `maxLength` (`AppTextField.tsx` l.61, with `maxLength={NOTE_MAX}`). The second slice never changed anything.
Verdict: **real**. `AppTextField` calls the `onChangeText` it is given only there; `NoteFieldProps` omits `maxLength`, so no caller can change it. The refutation pass's probe, run on `''`, `'a'`, 199, 200, 201 and 5,000 characters and 150 emoji: `{ calls: 7, secondSliceChangedSomething: 0 }`.
**Fixed here:** `NoteField` passes the text on as it is. No behaviour change, so no red test: the `NoteField` suite passes unchanged.

**Fixed since the merge:** nothing.

**Refuted candidates (the reviewer's):**

- `withAlpha` handles only `#RRGGBB`: every ink it is given for a ripple resolves in `tokens.json` to a 6-digit hex or a reference to one; the rgba tokens are never passed to it.
- `AppIconButton`'s `icons[icon].mdi ?? ''` gives an empty glyph: already refuted in the step record (only the console's Lucide-only `badge.*` names have no MDI glyph), still true.

**Also seen:** `git status` in `C:/dev/cousj` showed `pnpm-lock.yaml` changed (295 lines added, 276 removed) during the review. The reviewer ran no install; another lane may have. It is not part of this pull request.

### #90, B11a (the member, block and place tables), merge `b0eb142249d4b6f1d381acfd34207c0c1f20e1c4`

**Why:** the audit of Fri 13 Nov 2026 (step table l.46): B11a's `/security-review` was "briefed" into round 2, not run as the command (`evidence/steps/b11a/record.md` l.127).
**Kind:** a full retro security review of every change in the B11a migration, `supabase/seed.sql`, `security/rls-matrix.yaml` and `security/rpc-matrix.yaml`, each candidate checked against `origin/main` at `357c260` (the B11a migration is identical there). The reviewer briefly switched `C:/dev/cousj` to a detached `origin/main` checkout to read it, then switched back to `main`, clean.

**Summary.** Authorization and RLS hold: each of the six tables has RLS and one select policy for `authenticated` only; no client write grant; `anon` gets nothing; `profiles.home_campus_id` stays outside the profiles column grant; `consents` is append-only; the three new SECURITY DEFINER helpers use `set search_path = ''` and schema-qualified names, `block_set` and `is_blocked_between` are revoked from everyone, `rls_block_set` runs only for the caller's own `auth.uid()`. No secret, token, dynamic SQL, workflow or dependency. One low, latent finding is still on `main`.

**F90-1 (low, confirmed, carried to B45 with the design fix).** The B11a migration l.113, `grant select on public.legal_documents to authenticated`, is a grant on the whole table, so every member can read `created_by`, the profile id of the admin who wrote the text. 08 §20.10 (l.1526) and 03 (export-my-data) say a member never gets a staff member's name or id, "that would expose moderators to retaliation". 02 §6.1.8 ("select on all columns") and `docs/data-inventory.yaml` (`legal_documents.created_by`, `visible_to: [members (published rows), admins]`) allow it, so the design sections disagree. Once `admin_publish_legal_document` sets `created_by`, a member who shares a ride with that admin can match the id.
Proof (read-only on `origin/main`): `grep -n 'grant select on public.legal_documents'` on the migration prints `113:grant select on public.legal_documents to authenticated;` (no column list); B09 l.36 grants `profiles.id` to `authenticated` and l.140's `profiles_select` lets a co-rider's id be read; the inventory l.1042–1047 holds the `created_by` row; `08-security-privacy.md:1526` holds the rule; `git grep -n legal_documents -- supabase/migrations supabase/functions supabase/seed.sql` finds only the B11a migration, so nothing writes a row yet.
Verdict: **real**, latent. The migration's l.104 is `created_by uuid references public.profiles (id) on delete set null`; the only filter is the row policy (l.111–112, published rows); no later revoke or column grant; the pgTAP and RLS tests check columns, the foreign key, the policy and visible rows, never column privileges. Everywhere else the design hides staff ids from members (02 l.1261 `moderation_actions` without `reason` or `moderator_id`; l.1517 `fuel_prices` and its kin without `decided_by` and `reason`; l.2108 `reports`; l.1865 `user_roles`), so 02 §6.1.8 and the inventory row are the odd ones out, and a lower text that conflicts with the wider rule does not refute the finding. Severity low.
**Why carried:** the fix is a forward migration (a column grant without `created_by`), a matrix and inventory change, pgTAP, and a design change to 02 §6.1.8 that the student approves: bigger than this lane, in the database lane, and due before the step that first writes the column, B45 (`admin_publish_legal_document`). Carried line: `BUILD-STEPS.md` l.617.
**The design fix, proposed for the student** (CLAUDE.md: when two sources disagree, tell the student and propose the fix): 02 §6.1.8 reads "`select` on every column except `created_by`" (as 02 l.1517 does for `fuel_prices`); `docs/data-inventory.yaml`, `legal_documents.created_by`: `visible_to: [admins]`; `security/rls-matrix.yaml`: the `legal_documents` columns for `authenticated` without `created_by`.

**Fixed since the merge:** nothing.

**Refuted candidates:**

- A member calling `private.rls_block_set()` to learn who blocked them: no API path reaches it. `supabase/config.toml` exposes only `public`, `graphql_public` and `svc`, the request search_path is `public, extensions`, and pg_graphql reflects a schema only when it is on `current_schemas(false)` and has USAGE (upstream `sql/load_sql_context.sql`); the function uses only the caller's own `auth.uid()`.
- `private.block_set(uuid)` or `is_blocked_between(uuid, uuid)` called with any member's id: revoked from `public`, `anon`, `authenticated` and `service_role` (migration l.157–158), and the baseline removes PUBLIC's execute.
- Client INSERT, UPDATE, DELETE or TRUNCATE through Supabase's default privileges, or SELECT for `anon`: `b03a_baseline.sql` l.12–13 revoke all on tables and sequences from `anon`, `authenticated` and `service_role`; B11a grants only `select` to `authenticated`; every policy is `to authenticated`.
- `profiles.home_campus_id` leaking through the profiles grant: profiles uses a column grant (B09 l.36), and no migration grants `home_campus_id`.
- Bypassing `consents`' append-only guard through the `cousj.retention_job` setting: `authenticated` has no DELETE grant, and PostgREST does not expose `set_config`; only the owner or SECURITY DEFINER code could, and the owner can drop the trigger anyway. The TRUNCATE trigger raises.
- Drafts, inactive places, or other members' attestations, consents or blocks exposed: each policy matches 02 §6.1.5, §6.1.7, §6.1.8, §6.2.2 and §6.7.1 and its matrix cells; a blocked member never reads the block row.
- Supply chain or secrets: no dependency, workflow, CI permission, secret or `.env` change; the seed holds public campus names, addresses and OSM outlines (with the ODbL notice), no person or contact data.

### #92, B11c (the inventory check, the ERD and `pnpm db:types`), merge `5baa01de1c75c8a06b209d0920c4facb38c1f745`

**Why:** the audit of Fri 13 Nov 2026 (step table l.48): B11c's round 1 has no recorded checker (`evidence/steps/b11c/record.md`, and l.265 still says "to come").
**Kind:** an independent round-1 review of the PR (the inventory check, the ERD generator, `pnpm db:types` and their CI wiring), each candidate checked against `origin/main` at `357c260`. None of the PR's code files has changed since the merge. Throwaway probes in the scratchpad; the local database stack untouched.

**Summary.** Two low findings, both confirmed; no security impact in the code paths.

**F92-1 (low, confirmed, fixed here).** `tools/security/inventory-check.ts` l.57: the enum shape check used `values.includes(String(row[field]))`, and `String(['R'])` is `'R'`, so `sensitivity: [R]`, `source: [member]` or `legal_basis: [consent]` (or a nested list) got no shape finding, though the check refuses a malformed entry field by field.
Proof (the reviewer's `node shape.ts`, importing `inventoryFindings` from the repository, one valid entry for `public.profiles.id`): `scalar control (sensitivity Q): ["entry 1 (public.profiles.id): sensitivity must be one of R, M, P, L, S, F, X"]`, then `list [R] as sensitivity: []`, `list [member] as source: []`, `list [consent] as legal_basis: []`, `nested [[R]] as sensitivity: []`.
Verdict: **real**, with one part overstated: the P/L/S/F retention rule (l.94–96) treats `['P']` exactly like `'P'` (`sensitivity ['P']` with `retention_job: 'none'` still gives "sensitivity P needs a retention_job (02 §11)"), so it misses nothing; its only flaw is accepting the list form that l.57 let through. The committed inventory uses plain values, so nothing on `main` is affected. Severity low.
**Fixed here:** an enum field must be a string and one of its values. Test: `inventory-check.test.ts`, "refuses a list as %s (%j): a single value only" (four cases).

**F92-2 (low, confirmed, for the student; carried to B22).** `.github/labeler.yml` l.17: B11c put `tools/db/**` on the security-critical paths because its `--check` is a db job gate, but two other inputs of the new db job gates are on no path: `tools/docs/erd.ts` (its `--check` is the next db job step and a `pnpm verify` gate) and `docs/data-inventory.yaml` (what T-INV-01, BR-04.1, checks against; an entry moved from P to R with `retention_job: none` passes the check, which relaxes it, like the licence lists the labeler covers "since an entry there relaxes the licence check"). A pull request that changes only one of them gets no `security-critical` label and no second round.
Proof (the reviewer's `node label.ts`, the labeler's globs tested with `node:path` `matchesGlob`): `docs/data-inventory.yaml false`, `tools/docs/erd.ts false`, `tools/db/types.ts true`, `security/inventory-check.ts true`, `security/rls-matrix.yaml true`.
Verdict: **real**, a consistency gap, not a bug. The refutation pass's own run (37 globs) gave the same; no test catches it (`tools/ci/gate-wiring.test.ts`'s three path lists name neither file). Limits: 09 §3.4's "What counts" list names neither file; a normal inventory change comes with a migration under `supabase/**`, which gets the label; and a stale ERD is a docs problem, though the labeler's stated reason for `tools/db/**` is the gate, which the ERD generator meets too.
**Why not fixed here:** adding paths to the labeler widens what needs a second round, a process choice that 09 §3.4 does not settle and the finding leaves to the student. Carried line: `BUILD-STEPS.md` l.378, item (1) (the B22 card). If the student agrees, the change is two globs in `.github/labeler.yml` and their rows in `tools/ci/gate-wiring.test.ts`.

**Fixed since the merge:** nothing.

**Refuted candidates:**

- The ERD reads `information_schema.columns`, which hides columns the `postgres` role cannot see: on `main` the 20 tables and 163 columns of `docs/generated/erd.md` match the inventory's 163 entries one for one (the inventory list comes from `pg_attribute`, which hides nothing).
- Partitioned tables shown twice: no `partition by` in any migration.
- A 1:1 foreign key made unique only by an index drawn as `o{`: the only unique index, `attestations_user_id_kind_idx`, is partial and not on a lone foreign-key column.
- `db:types` formats with `prettier.resolveConfig`, which ignores `.editorconfig`: `npx prettier --check packages/api-client/src/database.types.ts` prints "All matched files use Prettier code style!", and `.editorconfig` sets only matching values.
- Already refuted in the step record and still true: `retention_job` `none` and `visible_to [system]` are matched as exact strings; a composite unique key marks each column UK; the check accepts no Storage bucket or log-source entries.

## Tests first (pass 1)

Red test commit (the first commit of this branch, `test(...)`), full SHA as built on `15523dd` (no rebase yet): `919d2704471d936bb787d3bf459e708f10008c88`

Red output of that commit (`npx vitest run ci/eslint-config.test.ts doctor.test.ts security/inventory-check.test.ts` in `tools/`, and `npx jest --ci src/ui/AppTextField.test.tsx src/ui/ToggleChip.test.tsx` in `apps/mobile`; trimmed to the failing assertions):

```text
 FAIL  ci/eslint-config.test.ts > rules (3) and (5), the retro review of #35 (B01b) > apps/mobile/src/app/fixture.tsx: refuses const m = import(`@supabase/supabase-js`); (only @cousj/api-client talks to Supabase)
 FAIL  ci/eslint-config.test.ts > rules (3) and (5), the retro review of #35 (B01b) > apps/mobile/src/ui/fixture.tsx: refuses import { PostgrestClient } from '@supabase/postgrest-js'; (only @cousj/api-client talks to Supabase)
 FAIL  ci/eslint-config.test.ts > rules (3) and (5), the retro review of #35 (B01b) > apps/console/src/fixture.tsx: refuses const m = require('@supabase/realtime-js'); (only @cousj/api-client talks to Supabase)
 FAIL  ci/eslint-config.test.ts > rules (3) and (5), the retro review of #35 (B01b) > apps/console/src/fixture.tsx: refuses console output through globalThis.console.log('x');
 FAIL  ci/eslint-config.test.ts > rules (3) and (5), the retro review of #35 (B01b) > apps/mobile/src/app/fixture.tsx: refuses console output through const { log } = console;
   (51 such rows: the 10 Supabase cases and the 7 console cases in each of the 3 files)
AssertionError: expected 0 to be greater than or equal to 1
AssertionError: expected 'Import a console module by a plain st…' to match /@cousj\/api-client/
     ✓ apps/mobile/src/app/fixture.tsx: accepts api-client, a console spy in a test and other uses of the word
     ✓ apps/mobile/src/ui/fixture.tsx: accepts api-client, a console spy in a test and other uses of the word
     ✓ apps/console/src/fixture.tsx: accepts api-client, a console spy in a test and other uses of the word

 FAIL  doctor.test.ts > the doctor: one list of the allow-lists (retro review of #80, B01b) > checks exactly the settings auth-gucs.ts sets, from the same list
AssertionError: expected [ 'app.auth_allowed_providers', …(2) ] to be undefined // Object.is equality
 FAIL  doctor.test.ts > the doctor: one list of the allow-lists (retro review of #80, B01b) > reads them with the query auth-gucs.ts builds
TypeError: settingsQuery is not a function

 FAIL  security/inventory-check.test.ts > inventoryFindings (T-INV-01) > refuses a list as sensitivity (["R"]): a single value only
 FAIL  security/inventory-check.test.ts > inventoryFindings (T-INV-01) > refuses a list as sensitivity ([["R"]]): a single value only
 FAIL  security/inventory-check.test.ts > inventoryFindings (T-INV-01) > refuses a list as source (["member"]): a single value only
 FAIL  security/inventory-check.test.ts > inventoryFindings (T-INV-01) > refuses a list as legal_basis (["consent"]): a single value only
AssertionError: expected [] to deeply equal [ Array(1) ]
- [
-   "entry 1 (public.profiles.id): sensitivity must be one of R, M, P, L, S, F, X",
- ]
+ []

      Tests  58 failed | 228 passed (286)

FAIL src/ui/ToggleChip.test.tsx
  ● ToggleChip (05 §4.6) › greys a checked chip that is disabled: the check and the label at 38 %, the fill at 12 %
    - backgroundColor: "rgba(27,27,33,0.12)";
    + backgroundColor: "#DFE0FF";
FAIL src/ui/AppTextField.test.tsx
  ● AppTextField (07 §5.2) › an error that appears (05 §4.1.3: a live region on Android, an announcement on iOS) › treats an empty error as none: the helper stays, nothing red, nothing announced
    Unable to find an element with text: As written on the registration
Tests:       2 failed, 20 passed, 22 total
```

Of the 58 tool failures, 57 are the new tests, failing for the right reason. The 58th is the existing "runs its eight checks" case of `doctor.test.ts`, which timed out under load from other lanes on this PC; this lane did not touch it, and it passed in the green run.

Fix commit: `da3b008c24fdd0185daac2d4d2013760413f23b1` (`fix(security): close the confirmed retro-review gaps`). Then `dfc01c6e24a003488bbc46764bd863bddc4e5d2f` (the `state.ts` move) and `5cbec8ef20925d520473c3e5c7559ff7b9eb7d06` (that move restored, the `NoteField` simplification kept; see F81-4).

Green output. The tool suites ran on `da3b008` (no tool file changes after it); the rest on `5cbec8e`, the head of the code commits (trimmed to the summary lines):

```text
tools$ npx vitest run ci/eslint-config.test.ts doctor.test.ts security/inventory-check.test.ts keycloak/auth-gucs.test.ts
 Test Files  4 passed (4)
      Tests  294 passed (294)

apps/mobile$ npx jest --ci src/ui
Test Suites: 20 passed, 20 total
Tests:       235 passed, 235 total

$ pnpm lint            (eslint . --max-warnings 0)    exit 0
$ pnpm typecheck       (tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit)    exit 0
$ pnpm format:check    All matched files use Prettier code style!
$ pnpm docs:check      docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check      i18n: OK (46 keys, 60 source files)
$ pnpm env:check       env:check: OK (5 example files, 128 names, no values)
```

(`pnpm format:check` and `pnpm docs:check` ran with this record and the carried lines in the working tree.)

`pnpm verify` is **not** run in this lane (the shared local database; Claude runs it later, one lane at a time). The verified commit and its green `pnpm verify` output are to be filled in then, after the rebase on `main`.

## Fixes made here, in short

| File                                             | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/config/eslint.js`                      | Rule (3): the import pattern `@supabase/*` (and no separate `supabase-js` path entry, which would report each import twice); `import()` and `require()` of any `@supabase/` name, a template literal too. Rule (5): console through `globalThis`, `window`, `self` or `global`, and console taken into a name or destructured. A console spy in a test (`jest.spyOn(console, 'warn')`) stays allowed. Round 1: rule (4) refuses a template-literal `import()` or `require()` of the server-only code; rule (5) refuses console destructured out of a global object, a global object taken into a name and a template key. |
| `tools/keycloak/auth-gucs.ts`, `tools/doctor.ts` | `AUTH_GUC_NAMES` and `settingsQuery()` in `auth-gucs.ts`; the doctor uses both. Round 1: `localAllowLists` is exported with an injectable `exec`, so a test reads the query it sends; the alias is gone                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `apps/mobile/src/ui/AppTextField.tsx`            | `error=""` is no error, nor (round 1) an error of only white space                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `apps/mobile/src/ui/ToggleChip.tsx`              | disabled and checked: fill `surfaceDisabled`, check `onSurfaceDisabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `apps/mobile/src/ui/NoteField.tsx`               | no second slice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `tools/security/inventory-check.ts`              | an enum field must be a string                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `docs/design/BUILD-STEPS.md`                     | carried lines: B05 l.242 (F81-4's `NO_CAP`, round 1), B22 l.377 (F37-1), l.378 (F92-2, F80-2's container name), B41 l.589 (F80-1), B45 l.617 (F90-1), B47 l.629 (F80-4)                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Round 1, /code-review high and the independent review

Pass 2, round 1, on this lane's own diff (`origin/main...620557d`), Mon 16 Nov 2026: `/code-review high` and a second review by an independent Claude reviewer, then a refutation pass (another Claude subagent) on every finding. Each finding below was confirmed by that pass with a command or a probe; none of them edited the repository. Three of the confirmed findings were reported by both reviews and one report held two findings, so 9 reports make 7 findings. All 7 are fixed here or carried: the code ones test-first, the doc ones with no test (a doc fix has nothing a test can show).

Red test commit: `be030a0bb714b1e9c3a8a5d4cd96e785dbdd0703` (`test(security): round 1 findings of the retro-review lane`). Fix commit: `da6233dc2e88a2926ab86de177ba67d47a34f5cc` (`fix(security): close the round 1 gaps of the retro-review lane`). The doc fixes (R1-1, R1-2, R1-6) are in the record commit that follows them.

**R1-1 (medium as reported, confirmed, fixed here; doc only, no test).** The Totals line said "13 findings sent to the refutation pass: 11 confirmed, 2 refuted" and "Of the 11 confirmed", and the proposed decisions-log row said "11 findings confirmed". Reported by both reviews (one as medium, one as low).
Proof: `grep -cE '^\*\*F[0-9]+-[0-9]+ '` on this record gives 15 finding headings, 13 marked confirmed and 2 refuted (F80-3, F81-1); the Totals table has 13 rows; the per-PR summaries add up to 2 + 1 + 4 + 5 + 1 + 2 = 15.
Fix: the Totals line now says 15 sent, 13 confirmed, 2 refuted, and "Of the 13 confirmed"; the proposed decisions-log row says 13. "All low" stays true: the one medium, F81-1, was refuted.

**R1-2 (low, confirmed, fixed here; doc only, no test).** The record had durations in its text, which this lane's rule forbids: in the #80 "Kind" line, in the note under the red output, and in one line of the pasted green output.
Proof: `grep -nE '[0-9]+(,[0-9]+)? ?(ms|s)\b'` on the record listed those three lines.
Fix: the two prose lines now say only that the test timed out under load and passed alone; the pasted green output is trimmed to its summary lines (the paste is real output, so it is trimmed, not edited). The same grep now prints nothing.

**R1-3 (low, confirmed, fixed here, test-first).** `packages/config/eslint.js` l.174: rule (5) still let console through in both apps when it was destructured out of a global object (`const { console } = globalThis`, `const { console: out } = globalThis`), when the global object itself was taken into a name (`const g = globalThis; g.console.log(…)`), or when the key was a template literal (``globalThis[`console`]``). These are the twins of the forms the retro-review fix refuses. Reported by both reviews.
Proof (the refutation pass, ESLint `lintText` on the branch config with `disableTypeChecked`, as the test file does): `PASSES LINT` for each of those forms in `apps/mobile/src/features/probe.tsx`, `apps/mobile/src/ui/probe.tsx` and `apps/console/src/probe.tsx`, while `globalThis.console.log('x')` gave `no-restricted-syntax` and `console.log('x')` gave `no-console`.
Fix: rule (5) also refuses a `console` key destructured out of `globalThis`, `window`, `self` or `global` (in a declaration or an assignment, also under `as`, `satisfies` or `!`), any of those global objects taken into a name, and a template key `` `console` `` on them. A global object passed as an argument (`installWebCrypto(globalThis)`) stays allowed, like a console spy, and a test shows it. Limit: a global object handed to a function can still reach console inside it; the lint cannot follow values across calls. Round 2 found that the `as`, `satisfies` or `!` part held only in part, and named more forms (R2-1, R2-2).
Tests: `tools/ci/eslint-config.test.ts`, "rules (4) and (5), round 1 of the retro lane (B01b)": "refuses console output through %s" (8 forms in 3 files) and "accepts other reads of a global object" (3 files).

**R1-4 (low, confirmed, fixed here, test-first).** `packages/config/eslint.js` l.180: rule (4) (B13b, #97) let a template-literal `import()` or `require()` of the server-only code through in both apps. The first version of this record proved it and left it in "Notes for the reviewer" with no owner: no carried line, no row in the Totals table. Reported by both reviews.
Proof (the refutation pass): `npx eslint --stdin --stdin-filename src/lib/env.ts` in `apps/mobile`, on ``export const p = import(`@cousj/push`);`` and `export const q = import('@cousj/push');`, reported only line 2, with "No server-only code in an app … (design 09 §2.6 rule (4))"; the same in `apps/console` as `src/config.ts`.
Fix: two template selectors with `SERVER_ONLY_SOURCE`, for `import()` and `require()`, matching the path in any part of the template (so `` `${root}/packages/push/…` `` is refused too).
Tests: the same block, "refuses %s (no server-only code in an app)" (5 forms in 4 files, the app's config file included).

**R1-5 (low, confirmed, fixed here, test-first).** `tools/doctor.test.ts` l.74: the tests added for F80-2 compared only the exported constants (`AUTH_ALLOW_LISTS` is `AUTH_GUC_NAMES`, `ALLOW_LIST_QUERY` is `settingsQuery(...)`); no test read the query the doctor sends to psql. `const query = ALLOW_LIST_QUERY;` in `doctor.ts` was an alias with no use.
Proof (the refutation pass, scratch copies only): with `doctor.ts` sending the old inline query over two names, `-t "one list of the allow-lists"` gave "Tests 2 passed | 5 skipped (7)".
Fix: `localAllowLists` is exported and takes an `exec` (by default `execFileSync` with the same options); the alias is gone. The new test gives it an `exec` that records the call and checks that the last argument is `settingsQuery(AUTH_GUC_NAMES, "'|'")`.
Tests: `tools/doctor.test.ts`, "the doctor: the query it sends (round 1 of the retro lane, B01b)" (2 cases).
Planted-drift proof, after the fix (the old inline query over two names put back in the working tree, the suite run, then `git checkout -- tools/doctor.ts`; `git status --short` clean after; trimmed):

```text
     × runs psql in the local database container with the query auth-gucs.ts builds
 FAIL  doctor.test.ts > the doctor: the query it sends (round 1 of the retro lane, B01b) > runs psql in the local database container with the query auth-gucs.ts builds
Expected: "select coalesce(current_setting('app.auth_allowed_providers', true), '') || '|' || coalesce(current_setting('app.auth_allowed_tids', true), '') || '|' || coalesce(current_setting('app.auth_allowed_email_domains', true), '');"
Received: "select coalesce(current_setting('app.auth_allowed_providers', true), '') || '|' || coalesce(current_setting('app.auth_allowed_tids', true), '');"
      Tests  1 failed | 8 passed (9)
```

**R1-6 (low, confirmed, carried; doc only, no test).** F81-4's `NO_CAP` move was "proposed here for that step's card" but written in no card, and the proposed decisions-log row said "with NO_CAP". If this record's note were lost, no step would own it.
Proof (the refutation pass): `git diff origin/main...HEAD -- docs/design/BUILD-STEPS.md` added lines only under B22, B41, B45 and B47; a grep of `docs/` found `NO_CAP` nowhere.
Fix: a carried line on the B05 card, `docs/design/BUILD-STEPS.md` l.242, for B05b part 5: `NO_CAP` moves to `src/ui/state.ts` with the ripple and the hidden-node props. The F81-4 text and its Totals row point to it. The new line moves the later lines of `BUILD-STEPS.md` down by one; this record's references to them are updated.

**R1-7 (low, confirmed, fixed here, test-first).** `apps/mobile/src/ui/AppTextField.tsx` l.51: F81-2's fix compared with `''` only, so an error of only white space (`' '`, `'\n'`) still hid the helper, showed the error icon with a blank message, set a blank `accessibilityHint` and, on iOS, announced the blank string.
Proof (the refutation pass, a Jest probe outside the repository with the worktree's jest-expo preset): `PROBE {"error":" ","helperShown":false,"errorIconShown":true,"hint":" ","announced":[[" ",{"queue":true}]]}`, and the same for `"\n"`, while `""` gave `helperShown: true` and nothing announced. Latent: no caller passes `error=` today.
Fix: `given?.trim() === '' ? undefined : given`, as `tools/security/inventory-check.ts` reads text.
Test: `AppTextField.test.tsx`, "treats an error of only white space (%j) as none, like an empty one" (`' '`, `'\n'`, `' \t '`).

Red output of `be030a0` (`npx vitest run ci/eslint-config.test.ts doctor.test.ts` in `tools/`, and `npx jest --ci src/ui/AppTextField.test.tsx` in `apps/mobile`; trimmed to the failing assertions):

```text
 FAIL  ci/eslint-config.test.ts > rules (4) and (5), round 1 of the retro lane (B01b) > apps/console/src/fixture.tsx: refuses console output through const { console } = globalThis;
 FAIL  ci/eslint-config.test.ts > rules (4) and (5), round 1 of the retro lane (B01b) > apps/console/src/fixture.tsx: refuses console output through const g = globalThis;
 FAIL  ci/eslint-config.test.ts > rules (4) and (5), round 1 of the retro lane (B01b) > apps/console/src/fixture.tsx: refuses console output through globalThis[`console`].log('x');
   (24 such rows: the 8 console forms in each of the 3 files)
AssertionError: expected 0 to be greater than or equal to 1
 FAIL  ci/eslint-config.test.ts > rules (4) and (5), round 1 of the retro lane (B01b) > apps/console/src/fixture.tsx: refuses const push = import(`@cousj/push`); (no server-only code in an app)
 FAIL  ci/eslint-config.test.ts > rules (4) and (5), round 1 of the retro lane (B01b) > apps/console/src/fixture.tsx: refuses const push = import(`@cousj/push/${name}`); (no server-only code in an app)
   (20 such rows: the 5 forms in each of the 4 files)
AssertionError: expected 0 to be greater than or equal to 1
AssertionError: expected 'Import a console module by a plain st…' to match /server-only/
     ✓ apps/mobile/src/app/fixture.tsx: accepts other reads of a global object
     ✓ apps/mobile/src/ui/fixture.tsx: accepts other reads of a global object
     ✓ apps/console/src/fixture.tsx: accepts other reads of a global object
 FAIL  doctor.test.ts > the doctor: the query it sends (round 1 of the retro lane, B01b) > runs psql in the local database container with the query auth-gucs.ts builds
 FAIL  doctor.test.ts > the doctor: the query it sends (round 1 of the retro lane, B01b) > gives undefined when the database does not answer
TypeError: localAllowLists is not a function
 Test Files  2 failed (2)
      Tests  46 failed | 270 passed (316)

  ● AppTextField (07 §5.2) › an error that appears (05 §4.1.3: a live region on Android, an announcement on iOS) › treats an error of only white space (" ") as none, like an empty one
    Unable to find an element with text: As written on the registration
  ● AppTextField (07 §5.2) › an error that appears (05 §4.1.3: a live region on Android, an announcement on iOS) › treats an error of only white space ("\n") as none, like an empty one
    Unable to find an element with text: As written on the registration
  ● AppTextField (07 §5.2) › an error that appears (05 §4.1.3: a live region on Android, an announcement on iOS) › treats an error of only white space (" \t ") as none, like an empty one
    Unable to find an element with text: As written on the registration
Tests:       3 failed, 15 passed, 18 total
```

All 46 tool failures and the 3 Jest failures are the new tests, failing for the right reason: the forms pass the lint (in the console, a template with an expression gets only the console's own `BUILT_PATH` message, not rule (4)'s), `localAllowLists` is not exported, and the helper is hidden. The other reads of a global object pass before and after.

Green output (the tool suites and `src/ui` on `da6233d`; the checks with this record and the carried line in the working tree; trimmed to the summary lines):

```text
tools$ npx vitest run ci/eslint-config.test.ts doctor.test.ts security/inventory-check.test.ts keycloak/auth-gucs.test.ts
 Test Files  4 passed (4)
      Tests  343 passed (343)

apps/mobile$ npx jest --ci src/ui
Test Suites: 20 passed, 20 total
Tests:       238 passed, 238 total

$ pnpm lint            (eslint . --max-warnings 0)    exit 0
$ pnpm typecheck       (tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit)    exit 0
$ pnpm format:check    All matched files use Prettier code style!
$ pnpm docs:check      docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check      i18n: OK (46 keys, 60 source files)
$ pnpm env:check       env:check: OK (5 example files, 128 names, no values)
```

**Refuted candidates (the refutation pass):**

- F90-1's carried fix comes too late, since B23 seeds `legal_documents` v1 first: not real. The v1 rows are in the Reference layer, `supabase/seed.sql` (02 §14.1), which holds no person, and `created_by` references `profiles`, which has no row when `seed.sql` runs, so `created_by` is null there; the only writer of a non-null value is B45's `admin_publish_legal_document`, which the carried line already comes before.
- Two carried items sit on the B22 gate card, where no step builds them: not real. Only the `expo-*` line names the `deps/g-f` pass; the line with the labeler and the container name says "for the student before G-F", and a `fix/b22-…` pull request with `Step: B22` and its own record is a valid place for them (09 §2.4); a carried line puts the work in that step's scope, so it is no drive-by refactor.
- The exported `settingsQuery(names, separator)` puts any string into SQL: not a new flaw. `readQuery` on `main` already built the same SQL from `Object.keys(gucs)`, and a wider object passes as `AuthGucs` with no cast (the pass's probe gave the same injected string before and after); only constants reach it, in a local-only dev tool.
- The B41 carried line takes one side of a design disagreement on `wallet.step_up_max_age`: not real. 08 §5.9 names `admin_grant_role` and `admin_revoke_role` and calls this "the only step-up check, for the app and the console", and 03 l.1192 and l.1198 agree; 03's "used by" column gives examples (it already lists deletion, a Core flow). At most that column could also list role changes.

## Round 2, independent review and /security-review

Pass 2, round 2, on the fixed diff (`origin/main...590e88f`), Mon 16 Nov 2026: a second review by an independent Claude reviewer and `/security-review`, then a refutation pass (another Claude subagent) on every finding. Each finding below was confirmed by that pass with a probe; none of them edited the repository. 3 findings, all low, all confirmed, none refuted. The two code ones are fixed here test-first; the doc one has no test (a doc fix has nothing a test can show). This is the last round: S0-163 allows at most two.

Red test commit: `d86e17f` (`test(security): round 2 findings of the retro-review lane`). Fix commit: `ee9b4df` (`fix(security): close the round 2 gaps of the retro-review lane`). The doc fix (R2-3) is in the record commit that follows them.

**R2-1 (low, confirmed, fixed here, test-first).** `packages/config/eslint.js` l.180: round 1 looked through `as`, `satisfies` and `!` only in its new alias and destructuring selectors, and only one of them. The direct member selector and the two console alias selectors still needed a bare name. So a TypeScript cast or check on a global object, or on console itself, let console output through in both apps: `(globalThis satisfies object).console.log(…)`, `(window as Window).console.log(…)`, `const c = console satisfies Console`, `(console satisfies Console).log(…)`, and a double cast, `const g = globalThis as unknown as { console: Console }`. R1-3 said rule (5) covers these forms "also under `as`, `satisfies` or `!`"; that held in part only.
Proof (the reviewer and the refutation pass, ESLint `lintText` on the branch config with `disableTypeChecked`, as the test file does): these forms gave no `no-restricted-syntax` and no `no-console` in `apps/mobile/src/app`, `apps/mobile/src/ui` and `apps/console/src`, while `globalThis.console.log('x')`, `const c = console; c.log('x')` and the single cast `const g = globalThis as { console: Console }` were refused. Under the full type-aware config, other rules catch `as any`, `!` and `as Console`, but the `satisfies` forms and the double cast still gave zero lint messages, and `tsc --strict` accepts them.
Fix: every rule (5) selector now looks through up to three TypeScript wrappers in a row (`as`, `satisfies`, `!`, `<T>x`; each keeps the wrapped value in `.expression`): the member selector, the template key, console taken into a name, console destructured out of a global object, and a global object taken into a name. A member of a wrapped console (`(console satisfies Console).log`) is refused too, since `no-console` sees only a bare one. Limit, stated in the comment above `TS_DEPTH`: four or more wrappers in a row are not followed. A local probe after the fix (scratchpad only) gave `REFUSED` for three wrappers and `PASSES` for four, in both apps.
Tests: `tools/ci/eslint-config.test.ts`, "rule (5), round 2 of the retro lane (B01b)": "refuses console output through %s" (the cast forms among its 22 forms, in 3 files) and "accepts other casts and defaults of a global object" (3 files).

**R2-2 (low, confirmed, fixed here, test-first).** `packages/config/eslint.js` l.197: the global alias rule refused only a declaration or an assignment. Three other simple forms reached console through a global object, and the record did not name them as limits: a default parameter (`function f(g = globalThis) { g.console.log(…) }`, `function f(c = console) { c.log(…) }`), a global object reached through another one (`globalThis.window.console.log(…)`, `window.self.console.log(…)`), and a global object destructured out of another one (`const { window: w } = globalThis; w.console.log(…)`).
Proof (the reviewer and the refutation pass, the same probe): each of these, and `const { console: c } = globalThis.window`, gave no `no-restricted-syntax`, no `no-console` and no fatal error in the three files, while the control `const c = console; c.log('x')` was refused. A grep of `evidence/steps/b01b/` and `eslint.js` found no note of these forms.
Fix: a default value (`AssignmentPattern`) is checked like a declaration: console, console destructured out of a global object, or a global object as the default is refused. A global object is also one reached through up to two others (`globalThis.window.self`), by name or by string key. A key named after a global object, destructured out of a global object, is refused with the global alias message. Limit, stated in the comment above `GLOBAL_DEPTH`: a chain of four or more global objects is not followed (the probe gave `REFUSED` for `globalThis.window.self.console` and `PASSES` with a fourth). R1-3's limit stays: a global object handed to a function can still reach console inside it.
Tests: the same block, its default-parameter and global-chain forms; the accepted list keeps `function f(read = globalThis.fetch, flag = settings.console)` and `const { window: frame } = settings` allowed.

**R2-3 (low, confirmed, fixed here; doc only, no test).** The round 1 intro said "Two of the confirmed findings were reported by both reviews", but the record marks three findings "Reported by both reviews" (R1-1, R1-3, R1-4). The count only works with three: 9 reports, plus 1 because one report held two findings, gives 10, and 10 minus 3 is 7.
Proof: `grep -n "Reported by both reviews" evidence/steps/b01b/retro-reviews.md` gave three lines, under R1-1, R1-3 and R1-4.
Fix: the intro now says "Three of the confirmed findings". R1-3 now points to R2-1 and R2-2 for the part of its claim that held only in part.

Red output of `d86e17f` (`npx vitest run ci/eslint-config.test.ts -t "round 2 of the retro lane"` in `tools/`; trimmed to a few failing rows and the summary):

```text
 FAIL  ci/eslint-config.test.ts > rule (5), round 2 of the retro lane (B01b) > apps/mobile/src/app/fixture.tsx: refuses console output through (globalThis satisfies object).console.log('x');
 FAIL  ci/eslint-config.test.ts > rule (5), round 2 of the retro lane (B01b) > apps/mobile/src/app/fixture.tsx: refuses console output through const c = console satisfies Console;
 FAIL  ci/eslint-config.test.ts > rule (5), round 2 of the retro lane (B01b) > apps/mobile/src/app/fixture.tsx: refuses console output through const g = globalThis as unknown as { console: Console };
 FAIL  ci/eslint-config.test.ts > rule (5), round 2 of the retro lane (B01b) > apps/mobile/src/ui/fixture.tsx: refuses console output through function f(g = globalThis) {
 FAIL  ci/eslint-config.test.ts > rule (5), round 2 of the retro lane (B01b) > apps/console/src/fixture.tsx: refuses console output through globalThis.window.console.log('x');
 FAIL  ci/eslint-config.test.ts > rule (5), round 2 of the retro lane (B01b) > apps/console/src/fixture.tsx: refuses console output through const { window: w } = globalThis;
   (66 such rows: the 22 forms in each of the 3 files)
AssertionError: expected 0 to be greater than or equal to 1
     ✓ apps/mobile/src/app/fixture.tsx: accepts other casts and defaults of a global object
     ✓ apps/mobile/src/ui/fixture.tsx: accepts other casts and defaults of a global object
     ✓ apps/console/src/fixture.tsx: accepts other casts and defaults of a global object
 Test Files  1 failed (1)
      Tests  66 failed | 3 passed | 307 skipped (376)
```

All 66 failures are the new refusal cases, failing for the right reason: each form gives no rule (5) message. The accepted forms pass before and after.

Green output (the tool suites on `ee9b4df`; the checks with this record in the working tree; trimmed to the summary lines):

```text
tools$ npx vitest run ci/eslint-config.test.ts doctor.test.ts security/inventory-check.test.ts keycloak/auth-gucs.test.ts
 Test Files  4 passed (4)
      Tests  412 passed (412)

$ pnpm lint            (eslint . --max-warnings 0)    exit 0
$ pnpm typecheck       (tsc -b && tsc -p apps/mobile/tsconfig.json --noEmit && tsc -p apps/console/tsconfig.json --noEmit)    exit 0
$ pnpm format:check    All matched files use Prettier code style!
$ pnpm docs:check      docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 398 TODO(docs) stubs)
$ pnpm i18n:check      i18n: OK (46 keys, 60 source files)
$ pnpm env:check       env:check: OK (5 example files, 128 names, no values)
```

One earlier run of the same four tool suites, with other lanes running tests on this PC, gave `Tests  1 failed | 411 passed (412)`; its output was not kept, so the failing test is not named here. The next three runs gave `412 passed (412)` each. `pnpm verify` (pass 3) runs them again.

**Refuted candidates (the refutation pass):** none. The pass narrowed R2-1: under the full type-aware config, `(globalThis as any).console.log(token)`, `globalThis!.console…` and `console as Console` are already caught by `no-explicit-any`, the `no-unsafe-*` rules, `no-non-null-assertion` and `no-unnecessary-type-assertion`. The `satisfies` forms and the double cast were not, so the finding stands; the fix covers all of them in rule (5) itself.

## Decisions-log row

Written to `docs/decisions-log.md` on Tue 17 Nov 2026, after the realign pull request (#99) merged, as two rows split
before "Carried:" (one row this long would widen the log's text column, and Prettier would re-pad every row):

```text
| Mon 16 Nov 2026 | B01b        | Decided by Claude (delegated), the retro reviews of #35, #37, #47, #80, #81, #90 and #92 (the audit of Fri 13 Nov 2026, problem 23 and its step table): 13 findings confirmed, all low, 2 refuted. Fixed test-first: rules (3) and (5) of 09 §2.6 widened (every @supabase/ package, template imports, console through a global object or an alias), and in round 1 of the lane's own review rules (4) and (5) again (template imports of the server-only code; console destructured from a global object, a global object taken into a name, a template key), and in round 2 rule (5) once more (TypeScript casts on console or a global object, default values, a global object reached through or destructured out of another one), the doctor's allow-lists taken from auth-gucs.ts, AppTextField's empty error, the disabled checked ToggleChip, the inventory enum shape; NoteField simplified. Carried: the expo-* trust exclusion to the deps/g-f pass (B22), the role RPCs' step-up setting to B41, legal_documents.created_by to B45 with a design fix to 02 §6.1.8 (for the student), the hook's single read to B47, the state.ts copies to B05b part 5 (with NO_CAP), the container-name copies and the labeler question (for the student) to B22. For the student to confirm. | `evidence/steps/b01b/retro-reviews.md` |
```

## Pass 3 (Mon 23 Nov 2026)

The branch was rebased four times, each time `main` moved: on `cc89199` (#99), `60eb16d` (#101), `f46f0ca` (#102)
and `4b169c8` (#103). Three of those rebases needed something beyond the logs:

- **#99:** two `docs/design/BUILD-STEPS.md` blocks. `main`'s lines were kept, this lane's new carried lines were
  added after them, and this lane's older copy of the GPL line was dropped (main had its confirmed form). #99 also
  moved the carried lines, so this record's BUILD-STEPS line numbers were remapped by their text (the dated line at
  the end of this record).
- **#101:** `tools/doctor.test.ts`'s imports. #101's `vi.mock` of `node:child_process` (with its Semgrep-safe
  `import type`) and `run` are kept beside this lane's `ALLOW_LIST_QUERY`, `AUTH_ALLOW_LISTS`, `localAllowLists` and
  the `auth-gucs.ts` names. The three touched test files passed on the result (`Tests 407 passed (407)`), and so did
  `pnpm typecheck` and the lint.
- **#102 and #103:** the three logs only.

Each time, a check compared what the lane adds before and after the rebase, with rows compared whitespace-collapsed:
the same lines in every one of the 17 files.

Pass 4's decisions-log entry is written as two rows. A single row that long would have widened the log's text column,
and Prettier would have re-padded all 221 rows.

The commit SHAs earlier in this record are the ones from before the first rebase. They map one to one, by subject:

| Before    | After     | Subject                                                                  |
| --------- | --------- | ------------------------------------------------------------------------ |
| `590e88f` | `212962d` | docs(docs): round 1 of the retro-review lane in its record               |
| `f3aa6d7` | `1d4c453` | docs(docs): round 2 of the retro-review lane in its record               |
| `f9f0d67` | `09b4d02` | docs(docs): the retro record names its round 2                           |
| `620557d` | `6173cd8` | docs(docs): the retro-review record and its carried lines                |
| `da3b008` | `ece572f` | fix(security): close the confirmed retro-review gaps                     |
| `da6233d` | `af63b14` | fix(security): close the round 1 gaps of the retro-review lane           |
| `ee9b4df` | `ba66f8e` | fix(security): close the round 2 gaps of the retro-review lane           |
| `5cbec8e` | `6e05b48` | refactor(mobile): leave the shared state values to B05b part 5           |
| `dfc01c6` | `d5b12b2` | refactor(mobile): take the shared state values from src/ui/state.ts      |
| `be030a0` | `d6f7fcd` | test(security): round 1 findings of the retro-review lane                |
| `d86e17f` | `dea9703` | test(security): round 2 findings of the retro-review lane                |
| `919d270` | `d917adc` | test(security): the confirmed findings of the retro reviews              |
| (new)     | `ba2484d` | docs(docs): the retro record's BUILD-STEPS lines after the rebase on #99 |
| (new)     | `ff635bc` | docs(docs): pass 4 of the retro-review lane                              |

After the rebase, the red test commits are `d917adc`, `d6f7fcd` and `dea9703`. The verified commit is
`ff635bc0c278b682dd09f822a7089edfcfd0a077`; the last code commit is `ba66f8e`, round 2's fix.

Green output of `pnpm verify` on that commit, with `PR_TITLE` set, on a fresh stack with nothing else on it (trimmed to
the gate lines, the summary lines and the Realtime readiness lines):

```text
pr-title: OK (fix(security): B01b retro reviews of seven merged PRs)
semgrep: OK (6 findings, none blocking)
osv: OK (no known vulnerability in pnpm-lock.yaml)
Tests  7 passed (7)
Tests  465 passed (465)
Tests  5 passed (5)
Tests  11 passed (11)
Tests  71 passed (71)
Tests:       336 passed, 336 total
Tests  1220 passed (1220)
Result: PASS
realtime ready: a warm start (realtime_replication_connection up before the join); a slot active after 194 ms (1 polls), the round trip done after 292 ms
realtime ready: the replication connection down before the join (realtime_connect up, no realtime_replication_connection); a slot active after 14256 ms (35 polls), the round trip done after 14292 ms
Tests  24 passed (24)
Result: FAIL
canary: OK (the run failed on supabase/tests/rls/private.canary.test.sql alone; private.canary dropped)
Tests  69 passed (69)
verify-exit=0
```

The second `Result: FAIL` is the canary run, which must fail; `canary: OK` follows it. Two earlier runs on
`ff635bc` were not green, and neither failed on this lane's files:

- Docker Desktop was not running, after a restart of the PC.
- This worktree had no osv-scanner install. The local osv check (#103) needs `node tools/ci/fetch-tool.ts
osv-scanner` once per worktree; it was installed, checksum verified.

`pnpm security:all` does not exist until B50.

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1, on this diff: `/code-review high` and the independent Claude review, Mon 16 Nov 2026; 7 findings confirmed (from 9 reports), 4 refuted; all 7 fixed or carried, the code ones test-first (red `be030a0`, fix `da6233d`; "Round 1, /code-review high and the independent review" above)
- [x] Pass 2 review, round 2 on the fixed diff: required, since the diff is security-critical (a `security-critical` path of `.github/labeler.yml`) and round 1 led to fixes in code that is not a test, a comment or a doc (`packages/config/eslint.js`, `tools/doctor.ts`, `AppTextField.tsx`); done Mon 16 Nov 2026 with `/security-review`: 3 findings confirmed, none refuted; all 3 fixed, the code ones test-first (red `d86e17f`, fix `ee9b4df`; "Round 2, independent review and /security-review" above). The last round (S0-163: at most two)
- [x] Pass 2 `/security-review` with the independent cross-check: in round 2, its findings checked by the refutation pass (R2-1 to R2-3 above)
- [x] Pass 3 verify: rebased on `main` (`4b169c8`), `pnpm verify` with `PR_TITLE` set, green on `ff635bc` ("Pass 3", above)
- [x] Pass 4 document and evidence: this record, the carried lines, the decisions-log row (above), `CHANGELOG.md` and `docs/AI-USAGE.md`, Tue 17 Nov 2026, after #99 merged; `docs/steps-status.yaml` is unchanged (no step changes status)
- Review record: the retro reviews above are the review of the seven merged pull requests, not of this diff; this diff's own round 1, round 2 and `/security-review` are recorded above.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 N/A: no issue; this lane is named by its record, as the realign lane (#99) was
- [x] A2 Only files this step needs: the fixes of confirmed findings, their tests, the carried lines and this record; the `state.ts` move was taken out again (F81-4)
- [x] A3 No new dependency
- [x] A4 Design followed; the one design disagreement (F90-1) is told to the student with the proposed fix, not changed here

### B. Tests

- [x] B1 Unit tests (Vitest, Jest + RNTL): red then green, above
- [x] B2 N/A: no table, policy, grant, RPC, trigger or job changed
- [x] B3 N/A: no RPC path
- [x] B4 N/A: no user-visible flow changed (no screen uses `AppTextField` or `ToggleChip` yet)
- [x] B5 Negative tests: the refused imports and console forms, and the accepted ones (`@cousj/api-client`, a console spy, `settings.console`, and from round 1 a global object passed as an argument or read for another key, and from round 2 a cast global object read for another key and a default that is not a global object); a list in each enum field; an error of only white space
- [x] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit `ff635bc` ("Pass 3", above)
- [x] C2 N/A: no E2E lane needed (no flow changed)
- [x] C3 No test deleted, skipped or weakened; the existing tests pass unchanged

### D. Compatibility (tier: T-min)

- [x] D1 N/A: no screen changed (the two primitives are not on a screen yet)
- [x] D2 N/A: no Maestro flow
- [x] D3 N/A: T-min
- [x] D4 N/A: no flow
- [x] D5 N/A: no backend change

### E. Accessibility

- [x] X1 Role and name unchanged; the new tests query by role and name (`checkbox`, the field's label)
- [x] X2 The disabled checked chip now follows 07 §3.8 (content 38 %, container 12 %); no information by colour only (its `accessibilityState` says checked and disabled)
- [x] X3 N/A: no screen
- [x] X4 N/A: no console page changed

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist until B50
- [x] F2 08 §23.1: tests first (red and green above); no table, function, client write, dependency, secret or real person; the lint now refuses more ways to log
- [x] F3 N/A: no 08 §23 row of its own
- [x] F4 Security-critical: the second round and `/security-review` with the cross-check, in "Round 2, independent review and /security-review" above

### G. Docs

- [x] G1 Docs per 09 §3.6: the carried lines in `BUILD-STEPS.md`; no generated doc changes
- [x] G2 `CHANGELOG.md` updated; no `rcm.yaml` row and no `docs/steps.md` change (no step changes status)
- [x] G3 No new visible string

### H. Evidence

- [x] H1 N/A: no UI flow (no clip)
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no screen changed.

## Notes for the reviewer

- Security-critical paths of this diff (`.github/labeler.yml`, checked with minimatch): `tools/ci/eslint-config.test.ts` (`tools/ci/**`), `tools/keycloak/auth-gucs.ts` (`tools/keycloak/**`), `tools/security/inventory-check.ts` and `tools/security/inventory-check.test.ts` (`tools/security/**`). The others (`packages/config/eslint.js`, `tools/doctor.ts` and its test, `apps/mobile/src/ui/*`, `docs/design/BUILD-STEPS.md`, this record) match no path. `packages/config/eslint.js` holds security lint rules but is still on no path, as the cross-check of Thu 12 Nov 2026 proposed to the student.
- Found while fixing F35-1, outside the seven pull requests (B13b's rule (4), #97): a template-literal import of the server-only package passed the lint in both apps, as the Supabase one did. The first version of this record left it as a note with no owner; round 1 of this lane's review confirmed that, and it is now fixed here test-first (R1-4).
- F80-1's carried Done-when (a pgTAP case with the setting at 5 minutes refusing a session signed in 6 minutes ago) and F90-1's (a `has_column_privilege` case) are Claude's proposals, to be confirmed by the student with the carried lines.

_Mon 16 Nov 2026, after the rebase on `cc89199` (#99):_ the `docs/design/BUILD-STEPS.md` line numbers in this record are the new ones; #99 added lines above each carried line (240 → 242, 270 → 272, 373 → 377, 374 → 378, 583 → 589, 610 → 617, 622 → 629).
