# 13 · Agent skill packs: what CoUSJ uses (Fri 16 Oct 2026)

The student listed 12 agent skill packs and 6 reference pages and asked which ones CoUSJ can and needs to use. Every pack was read file by file, read-only (`gh api`, WebFetch; nothing installed, nothing run). Eight readers and one checker re-verified each fact that a verdict depends on (workflow `wf_8c177be8-245`; full results in its `journal.jsonl`). Repository facts were read on 2026-10-16.

The project facts used to judge the packs: Expo SDK 57, React Native 0.86.3, React Native Paper, MapLibre, gorhom bottom sheet; self-hosted Supabase; Windows PC with no Mac (Android uses local Gradle, iOS uses Codemagic, with EAS as a backup); no paid Apple account; no over-the-air updates; rides are a physical service, so no in-app purchases; ASVS 5.0.0 and MASVS 2.1.0 (08 §1.1). The skills already installed are supabase, supabase-postgres-best-practices, apple-design and ui-ux-pro-max.

## Verdicts

| Pack | Who / licence / activity | Verdict | What we take, and when |
|---|---|---|---|
| Expo Skills (expo/skills) | Official Expo, MIT, ~2.9k stars, commits daily | **Use: 2 skills, vendored** | `expo-router` at B04 (scaffold) and B25 (shell, large titles, formSheets); `expo-animation` at B05 (primitives), B27 (map sheet), B38a (car marker). Copy only these 2 folders at a pinned commit into `C:/dev/cousj/.claude/skills/`, in a reviewed PR. **Never install the whole plugin**: it brings 24 skills, 2 hooks, a remote MCP server (mcp.expo.dev) and an opt-in PostHog telemetry script, and its other skills fight our decisions (`expo-ui` says not to use gorhom; `expo-native-ui` says "always Expo Go first", expo-symbols, no AsyncStorage) |
| Callstack Agent Skills | Callstack, MIT, ~1.7k stars | **Use: 1 skill, from upstream** | `react-native-testing` (RNTL 14: render, fireEvent and act are async), taken from `callstack/react-native-testing-library/skills/react-native-testing`, which is newer than the pack's copy. Starts at B04/B05, then in every UI PR. `react-native-best-practices` is **read only** (its bottom-sheet file at B27, bundle/R8/memory at B49): it pushes Zustand/Jotai and FlashList and installs `reanimated@^3` with `runOnJS`, against 05 and SDK 57 (Reanimated 4.5) |
| Vercel React Native Skills | Vercel Labs, MIT, repo ~32.5k stars; RN skill last changed Jan 2026 | **Read only** | A few rules at B04/B05 (no `&&` leaks in JSX, text inside Text, GPU-only animation). Do not install: one rule says to use native modals instead of JS bottom sheets (we chose gorhom), and it assumes libraries we don't use |
| Google Android Skills | Official Google, Apache-2.0, ~8k stars, 30 skills | **One-off at B48** | `play-policy-insights` run once after `expo prebuild -p android` at the G-C gate (use `py -3.13 -I`, a local `play_store_info.json`, then delete the folder). The rest is Kotlin/Compose, which we never write |
| Flutter Agent Plugins | Official Flutter, BSD-3 | **Skip** | No Flutter in CoUSJ; the plugin also declares a Dart MCP server |
| Dart Skills | Official Dart, BSD-3 | **Skip** | No Dart anywhere |
| SwiftUI Pro (Paul Hudson) | MIT, ~6.2k stars | **Skip** | We write no Swift UI; it targets iOS 27 / Xcode 27.1 |
| SwiftUI Expert (Antoine van der Lee) | MIT, ~3.7k stars | **Skip** | Same; the profiling half needs a Mac |
| Axiom | Community, MIT, ~1.2k stars; 280 skills, 42 agents, 6 hook entries | **Read only, never install** | Its hooks run on every Read, Bash and Edit, and at session start it writes PATH. Read `app-store-submission.md` (pre-flight checklist), `app-store-ref.md` (privacy manifest, export compliance) and `code-signing.md` only if USJ gives an Apple team (AT-2), and at B106/B113 |
| App Store Connect CLI Skills | Unofficial (rorkai), MIT | **Read only** | Needs a paid Apple account plus an App Store Connect API key, and its CLI sends usage telemetry by default. Read `readiness-repairs.md` and `app-privacy.md` once for DG chapter 08 (USJ's store submission) |
| RevenueCat AI Toolkit | Official RevenueCat | **Skip** | We sell no digital goods. Apple 3.1.3(e) says a physical service must be paid **outside** in-app purchase |
| Apple Compliance Audit | 11 stars, 2 commits (9 Oct 2026) | **Read only** | `references/checklist.md` once at B48, checked against Apple's live pages. On a no-Mac Expo repo its automated checks can't see anything |
| Trail of Bits Skills | Trail of Bits, **CC-BY-SA-4.0**, ~7.6k stars, 44 plugins | **Use: 1 plugin, user scope** | `/plugin install semgrep-rule-creator@trailofbits` once B02 closes. It helps write the ~15 custom Semgrep rules in 08 §15.3, 06 and 09, from B03/B04 to B86. Never copy it into the Apache-2.0 repo (share-alike licence). Run its `semgrep --test` inside the pinned Semgrep container. `sharp-edges` and `insecure-defaults` are read only, B45 to B100 |

**Net: nothing gets installed today.** Three skills are added to the repo at B04/B05, one plugin at user scope after B02, and one script is run once at B48. No whole packs, no hooks, no MCP servers.

## Overrides for the repo `CLAUDE.md` (written at B04, with the vendored skills)

- Never Expo Go (development builds only).
- Colours only from the Paper/USJ tokens; MDI icons.
- Routes follow 05 §3.2's route table (09 §2.2 puts the app in `src/{app,features,ui,lib}`), not the skill's project layout.
- No `Link.Preview`.
- Reanimated 4: use `scheduleOnRN`, never `runOnJS` or `reanimated@^3`.
- The spec's `accessibility*` props win over RNTL's ARIA preference, or an ADR records the change.
- No new dependency without an ADR.
- Never run: `expo@latest`; `create-expo-app` without `--template default@sdk-57` (SDK 58 is arriving and the default template will move); `eas update`; `eas submit`; `npx submit-expo-feedback`.

## Facts the build plan must carry

- **B04:**
  - Scaffold with `pnpm create expo-app --template default@sdk-57`.
  - Test one `renderRouter` case early: expo-router's SDK 57 test helper still renders synchronously against RNTL 13, while RNTL 14 is async.
  - The expo-router skill does not cover `Stack.Protected`, which 05 D3 relies on.
- **B25:** in SDK 57, NativeTabs (the native iOS 26 glass tab bar) is still exported only from `expo-router/unstable-native-tabs`. The tab-bar choice between it and 07's `Tabs` + Paper `BottomNavigation.Bar` needs an ADR.

## Gaps the reference pages found in the specs (docs PRs, no installs)

**Apple App Review Guidelines (Last Updated 8 June 2026), 08 §21 is missing:**
- 2.1(a): a reviewer demo account. Production refuses Keycloak, so STI must create a USJ Entra test account, with a live backend during review.
- 3.1.3(e): a "why no in-app purchase" row.
- 3.2.1(viii) and 5.1.1(ix): the production wallet.
  - These guidelines expect money apps to be submitted by the licensed institution.
  - Store builds keep `features.wallet` off unless USJ and the partner settle this.
- 2.3.6: the age-rating answers.
- Content rights: OSM/ODbL attribution.
- Export compliance: the encryption flag. Without it, App Store Connect asks on every build.
- 1.2: the moderation contact is still [U]; it needs a stated response target.

**Privacy manifest:**
- 05 §18.2 `app.config.ts` has no `ios.privacyManifests`.
- Apple does not reliably read the manifests of static CocoaPods dependencies (MapLibre, Sentry), so the reasons may have to be declared in the app.
- The Codemagic lane (B06) should assert that `PrivacyInfo.xcprivacy` is in the built app.

**App Privacy Details:**
- There is no App Store privacy-label table. Draft it next to Google's Data safety rows, from the 08 §20.4 inventory.
- Record whether the live driver position, which is relayed but never stored, counts as "collected".

**Account deletion (Apple 5.1.1(v)):**
- M61 blocks even *starting* deletion while a blocker exists (an open dispute, an unsettled hold). Apple rejects apps that make deletion "unnecessarily difficult".
- Proposed amendment: deletion can always be started; blockers settle on their own or are scheduled; the completion date is shown; a confirmation is sent when done.
- `deletion.confirm` should also name the anonymised ratings and the pseudonymised trips that are kept.

**Google Play foreground-service policy:**
- The policy lists, among its FGS criteria, that the service "can be terminated or stopped by the user". CoUSJ has no Stop or Pause control during a trip (S0-58).
- The student must decide at B38a: either name Arrived, cancel and interrupt as the way to stop it (in the declaration and the video), or add a stop action to the ongoing notification.

**OWASP MASVS 2.1.0 (still the latest):**
- Levels became MAS Testing Profiles. The 4 privacy rows in 08 §1.5 belong to **MAS-P**, not MAS-L1.
- The profiles page gives location, payment and messenger apps as **L2+P** examples.
- Recommended: state **MAS-L1 + MAS-P**, with a written threat-model justification in 08 §16.4 and the dossier.

**OWASP MASTG v2.0.0 (30 Jun 2026; v1 tests no longer maintained):**
- Pin it in 08 §1.1.
- Add a MASTG-TEST / MASWE column to the PT-MOB, PT-NET and PT-DL rows of 08 §25.4.
- MASWE v1.0.0 (17 Aug 2026, 78 weaknesses, IDs renumbered) is not cited at all.
- Weaknesses that need a line each (v1.0.0 IDs, read from the MASWE repository's weakness files on 16 Oct 2026; the MAS Testing Profiles were revised in the MASVS repository on 21 Sep 2026):
  - MASWE-0042, latest platform not targeted: we build with Xcode 26.6 until after 18 Jan.
  - MASWE-0075, reproducible builds.
  - MASWE-0048, malicious code included in the app (L1): pointed at 08 §18, the supply chain.
  - MASWE-0019, credential-provider autofill (L1): not applicable, since sign-in is the USJ SSO in the system browser.

**OWASP ASVS 5.0.0 (still the latest):**
- 08 §1.4 has no rows for V1 (encoding), V5 (files: profile photo), V9 (self-contained tokens: the JWTs) or V11 (crypto: webhook HMAC, the hash-chained ledger).
- "L1 in full" covers them, but the generated dossier chapter would miss them.
