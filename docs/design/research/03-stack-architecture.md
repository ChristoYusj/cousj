# 03 — Technology Stack & Architecture Decision Research

**Project:** USJ carpooling app competition (Concours étudiant — application de covoiturage USJ)
**Research date:** 2026-09-25 (all "fetched" dates below are this day unless stated)
**Deadline context:** submission Monday 2027-01-18 13:00, about 16 weeks away. Solo student plus an AI pair. Windows 11 PC, **no Mac**.
**Source of truth for requirements:** `../00-brief-verbatim.md`

### Evidence labels used throughout

| Label | Meaning |
|---|---|
| **[VERIFIED]** | I read the cited source myself on 2026-09-25 (official docs, vendor page, source code or a public metadata endpoint). |
| **[VERIFIED-2nd]** | Confirmed only through a secondary source or a search-engine summary of the official page. Treat it as probable, and re-check it before quoting to the jury. |
| **[INFERRED]** | My reasoning from verified facts or from standard industry practice. No single source states it. |
| **[UNKNOWN]** | Not knowable from public sources. It is turned into a question for M. Ibrahim El Bitar in §9. |

---

## 0. Executive decision summary (TL;DR)

| Decision | Recommendation | Confidence |
|---|---|---|
| Mobile framework | **Expo (React Native) SDK 57, TypeScript, Expo Router, development builds (not Expo Go)**. Pin SDK 57 (≥ `expo@57.0.17`) for the whole competition. | High |
| iOS without a Mac | **Split the work in two.** (a) Build and test iOS in CI for free: public GitHub repo, macOS runner (**`macos-26`/`macos-latest`; `macos-15` lacks Xcode 26.4** [corrected in verification]), iOS-Simulator build, Maestro run with video recording. EAS simulator builds (free, no Apple account) are the backup. (b) Get **Apple Developer Program access** by mid-November, ideally **under USJ's own organization account**; otherwise pay $99 yourself. That unlocks real iPhones through TestFlight or ad hoc builds, plus APNs push. Expo Go is a **dead end** for this project. | High |
| Backend | **Supabase, self-hosted with Docker Compose** (Apache-2.0/MIT components): Postgres + **PostGIS**, RLS, Realtime, Storage, Edge Functions, Auth. Supabase Cloud Free is only a throwaway shared dev/demo backend, because it **pauses after 7 days of inactivity**. | High |
| SSO | **OIDC Authorization Code + PKCE through the system browser (RFC 8252).** The app talks to Supabase Auth (GoTrue), and Supabase Auth talks to **Microsoft Entra ID**. USJ's tenant is confirmed to be Entra "Managed" (cloud) for both `usj.edu.lb` and `net.usj.edu.lb`. For development and the demo, run a **local Keycloak with fictitious "USJ-like" users** that emits the same claim shape as Entra. Switching to the real USJ IdP is then an environment/config change. | High on the approach; the claim-mapping details need a week-1 spike |
| Roles | Primary source: Entra **app roles** (`roles` claim) assigned to security groups by STI. Fallback: domain heuristic (`@net.usj.edu.lb` → student), clearly marked as low-trust. Admin and moderator roles live in the app DB only. Never authorize on `email`/`upn` (Microsoft's explicit guidance). | Medium; depends on STI |
| Maps / geo | **MapLibre React Native** (MIT) with **OpenFreeMap** vector tiles (MIT, no key) for the MVP, self-hosted tiles in production. **OSRM** (BSD-2) for routes on the Lebanon OSM extract. **PostGIS** corridor matching. Avoid Google Maps: it needs a billing account, which is a commercial dependency. | High |
| Push | `expo-notifications` on the client. The server sends through the Expo Push Service (free, 600/s) behind an abstraction that can switch to direct **FCM HTTP v1 + APNs**. An in-app notification center through Realtime works even with no push at all, which is the fallback for the iOS demo. | High |
| i18n | `i18next` + `react-i18next` + `expo-localization`. FR (default), EN, AR with **RTL** through `I18nManager` + reload. Logical styles (`start`/`end`) everywhere. | High |
| Ops | Docker Compose + `.env.example` + runbooks. GitHub Actions CI covering unit, pgTAP/RLS, integration against real Postgres, and Maestro E2E on Android and iOS. **GlitchTip** (Sentry-SDK compatible, light) rather than self-hosted Sentry. Uptime Kuma. Nightly `pg_dump` + WAL archiving. | High |

**Estimated out-of-pocket cost:** $0 if USJ provides Apple access. Otherwise **$99** (Apple). Optional extras: $19 for one month of EAS Starter near the demo, and about $25 of MacinCloud pay-as-you-go for emergency Xcode debugging (**[corrected in verification]** PAYG currently lists only macOS ≤ 15 Sequoia, but Xcode 26.4+ needs macOS Tahoe 26.2+, so confirm before paying; see §2.2). Worst case is about **$143**, plus $25 one-time for a Google Play account if USJ has none.

---

## 1. Mobile framework comparison

### 1.1 Current state of each option (2026-09)

**Expo / React Native**
- **Expo SDK 57** was released **2026-06-30** with **React Native 0.86**; React stays at 19.2. [VERIFIED] https://expo.dev/changelog/sdk-57
- ~~An update on **2026-08-27** (`expo@57.0.17`, RN 0.86.3) fixed the Hermes V1 memory regression that SDK 56 shipped with.~~ **[corrected in verification]** Per the SDK 57 changelog itself: the Hermes V1 **memory** regression (inherited from SDK 56, affecting apps that import `react-native-worklets`/`react-native-reanimated`) was fixed in **`expo@57.0.9`** (RN 0.86.2). **`expo@57.0.17`** (RN 0.86.3) fixed a *different* Hermes V1 regression that slowed **app startup during development**. **`expo@57.0.23`** adds **opt-in UIKit scene support** (`ios.enableSceneSupport` in `expo-build-properties`) for Xcode 27 / iOS 27 SDK compatibility. [VERIFIED] https://expo.dev/changelog/sdk-57 . **Pin ≥ 57.0.17** (contains both fixes); consider ≥ 57.0.23 so the scene-lifecycle switch can be tested before any SDK 58 move.
- SDK 56 was released 2026-05-21: RN 0.85, **minimum iOS 16.4**, **minimum Xcode 26.4**. [VERIFIED] https://expo.dev/changelog/sdk-56
- **New Architecture:** SDK 54 was the last SDK with Legacy Architecture support. From SDK 55 on, the app is New Architecture only and `newArchEnabled` has been removed. [VERIFIED-2nd] https://expo.dev/changelog/sdk-55 . This means any library we choose must support the New Architecture. MapLibre RN does. [VERIFIED] https://github.com/maplibre/maplibre-react-native
- SDK 57 notes that SDK 58 will make the **UIKit scene-based lifecycle** the default, because apps built with the iOS 27 SDK must use it. [VERIFIED] https://expo.dev/changelog/sdk-57 → **Do not upgrade to SDK 58 during the competition** unless it turns out to be trivial. [INFERRED]
- **Expo Go is stuck at SDK 54 on the App Store.** Apple has not approved Expo Go for SDK 55 or later. The public TestFlight external beta is "at capacity". `eas go` makes a personal Expo Go build, but it **requires a paid Apple Developer Program membership**. [VERIFIED] https://expo.dev/changelog/expo-go-and-app-store-may-2026 (2026-05-04). Expo Go for SDK 56 is not on either store. [VERIFIED] https://expo.dev/changelog/sdk-56
- License: `expo/expo` is MIT. [VERIFIED] GitHub API.

**Flutter**
- The latest stable is **Flutter 3.47.x** (3.47.5 with Dart 3.13.4, 2026-09-18). [VERIFIED-2nd] (flutterreleases.com via search). Flutter 3.44 (Google I/O 2026) began moving Material/Cupertino out of the core framework. [VERIFIED-2nd]
- Built-in, very strong RTL support. Direction switches at runtime **with no restart**. [VERIFIED] https://docs.flutter.dev/ui/internationalization (2026-09-02)
- iOS builds still need Xcode (macOS). Cloud options: Codemagic, which gives **500 free macOS M2 minutes per month on personal accounts** [VERIFIED] https://docs.codemagic.io/billing/pricing/ (updated 2026-09-21), or GitHub Actions.

**Kotlin Multiplatform / Compose Multiplatform**
- Compose Multiplatform for iOS has been **stable since CMP 1.8.0 (May 2025)**. [VERIFIED-2nd] https://blog.jetbrains.com/kotlin/2025/05/compose-multiplatform-1-8-0-released-compose-multiplatform-for-ios-is-stable-and-production-ready/
- "To create iOS applications, you need a macOS host with Xcode installed." [VERIFIED] https://kotlinlang.org/docs/multiplatform/quickstart.html (2026-07-21). No managed cloud service comparable to EAS exists for KMP. You would be debugging Xcode/Gradle/Kotlin-Native linking through CI logs, which is very hard with no Mac. [INFERRED]

**Ionic / Capacitor**
- Capacitor and Ionic Framework remain free and open source. However, Ionic's commercial products, **including Appflow (its cloud build service), reach end of life on 2027-12-31** (existing customers keep access until then). **[corrected in verification]** The "no new Appflow apps after 2026-10-01" date is not in Ionic's primary announcement or on the Capawesome page; what the primary source states is that **new-customer sales for all Ionic commercial products were discontinued at the announcement (2025-02-11)**, so a new user cannot get Appflow in any case. [VERIFIED] https://ionic.io/blog/important-announcement-the-future-of-ionics-commercial-products ; [VERIFIED-2nd] https://ionic.io/blog/important-announcement-the-future-of-ionics-commercial-products and https://capawesome.io/alternatives/ionic-appflow/ . iOS builds would therefore rely on Codemagic, GitHub Actions or Capawesome Cloud.
- Pros: the UI is web React, so you can test most of it in a browser on Windows. Cons: the UI runs in a WebView, so it feels less native (and the jury grades "ergonomique"). Native maps and push go through plugins. [INFERRED]

**.NET MAUI**
- Building iOS from Windows **requires a networked Mac through "Pair to Mac"**, and Xcode must be installed on that Mac. [VERIFIED-2nd] https://learn.microsoft.com/en-us/dotnet/maui/ios/pair-to-mac?view=net-maui-10.0
- Its strength is first-class Entra support through MSAL.NET. Its weaknesses are the Mac requirement, a thin maps ecosystem, and the student's lack of C# experience. [INFERRED]

### 1.2 Library ecosystem check for this brief

| Need | Expo / RN | Flutter | KMP/CMP | Capacitor | MAUI |
|---|---|---|---|---|---|
| OSS maps | `@maplibre/maplibre-react-native` (MIT, New Arch, Expo config plugin, **needs a dev build, not Expo Go**) [VERIFIED] https://maplibre.org/maplibre-react-native/docs/setup/expo ; `react-native-maps` works in Expo Go, but uses Google Maps on Android, which needs an API key tied to a billing account [VERIFIED] https://docs.expo.dev/versions/latest/sdk/map-view/ | `maplibre_gl`, `flutter_map` (both OSS) [INFERRED] | Wrappers only, limited [INFERRED] | MapLibre GL JS in the WebView (fine) [INFERRED] | `Microsoft.Maui.Controls.Maps` (Google/Apple) [INFERRED] |
| Realtime / backend SDK | `@supabase/supabase-js` (official) | `supabase_flutter` (official) [INFERRED] | Community `supabase-kt` [INFERRED] | `supabase-js` | Community C# client [INFERRED] |
| Push | `expo-notifications` (FCM + APNs, or Expo Push) [VERIFIED] https://docs.expo.dev/push-notifications/sending-notifications-custom/ | `firebase_messaging` [INFERRED] | Manual per platform [INFERRED] | `@capacitor/push-notifications` [INFERRED] | Plugin.Firebase etc. [INFERRED] |
| OIDC / SSO | `expo-web-browser` `openAuthSessionAsync` + Supabase PKCE, `expo-auth-session`, `react-native-app-auth` | `flutter_appauth` | AppAuth via interop | `@capacitor/browser`, AppAuth plugins | **MSAL.NET (best Entra fit)** |
| E2E testing | Maestro (Apache-2.0) [VERIFIED] GitHub API; EAS Workflows `type: maestro` job [VERIFIED] https://docs.expo.dev/eas/workflows/examples/e2e-tests/ | Maestro, `integration_test` | Maestro | Maestro, Playwright for the web layer | Appium |

### 1.3 Hiring pool / maintainability signal (Lebanon)

- Bayt.com Lebanon listings showed "**over 510** React Native and React JS developer jobs" versus "**over 10** Flutter programmer jobs" (search-result summaries, 2026-08/09). [VERIFIED-2nd] https://www.bayt.com/en/lebanon/jobs/react-native-developer-jobs/ , https://www.bayt.com/en/lebanon/jobs/flutter-programmer-jobs/ . This is a weak signal (keyword aggregation), but it points the same way as the global picture: JavaScript/TypeScript is the largest skill pool, and React web developers can maintain RN code. [INFERRED]
- The Stack Overflow 2025 survey puts Flutter and React Native roughly level (about 9% vs about 8% of respondents, reconstructed figures). [VERIFIED-2nd] https://survey.stackoverflow.co/
- **What really decides this criterion is STI's own stack**, which is [UNKNOWN] → Question Q-INF-3. Even if STI is a .NET or PHP shop, a TypeScript app on a PostgreSQL backend is the most transferable option. [INFERRED]

### 1.4 Scored decision matrix

Scores run from 1 (poor) to 5 (excellent). Weights reflect this brief and this participant.

| Criterion (weight) | Expo/RN | Flutter | Capacitor | KMP/CMP | .NET MAUI |
|---|---|---|---|---|---|
| Android+iOS from Windows, no Mac (20) | **5** (EAS cloud builds incl. simulator builds with no Apple account; GH Actions macOS) | 4 (Codemagic 500 free min/mo; GH Actions) | 3 (Appflow sunsetting; CI only) | 2 (needs macOS + Xcode; CI-only debugging) | 1 (Pair to Mac required) |
| Free / OSS (5) | 5 (MIT; EAS optional) | 5 (BSD-3) | 5 (MIT) | 5 (Apache-2.0) | 5 (MIT) |
| Maintainability by university IT (15) | 5 (TS/React, largest pool) | 4 | 4 (web skills) | 3 | 3 (4 if STI is .NET) |
| Hiring pool in Lebanon (10) | 5 | 3 | 4 | 2 | 2 |
| Map / realtime / push libraries (15) | 4 | 5 | 3 | 3 | 2 |
| OIDC/SSO libraries (10) | 5 | 4 | 4 | 3 | 4 |
| Fit with student's TS/React + Expo/Maestro QA skills (15) | **5** | 2 | 5 | 1 | 1 |
| Solo-dev speed with an AI pair; native UX quality (10) | 5 | 4 | 3 | 2 | 2 |
| **Weighted total (out of 5)** | **4.85** | **3.80** | **3.75** | **2.40** | **2.15** |

(Weighted total = Σ score × weight ÷ 100. Capacitor's 3 on speed/UX reflects the WebView feel. The weights and scores are my judgement [INFERRED]. Sensitivity check: even if "maintainability by IT" were re-scored to favour MAUI (STI being a .NET shop), Expo stays first because of the no-Mac and skills criteria.)

**Recommendation: Expo / React Native.** It is the only option where (a) the student already has deep, relevant skills, including Expo/RN QA and Maestro on iOS simulators, (b) cloud builds are first-class, including iOS simulator builds that need no Apple account, and (c) the jury's "facilement maintenable" criterion is best served by TypeScript. Flutter is the only credible runner-up. Its runtime RTL switching is better, but that one advantage does not outweigh a new language (Dart) under a 16-week deadline. [INFERRED]

**Hard rules that follow from choosing Expo** [INFERRED from the VERIFIED facts above]
1. Use **development builds** from day 1 (`expo-dev-client`). Never depend on Expo Go. The App Store version is stuck at SDK 54. OAuth/OIDC "cannot be used" with Expo Go per Expo's auth guide [VERIFIED] https://docs.expo.dev/guides/authentication/ (2026-09-25). MapLibre is not in Expo Go. Push has been gone from Expo Go since SDK 53 [VERIFIED] https://docs.expo.dev/push-notifications/faq/ (2026-09-03).
2. Pin **Expo SDK 57** and exact versions. Commit the lockfile. Use `expo prebuild` (Continuous Native Generation) so the native folders can be regenerated in CI.
3. Only use libraries that support the New Architecture.

---

## 2. iOS without a Mac — the crux

### 2.1 What each Apple tier gives you

| Capability | Free Apple Account ("Personal Team") | Apple Developer Program ($99/yr) |
|---|---|---|
| Price | $0 | **99 USD per membership year** [VERIFIED] https://developer.apple.com/programs/enroll/ |
| On-device install from **Xcode** (needs a Mac) | Yes, but profiles **expire after 7 days**, with a limit of **10 App IDs, 3 devices, 3 apps per device** [VERIFIED] https://developer.apple.com/support/compare-memberships/ | Yes |
| Install a **cloud-built** (EAS) dev/preview build on an iPhone | **No.** "A paid Apple Developer account is required for build signing" on physical iPhones. Building locally is "the only way to install a development build on an iPhone without a paid Apple Developer account" (which needs a Mac) [VERIFIED] https://docs.expo.dev/develop/development-builds/introduction/ (2026-09-10) | Yes (ad hoc/internal distribution with registered device UDIDs) |
| TestFlight | No | Yes [VERIFIED] compare-memberships |
| **APNs push on real devices** | **No.** "Personal development teams do not support the Push Notifications capability" [VERIFIED-2nd] https://developer.apple.com/forums/thread/718388 ; Expo: "A paid Apple Developer Account is required to generate credentials" for iOS push [VERIFIED] https://docs.expo.dev/push-notifications/push-notifications-setup/ (2026-07-28) | Yes |
| App Store distribution | No | Yes |
| Fee waiver | n/a | Available to **accredited educational institutions**, nonprofits and government entities that are **legal entities** (not individuals) [VERIFIED] https://developer.apple.com/help/account/membership/fee-waivers/ → **USJ may qualify; a student does not.** |
| Organization enrollment | n/a | Requires a D-U-N-S number, legal authority to sign, an org-domain email and a public website [VERIFIED] https://developer.apple.com/programs/enroll/ |

### 2.2 Build services and cloud Macs

| Option | What you get free | Paid | iOS simulator build without Apple account? | Device build? | Notes |
|---|---|---|---|---|---|
| **EAS Build (Expo)** | **15 Android + 15 iOS builds/month**, **low-priority queue**, **45-min timeout**, **1 concurrency**. EAS Update: 1K MAUs [VERIFIED] https://expo.dev/pricing | Starter $19/mo; Production $199/mo [VERIFIED] | **Yes.** `"ios": {"simulator": true}`; "without needing ... an Apple Developer account" [VERIFIED] https://docs.expo.dev/build-reference/simulators/ (last modified 2024-07-01) | Needs Apple Developer Program credentials [VERIFIED] https://docs.expo.dev/build/setup/ (2026-09-03) | **[corrected in verification]** The primary page says the low-priority queue "will frequently grow to an hour or more" at peak (not a stated "90+ min"); peak is "the middle of the business day in North American timezones" (≈ 17:00–02:00 Beirut, INFERRED conversion) [VERIFIED] https://github.com/expo/fyi/blob/main/eas-build-queues.md → queue builds in the Beirut morning [INFERRED]. Note: **Maestro E2E jobs on EAS Workflows are not available on the Free plan** (Starter+: $0.05/job plus CI/CD minutes; Free gets 60 CI/CD Workflow minutes) [VERIFIED] https://expo.dev/pricing |
| **GitHub Actions macOS runners** | **Public repos: standard GitHub-hosted runners, including macOS, are free.** Private repos on GitHub Free: 2,000 included minutes/month [VERIFIED] https://docs.github.com/en/billing/concepts/product-billing/github-actions | macOS $0.062/min (Linux $0.006/min) [VERIFIED] https://docs.github.com/en/billing/reference/actions-runner-pricing ; prices cut up to 39% on 2026-01-01 [VERIFIED-2nd] https://github.blog/changelog/2026-01-01-reduced-pricing-for-github-hosted-runners-usage/ | **Yes** (`expo prebuild` + `xcodebuild -sdk iphonesimulator`, no signing) [INFERRED] | Yes, with fastlane + Apple credentials | How macOS consumes the **included** private-repo minutes is [UNKNOWN] (historically a 10x multiplier, so about 200 macOS min; current docs state no multiplier). The self-hosted runner fee "postponed" claim is not in the 2026-01-01 changelog → [UNVERIFIABLE]. **[corrected in verification] Runner label matters:** use `runs-on: macos-26` (or `macos-latest`, which now points to macOS 26 arm64: Xcode **26.6** default, iOS 26.x simulators). The `macos-15` image tops out at **Xcode 26.3** (default 16.4), which is **below the Xcode 26.4 minimum of Expo SDK 56+**, so an SDK 57 build fails there [VERIFIED] https://github.com/actions/runner-images (macos-26-arm64 and macos-15-arm64 READMEs, 2026-09-25) |
| **Codemagic** | **500 macOS M2 minutes/month** on a personal account (not Teams) [VERIFIED] https://docs.codemagic.io/billing/pricing/ (2026-09-21) | $0.095/min beyond that [VERIFIED in verification, same page] | Yes [INFERRED] | Yes, with Apple credentials | Good backup CI; supports RN/Expo |
| **MacinCloud** | none | Pay-as-you-go "starting at $1/Hour", prepaid **25-hour or 7-day credit**; credits expire after 60 days without login [VERIFIED] https://www.macincloud.com/pages/payg.html | n/a (it is a real remote Mac) | Yes (with account) | Use it only for emergency Xcode debugging. Managed plans have no admin rights [VERIFIED]. **[corrected in verification] Probably unusable for this project as-is:** the PAYG page lists only **macOS Sequoia 15.x, Sonoma 14.x and Ventura 13.x**, but Xcode 26.4+ (the minimum for Expo SDK 56+) requires **macOS Tahoe 26.2 or later** [VERIFIED] https://www.macincloud.com/pages/payg.html ; https://developer.apple.com/xcode/system-requirements/ . Do not prepay credits until MacinCloud confirms a Tahoe + Xcode 26.4+ image. The same macOS-Tahoe requirement applies to any **borrowed Mac** |
| **Appetize.io** | A "limited pool of streaming minutes for **public apps**" [VERIFIED-2nd] (one secondary source says 30 min/mo and 3-min sessions: **unconfirmed**) | Starter about $59/mo [VERIFIED-2nd] | Accepts **iOS Simulator `.app` builds only** (zipped); `.ipa` not supported [VERIFIED] https://docs.appetize.io/platform/app-management/uploading-apps/ios | n/a | Lets you **run the iOS build in a browser on Windows**. Good for quick visual checks and a demo backup; not enough minutes for daily development |

### 2.3 Expo Go on a borrowed iPhone — rejected

- The App Store Expo Go only runs **SDK 54** projects [VERIFIED], and SDK 54 is the last Legacy-Architecture SDK. Building on SDK 54 means building on an obsolete base, which works against USJ's maintainability requirement. [INFERRED]
- Expo Go also **cannot test OIDC SSO** [VERIFIED], has **no push since SDK 53** [VERIFIED], and **does not include MapLibre** [VERIFIED]. Three core features of the brief (SSO, notifications, maps) would be missing. **Verdict: do not use it.**

### 2.4 Recommended iOS path

**Phase A — now until the Apple account is available ($0)**
1. Develop on Android (emulator + a physical Android phone) on Windows with development builds (`npx expo run:android`, or EAS Android builds). Local Android builds are unlimited and free. [INFERRED]
2. **iOS CI lane on GitHub Actions (macOS runner, `runs-on: macos-26`, not `macos-15`; see §2.2 [corrected in verification])**, run on every merge to `main`:
   `expo prebuild -p ios` → `xcodebuild` for the iOS Simulator (no signing) → boot a simulator → run the **Maestro** flows (login with a Keycloak test user → publish trip → search → request → accept → chat) → **record video** (`xcrun simctl io booted recordVideo`) → upload the `.app` + video as artifacts. This produces continuous, dated **proof that the app works on iOS** for the jury. [INFERRED]
   - This is free if the repo is public [VERIFIED]. If the repo must stay private, use the included minutes and Codemagic's 500 free macOS minutes as overflow. → Question Q-REPO-1.
3. Use EAS iOS simulator builds (from the 15/month free quota) as a secondary path. Push a sim build to **Appetize** for occasional hands-on checks from Windows.

**Phase B — by about 2026-11-15: get Apple Developer Program access**
- **Plan 1 (preferred): USJ's own Apple Developer organization account.** Ask STI to (a) create the app record / bundle ID under USJ (e.g., `lb.edu.usj.covoiturage`), and (b) add the student to App Store Connect / the developer team with a role that can build and upload to TestFlight. Reasons:
  1. The final seller name should be USJ. Apple shows the organization name as the seller [VERIFIED] https://developer.apple.com/programs/enroll/ , and "adoption officielle par l'USJ" is part of the prize.
  2. It avoids a later app transfer.
  3. USJ may qualify for the **fee waiver** as an accredited educational institution [VERIFIED].
  4. USJ has published on the App Store before: an app named "USJ" by developer "Université Saint Joseph" (id828959889) appears in search results [VERIFIED-2nd], but the App Store lookup API returned **0 results on 2026-09-25** (the listing looks removed) [VERIFIED]. So whether USJ has an **active** Apple org account is [UNKNOWN] → Q-STORE-1.
- **Plan 2 (fallback): the student enrolls as an individual for $99.** Treat it as a project cost against the $2,000 prize. Ship TestFlight builds under the student's name for the competition only, then transfer or rebuild under USJ after adoption. [INFERRED]
- With access in place: EAS device builds (`distribution: internal`, ad hoc) or TestFlight, and APNs key generation for push.

**Phase C — the presentation (live iOS demo)**
1. **Primary:** 1–2 real iPhones (the student's or borrowed) with the **TestFlight** build, plus 1–2 Android phones with the APK/internal build. Show a two-device choreography (driver and passenger) with a realtime request, acceptance, chat and push.
2. **Backup 1:** the CI-recorded iOS Simulator video of the full Maestro flow, with a date stamp and commit SHA.
3. **Backup 2:** a live Appetize session of the iOS simulator build (budget a paid month if needed).
4. **Backup 3:** a borrowed Mac running the simulator build (`eas build:run -p ios --latest`) [VERIFIED] https://docs.expo.dev/build-reference/simulators/
5. **Push fallback:** an in-app notification center over Realtime, so notifications still visibly "arrive" even if APNs is not available. [INFERRED]

**App Store rules to design for now** [VERIFIED] https://developer.apple.com/app-store/review/guidelines/
- **4.8 Login Services:** "Sign in with Apple" is **not** required when "Your app is an education, enterprise, or business app that requires the user to sign in with an existing education or enterprise account." → USJ-only SSO is compliant.
- **2.1(a):** reviewers need a **demo account** (or a pre-approved demo mode) for login-gated apps → STI must provide an Entra test account for App Review at production time → Q-SSO-7.
- **5.1.1(v):** apps that support account creation must offer **in-app account deletion** → provide "Supprimer mon profil et mes données" (it is also a privacy win). [INFERRED applicability]

**Android notes**
- New *personal* Google Play accounts (created after 2023-11-13) need a **closed test with ≥ 12 testers opted in continuously for ≥ 14 days** before production [VERIFIED] https://support.google.com/googleplay/android-developer/answer/14151465 . **[corrected in verification]** "Organization accounts are exempt" is only implied: the page is titled "App testing requirements for new *personal* developer accounts" and never mentions organization accounts. Treat the exemption as [INFERRED] and confirm it with Google/STI. → another reason to publish under **USJ's Google Play org account** → Q-STORE-2.
- **Android developer verification:** enforcement began **2026-09-30** in Brazil, Indonesia, Singapore and Thailand, with **global rollout in 2027 and beyond**. Free "limited distribution" accounts for students and hobbyists allow sharing with **up to 20 devices**. [VERIFIED] https://developer.android.com/developer-verification . The January 2027 demo in Lebanon is probably unaffected, but pilot APK sideloading later in 2027 may hit friction → plan distribution through Play (internal testing) under USJ. [INFERRED]

---

## 3. Backend options

### 3.1 Hard constraints from the brief

Free/OSS technologies are preferred, and paid commercial dependencies must be avoided or justified. **Full source code goes to USJ.** STI runs a **security validation** before production. The backend must scale to about 15k users. Maintenance moves to STI after a 4–6-week handover.

Community size: THE lists USJ at **8,540 students**, with a **student-to-staff ratio of 8.4:1** [VERIFIED] https://www.timeshighereducation.com/world-university-rankings/universite-saint-joseph-de-beyrouth . (Re-checked in verification: these are THE WUR 2026 dataset figures, which are institution-submitted and FTE-style. USJ's own "L'USJ en chiffres" numbers are rendered as images on https://www.usj.edu.lb/universite/ and could not be read, so USJ's official headcount is [UNKNOWN]. Ask STI for the real number of active accounts: students + enseignants + PSG.) Adding PSG staff gives roughly 10–12k potential users [INFERRED]. **Design target: 15k registered users, about 3k DAU, and a morning peak of a few hundred concurrent users.** [INFERRED]

### 3.2 Options

**Supabase (self-hosted)**
- Licenses: `supabase/supabase` Apache-2.0, `auth` (GoTrue) MIT, `realtime` Apache-2.0, `storage` Apache-2.0, PostgREST MIT, `edge-runtime` MIT, `supavisor` Apache-2.0. [VERIFIED] GitHub API, 2026-09-25.
- The self-hosted Docker stack includes Studio, an **Envoy** API gateway, Auth, PostgREST, Realtime, Storage, imgproxy, postgres-meta, Postgres, Edge Runtime, Logflare, Vector and Supavisor. Minimum is "**4 GB RAM, 2 cores, 40 GB SSD**", recommended "**8 GB+ RAM and 4 cores+**" (and **80 GB+ SSD**). Analytics/logs are off by default. [VERIFIED] https://supabase.com/docs/guides/self-hosting/docker . Re-checked in verification from the current `docker/docker-compose.yml`: Envoy is the default gateway (**Kong is an optional override**), and the images pinned are `supabase/postgres:17.6.1.136`, `supabase/gotrue:v2.196.0` and `postgrest/postgrest:v14.17` (2026-09-25) [VERIFIED] https://github.com/supabase/supabase/blob/master/docker/docker-compose.yml
- **Auth:** built-in **Azure (Entra)** provider with single-tenant restriction through the "Azure Tenant URL" `https://login.microsoftonline.com/<tenant-id>` [VERIFIED] https://supabase.com/docs/guides/auth/social-login/auth-azure . **Keycloak** provider (`openid` scope required since KC 22) [VERIFIED] https://supabase.com/docs/guides/auth/social-login/auth-keycloak . **Custom OIDC providers** (launched **2026-04-08**; issuer auto-discovery; "PKCE by Default"; up to 3 per project on Cloud) [VERIFIED] https://supabase.com/blog/custom-oauth-oidc-providers ; on self-host they are created through the Auth admin API, unlimited by default (`GOTRUE_CUSTOM_OAUTH_MAX_PROVIDERS`) [VERIFIED] https://supabase.com/docs/guides/self-hosting/self-hosted-custom-oauth-providers . **SAML 2.0** on self-host through `GOTRUE_SAML_ENABLED` + a private key, with IdPs registered through the admin API and **attribute mapping** to user metadata [VERIFIED] https://supabase.com/docs/guides/self-hosting/self-hosted-saml-sso .
- **PKCE:** `flowType: 'pkce'` + `exchangeCodeForSession`; the code is valid for **5 minutes** and can be used once [VERIFIED] https://supabase.com/docs/guides/auth/sessions/pkce-flow
- **RLS:** Postgres Row Level Security. Important caveat: `raw_user_meta_data` "can be updated by the authenticated user ... It is not a good place to store authorization data"; use `raw_app_meta_data` instead [VERIFIED] https://supabase.com/docs/guides/database/postgres/row-level-security
- **Custom Access Token Hook:** adds claims (e.g., the app role) to the JWT before it is issued [VERIFIED] https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook
- **Realtime:** Broadcast/Presence/Postgres Changes. **Private channels authorized by RLS on `realtime.messages`**; complex RLS can raise connection latency [VERIFIED] https://supabase.com/docs/guides/realtime/authorization
- **PostGIS:** supported. Install it in the `extensions` schema, not `public`. Use `geography(POINT)` with GiST indexes [VERIFIED] https://supabase.com/docs/guides/database/extensions/postgis
- **Edge Functions** (Deno) are included in self-host (`edge-runtime`) [VERIFIED]. `pg_cron` for scheduled jobs [INFERRED, standard extension].

**Supabase Cloud Free (dev/demo only)**
- 2 active projects, **"paused after 1 week of inactivity"**, 500 MB DB, 1 GB storage, 5 GB egress, 50k MAU, 500k Edge Function invocations, **200 concurrent Realtime connections**, 2M Realtime messages, **no backups**, 1-day log retention, **SAML SSO not included** (Pro/Team only) [VERIFIED] https://supabase.com/pricing . Paused projects can be restored for up to 1 year [VERIFIED] https://supabase.com/docs/guides/platform/free-project-pausing . Pro is "from $25/month" [VERIFIED].
- Verdict: fine as a **shared staging URL** for testers during development (keep it warm with CI smoke tests). **Not** the deliverable. The deliverable is the self-host compose on USJ infrastructure. [INFERRED]

**Appwrite**
- BSD-3-Clause, active (2.x in 2026), Docker self-host; Auth with 30+ OAuth2 providers; Realtime, Functions, Storage, Messaging [VERIFIED] https://github.com/appwrite/appwrite (GitHub API license) ; [VERIFIED-2nd] feature list. Its permission model is document/collection-level, not SQL RLS. Geospatial depth is far below PostGIS (no corridor/line-locate operators known) [INFERRED]. SAML: not native [INFERRED].

**PocketBase**
- MIT, a single Go binary on **SQLite**, realtime subscriptions. "Full backward compatibility is not guaranteed before reaching v1.0.0." [VERIFIED] https://github.com/pocketbase/pocketbase . Single node, no PostGIS, pre-1.0 → a hard sell for STI's "déploiement à l'échelle de l'Université" and security review. [INFERRED]

**Firebase — fails the brief's test**
- A proprietary Google-only service: it **cannot be deployed on USJ infrastructure**, and "le code source complet" cannot include the backend. [INFERRED]
- Enterprise SSO (**SAML/OIDC) needs the Identity Platform upgrade, with 50 MAU free and then Google Cloud (Identity Platform) pricing** [VERIFIED] https://firebase.google.com/pricing . **[corrected in verification]** The "about $0.015/MAU" rate is not on the Firebase page, and the Identity Platform pricing page could not be read → [UNVERIFIABLE]. Beware: $0.015/MAU is **Supabase's** Pro-plan SAML SSO overage price (https://supabase.com/pricing), so the figure may have been cross-contaminated. That is a paid commercial dependency for exactly the mandatory SSO feature.
- Geo queries are geohash workarounds, with no PostGIS. **Disqualified.** [INFERRED]

**Custom API** (NestJS/Fastify/Django/Laravel/.NET + PostgreSQL/PostGIS, + Keycloak for auth)
- All permissive OSS [INFERRED]. Maximum control and the most "conventional" for an IT team. However, it means hand-building auth integration, authorization, realtime chat (WebSockets), file storage, admin tooling and push fan-out, all by one person in 16 weeks. [INFERRED]

### 3.3 Backend scored matrix (1–5)

| Criterion (weight) | Supabase self-host | Custom API + PG/PostGIS + Keycloak | Appwrite | PocketBase | Firebase |
|---|---|---|---|---|---|
| OSS + deployable on USJ infra (20) | 5 | 5 | 5 | 5 | **0 (hard fail)** |
| Entra SSO fit (OIDC/SAML) (15) | 5 | 5 | 4 | 3 | 3 (paid) |
| Geo / route matching (15) | 5 (PostGIS) | 5 (PostGIS) | 2 | 1 | 2 |
| Authorization model (10) | 5 (RLS, auditable in SQL) | 4 | 3 | 4 | 4 |
| Realtime chat / notifications (10) | 4 | 3 | 4 | 3 | 5 |
| Maintainability by STI (10) | 4 (Postgres at the core, but ~12 containers) | 5 | 3 | 3 | 3 |
| Scale to 15k users (10) | 5 | 5 | 4 | 2 | 5 |
| Solo-dev speed (10) | 5 | 2 | 4 | 5 | 5 |
| **Weighted (out of 5)** | **4.80** | **4.40** | **3.70** | **3.30** | disqualified |

**Recommendation: self-hosted Supabase**, with a deliberate **"Postgres-first" design**:
- All business rules live in SQL migrations: tables, constraints, RLS policies, and `security definer` RPCs for state transitions like `request_seat`, `accept_request` and `cancel_trip`, all under pgTAP tests.
- Edge Functions are used only for outbound integrations: push fan-out, OSRM calls, and moderation e-mails, if any.
- Exit strategy for STI: because everything is plain PostgreSQL + PostGIS, a future custom API (e.g., NestJS) could replace PostgREST without a data migration. Put this explicitly in the technical documentation, since it directly answers "facilement maintenable". [INFERRED]

---

## 4. SSO design

### 4.1 What USJ actually runs (public metadata, fetched 2026-09-25) [VERIFIED]

- `https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration` and the same for `net.usj.edu.lb` both return issuer **`https://login.microsoftonline.com/2ad96934-43e5-41c2-9761-f335fe214cc3/v2.0`** (tenant region scope `AS`). **Both domains belong to the same Microsoft Entra tenant.**
- `getuserrealm` for both domains returns **`NameSpaceType: Managed`** and `FederationBrandName: University of Saint Joseph`. That means cloud-managed authentication, **no ADFS/Shibboleth federation**. SAML is therefore **not required**: Entra speaks OIDC natively.
- MX for both domains is `*.mail.protection.outlook.com` → Microsoft 365 mail. The **Google Workspace alternative is moot** (`google-site-verification` TXT records are only for site verification).
- The tenant discovery document advertises scopes `openid, profile, email, offline_access` and claims including `tid`, `preferred_username`, `email`.
- The USJ student IT page says users authenticate "by email **@usj.edu.lb** and **@net.usj.edu.lb**" (eduroam/Wi-Fi) [VERIFIED] https://www.usj.edu.lb/etudiants/wifi.php . That `net.usj.edu.lb` = students and `usj.edu.lb` = staff/faculty is [INFERRED]; it must be confirmed → Q-SSO-3.

### 4.2 The flow (RFC 8252-compliant)

RFC 8252 says native apps "MUST NOT use embedded user-agents" (§8.12); apps must use an external user-agent / in-app browser tab (§6); public native clients "MUST implement ... PKCE" (§6); redirect options are private-use URI scheme (§7.1), claimed HTTPS (§7.2) and loopback (§7.3). [VERIFIED] https://www.rfc-editor.org/rfc/rfc8252

```
[App (Expo)]                    [Supabase Auth / GoTrue]             [Microsoft Entra ID (USJ tenant)]
  | 1. signInWithOAuth(provider, redirectTo=usjcovoit://auth/callback,
  |    skipBrowserRedirect)  -- PKCE verifier stored on device (flowType:'pkce')
  | 2. WebBrowser.openAuthSessionAsync(url)  (ASWebAuthenticationSession / Custom Tabs)
  |------------------------------>| 3. 302 to /authorize (tenant-specific, confidential client)
  |                               |------------------------------------->| 4. User signs in (USJ password + MFA per USJ policy)
  |                               |<-------------------------------------| 5. code → https://<api>/auth/v1/callback (Web redirect)
  |                               | 6. code+secret → tokens; validates ID token issuer == USJ tenant
  |<------------------------------| 7. 302 usjcovoit://auth/callback?code=...
  | 8. exchangeCodeForSession(code) (+verifier) → Supabase JWT (+ refresh) stored in expo-secure-store
```

- Why this shape: **Entra only sees a confidential *web* client**. Its secret lives server-side in GoTrue, and its redirect URI is HTTPS. The mobile app only holds a Supabase session, obtained with PKCE. [INFERRED from the Supabase docs above]
- The Supabase Azure provider, when configured with a **tenant-specific URL**, **rejects ID tokens whose issuer is not that tenant**. From source: `azure: ID token issuer %q does not match expected issuer %q`. [VERIFIED] https://github.com/supabase/auth/blob/master/internal/api/provider/azure.go (master, 2026-09-25)
- Supabase's RN guide uses `signInWithOAuth({ skipBrowserRedirect: true })` + `WebBrowser.openAuthSessionAsync` + a deep-link scheme in the redirect allow-list [VERIFIED] https://supabase.com/docs/guides/auth/native-mobile-deep-linking . Use `flowType: 'pkce'` (the guide's example parses tokens from the URL, which is implicit-style; don't copy that). [INFERRED]
- Hardening: a custom scheme is acceptable under RFC 8252 §7.1 with PKCE. Once an Apple Developer account plus a USJ-hosted domain exist, upgrade to **claimed HTTPS links** (Universal Links / App Links) to remove scheme-hijacking risk entirely. [INFERRED]

### 4.3 Entra app registration (what STI needs to do, and what a student can/can't do)

- **Single-tenant** ("Accounts in this organizational directory only"). Platform: **Web**, redirect URI `https://<api-host>/auth/v1/callback`. Entra requires `https` except for localhost; up to 256 redirect URIs for org-only apps; query params are allowed for single-tenant. Use **separate app registrations for dev and prod**, per Microsoft's own advice. [VERIFIED] https://learn.microsoft.com/en-us/entra/identity-platform/reply-url (updated 2026-06-15)
- Scopes: `openid profile email offline_access`. **No Microsoft Graph permission is needed** (data minimization; also avoids admin-consent-only permissions). [INFERRED]
- Optional claims to request: `acct` ("0" = tenant **member**, "1" = **guest**), `email`, `xms_edov` (verified email domain). [VERIFIED] https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference (updated 2026-08-20). **Reject `acct = 1`** so external guests in the USJ tenant cannot join; this enforces "communauté USJ uniquement". [INFERRED]
- **Identity keys:** store `tid` + `oid` as the user key. **Never use `email`, `upn` or `preferred_username` for authorization**; Microsoft: "never use it for authorization". [VERIFIED] https://learn.microsoft.com/en-us/entra/identity-platform/id-token-claims-reference
- **App roles** → a `roles` claim in the ID token. Assigning users or **groups** to roles is done in Enterprise apps by at least a **Cloud Application Administrator**. [VERIFIED] https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-app-roles-in-apps (updated 2026-09-25). Groups claims are limited to **200 groups in a JWT**; beyond that, Entra sends an overage pointer to Graph. [VERIFIED] id-token-claims-reference → prefer **app roles assigned to a few security groups** ("Étudiants", "Enseignants", "PSG").
- **What a student can do alone:** by default, "all users can register applications" and user consent is allowed for permissions that don't need admin consent [VERIFIED] https://learn.microsoft.com/en-us/entra/identity/role-based-access-control/delegate-app-roles (updated 2026-02-19) ; https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent (updated 2026-08-04). USJ may have disabled either setting [UNKNOWN]. Even if registration is technically possible, **do not register anything in the USJ tenant without STI's written OK.** It is their production directory, and doing it unasked would look bad in a security-reviewed competition. [INFERRED]
- **What a student cannot do:** grant admin consent, assign app roles to groups, set "assignment required", or configure Conditional Access. All of this needs STI. [VERIFIED/INFERRED from the pages above]

### 4.4 Developing and demoing before USJ grants access

| Option | Feasibility for this student (2026) | Verdict |
|---|---|---|
| **Microsoft 365 Developer Program E5 sandbox** | Eligibility is limited to **Visual Studio Pro/Enterprise subscribers, ISV Success/MAICPP partners, and Premier/Unified Support customers**. A mandatory billing account is linked during setup. Tenants are short-lived (~90 days). [VERIFIED] https://learn.microsoft.com/en-us/office/developer-program/microsoft-365-developer-program-faq (2026-09-04) | **Not available** to a normal student |
| **New free Entra workforce tenant** | "Only paid customers can create a new Workforce tenant"; free/trial tenants can't. Otherwise, sign up for an Azure free account [VERIFIED] https://learn.microsoft.com/en-us/entra/fundamentals/create-new-tenant (2026-07-29). The Azure free account requires card and phone verification [INFERRED] | Possible, but **the student must do the signup personally**. Optional; useful only to rehearse the Entra-specific settings |
| **Local Keycloak with fictitious USJ users** | Apache-2.0, **26.7.x** current (26.7.0 released 2026-07-09) [VERIFIED] https://www.keycloak.org/2026/07/keycloak-2670-released ; runs in Docker on Windows; about **1,250 MB RAM** base [VERIFIED] https://www.keycloak.org/high-availability/multi-cluster/concepts-memory-and-cpu-sizing | **Recommended dev/demo IdP.** It also satisfies the brief's "données fictives" rule |
| Dev-only mock (e.g., magic "dev login" button) | Trivial | Only behind a compile-time flag that is **stripped from release builds**, and only for unit tests. Never shown to the jury as "SSO" [INFERRED] |

**Making the swap to USJ a pure config change** (key design; the claim path is VERIFIED from source, the rest is [INFERRED] and must be spiked in week 1):
- In Supabase Auth, an ID token from an **Azure issuer** is parsed by `parseAzureIDToken`, which **keeps every non-standard claim** (`tid`, `oid`, `roles`, `groups`, `acct`, `xms_edov`, …) in `custom_claims`. A **generic OIDC** issuer (e.g., Keycloak) goes through `parseGenericIDToken`, which only maps standard OIDC claims **plus a claim literally named `custom_claims`**. [VERIFIED] https://github.com/supabase/auth/blob/master/internal/api/provider/oidc.go and `provider.go` (`CustomClaims map ... json:"custom_claims"`), master 2026-09-25.
- → **In the dev Keycloak realm, add a protocol mapper that emits a JSON claim `custom_claims: { tid, oid, roles, acct }`.** The downstream shape then matches production Entra exactly, and the role-mapping SQL never changes. [INFERRED]
- Config matrix (dev → prod): the **issuer URL**, client ID/secret, and allowed `tid`. Everything is in `.env`/admin-API calls documented in the deployment guide. No code change.
- **Where to read claims safely:** the provider claims are also copied into `raw_user_meta_data`, **which the user can edit** [VERIFIED, Supabase RLS doc]. So the **custom access token hook** (or a `security definer` function) must derive `app_role` from **`auth.identities.identity_data`** (provider-written) and/or the app's own `user_roles` table. It then writes the result to `app_metadata`/JWT claims. **Never read it from `user_metadata`.** [INFERRED; spike to confirm `identity_data` holds `custom_claims`]

### 4.5 Keycloak as a production broker — pros/cons

- **Pros:** one stable issuer for the app; brokering of **OIDC, SAML 2.0 and social IdPs**; IdP mappers (claim→role, attribute importer, hardcoded role); `kc_idp_hint` to skip the chooser [VERIFIED] https://www.keycloak.org/docs/latest/server_admin/index.html#_identity_broker (26.7.4). It would matter if USJ later adds a SAML IdP, or if other universities join. [INFERRED]
- **Cons:** another Java service for STI to patch, monitor and back up (≥ 1.25 GB RAM, CPU scales with logins) [VERIFIED sizing]; an extra hop and extra attack surface; duplicated user store. Since USJ is plain Entra with OIDC [VERIFIED], a broker adds cost with no benefit on day one. [INFERRED]
- **Decision:** Keycloak in **dev/demo only**. Production uses **Supabase Auth → Entra directly**. Document "Keycloak broker" as an optional architecture variant in case STI mandates SAML or multiple IdPs (Supabase self-host also supports SAML directly, with attribute mapping [VERIFIED]).

### 4.6 Role model

| App role | Source of truth | Notes |
|---|---|---|
| `etudiant` | Entra app role `Etudiant` (group-assigned by STI). Fallback: `@net.usj.edu.lb` + `acct=0` | Fallback marked `role_confidence='domain'` [INFERRED] |
| `enseignant` | Entra app role `Enseignant` | A domain alone cannot separate faculty from PSG → STI groups needed [INFERRED] |
| `psg` | Entra app role `PSG` | Same |
| `moderateur` | App DB (`user_roles`), granted by an admin, with an audit-log entry | Never from the IdP |
| `admin` | App DB, seeded by deployment script (STI accounts) | Break-glass admin documented |

Enforcement lives in RLS policies that use `auth.jwt()->'app_metadata'->>'app_role'` (set by the hook) and `auth.uid()`. Privileged state changes go only through RPCs that check both. [INFERRED]

---

## 5. Architecture proposal

### 5.1 Component diagram (text)

```
                         ┌──────────────────────────────────────────────┐
                         │  Microsoft Entra ID (USJ tenant 2ad96934…)   │   dev/demo: Keycloak realm "usj-dev"
                         └───────────────▲──────────────────────────────┘   (fictitious users, same claim shape)
                                         │ OIDC (confidential web client)
┌─────────────────────┐   HTTPS/TLS 1.2+ │
│ Expo RN app (TS)    │──────────────────┼───────────────────────────────────────────────────────────┐
│ Android + iOS       │                  │                                                           │
│ Expo Router, i18n   │   ┌──────────────┴───────────── USJ server / VM (Docker Compose) ─────────────┐│
│ MapLibre, secure-   │   │ Reverse proxy (Caddy/Nginx: TLS, HSTS, rate limits)                       ││
│ store, notifications│──►│   └─► Supabase API gateway (Envoy)                                        ││
└─────────▲───────────┘   │         ├─ Auth (GoTrue)  ── custom access-token hook → app_role          ││
          │ push          │         ├─ PostgREST  (REST over Postgres, RLS on every table)            ││
          │               │         ├─ Realtime   (private channels: chat, booking status, in-app notif)│
┌─────────┴───────────┐   │         ├─ Storage    (private buckets: avatars, vehicle photos; signed URLs)│
│ FCM (Android) /     │◄──┼─────────├─ Edge Functions (Deno): notify-dispatch, route-compute, moderation││
│ APNs (iOS)          │   │         └─ Studio (admin-only, behind VPN/basic auth)                        ││
│ via Expo Push or    │   │ PostgreSQL 17 + PostGIS + pg_cron (+ Supavisor pooler)                     ││
│ direct HTTP v1/APNs │   │ OSRM (Lebanon OSM extract) – routing   │  Photon/Nominatim (optional geocode)││
└─────────────────────┘   │ GlitchTip (errors) · Uptime Kuma (uptime) · backup job (pg_dump + WAL)     ││
                          └────────────────────────────────────────────────────────────────────────────┘│
  Admin/moderation web console (Expo Router web build or React+Vite) ─────────────────────────────────────┘
  Map tiles: OpenFreeMap public (MVP) → self-hosted OpenFreeMap/PMTiles (prod)
```

- **Tiles:** the public OSM tile servers have "no SLA", may block heavy use, and require a unique User-Agent and ≥ 7-day caching [VERIFIED] https://operations.osmfoundation.org/policies/tiles/ → use **OpenFreeMap**: free, "no limits", **no API key**, MIT, self-hostable, MapLibre-ready [VERIFIED] https://openfreemap.org/ . Also confirmed in verification: OpenFreeMap itself offers **no SLA** ("I don't offer SLA guarantees"), so the public instance is fine for the MVP/demo, and **self-hosted tiles are a production requirement**, not an option.
- **Geocoding:** public Nominatim allows **1 req/s**, and **autocomplete is forbidden** [VERIFIED] https://operations.osmfoundation.org/policies/nominatim/ → design the UX around **campus list + "points de rendez-vous" + pin-drop**, with optional self-hosted **Photon** (Apache-2.0) [VERIFIED license] for search. Nominatim is GPL-3.0 [VERIFIED license].
- **Routing:** **OSRM** (BSD-2-Clause) [VERIFIED license] self-hosted on the Geofabrik Lebanon extract, which is small, so a few hundred MB of RAM is expected [INFERRED]. Valhalla is the alternative [INFERRED MIT].
- **Why not Google Maps:** **[corrected in verification]** The mobile **Maps SDK (Android/iOS) is listed as an "Unlimited" no-cost SKU**, so map display itself would not generate charges [VERIFIED] https://developers.google.com/maps/billing-and-pricing/pricing . The real objections are: (a) "you must set up a billing account to set up a Cloud project" [VERIFIED] https://developers.google.com/maps/get-started ; (b) the adjacent APIs a carpool app needs (Places autocomplete, Directions/Routes, Geocoding) are paid, metered SKUs [INFERRED from the same pricing page structure]; (c) it is proprietary and cannot be self-hosted by USJ. Present it to the jury this way, **not** as "Google Maps costs money", which a jury member could rebut.

### 5.2 Data model sketch (PostgreSQL + PostGIS)

All tables have RLS enabled. `id uuid pk default gen_random_uuid()` and `created_at/updated_at timestamptz` are implied.

| Table | Key columns | Notes / privacy |
|---|---|---|
| `profiles` | `user_id` (= `auth.users.id`), `display_name`, `avatar_path`, `preferred_lang` (`fr`/`en`/`ar`), `faculty_code?`, `bio?`, `is_driver`, `trust_level`, `deleted_at` | No phone number column in the MVP. Profiles are visible only to authenticated members, with minimal fields |
| `user_roles` | `user_id`, `role` (enum), `source` (`idp`/`domain`/`admin`), `granted_by`, `granted_at` | Written only by the hook/RPC/admin |
| `idp_links` | `user_id`, `tid`, `oid`, `last_login_at` | Immutable identity key (Microsoft guidance) |
| `vehicles` | `owner_id`, `make`, `model`, `color`, `seats_total`, `plate_masked` (e.g., `***-456`), `photo_path?`, `verified_at?` | The full plate is optional; if stored, only the owner and moderators can read it |
| `campuses` | `code` (CSM, CFDSS, CST, CSH, CIS, **Campus Charles Corm**, CLN (Tripoli), CLS (Saïda), CZB (Zahlé/Bekaa), plus **SJU Dubai** as `active=false` unless in scope), `name_fr/en/ar`, `location geography(Point)`, `active` | Seed data from https://www.usj.edu.lb/universite/campus.php [VERIFIED in verification: 6 Beirut campuses + 3 regional + Dubai; there is no separate "CSS" code, the social-sciences campus is CFDSS] **[corrected in verification]** |
| `meeting_points` | `name_*`, `location geography(Point)`, `campus_id?`, `kind` (public place / campus gate) | **Privacy by design:** pickups snap to public points, not home addresses [INFERRED] |
| `trips` | `driver_id`, `vehicle_id`, `direction` (`to_campus`/`from_campus`/`other`), `origin geography(Point)`, `origin_label`, `destination geography(Point)`, `campus_id`, `route geography(LineString)`, `route_km`, `departure_at timestamptz`, `flex_minutes`, `seats_offered`, `seats_taken`, `status` (`draft`/`published`/`full`/`cancelled`/`completed`), `recurrence_id?`, `notes`, `women_only?` (policy question) | GiST on `route`, `origin`, `destination`; btree on `(status, departure_at)`; check constraint `seats_taken <= seats_offered` |
| `trip_stops` | `trip_id`, `seq`, `meeting_point_id` or `location`, `eta_offset_min` | Optional declared pickups |
| `recurrence_rules` | `driver_id`, `template` (jsonb trip template), `rrule` (e.g., `FREQ=WEEKLY;BYDAY=MO,WE`), `valid_from/to`, `timezone` = `Asia/Beirut`, `paused` | `pg_cron` materializes occurrences into `trips` 14 days ahead [INFERRED] |
| `booking_requests` | `trip_id`, `passenger_id`, `pickup_point geography(Point)`, `dropoff_point`, `seats`, `status` (`pending`/`accepted`/`declined`/`cancelled_by_passenger`/`cancelled_by_driver`/`expired`/`no_show`), `message?`, `decided_at` | State transitions only through RPCs, with row locks to avoid overbooking (`SELECT … FOR UPDATE`) [INFERRED] |
| `conversations` | `trip_id`, `kind` (`trip_group`/`direct`), `created_by` | A conversation opens only after a request exists (anti-spam) |
| `conversation_members` | `conversation_id`, `user_id`, `last_read_at`, `muted` | Chat RLS: members only |
| `messages` | `conversation_id`, `sender_id`, `body` (text, length-limited), `kind` (`text`/`system`), `deleted_at` | Retention policy (e.g., purge 90 days after trip end) through `pg_cron`; Realtime private channel per conversation |
| `notifications` | `user_id`, `type`, `payload jsonb`, `read_at`, `delivered_push_at` | In-app notification center; source of truth for push |
| `push_tokens` | `user_id`, `platform`, `token`, `provider` (`expo`/`fcm`/`apns`), `last_seen_at` | Revoke on logout |
| `ratings` | `trip_id`, `rater_id`, `ratee_id`, `role` (driver/passenger), `stars 1–5`, `comment?` | Only between participants of a **completed** trip; unique per trip×pair |
| `reports` | `reporter_id`, `target_user_id?`, `trip_id?`, `message_id?`, `category`, `details`, `status` (`open`/`in_review`/`actioned`/`dismissed`), `assigned_to` | Moderator queue |
| `moderation_actions` | `report_id?`, `moderator_id`, `target_user_id`, `action` (`warn`/`suspend`/`ban`/`remove_content`), `until?`, `reason` | |
| `consents` | `user_id`, `kind` (`terms`/`privacy`/`location`/`notifications`), `version`, `granted_at`, `revoked_at` | Proves "consentement explicite" for geolocation |
| `impact_stats` (view/materialized) | per user/campus/month: `shared_km`, `co2_avoided_kg` | Computed from completed trips × passengers × emission factor (documented assumption) |
| `audit_log` | `actor_id`, `action`, `entity`, `entity_id`, `diff jsonb`, `ip_hash?`, `at` | Written by triggers on sensitive tables; append-only (no UPDATE/DELETE grants) |

### 5.3 Trip search approach

1. **Candidate filter (index-backed)**: `status='published'`, `departure_at` within `[t - window, t + window]` (plus the driver's `flex_minutes`), free seats ≥ requested, and campus match for campus trips (expected to be most of them) [INFERRED].
2. **Geo match**: `ST_DWithin(trip.route, :passenger_origin, :radius_m)` (e.g., 1,000–1,500 m; geography, so meters) using the GiST index on `route`. Destination: same campus, or `ST_DWithin(trip.route, :passenger_dest, :radius)`. [INFERRED]
3. **Direction check (corridor matching)**: require `ST_LineLocatePoint(route::geometry, origin::geometry) < ST_LineLocatePoint(route::geometry, dest::geometry)` so the pickup comes before the drop-off along the driver's path. **[corrected in verification]** The `geography` overload of `ST_LineLocatePoint` exists only from **PostGIS 3.4** (it is absent from the 3.3 manual and present from the 3.4 manual), and Supabase's Postgres images ship **PostGIS 3.3.7 (PG 17) / 3.3.2 (PG 15)** [VERIFIED] https://postgis.net/docs/manual-3.3/ST_LineLocatePoint.html vs https://postgis.net/docs/manual-3.4/ST_LineLocatePoint.html ; https://github.com/supabase/postgres/blob/develop/nix/ext/versions.json . So **cast to `geometry` (SRID 4326)** for the ordering test. A planar fraction is fine for "pickup before drop-off" at Lebanon's scale [INFERRED]. Keep `geography` + `ST_DWithin` for the metre-based radius filter (step 2). Also add a `geometry` column or expression index if the fraction is used for ranking.
4. **Rank** by a weighted score: pickup distance to route + time difference + estimated detour (a cheap approximation first; optional exact detour through an OSRM `route` call with the extra waypoint for the top 10) + driver rating. [INFERRED]
5. **Privacy in results**: before a request is accepted, show origin/stop locations **snapped to meeting points or rounded (~300 m)**, and the driver's first name + avatar + rating only. Reveal exact pickup details after acceptance. [INFERRED]
6. The route polyline is computed once at publish time (Edge Function → OSRM) and stored in `trips.route`. [INFERRED]

### 5.4 Scaling notes [INFERRED]

- At 15k users the load is small for Postgres. The only interesting peak is the **morning commute window**: search + requests + chat fan-out.
- PostgREST and Edge Functions are stateless, so they scale horizontally. Supavisor pools connections. Realtime is the component to watch: private-channel RLS cost at join time [VERIFIED caveat].
- Sizing for production: 1 app VM (4 vCPU / 16 GB) + 1 DB VM (4 vCPU / 16 GB, SSD), or one 8 vCPU / 32 GB VM for the pilot. Load-test with k6 using a synthetic 3k-DAU morning profile, and put the results in the docs; this is jury-visible evidence for "passage à l'échelle".
- Keep search queries index-only where possible. Add `EXPLAIN ANALYZE` evidence to the docs.

### 5.5 Environment strategy

| Env | Where | Data | IdP |
|---|---|---|---|
| `local` | Windows + Docker Desktop/WSL2: `supabase start` (CLI) + Keycloak + OSRM containers | Seed script with **fictitious** users/trips (Faker, FR/AR names) | Keycloak `usj-dev` |
| `staging` | Supabase Cloud Free project (kept warm by a CI cron to avoid the 7-day pause) **or** a small VM with the self-host compose | Fictitious only | Keycloak (hosted) → later a USJ **dev** app registration |
| `prod` (post-win) | USJ infrastructure, self-host compose | Real | USJ Entra **prod** app registration |

Separate Entra app registrations for dev and prod follow Microsoft's guidance [VERIFIED reply-url doc]. Secrets never live in the repo: `.env.example` only, plus a secret scanner in CI.

### 5.6 IaC / Docker for a USJ on-prem deploy [INFERRED]

- `deploy/docker-compose.yml`: the pinned Supabase self-host stack (image digests), plus `osrm`, `glitchtip` (web + worker + its own Postgres), `uptime-kuma` and `caddy`. Profiles: `core`, `routing`, `observability`.
- `deploy/.env.example` documenting every variable. `scripts/`: `gen-keys.sh` (JWT keys, per the Supabase docs: "Generate keys and secrets" [VERIFIED]), `migrate.sh` (Supabase CLI `db push` against `DATABASE_URL`), `seed-demo.sh`, `backup.sh`, `restore.sh`, `rotate-keys.sh`.
- An optional Ansible playbook for Ubuntu/RHEL hosts (Docker install, firewall, users, TLS). Kubernetes is out of scope unless STI asks (→ Q-INF-2).
- TLS: USJ already uses **HARICA** certificates (a `HARICA-…` domain-verification TXT record exists on `usj.edu.lb`) [VERIFIED DNS; INFERRED meaning] → the compose must accept STI-provided certificates as well as ACME.

### 5.7 CI/CD on GitHub Actions (free tier)

| Job | Runner | Content |
|---|---|---|
| `lint-typecheck` | ubuntu | ESLint, `tsc --noEmit`, Prettier, i18n key-completeness check (fr/en/ar) |
| `unit` | ubuntu | Jest + React Native Testing Library; Deno tests for Edge Functions |
| `db` | ubuntu | `supabase start` (or a PostGIS service container) → apply migrations → **pgTAP** tests for RLS (every table: anon denied, member allowed only on own rows, moderator paths) and RPC state machines |
| `integration` | ubuntu | API-level tests (supabase-js against the local stack + Keycloak test users): publish → search → request → accept → chat → rate |
| `e2e-android` | ubuntu (KVM emulator) | Maestro flows on an Android emulator; screen recordings as artifacts |
| `e2e-ios` | **macos** (free on a public repo) | prebuild → simulator build → Maestro → video [see §2.4] |
| `security` | ubuntu | CodeQL (free for public repos) [INFERRED], Dependabot, gitleaks, `npm audit`, Semgrep, OWASP ZAP baseline against staging |
| `release` | manual | EAS build/submit (internal/TestFlight) once Apple access exists |

Maestro CLI runs on Windows for Android; iOS runs need Xcode Simulators (macOS) [VERIFIED-2nd] https://docs.maestro.dev/llms.txt . EAS Workflows also has `type: maestro` jobs [VERIFIED] https://docs.expo.dev/eas/workflows/examples/e2e-tests/ (2026-07-22). **[corrected in verification]** They are **not available on the Free plan**; Starter and above pay $0.05 per job plus CI/CD minutes, and Free has 60 CI/CD Workflow minutes in total [VERIFIED] https://expo.dev/pricing . The GitHub Actions `e2e-ios` job is therefore the only $0 iOS E2E path.

### 5.8 Testing stack summary

- **Unit:** Jest + RNTL (UI logic), plus pure-function tests for matching scores and CO₂ math.
- **DB/security:** pgTAP for RLS and RPCs, run against a **real Postgres + PostGIS**, never a mock.
- **Integration:** a local Supabase stack + Keycloak with fictitious users.
- **E2E:** Maestro (Android on Windows/CI, iOS in macOS CI). This is the student's existing strength.
- **Load:** k6 script for the morning peak.
- **Security testing (maps to the brief's OWASP requirement):** OWASP ASVS-oriented checklist for the API + **OWASP MASVS** for the mobile app. Covers token storage in `expo-secure-store`, no service keys in the bundle (only the publishable/anon key), TLS only, no sensitive data in logs, a deep-link validation test, and rate limits on auth/RPC. [INFERRED]

### 5.9 Observability (OSS)

- **GlitchTip** (Sentry-SDK compatible): minimum **256 MB RAM**, 512 MB recommended; needs PostgreSQL 14+, with Valkey/Redis optional [VERIFIED] https://glitchtip.com/documentation/install ; license **MIT** [VERIFIED in verification: GitLab API `glitchtip/glitchtip-backend`, 2026-09-25]. Use `@sentry/react-native` in the app pointed at the GlitchTip DSN [INFERRED], with PII scrubbing on.
- **Self-hosted Sentry** needs **4 cores, 16 GB RAM + 16 GB swap** minimum (32 GB preferred) and uses the **Functional Source License** (converts to Apache-2.0 after 2 years; not OSI-open today) [VERIFIED] https://develop.sentry.dev/self-hosted/ → too heavy and license-ambiguous for this brief. **Choose GlitchTip.**
- **Uptime Kuma** (MIT) [VERIFIED license] for endpoint and cert-expiry monitoring. Postgres slow-query logging. Optional OpenTelemetry traces from Edge Functions to a collector if STI has a stack (→ Q-INF-5).
- Monitoring panel: requests, errors, p95 search latency, push success rate, Realtime connections.

### 5.10 Backups [INFERRED]

- Nightly `pg_dump -Fc` (logical) + continuous WAL archiving (pgBackRest or WAL-G) to USJ storage. **Encrypted** backups, 30-day retention.
- Storage bucket sync (restic). A monthly **restore drill** documented in the runbook, since Supabase's self-host docs do not cover backups [VERIFIED omission].
- Supabase Cloud Free has **no backups** [VERIFIED], so staging data must be disposable.

---

## 6. i18n: FR / EN / AR with RTL

- **Libraries:** `expo-localization` (device locale, `getLocales()[0].textDirection`), `i18next` + `react-i18next` (MIT) [VERIFIED license]. Expo's guide recommends React i18next, Lingui or Intlayer [VERIFIED] https://docs.expo.dev/guides/localization/ (2026-09-07).
- **RTL mechanics in RN:** `expo-localization` config plugin options `supportsRTL` / `forcesRTL`. Runtime switching uses `I18nManager.allowRTL()` / `forceRTL()` **followed by an app reload** (`Updates.reloadAsync()`), and dynamic override "doesn't work in Expo Go" [VERIFIED] (same page). UX: the language picker says "L'application va redémarrer" when switching between LTR and RTL. [INFERRED]
- **Coding rules** [INFERRED]: use only logical styles (`marginStart/End`, `paddingStart/End`, `start/end`, `textAlign: 'auto'`); flip directional icons (back arrows, chevrons) with `I18nManager.isRTL`; never concatenate translated strings; use ICU-style interpolation; Arabic has **6 plural categories**, handled through `Intl.PluralRules` by i18next v21+ (verify Hermes `Intl` coverage in the spike); format dates, numbers and distances with `Intl` using the user locale (decide `ar-LB` digits: Western vs Arabic-Indic → product decision; default to Western digits for plates and times, per common Lebanese usage).
- **Fonts:** an OFL Arabic family (e.g., Noto Sans Arabic / IBM Plex Sans Arabic) with Latin fallback; check line-height clipping of Arabic diacritics.
- **Server side:** store `preferred_lang` in `profiles`. Localize push/notification templates per recipient on the server (Edge Function), not on the device.
- **QA:** a Maestro suite run three times (fr, en, ar), with screenshot diffs for RTL layout; a CI job that fails on missing translation keys.
- For comparison: Flutter switches RTL at runtime without restart [VERIFIED], a small UX edge that does not change the framework decision.

---

## 7. Commercial-dependency justification table (for the documentation)

| Dependency | Why it is needed | Free? | Exit / alternative |
|---|---|---|---|
| Apple Developer Program + APNs | The only way to ship to and push to iPhones | $99/yr (waivable for USJ) [VERIFIED] | None: platform requirement |
| Google Play + FCM | Android distribution and push | Play has a **US$25 one-time** registration fee [VERIFIED in verification] https://support.google.com/googleplay/android-developer/answer/6112435 ; FCM free [INFERRED] | APK/MDM distribution; FCM unavoidable for Google-services push [INFERRED] |
| Expo EAS (Build/Submit/Update) | Convenience cloud builds from Windows | Free tier [VERIFIED] | Local Gradle builds + GitHub Actions/Codemagic for iOS; expo-updates can be self-hosted [INFERRED] |
| Expo Push Service | Unified push API | Free, 600 notif/s/project, contents not stored [VERIFIED] https://docs.expo.dev/push-notifications/faq/ | Direct FCM HTTP v1 + APNs from an Edge Function using native device tokens [VERIFIED] https://docs.expo.dev/push-notifications/sending-notifications-custom/ |
| OpenFreeMap public tiles | Basemap | Free, no key [VERIFIED] | Self-host OpenFreeMap/PMTiles on USJ infra |
| Supabase Cloud (staging only) | Shared test URL | Free tier [VERIFIED] | Not used in prod: self-host |

---

## 8. Week 1–2 validation spikes (de-risk before building features)

1. **Auth spike (highest risk):** Expo SDK 57 dev build on Android. Supabase local stack + Keycloak custom OIDC provider (PKCE, `usjcovoit://` deep link). Keycloak mapper emitting `custom_claims` → confirm it lands in `auth.identities.identity_data` → custom access token hook sets `app_role` → RLS test passes.
2. **iOS CI spike:** public repo → macOS runner (`macos-26`, and assert `xcodebuild -version` ≥ 26.4 [corrected in verification]) → `expo prebuild` + simulator `xcodebuild` + Maestro smoke + video artifact. Record the wall-clock minutes (budget planning if the repo must be private).
3. **Geo spike:** MapLibre RN + OpenFreeMap style; OSRM with the Lebanon extract in Docker; store a route; run the §5.3 corridor query with `EXPLAIN ANALYZE` **on the Supabase Postgres image itself (PostGIS 3.3.x)**, not a generic PostGIS container [corrected in verification].
4. **Self-host spike:** bring up the official Supabase compose on WSL2 with rotated keys and Studio locked down; enable the custom OIDC provider through the admin API; confirm Realtime private channels work.
5. **Push spike:** an Android dev build receives an Expo push and a direct FCM v1 push (iOS waits for Apple access).

---

## 9. Questions for M. Ibrahim El Bitar (ibrahim.bitar2@usj.edu.lb)

**SSO / identity**
- **Q-SSO-1:** Can STI create a **development** app registration in the USJ Entra tenant for competitors (single-tenant, Web redirect to our API callback), or authorize us in writing to create one? When could it be available?
- **Q-SSO-2:** Which user attributes can the app receive? We propose only `openid profile email` + the `acct` optional claim, and **no Microsoft Graph permissions**. Is user consent allowed for these scopes in the USJ tenant, or is admin consent required?
- **Q-SSO-3:** Is `@net.usj.edu.lb` exclusively for **students** and `@usj.edu.lb` for **faculty and PSG**? How can the app reliably tell **enseignant** from **PSG**? Could STI define **app roles** (Étudiant/Enseignant/PSG) assigned to existing security groups?
- **Q-SSO-4:** Should guest/external accounts in the tenant be excluded? Alumni? Staff of affiliated institutions (e.g., Hôtel-Dieu de France)? The USJ Dubai campus?
- **Q-SSO-5:** Are there **Conditional Access / MFA** policies (e.g., compliant device required) that could block sign-in from personal phones through the system browser?
- **Q-SSO-6:** For the jury demo, is it acceptable to authenticate against a **simulated USJ IdP (Keycloak with fictitious users)** if real SSO access isn't granted in time, provided the switch to Entra is a documented config change?
- **Q-SSO-7:** At production time, can STI provide a **test account for Apple/Google app review** (Apple guideline 2.1 requires one)?

**Stores / devices**
- **Q-STORE-1:** Does USJ have an active **Apple Developer Program organization account**? (A "USJ" app by "Université Saint Joseph" seems to have been removed from the App Store.) Could competitors be added to the team or App Store Connect (TestFlight) during the competition, or is an iOS **simulator** demo acceptable? If neither, is a student-paid individual account acceptable?
- **Q-STORE-2:** Does USJ have a **Google Play organization account**? Is distributing the prototype as an APK acceptable for the evaluation?
- **Q-STORE-3:** Preferred bundle ID / app name / use of USJ logo and branding?

**Infrastructure / maintainability**
- **Q-INF-1:** Where would the winning solution be deployed: USJ on-prem (virtualization platform, OS), Azure, or other? Is **Docker/Docker Compose** allowed? Is PostgreSQL acceptable as the database?
- **Q-INF-2:** Is Kubernetes required or preferred? Any reverse-proxy/WAF/certificate standard (we noticed HARICA)?
- **Q-INF-3:** What languages and frameworks does STI maintain today (e.g., .NET, Java, PHP, JS/TS)? Is a **TypeScript (React Native/Expo) + PostgreSQL/Supabase** stack acceptable for handover?
- **Q-INF-4:** Is **self-hosted Supabase** (open source, Apache-2.0/MIT) acceptable, or does STI prefer a conventional custom API?
- **Q-INF-5:** Does STI have existing monitoring/logging (e.g., Grafana, ELK, SIEM) we should integrate with?
- **Q-INF-6:** Are these free third-party services acceptable if justified: Expo EAS free tier (builds), Expo Push (free), FCM/APNs (unavoidable), OpenFreeMap tiles?

**Repository / licensing / delivery**
- **Q-REPO-1:** May the source code be in a **public GitHub repository** during the competition (it enables free macOS CI for iOS builds and tests), or must it remain private until delivery?
- **Q-REPO-2:** Which license or IP terms should the code carry at delivery (USJ may "utiliser, adapter et faire évoluer")? What delivery format (Git repo transfer, archive)?

**Security & data protection**
- **Q-SEC-1:** Which security standard will STI validate against (OWASP ASVS/MASVS level, pentest, code review)? Can we get the checklist early?
- **Q-SEC-2:** Data-residency constraints: can the **staging/demo** backend (fictitious data only) run on a cloud provider outside Lebanon (e.g., Supabase Cloud in the EU)?
- **Q-SEC-3:** Are there data-retention requirements for chats, trips and logs? Is there a DPO or privacy policy template to align with (Lebanese Law 81/2018)?
- **Q-SEC-4:** Moderation: which USJ office would act as moderator/admin, and what escalation is expected for abuse reports?

**Evaluation / presentation**
- **Q-EVAL-1:** Presentation date, duration and format? Can we mirror phones on a projector? Will jury members install the app themselves (APK / TestFlight invitations)?
- **Q-EVAL-2:** Evaluation criteria weighting (fiabilité, ergonomie, innovation, maintenabilité, déployabilité)?
- **Q-EVAL-3:** Which campuses must be supported (Beirut campuses, regional centers in the North, South and Bekaa, Dubai)? Is there an official list with coordinates or parking/gate locations?
- **Q-EVAL-4:** Is the use of AI coding assistants permitted, and should it be disclosed in the documentation?

---

## 10. Risks (with mitigations)

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | No USJ Entra access before the deadline | Med / High | Keycloak dev IdP with an identical claim shape; swap-by-config documented and demonstrated; ask Q-SSO-1 in week 1 |
| R2 | No Apple Developer access → no real-iPhone demo, no APNs | Med / High | iOS CI videos + Appetize + borrowed Mac; $99 individual fallback decided by 2026-11-15; in-app notification center |
| R3 | EAS free queue delays (90+ min) or the 15 iOS builds/month cap near the demo | Med / Med | GitHub Actions macOS (public repo) + Codemagic 500 min; build off-peak; optional $19 Starter month |
| R4 | Repo must stay private → macOS CI minutes limited | Med / Med | Codemagic free minutes; fewer iOS CI runs (nightly only); EAS simulator builds |
| R5 | Supabase self-host judged too heavy by STI (~12 containers) | Med / Med | Pinned compose, health checks, runbooks, backup/restore drill; document the Postgres-first exit path to a custom API |
| R6 | Role mapping needs STI (app roles/groups); domain heuristics are weak | High / Med | Domain fallback flagged low-trust; admin verification queue; never authorize on email |
| R7 | Claim-passthrough behaviour of generic OIDC differs from Azure | Med / Med | Week-1 spike; `custom_claims` mapper trick; read claims from identities, not user_metadata |
| R8 | Expo SDK churn (SDK 58 scene lifecycle, iOS 27 SDK) mid-project | Low / Med | Pin SDK 57 ≥ 57.0.17; upgrade only after submission |
| R9 | OSM tile/Nominatim policy violations or outages | Low / Med | OpenFreeMap; self-hosted OSRM/Photon; offline campus/meeting-point lists |
| R10 | Android developer verification (global 2027) complicates APK pilots | Low→Med / Med | USJ Play org account and internal testing track |
| R11 | Privacy failure (exact home addresses, phone numbers exposed) | Med / High (security review) | Meeting points, location rounding before acceptance, no phone field, consent table, retention jobs, audit log |
| R12 | Realtime/RLS performance at the morning peak | Low / Med | k6 load test; simple RLS on `realtime.messages`; per-conversation private channels |
| R13 | Single-person bus factor / time overrun | High / High | Strict MVP scope; spikes first; CI evidence; docs written alongside the code |

---

## 11. Unknowns (not resolvable from public sources)

1. Whether USJ allows user app registration and user consent in its tenant, and whether Conditional Access/MFA affects mobile sign-in.
2. The exact semantics of `net.usj.edu.lb` vs `usj.edu.lb`, and whether STI groups exist to separate étudiant / enseignant / PSG.
3. Whether USJ has an **active** Apple Developer org account and a Google Play org account, and whether competitors can be added.
4. STI's hosting platform (on-prem virtualization vs Azure), Docker policy and in-house language stack.
5. How the GitHub Free plan's included minutes are consumed by macOS runners on private repos (the multiplier is not stated in current docs).
6. Appetize free-tier exact minutes and session limits (only secondary sources).
7. Whether `auth.identities.identity_data` carries `custom_claims` for the custom-OIDC path in self-hosted Supabase (needs the spike).
8. ~~EAS Workflows (Maestro jobs) pricing and allowance on the Free plan.~~ Resolved in verification: not available on Free; $0.05/job + minutes on Starter+ (https://expo.dev/pricing).
9. Whether Expo will ever get Expo Go SDK 55+ approved on the App Store (irrelevant if we use dev builds).
10. Jury evaluation weighting and presentation logistics.

---

## 12. Source index (fetched 2026-09-25 unless noted)

- Expo SDK 57 changelog (2026-06-30): https://expo.dev/changelog/sdk-57
- Expo SDK 56 changelog (2026-05-21): https://expo.dev/changelog/sdk-56
- Expo SDK 55 changelog: https://expo.dev/changelog/sdk-55
- Expo Go and the App Store (2026-05-04): https://expo.dev/changelog/expo-go-and-app-store-may-2026
- Upgrading to SDK 56: https://expo.dev/blog/upgrading-to-sdk-56
- Expo pricing: https://expo.dev/pricing
- EAS simulator builds (mod. 2024-07-01): https://docs.expo.dev/build-reference/simulators/
- Development builds intro (2026-09-10): https://docs.expo.dev/develop/development-builds/introduction/
- EAS build setup (2026-09-03): https://docs.expo.dev/build/setup/
- App credentials (2026-07-29): https://docs.expo.dev/app-signing/app-credentials/
- Expo authentication guide (2026-09-25): https://docs.expo.dev/guides/authentication/
- Expo localization (2026-09-07): https://docs.expo.dev/guides/localization/
- Expo push FAQ (2026-09-03): https://docs.expo.dev/push-notifications/faq/
- Expo push setup (2026-07-28): https://docs.expo.dev/push-notifications/push-notifications-setup/
- Direct FCM/APNs (2026-07-28): https://docs.expo.dev/push-notifications/sending-notifications-custom/
- EAS Workflows Maestro (2026-07-22): https://docs.expo.dev/eas/workflows/examples/e2e-tests/
- react-native-maps in Expo: https://docs.expo.dev/versions/latest/sdk/map-view/
- EAS build queues: https://github.com/expo/fyi/blob/main/eas-build-queues.md
- MapLibre RN: https://github.com/maplibre/maplibre-react-native ; Expo setup: https://maplibre.org/maplibre-react-native/docs/setup/expo
- Apple memberships: https://developer.apple.com/support/compare-memberships/ ; enroll: https://developer.apple.com/programs/enroll/ ; fee waivers: https://developer.apple.com/help/account/membership/fee-waivers/ ; forum (push on personal teams): https://developer.apple.com/forums/thread/718388 ; App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Android developer verification: https://developer.android.com/developer-verification ; Play testing requirement: https://support.google.com/googleplay/android-developer/answer/14151465
- GitHub Actions billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions ; runner pricing: https://docs.github.com/en/billing/reference/actions-runner-pricing ; 2026-01-01 changelog: https://github.blog/changelog/2026-01-01-reduced-pricing-for-github-hosted-runners-usage/
- Codemagic pricing (2026-09-21): https://docs.codemagic.io/billing/pricing/
- MacinCloud PAYG: https://www.macincloud.com/pages/payg.html
- Appetize iOS uploads: https://docs.appetize.io/platform/app-management/uploading-apps/ios
- Kotlin Multiplatform quickstart (2026-07-21): https://kotlinlang.org/docs/multiplatform/quickstart.html
- Compose Multiplatform 1.8.0: https://blog.jetbrains.com/kotlin/2025/05/compose-multiplatform-1-8-0-released-compose-multiplatform-for-ios-is-stable-and-production-ready/
- .NET MAUI Pair to Mac: https://learn.microsoft.com/en-us/dotnet/maui/ios/pair-to-mac?view=net-maui-10.0
- Ionic commercial products announcement: https://ionic.io/blog/important-announcement-the-future-of-ionics-commercial-products ; https://capawesome.io/alternatives/ionic-appflow/
- Flutter i18n (2026-09-02): https://docs.flutter.dev/ui/internationalization
- Supabase pricing: https://supabase.com/pricing ; pausing: https://supabase.com/docs/guides/platform/free-project-pausing ; self-host Docker: https://supabase.com/docs/guides/self-hosting/docker ; SAML self-host: https://supabase.com/docs/guides/self-hosting/self-hosted-saml-sso ; custom OIDC (self-host): https://supabase.com/docs/guides/self-hosting/self-hosted-custom-oauth-providers ; custom OIDC blog (2026-04-08): https://supabase.com/blog/custom-oauth-oidc-providers ; Azure provider: https://supabase.com/docs/guides/auth/social-login/auth-azure ; Keycloak provider: https://supabase.com/docs/guides/auth/social-login/auth-keycloak ; native deep linking: https://supabase.com/docs/guides/auth/native-mobile-deep-linking ; PKCE: https://supabase.com/docs/guides/auth/sessions/pkce-flow ; RLS: https://supabase.com/docs/guides/database/postgres/row-level-security ; access-token hook: https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook ; Realtime authorization: https://supabase.com/docs/guides/realtime/authorization ; PostGIS: https://supabase.com/docs/guides/database/extensions/postgis
- Supabase Auth source (master, 2026-09-25): https://github.com/supabase/auth/blob/master/internal/api/provider/azure.go , https://github.com/supabase/auth/blob/master/internal/api/provider/oidc.go , https://github.com/supabase/auth/blob/master/internal/api/provider/provider.go
- Microsoft Learn: redirect URIs (2026-06-15) https://learn.microsoft.com/en-us/entra/identity-platform/reply-url ; user consent (2026-08-04) https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent ; delegate app roles (2026-02-19) https://learn.microsoft.com/en-us/entra/identity/role-based-access-control/delegate-app-roles ; app roles (2026-09-25) https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-app-roles-in-apps ; optional claims (2026-08-20) https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference ; ID token claims (2026-06-15) https://learn.microsoft.com/en-us/entra/identity-platform/id-token-claims-reference ; M365 Dev Program FAQ (2026-09-04) https://learn.microsoft.com/en-us/office/developer-program/microsoft-365-developer-program-faq ; create tenant (2026-07-29) https://learn.microsoft.com/en-us/entra/fundamentals/create-new-tenant
- USJ public tenant metadata (observed 2026-09-25): https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration ; https://login.microsoftonline.com/net.usj.edu.lb/v2.0/.well-known/openid-configuration ; getuserrealm (Managed); DNS MX/TXT via https://dns.google/resolve
- USJ Wi-Fi/eduroam page (domains): https://www.usj.edu.lb/etudiants/wifi.php ; campuses: https://www.usj.edu.lb/universite/campus.php ; THE profile: https://www.timeshighereducation.com/world-university-rankings/universite-saint-joseph-de-beyrouth
- RFC 8252: https://www.rfc-editor.org/rfc/rfc8252
- Keycloak 26.7.0 release: https://www.keycloak.org/2026/07/keycloak-2670-released ; brokering docs: https://www.keycloak.org/docs/latest/server_admin/index.html#_identity_broker ; sizing: https://www.keycloak.org/high-availability/multi-cluster/concepts-memory-and-cpu-sizing
- PocketBase: https://github.com/pocketbase/pocketbase ; Appwrite: https://github.com/appwrite/appwrite
- Firebase pricing: https://firebase.google.com/pricing
- Google Maps billing: https://developers.google.com/maps/billing-and-pricing/overview
- OSM tile policy: https://operations.osmfoundation.org/policies/tiles/ ; Nominatim policy: https://operations.osmfoundation.org/policies/nominatim/ ; OpenFreeMap: https://openfreemap.org/
- PostGIS ST_LineLocatePoint: https://postgis.net/docs/ST_LineLocatePoint.html
- Sentry self-hosted: https://develop.sentry.dev/self-hosted/ ; GlitchTip install: https://glitchtip.com/documentation/install
- Maestro docs index: https://docs.maestro.dev/llms.txt
- Licenses of supabase/*, PostgREST, keycloak, appwrite, pocketbase, maplibre-react-native, OSRM, Photon, Nominatim, Maestro, expo, react-i18next and uptime-kuma: GitHub REST API `GET /repos/{owner}/{repo}`, 2026-09-25.
- Job-market signal (weak): https://www.bayt.com/en/lebanon/jobs/react-native-developer-jobs/ , https://www.bayt.com/en/lebanon/jobs/flutter-programmer-jobs/ ; Stack Overflow survey: https://survey.stackoverflow.co/

---

## Verification (adversarial fact-check)

**Method.** Performed on 2026-09-25 by an adversarial reviewer. The goal was to *refute* the decision-critical claims using primary sources: vendor pricing and docs pages, Apple/Google/Microsoft official pages, upstream source code, and public metadata endpoints (plain GET only; no sign-ups or log-ins). Where the primary source did not state the claim, the verdict is **unverifiable**, even if the claim is probably true. Inline fixes above are marked **[corrected in verification]**.

**Verdict counts (29 claims checked):** 21 confirmed (several with new constraints) · 5 wrong · 1 outdated · 2 unverifiable. Sub-claims that could not be verified are also flagged inside rows 7 and 11.

### Decision-critical claims

| # | Claim (as written above) | Verdict | Correction / nuance | Primary source |
|---|---|---|---|---|
| 1 | Expo SDK 57 released 2026-06-30 with RN 0.86 / React 19.2 | **Confirmed** | n/a | https://expo.dev/changelog/sdk-57 |
| 2 | `expo@57.0.17` (RN 0.86.3) fixed the Hermes V1 **memory** regression | **Wrong** | The memory regression (inherited from SDK 56; affects worklets/reanimated) was fixed in **57.0.9** (RN 0.86.2). 57.0.17 fixed a **dev startup-time** regression. 57.0.23 adds opt-in scene support. Pinning ≥ 57.0.17 is still correct | https://expo.dev/changelog/sdk-57 |
| 3 | SDK 56: RN 0.85, min iOS 16.4, min Xcode 26.4; SDK 54 last Legacy-Arch SDK; `newArchEnabled` removed in 55 | **Confirmed** | n/a | https://expo.dev/changelog/sdk-56 ; https://expo.dev/changelog/sdk-55 |
| 4 | App Store Expo Go stuck at SDK 54; `eas go` needs a paid Apple membership | **Confirmed** | n/a (post dated 2026-05-04) | https://expo.dev/changelog/expo-go-and-app-store-may-2026 |
| 5 | EAS Free: 15 Android + 15 iOS builds/mo, low-priority queue, 45-min timeout, 1 concurrency, 1K MAU Update; Starter $19, Production $199 | **Confirmed** | New fact: **EAS Maestro E2E jobs are not available on Free** ($0.05/job + minutes on Starter+); Free has 60 CI/CD minutes. This resolves former unknown #8 | https://expo.dev/pricing |
| 6 | EAS iOS **simulator** builds need no Apple Developer account; physical-iPhone builds need a paid account | **Confirmed** | n/a | https://docs.expo.dev/build-reference/simulators/ ; https://docs.expo.dev/develop/development-builds/introduction/ |
| 7 | GitHub Actions: standard runners (incl. macOS) free on public repos; macOS $0.062/min; up to 39% cut on 2026-01-01 | **Confirmed**, with a **missing constraint** | The `macos-15` image has at most **Xcode 26.3** (default 16.4), which is **below the SDK 56+ minimum (26.4)**. Use `macos-26`/`macos-latest` (Xcode 26.6 default, iOS 26.x simulators). The "self-hosted runner fee postponed" part is not in the changelog → unverifiable | https://docs.github.com/en/billing/concepts/product-billing/github-actions ; https://docs.github.com/en/billing/reference/actions-runner-pricing ; https://github.com/actions/runner-images |
| 8 | MacinCloud PAYG usable for emergency Xcode debugging | **Outdated / likely wrong for this stack** | PAYG lists only macOS Sequoia 15.x / Sonoma / Ventura. Xcode 26.4–26.6 require **macOS Tahoe 26.2+**, and Xcode 27 requires Tahoe 26.6+. Confirm a Tahoe image exists before buying | https://www.macincloud.com/pages/payg.html ; https://developer.apple.com/xcode/system-requirements/ |
| 9 | Codemagic: 500 free macOS M2 min/mo (personal, not Teams); $0.095/min after | **Confirmed** | Upgraded from VERIFIED-2nd | https://docs.codemagic.io/billing/pricing/ (2026-09-21) |
| 10 | Apple: $99/yr; free Personal Team = 7-day profiles, 10 App IDs, 3 devices, 3 apps/device, no TestFlight/APNs; org enrollment needs D-U-N-S, legal authority, domain email, website; org name shown as seller | **Confirmed** | n/a | https://developer.apple.com/programs/enroll/ ; https://developer.apple.com/support/compare-memberships/ |
| 11 | Fee waiver is available to accredited educational institutions (legal entities), not individuals | **Confirmed** | The page has no country list, so Lebanon is not excluded; but Apple's example accreditation bodies are US/EU/China. Whether a Lebanese Ministry of Education accreditation qualifies is an Apple decision → keep as a question for STI | https://developer.apple.com/help/account/membership/fee-waivers/ |
| 12 | App Review 4.8 education/enterprise exemption; 2.1(a) demo account; 5.1.1(v) in-app account deletion | **Confirmed** | New related fact: since 2026-04-28, App Store uploads must be built with Xcode 26 / iOS 26 SDK | https://developer.apple.com/app-store/review/guidelines/ ; https://developer.apple.com/news/upcoming-requirements/ |
| 13 | Google Play: new personal accounts need 12 testers × 14 days; **organization accounts exempt** | **Unverifiable** (exemption part) | The 12×14 rule is confirmed. The page is scoped to *personal* accounts and never mentions organizations, so the exemption is implied, not stated | https://support.google.com/googleplay/android-developer/answer/14151465 |
| 14 | Android developer verification: 2026-09-30 in BR/ID/SG/TH, global 2027+; limited-distribution accounts up to 20 devices | **Confirmed** | Also stated: an "advanced flow" will let power users still sideload unverified apps | https://developer.android.com/developer-verification |
| 15 | Ionic Appflow EOL 2027-12-31 and **no new Appflow apps after 2026-10-01** | **Wrong** (the date part) | EOL 2027-12-31 is confirmed. The 2026-10-01 date is not in the primary sources. New-customer sales ended at the 2025-02-11 announcement | https://ionic.io/blog/important-announcement-the-future-of-ionics-commercial-products ; https://capawesome.io/alternatives/ionic-appflow/ |
| 16 | Supabase Cloud Free: 2 projects, paused after 1 week, 500 MB DB, 1 GB storage, 5 GB egress, 50k MAU, 500k Edge invocations, 200 Realtime conns, 2M msgs, no backups, 1-day logs, SAML not on Free; Pro from $25; restore within 1 year | **Confirmed** | SAML is on Pro (50 MAU included, then $0.015/MAU) | https://supabase.com/pricing ; https://supabase.com/docs/guides/platform/free-project-pausing |
| 17 | Self-host: Envoy gateway; 4 GB/2 cores/40 GB minimum; 8 GB/4 cores recommended; logs off by default; no backup docs | **Confirmed** | Kong is an optional override. Recommended disk is 80 GB+. Compose pins Postgres **17.6** and GoTrue v2.196.0 | https://supabase.com/docs/guides/self-hosting/docker ; https://github.com/supabase/supabase/blob/master/docker/docker-compose.yml |
| 18 | Custom OIDC providers launched 2026-04-08, PKCE by default, issuer discovery, 3/project on Cloud; unlimited on self-host via `GOTRUE_CUSTOM_OAUTH_MAX_PROVIDERS` (0 = unlimited); created through the admin API | **Confirmed** | The self-host doc says ID-token claims land in `user_metadata` (the Telegram example) → reinforces the §4.4 rule: never authorize from `user_metadata` | https://supabase.com/blog/custom-oauth-oidc-providers ; https://supabase.com/docs/guides/self-hosting/self-hosted-custom-oauth-providers |
| 19 | Supabase Azure provider rejects ID tokens whose issuer ≠ configured tenant; Azure path keeps `tid/oid/roles/groups/acct/xms_edov` in `custom_claims`; generic OIDC maps standard claims + `custom_claims` | **Confirmed** (source read) | The code-exchange path (`GetUserData`) runs the issuer check. The Azure claim filter removes only `aud, iss, iat, nbf, exp, c_hash, at_hash, aio, nonce, rh, uti, jti, ver, sub, name, preferred_username`, so `tid/oid/roles/acct` survive | https://github.com/supabase/auth/blob/master/internal/api/provider/azure.go ; .../oidc.go |
| 20 | USJ: `usj.edu.lb` and `net.usj.edu.lb` → same Entra tenant `2ad96934-43e5-41c2-9761-f335fe214cc3`, region AS, `NameSpaceType: Managed`, brand "University of Saint Joseph"; MX = Exchange Online Protection; HARICA TXT | **Confirmed** (re-fetched live) | n/a | https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration ; getuserrealm.srf ; https://dns.google/resolve |
| 21 | Wi-Fi page: authenticate with @usj.edu.lb **and** @net.usj.edu.lb; student-vs-staff split is inferred | **Confirmed** | The page addresses "étudiants, enseignants et personnel" together and gives **no** role split → Q-SSO-3 stays essential | https://www.usj.edu.lb/etudiants/wifi.php |
| 22 | Entra: `acct` 0 = member, 1 = guest; never authorize on `email`/`upn`/`preferred_username`; key on `oid` (+`tid`); groups overage at 200 (JWT) | **Confirmed** | `oid` requires the `profile` scope (already requested). `xms_edov` is only emitted if `email` is present | https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference ; https://learn.microsoft.com/en-us/entra/identity-platform/id-token-claims-reference |
| 23 | M365 Dev Program E5 sandbox unavailable to a normal student; new workforce tenant only for paid customers | **Confirmed** | Eligibility is Visual Studio Pro/Enterprise, ISV Success/MAICPP partners, or Premier/Unified; a billing account is mandatory; tenants may be recreated every 90 days | https://learn.microsoft.com/en-us/office/developer-program/microsoft-365-developer-program-faq ; https://learn.microsoft.com/en-us/entra/fundamentals/create-new-tenant |
| 24 | `ST_LineLocatePoint` supports `geography` (used in the corridor query) | **Wrong for Supabase** | The geography overload exists only from **PostGIS 3.4**. Supabase ships **PostGIS 3.3.7 (PG17) / 3.3.2 (PG15)** → the query as written fails. Cast to `geometry` (fixed inline in §5.3) | https://postgis.net/docs/manual-3.3/ST_LineLocatePoint.html ; https://postgis.net/docs/manual-3.4/ST_LineLocatePoint.html ; https://github.com/supabase/postgres/blob/develop/nix/ext/versions.json |
| 25 | Google Maps rejected because the SDK needs a billing-linked key = paid dependency | **Wrong** (framing) | The Maps SDK for Android/iOS is an **"Unlimited" no-cost SKU**. A billing account *is* required to create the Cloud project. Justify rejection by the billing account, paid Places/Routes/Geocoding and no self-hosting, not by map-load cost | https://developers.google.com/maps/billing-and-pricing/pricing ; https://developers.google.com/maps/get-started |
| 26 | OpenFreeMap: free, no limits, no key, MIT, self-hostable; OSM tiles: no SLA, may block, UA + ≥7-day cache; Nominatim: 1 req/s, no autocomplete | **Confirmed** | Add: **OpenFreeMap also has no SLA** → self-hosted tiles are required for production | https://openfreemap.org/ ; https://operations.osmfoundation.org/policies/tiles/ ; https://operations.osmfoundation.org/policies/nominatim/ |
| 27 | Firebase SAML/OIDC: 50 MAU free then ≈ $0.015/MAU | **Unverifiable** (rate) | The 50-MAU free tier is confirmed; the per-MAU rate is not on the Firebase page. $0.015 matches **Supabase's** SAML overage, so the figure may be cross-contaminated. The disqualification of Firebase does not depend on it | https://firebase.google.com/pricing |
| 28 | THE: USJ 8,540 students, 8.4:1 student-staff ratio | **Confirmed**, with a caveat | These are THE WUR 2026 figures (plus 13% international, 60:40 F:M). USJ's own headcount could not be read (the numbers are images) → ask STI for real account counts | https://www.timeshighereducation.com/world-university-rankings/universite-saint-joseph-de-beyrouth |
| 29 | Campus codes "CST, CSM, CSH, CSS/CFDSS, CIS, CLN, CLS, CZB" | **Wrong** (minor) | The list is 6 Beirut campuses (CSM, CFDSS, CST, CSH, CIS, **Campus Charles Corm**) + CLN, CLS, CZB + **SJU Dubai**; there is no "CSS" code. Fixed inline | https://www.usj.edu.lb/universite/campus.php |

**Also re-confirmed (lower stakes):** Expo Push 600 notif/s/project, free, contents not stored; no push in Expo Go since SDK 53 (https://docs.expo.dev/push-notifications/faq/). Expo Go cannot test OAuth/OIDC (https://docs.expo.dev/guides/authentication/). Keycloak 26.7.0 released 2026-07-09; 1,250 MB base RAM; 1 vCPU per 15 password logins/s (keycloak.org). Sentry self-hosted needs 4 cores / 16 GB + 16 GB swap / 20 GB disk under FSL → Apache-2.0 after 2 years (https://develop.sentry.dev/self-hosted/). GlitchTip 256 MB min / 512 MB rec, PG 14+, **MIT** (GitLab API). Realtime private channels via RLS on `realtime.messages`, with a latency caveat (https://supabase.com/docs/guides/realtime/authorization). Appetize accepts only zipped simulator `.app` builds. MacinCloud PAYG starts at $1/h with 25-hour/7-day prepaid credits that expire after 60 days without login. Google Play fee is US$25 one-time. No active App Store listing for USJ in the Lebanon storefront (iTunes lookup id828959889 → 0; searches "USJ Beyrouth", "Université Saint-Joseph de Beyrouth" → 0), and a Play search found no USJ-Beirut developer (weak evidence: US-based fetch).

### Knock-on effects for the plan

1. **Every iOS build path must run macOS Tahoe 26.2+ with Xcode ≥ 26.4.** This covers the GitHub runner label (`macos-26`), Codemagic's machine image, MacinCloud and any borrowed Mac. Add it to spike #2 (§8) as an explicit acceptance check.
2. **Spike #3 (geo) must run the corridor query on the actual Supabase Postgres image (PostGIS 3.3.x)**, not on a vanilla `postgis/postgis:17-3.5` container, or the 3.4-only geography overload will hide the bug.
3. **EAS Workflows cannot run Maestro for free**, so the GitHub Actions `e2e-ios` job on a public repo is the only $0 iOS E2E evidence path. This makes Q-REPO-1 (public repo allowed?) even more important.
4. Rephrase the Google Maps rejection in the documentation (see §5.1) so the jury cannot rebut it.

### Important missing topics (not covered by this track)

- **Xcode/macOS compatibility matrix** per build path, plus the April-2027-style "must build with Xcode 27 / iOS 27 SDK" risk after adoption (SDK 57's scene-lifecycle opt-in at 57.0.23 is the bridge). Not needed for the January demo, but relevant to STI's maintenance plan.
- **Supabase self-host upgrade and patching cadence**: how STI pins images, applies CVE fixes, rotates JWT keys and upgrades Postgres major versions. STI's security review will ask.
- **Extension-version inventory** for the chosen Postgres image (PostGIS, pg_cron, pgTAP, pgsodium/vault), so no query or migration depends on a newer version than the image ships.
- **Android devices without Google Play Services** (e.g., Huawei): FCM push will not arrive. A fallback through the in-app notification center or polling is needed; the share of such devices in the USJ community is unknown.
- **Network and power reliability in Lebanon**: offline caching of trips/meeting points, optimistic UI, retry/queue for requests, and Realtime reconnection behaviour.
- **Accessibility** (screen readers, dynamic type, contrast, RTL + VoiceOver/TalkBack) as part of "ergonomique".
- **Store account ownership and transfer mechanics** (Apple app transfer, Play app transfer) if Plan 2 (student-owned account) is used.
- **Email/Teams notifications fallback** through USJ Microsoft 365 (e.g., Graph `sendMail` would need an admin-consented permission, which is a trade-off against the "no Graph permissions" stance).
- **Data-protection law mapping** (Lebanese Law 81/2018 on electronic transactions and personal data) to concrete retention and consent features. It is only referenced as a question here, and should be verified by the legal/privacy track.
- **Load-test design for Realtime** specifically: concurrent private-channel joins at the morning peak versus RLS complexity.
