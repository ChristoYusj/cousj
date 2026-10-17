# 07 — Synthesis: completeness audit, decisions, risks and unknowns

| | |
|---|---|
| Prepared | 2026-09-25 (completeness-critic and synthesis pass over tracks 01–06) |
| Inputs | `../00-brief-verbatim.md` (single source of truth) and research files `01`–`06` including their verification sections |
| Companion | `../questions-for-el-bitar.md`: the single deduplicated question list and the draft French email (not sent) |
| Legend | **[V]** verified (a source was read; URL given here or in the cited track) · **[I]** inferred (reasoning) · **[U]** unknown, so it becomes a question (Q-ID refers to `questions-for-el-bitar.md`) |
| Method note | The session's WebSearch budget was already used up (200/200), so this pass used direct WebFetch/curl GETs of primary pages and public source code. Nothing was signed in to, submitted or sent. |

**How to use this file.** Part A says what the research covers, what it missed, and how the conflicts between tracks are settled. Part B is what the plan should be built on: facts (B.1), the stack and architecture (B.2), risks (B.3) and open unknowns (B.4). Where this file and an earlier track disagree, **this file wins**, because it settles the conflict on purpose (see A.4).

---

## Part A — Completeness audit

### A.1 Coverage of the brief's requirement rows (matrix from `01` §1)

Status key: **Covered** = researched with verified facts and a concrete design. **Partial** = design exists but a key fact is missing or a decision depends on USJ. **Gap** = not researched before this pass.

| Group (rows in `01`) | Covered by | Status | What is still missing, and where it goes |
|---|---|---|---|
| Audience C-01..C-03 (students, teachers, PSG) | 02 §2–3 (population, domains), 05 §6 (roles), 06 (a11y, Arabic) | **Partial** | How to tell teachers from PSG in the token; whether every PSG member has an account **and a smartphone**; HDF / Dubai / alumni scope → **Q-B3 (blocking)**. Entra group assignment needs a P1 licence (new, A.2 #1) |
| Deliverable level L-01..L-03 (MVP, scale, real deployment) | 03 §3–5 (backend, sizing, compose, CI), 04 §8 (cost) | **Covered** | Where production would run is USJ's call → **Q-F1 (blocking)** |
| Core features F-00..F-12 | 03 §5 (data model, search), 04 §3/§5/§6 (routing, chat, push), 05 §6 (RPCs, RLS), 06 §3–4 (flows, state machines) | **Covered**, except **F-11/F-12 on iOS** | iOS push is impossible without a paid or waived Apple membership → **Q-B2 (blocking)**. The in-app notification centre is the fallback |
| Optional extras O-00..O-13 | 06 §3.3 (tiered), 04 §4 (CO₂), 05 (ratings, moderation), 02 (campuses, calendar) | **Covered** | Driver verification beyond SSO → Q-C12; the official campus data source → Q-B8 |
| Constraints C-04..C-10 (Android, iOS, USJ-only, free/OSS, justify paid, full source) | 03 §1–2 and §7, 04 §8, 01 §3.4 | **Partial** | C-05 (iOS) depends on the Apple account. C-06 (web/PWA) is **resolved: dropped** (A.4 #3). C-04 low-end Android: SDK 57 min Android 7 [V, 04 V10]; a test device is a plan item |
| Security S-00..S-24 | 05 (full control matrix, threat model, RLS matrix, SDLC), 01 §1.6 | **Covered** | STI's validation standard → Q-D4. Entra **client-secret policy** is new (A.2 #4). CSRF on the console: N/A with bearer tokens and no cookies [I]; keep console tokens in memory/sessionStorage and rely on a strict CSP |
| Deliverables L-04..L-10 | 01 §1.7 and §3.4, 06 §6.6 | **Partial** | Submission format, and whether a video is accepted → Q-D1/Q-D2. The Exchange 35 MB limit is now known (A.2 #8) |
| Modalities M-01..M-11 (eligibility, deadline, IP) | 01 §1.8 and §3 | **Partial** | AI-assistance rule and eligibility → **Q-A1 (blocking)**. The IP clause and licence → Q-A4. Deadline time zone verified: UTC+2, a Monday [V, 01 V2] |
| Handover H-01..H-05 | 01 §3.3, 06 §5.3 | **Partial** | Results date, format, hours and paid scope → Q-F4 |
| Judging signals J-01..J-13 | 01 §2 (rubric), 06 §0.1 and §6 | **Partial** | Real jury and grid → Q-E1. **J-01 reliability under Lebanese connectivity** had no research at all; it is now handled by design only (offline trip-day card, retry queue, Realtime reconnect, small payloads) [I] |

**Missing topics raised by the six verifiers, and what happened to them:**

| Topic (raised by) | Outcome in this pass |
|---|---|
| Entra app-role assignment needs Entra ID P1? (01) | **Closed [V]**, A.2 #1 |
| Supabase session time-boxing is paid-only (05) | **Closed [V]**: paid only on Supabase Cloud; free on self-host (A.2 #2) |
| Developing SSO before STI registers the app (05, 01) | **Resolved by decision** (A.4 #4) + A.2 #3 (a new tenant-pin caveat) |
| Entra client-secret lifecycle (05) | **Closed [V]**, A.2 #4 |
| Extension inventory of the Supabase image (03) | **Closed [V]**, A.2 #5 |
| PWA / web fallback feasibility (01) | **Closed [V]**, A.2 #6 → PWA dropped |
| macOS CI minutes on a private repo (03) | **Closed [V]**, A.2 #7 |
| Store account transfer mechanics (03) | **Closed [V]** for Apple (A.2 #9), and for the Google organisation account (A.2 #10) |
| Submission size limits (01 Q-08) | **Closed [V]**, A.2 #8 |
| Appetize free-tier limits (01, 03) | **Still unverified.** The pricing page did not render and the docs URL returns 404. Treat Appetize as optional |
| Peer-university and past USJ carpool initiatives (02) | **Partly covered** by 06 (Tulos/Carpolo at AUB, LAU "Go Green with Friends"). The rest is still unsearched because the search budget was exhausted |
| 2026 status of the Beirut public-bus network (02) | **Unknown.** Its source page returns 404. Don't claim "no alternative" as a verified 2026 fact; say "no rail and a limited bus network" |
| Emergency numbers from a primary source (05, 06) | **Mixed.** 112 is confirmed on the ISF site (06 verification); 140/175/125 come only from Wikipedia. Keep them admin-configurable and confirm with USJ (Q-C5) |
| Law 205/2020 primary text; MoET declaration procedure (05, 01) | **Unknown**, and a matter for USJ legal (Q-C9) |
| Store privacy labels, Huawei (no Google services) push, Xcode 27 upload rule, self-host patching cadence (03, 04) | **Design and documentation tasks**, not research. Put them in the plan's hardening and handover backlog |

### A.2 Gaps closed in this pass (new verified facts)

1. **Assigning Entra groups to an app needs a paid licence.** Microsoft says: *"Group-based assignment requires Microsoft Entra ID P1 or P2 edition. Nested group memberships aren't currently supported."* [V] https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/assign-user-or-group-access-portal . Without P1, the `groups` claim in **group-object-ID format still works for any group**, capped at 200 groups per JWT, after which Entra sends an overage pointer instead [V] https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-fed-group-claims . The "groups assigned to the application" filter depends on group assignment, so it also needs P1 [I]. Microsoft 365 A3/A5 education plans normally include Entra ID P1/P2 [I, not verified: the plan page gives no licensing detail].
   → **Design:** affiliation comes from (1) app roles assigned to groups if USJ has P1, else (2) security-group object IDs in the `groups` claim mapped in our hook, else (3) the email domain plus self-declaration, marked low-trust. Ask for USJ's licence tier (Q-B3).
2. **Session time-boxing is free when self-hosted.** The open-source Supabase Auth server has a `SessionsConfiguration` with `Timebox`, `InactivityTimeout` and `SinglePerUser` [V] https://raw.githubusercontent.com/supabase/auth/master/internal/conf/configuration.go (lines 275–280). The environment names are probably `GOTRUE_SESSIONS_TIMEBOX`, `GOTRUE_SESSIONS_INACTIVITY_TIMEOUT` and `GOTRUE_SESSIONS_SINGLE_PER_USER` [I, from the envconfig convention]. The "Pro plan only" restriction found by 05 is a **Supabase Cloud** plan gate, not a software limit.
   → **Design:** production (self-hosted at USJ) sets a 30-day timebox at $0. The Cloud Free staging keeps the app-side check from 05 S-01.6.
3. **Caveat on Supabase's ID-token sign-in path.** In `signInWithIdToken` (the `POST /token?grant_type=id_token` path), Supabase accepts any issuer that starts with `https://login.microsoftonline.com/` or `https://sts.windows.net/`, and checks the audience against the configured client ID. The tenant pin (`ExpectedIssuer`) is enforced **only** on the OAuth code-exchange path (`GetUserData`) [V] https://raw.githubusercontent.com/supabase/auth/master/internal/api/token_oidc.go (lines 75–92) and .../provider/azure.go (lines 139–148).
   → **Design:** use the redirect/code flow through Supabase Auth (03 §4.2), **and** re-check `tid`, `acct` and the email domain in the Before-User-Created hook and in the Custom Access Token hook (defence in depth, and a small security-dossier item worth showing).
4. **Entra client secrets.** Their lifetime is capped at **24 months**, Microsoft recommends **under 12 months**, and says client secrets *"should not be used in production environments"*; certificates or federated credentials are preferred [V] https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-credentials . The Supabase Azure provider uses a client secret (05 verification #21).
   → STI's security review may flag this. **Mitigation:**
   - a secret of 6–12 months, stored only server-side, with a rotation runbook and calendar reminder handed to STI;
   - list it as an accepted residual risk in the dossier;
   - ask STI whether this is acceptable (Q-B1). The secret-less ID-token path (#3) is the alternative, but it makes the hook's tenant check mandatory.
5. **The Supabase Postgres 17 image ships the extensions we need.** `pg_cron` 1.6.4, `pgtap` 1.3.3, `postgis` **3.3.7**, `pgrouting`, `pg_net`, `pgsodium` and `supabase_vault` [V] https://raw.githubusercontent.com/supabase/postgres/develop/nix/ext/versions.json . Retention jobs and pgTAP tests are therefore safe to plan. The PostGIS 3.3 constraint stands: cast to `geometry` for `ST_LineLocatePoint` (03 verification #24). `pg_trgm` and `unaccent` are standard Postgres contrib modules [I].
6. **MapLibre React Native has no web support.** The library is *"for creating maps with MapLibre Native for Android & iOS"* [V] https://github.com/maplibre/maplibre-react-native . A PWA version of the rider app would need a second map stack (maplibre-gl-js). → **The PWA fallback is dropped** (A.4 #3).
7. **GitHub Actions minutes.**
   - Private repositories get **2,000 min/month on Free and 3,000 on Pro**.
   - Standard runners are **free on public repositories**.
   - macOS is billed at $0.062/min against $0.006 for Linux. The docs no longer describe this as a "multiplier" [V] https://docs.github.com/en/billing/concepts/product-billing/github-actions .
   - The **GitHub Student Developer Pack gives "Free GitHub Pro while you are a student"**, plus $100 of Azure credit (18+) [V] https://education.github.com/pack .
   → A **private** repo with Pro minutes, Codemagic's 500 free macOS minutes (03) and EAS simulator builds covers a weekly iOS-simulator CI lane. This settles the public-vs-private conflict (A.4 #2). How many included minutes a macOS job consumes is still unclear; measure it in spike #2.
8. **Submission e-mail size.** Exchange Online's default maximum is **35 MB to send and 36 MB to receive**; admins can raise it to 150 MB [V] https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits . An APK or a demo video will not fit, so **submit links** (repository, OneDrive/SharePoint folder, video link) plus small PDFs (Q-D1).
9. **Apple app transfer** needs the app to have *"at least one version that was released to the App Store"*, among other criteria [V] https://developer.apple.com/help/app-store-connect/transfer-an-app/app-transfer-criteria . A TestFlight-only app in the student's personal account **cannot be transferred**; USJ would create its own app record.
   → Don't use the future production bundle ID (e.g. `lb.edu.usj.covoiturage`) in a personal account. Use a separate development bundle ID [I].
10. **A Google Play organisation account needs a D-U-N-S number**, an organisation website and verified contact details [V] https://support.google.com/googleplay/android-developer/answer/13628312 . This is USJ-side lead time if USJ has no account. The page does not state an exemption from the 12-tester rule (consistent with 03 verification #13).

### A.3 Gaps that remain open (not researchable from public sources)
These are all listed in B.4 with their question IDs. The main ones:
- USJ's Entra configuration and licence;
- STI's stack and hosting;
- the Apple and Google accounts;
- jury, grid and format;
- USJ's legal positions on cost-sharing, women-only trips, minors and the data controller;
- the results and handover dates.

### A.4 Contradictions between tracks, and how they are resolved

| # | Topic | Positions in the tracks | **Resolution (binding for the plan)** | Why (brief IDs) |
|---|---|---|---|---|
| 1 | **Where the MVP backend runs** | 03: the deliverable is a self-hosted Supabase compose, and Supabase Cloud Free is a throwaway. 04/05: the design assumes Supabase Cloud, with Pro-only features and pause risk | **Three environments.** (a) *local*: Supabase CLI stack + Keycloak + OSRM in Docker/WSL2. (b) *staging/demo*: **Supabase Cloud, EU region (Frankfurt), fictitious data only**. It gives managed TLS, uptime and a URL the jury can reach. Move it to Pro ($25/month) for the judging window if judging runs past a week of inactivity (Q-D3). (c) *production path*: the **self-host Docker Compose**, booted and smoke-tested in CI, documented step by step, with session timebox configured (A.2 #2). The schema, RLS, RPCs and hooks are identical everywhere, because they are just migrations | L-02, L-03, C-08/C-09 (justified paid item only for judging), S-04 (TLS for the jury demo), J-05 |
| 2 | **Public vs private repository** | 03: public, for free macOS CI and CodeQL. 01/05: private, because of the IP clause and copying | **Private until results.** Use GitHub Pro via the Student Pack (3,000 min), Codemagic's 500 macOS min and EAS simulator builds for iOS evidence. **Semgrep CE replaces CodeQL.** Ask Q-A5; make it public after results only once the licence is decided | M-10, C-10, S-16 |
| 3 | **iOS fallback** | 01: a PWA plus Web Push. 03/06: a real iPhone via TestFlight. MapLibre RN has no web (A.2 #6) | **Primary:** Apple Developer access by **Fri 13 Nov 2026**. First choice is USJ's organisation account (fee waiver possible), else a $99 personal account, justified in the cost table. **Evidence lane:** CI-recorded iOS-simulator Maestro videos (runner `macos-26`). **The PWA is out of scope.** The only web surface is the admin console | C-05, F-11/F-12, C-09 |
| 4 | **Development/demo identity provider** | 02/06: "our own Entra test tenant". 03: Keycloak (free workforce tenants are effectively unavailable) | **Keycloak realm `usj-dev`** with fictitious users and a mapper that emits `custom_claims {tid, oid, roles, acct}`, so claims have the same shape as production. Use a **USJ dev app registration** if STI grants one (Q-B1). A personal Azure tenant (e.g. through Azure for Students) is optional, a sign-up only the student may decide on, and only for rehearsing Entra-specific settings | S-01, S-13..S-15 (T1 tension), F-01 |
| 5 | **When chat opens and how long it lives** | Opens at request (03/05/06) or at acceptance (04). Read-only at +24 h (04/06) or +48 h (05). Deleted at 30 days (04/05) or 90 days (01/03) | A 1:1 thread (driver + requester) **opens when a request is created**. A group thread opens for accepted passengers. **Read-only at departure + 24 h. Purged at departure + 30 days** unless attached to an open report (legal hold). All values are admin-configurable and stated in the privacy notice; confirm with Q-C9 | F-10, S-10, S-06, Law 81 Art. 90 |
| 6 | **Location fuzzing** | ~300 m grid (01/03) or named zones / ~550 m grid (05) | **Curated named zones first** (neighbourhoods, landmarks, from OSM localities). Fallback: a **deterministic ~500 m grid snap**. Exact pickup is visible only to the driver and accepted passengers, until departure + 2 h, and is **nulled at departure + 24 h** | S-07, S-09, S-12 |
| 7 | **CO₂ method** | 06: passenger-km × factor, assuming each replaces a solo car-km. 04: avoided vehicle-km using each passenger's counterfactual, minus detour | **04's method.** Only avoided *vehicle*-km count (s_p = 1 drive alone / 0 bus, taxi-service or walking / 0.5 unknown), minus the detour. **"Km mutualisés" is shown separately.** Default factor 0.188 kg CO₂/vkm (8 L/100 km × 2.35 kg/L, tailpipe), admin-editable with a source URL. Always labelled "estimation", with a "Comment c'est calculé ?" screen. This matters because the organiser's own research includes the environmental cost of LLMs, so the maths will be read critically | O-09..O-11, J-07 |
| 8 | **Women-only option** | 01: no gender field. 02: likely decisive (62.6% women; HEYA RIDE). 05: opt-in gender in a private table. 06: Tier 2 behind a flag | **Schema, RLS and consent designed now** (`profile_private.gender`, opt-in consent C5, server-side eligibility), **feature flag OFF by default**. Enable only if USJ says yes (Q-C2). Pitch it as ready to enable, not as shipped | S-06, O-00, H5 |
| 9 | **Live location sharing** | 01: DEMO-7 shows it. 04: designed as a later step. 05: v2. 06: avoid | **Not in the MVP.** Use the "Partager mon trajet" share sheet (car, masked plate, pickup, time) plus quick replies ("Je suis au point"). The one-tap "use my position" is foreground-only. Live sharing goes on the roadmap (Q-C10) | S-12, J-01 (risk), store policy |
| 10 | **Phone numbers** | 05: consented reveal is an MVP option. 04: optional. 01/06: none | **No phone field in the MVP.** The consented, time-boxed reveal goes to Tier 2 behind a flag (Q-C3) | S-11 |
| 11 | **Table names and route type** | `trips`/`booking_requests` (03), `rides`/`bookings` (04), `trips`/`bookings` (05). Route as geography (03) or geometry (04) | **`recurrence_rules` → `trips` (one row per occurrence), `bookings`, `conversations`, `messages`.** Store `route geography(LineString,4326)` with a GiST index for `ST_DWithin`, and cast to `geometry` for `ST_LineLocatePoint` (PostGIS 3.3) | TD §2 consistency |
| 12 | **When a request expires** | At departure (01), departure − 2 h (04), departure − 60 min or after 12 h (06) | **Departure − 60 min, or 12 h after creation, whichever comes first.** Admin-tunable | F-09 |
| 13 | **How smart matching is** | 03/04: corridor matching as core. 06: corridor matching is Tier 2 | **Tier 1:** campus + driver-declared pickup points (up to 3) + time window. The OSRM route is stored at publish time for distances and CO₂. **Tier 2:** corridor matching and detour estimates (`ST_DWithin` + ordering + an OSRM detour for the top N) | F-05, O-13, time budget |
| 14 | **Freeze and submit dates** | 01/02: freeze ~5 Dec. 06: freeze Dec 20–27 (corrected) | **Tier 0+1 code-complete by Sat 5 Dec 2026** (end of week 10). Exams 7–19 Dec: light work only. **20 Dec–10 Jan:** hardening, security evidence, docs, video. **Code freeze Mon 11 Jan. Submit Thu 14 Jan 2027** (Fri 15 Jan as buffer). **Close every STI dependency before Fri 18 Dec** (USJ closed 24 Dec–3 Jan) | M-03, R10 calendar |
| 15 | **Admin console technology** | Expo web (03) or React + Vite (05/06) | **React + Vite + shadcn/ui SPA** on a separate origin, using the same Supabase API and RLS, with a strict CSP. FR/EN only | O-07, S-18, J-05 |
| 16 | **E-mail notifications** | Optional SMTP (01), or M365 Graph OAuth (04) | **None in the MVP** (push + in-app centre). Graph `sendMail` through "RBAC for Applications" goes on the roadmap (Q-B7). Never Basic SMTP AUTH (off by default from end of Dec 2026) | F-11/F-12 |
| 17 | **Headcount and fuel figures** | Wikipedia 12,650/2,000/540 vs the rector's report. Fuel 141,700 LBP/L (GPP, 21 Sep) vs 135,900 (Ici Beyrouth, 23 Sep) | **Rector's report 2024-25: 14,772** (11,719 / 2,456 / 597). Fuel and FX live in an **admin table with date and source**; the pitch cites one dated figure, re-checked in the week of 11 Jan 2027 | J-08, pitch |
| 18 | **Forced re-login for leavers** | 05: app-side on Free; Pro for timebox | Self-hosted production: server config (A.2 #2). Cloud staging: the app-side check (last SSO sign-in older than 30 days → sign in again) | S-01, AC-17 |

---

## Part B — Synthesis

### B.1 The 15 most decision-relevant facts

1. **USJ SSO is Microsoft Entra ID, tenant `2ad96934-43e5-41c2-9761-f335fe214cc3`.**
   - It covers `@usj.edu.lb` (staff and teachers), `@net.usj.edu.lb` (students) and `@hdf.usj.edu.lb` (hospital). All three domains are **Managed** (no ADFS).
   - STI already runs OIDC on it: Moodle uses scopes `openid profile email offline_access` [V, 02 §3].
   - **`usj.edu` is another university with the same brand name** (Connecticut, different tenant) [V].
   - → Pin `tid`, key users on `tid`+`oid`, and never authorise on email, UPN or domain (Microsoft's own guidance [V]).
2. **We cannot self-provision SSO.**
   - Registering an app in USJ's production tenant needs STI's permission (governance).
   - Admin consent, app-role assignment and Conditional Access are STI-only.
   - The free M365 E5 sandbox is restricted to Visual Studio subscribers and partners, and a new workforce tenant needs a paid customer or an Azure account [V, 01 R19 / 03 §4.4].
   - Group-based app assignment needs **Entra ID P1** [V, A.2 #1].
   - → Use a Keycloak mock with the same claim shape. Ask STI now.
3. **The calendar is tight** [V, 02 §4]:
   - the deadline, **Mon 18 Jan 2027 at 13:00 Beirut time (UTC+2)**, is the first day of semester 2;
   - semester-1 exams run 7–19 Dec 2026;
   - **USJ is closed 24 Dec–3 Jan** (so STI is unreachable);
   - there are no classes 7–16 Jan;
   - the handover probably falls in Feb–Mar, during Ramadan (about 8 Feb–8 Mar) and the Easter break.
4. **There is no free way onto a physical iPhone** [V, 01/02/03 verification]:
   - Expo Go on a device now needs the paid Apple Developer Program;
   - EAS device builds need it too;
   - a free Personal Team needs a Mac, expires every 7 days, and has **no push**;
   - APNs push is paid-only.

   iOS **simulator** builds are free (EAS; GitHub `macos-26` runners with Xcode ≥ 26.4). The Apple fee is $99/yr. The **fee waiver exists for accredited educational institutions** (USJ), not for individuals, and only if every app is free.
5. **The mobile runtime.** Expo **SDK 57** (RN 0.86, targetSdk 36 as Google Play requires, minimum iOS 16.4 / Xcode 26.4) with **development builds only**. The App Store's Expo Go is stuck on SDK 54, and Expo Go cannot do OIDC, remote push or MapLibre. SDK 58 is in preview, so **pin 57** [V, 03/04].
6. **The backend.**
   - Supabase is open source and self-hostable: Apache-2.0/MIT components; Postgres 17 + **PostGIS 3.3.7** + pg_cron + pgTAP [V, A.2 #5].
   - Its Azure provider **enforces the tenant issuer on the code flow**, but not on the ID-token path [V, A.2 #3].
   - **`user_metadata` can be edited by the user**, so it must never feed authorisation [V].
   - The Before-User-Created and Custom Access Token hooks are free.
   - Cloud Free **pauses after 7 days of inactivity and has no backups** [V].
7. **The community is ~14,772 people** (2024-25): 11,719 students (**62.6% women**), 2,456 teachers (1,908 of them non-tenured, mostly part-time) and 597 PSG [V, rector's report]. Throughput is trivial for Postgres. "Scale" has to be argued through architecture, operations and multi-campus configuration.
8. **Geography.**
   - Six Beirut campuses (CSM, CFDSS, CST, CSH, CIS, Charles Corm): the walkable Rue de Damas cluster, plus **CST Mar Roukoz about 8 km east**, which is also the organiser's campus.
   - Three regional campuses, 43–80 km away (CLN, CLS, CZB), plus Dubai.
   - About **1,000 official parking spaces** are listed for ~14.8k people [V, 02 §1, §5.3].
9. **Money context.**
   - Petrol was about **141,700 LBP/L on 21 Sep 2026 (≈ US$1.58 at the 89,500 LBP/US$ rate)**, up **90–102% in a year**, with 17 increases in 2026. It is very volatile [V].
   - A Jounieh→CST commuter spends about $106/month driving alone, or about $26 when four share [I, 02 §5.2].
10. **Paid rides are legally risky.** Traffic Law **243/2012 Art. 2(62)** defines a public-transport vehicle as any vehicle carrying passengers *"بالاجرة أو لقاء تعرفة"* (for hire or against a tariff). **Art. 123** requires a prior ministry licence, and **Art. 203** reserves driving "for a fee" to public-category licences. There is **no carve-out for cost-sharing** [V, 02/06]. → No payments; any contribution display goes behind an admin switch.
11. **Law 81/2018 applies** [V, 05 §4.1]:
    - Art. 88: the notice must state specific items;
    - Art. 90: data may be kept only for the declared period;
    - Art. 91: no health or sexual-life data;
    - Art. 94(4): the student exemption covers only *educational or administrative* purposes;
    - **Art. 94(7): prior consent is the robust route**;
    - Art. 95–96: otherwise, a declaration to the Ministry of Economy and Trade;
    - Art. 106: fines and **prison even for negligent disclosure**.

    USJ's own 2022 staff confidentiality commitment cites **GDPR** as well [V].
12. **The security bar is set by an expert reader.**
    - OWASP Top 10:2025 is current; the brief's wording ("exposition de données sensibles") is 2017-era [V].
    - The organiser is an **INCI associate professor**. His 2025 USJ-affiliated research covers **deep-learning SQL-injection detection** and **green LLMs** [V, OpenAlex via 02].
    - → Injection defences and CO₂ maths will be scrutinised.
    - The best-known failure in this ecosystem is **broken Supabase RLS** (CVE-2025-48757, CNA score 9.3, disputed by the vendor) [V].
13. **The app stores impose part of the MVP** [V]:
    - Apple 4.8: no Sign in with Apple is needed for an SSO education app;
    - Apple 1.2: user-generated content needs filtering, report, block and a published contact;
    - Apple 5.1.1(v) and Google Play: account deletion in the app, plus a web deletion link for Google Play;
    - Apple 5.1.5: consent before using location, and no location-based "emergency services";
    - **personal** Play accounts must first run a closed test with 12 testers for 14 days;
    - a Play **organisation** account needs a D-U-N-S number.
14. **OpenStreetMap data in Lebanon is weak for addresses and strong for places** [MEASURED, 04]:
    - only 8% of drivable roads are named, and there are ~1.5k house numbers in the whole country;
    - 96–98% of localities have FR/EN/AR names.
    - Public Nominatim forbids autocomplete; OSM and OpenFreeMap tile servers have no SLA.
    - A Lebanon PMTiles extract is **39–81 MB**.
    - → Pickups come from **curated places**, self-hosted OSRM and tiles.
15. **IP and ownership are live issues** [V, 01 §3]:
    - the usage clause binds **every entrant**, not only the winner;
    - Law 75/1999 Art. 17 needs a written, detailed contract, so expect an agreement with the winner;
    - Art. 8: works made by an employee in their duties belong to the employer;
    - Anthropic's Commercial Terms give outputs to the *organisation* that holds the account, and this session's account appears employer-provisioned.
    - → Use a **personal** Claude subscription, or get a written release, **before writing production code**. Keep the repo private. Disclose AI use (USJ guidance asks for citation).

### B.2 Recommended stack and architecture (one page)

```
 Microsoft Entra ID (USJ tenant 2ad96934…)      dev/demo: Keycloak realm "usj-dev" (fictitious users,
          ▲ OIDC code flow + PKCE (confidential web client, secret server-side)   same claim shape)
          │
 ┌──────── Expo SDK 57 app (TS, Expo Router, dev builds) ───────┐     ┌─ Admin console (React+Vite+shadcn) ─┐
 │ RN Paper (MD3, dark) · i18next FR/EN/AR + RTL · MapLibre RN │     │ reports, users, campuses/points,     │
 │ expo-secure-store (LargeSecureStore) · expo-notifications   │     │ fuel/FX/flags, KPIs + CO₂, audit log │
 │ expo-location (foreground, just-in-time, approx OK)         │     └──────────────────┬───────────────────┘
 └───────────────┬─────────────────────────────────────────────┘                        │
                 │ HTTPS/WSS only (TLS 1.2+)                                              │
 ┌───────────────▼──────────── Supabase (Cloud EU for staging/demo · self-host compose at USJ for prod) ─────┐
 │ Auth (Azure provider only; Before-User-Created hook: tid/acct/domain/xms_edov; Custom-Access-Token hook)  │
 │ PostgREST + SECURITY DEFINER RPCs (request/accept/cancel, seat lock FOR UPDATE) · RLS on every table      │
 │ Realtime private channels (chat, booking status, in-app notifications) · Storage private buckets          │
 │ Edge Functions: notify-dispatch (outbox → Expo Push), route-compute (→ OSRM), export/delete-my-data       │
 │ Postgres 17 + PostGIS 3.3 + pg_cron (materialise recurrences, reminders, retention) + pgTAP test suite    │
 └───────────────┬───────────────────────────────────────────────────────────────────────────────────────────┘
                 │                               │                                │
   OSRM (Lebanon PBF, Docker)       OpenFreeMap tiles (MVP) → lebanon.pmtiles    Expo Push → FCM / APNs
   Photon (optional, Tier 2)        self-hosted glyphs/sprites (prod)            (direct FCM v1/APNs path documented)
 Ops: Docker Compose (pinned digests) · Caddy TLS (ACME or STI's HARICA certs) · GlitchTip · Uptime Kuma ·
      pg_dump + WAL archiving · GitHub Actions CI (private repo, GitHub Pro via Student Pack) + Codemagic/EAS for iOS sim
```

| Layer | Choice | Why, traced to the brief |
|---|---|---|
| Mobile framework | **Expo SDK 57 + React Native + TypeScript**, development builds, `expo prebuild`; pin versions | Android + iOS from Windows through cloud and simulator builds (**C-04/C-05**); MIT and free (**C-08**); the largest maintainer pool and the student's own skills (**J-04**); scored 4.85/5 against Flutter's 3.80 (03 §1.4) |
| UI and i18n | React Native Paper (MD3 tokens, dark mode); i18next + expo-localization FR/EN/AR with RTL (reload on switch); WCAG 2.2 AA targets | "ergonomiques" and inclusivity for PSG (**J-02**, **C-03**) |
| Backend | **Supabase, Postgres-first**: business rules as SQL migrations, RLS, RPCs and pgTAP; Edge Functions only for outbound integrations | Real backend, MVP-grade (**L-01**); self-hostable open source (**C-08, C-10, L-03**); auditable authorisation in SQL (**S-03, S-19**); a documented exit path to a custom API over the same Postgres (**J-04**) |
| Environments | Local CLI stack → **Supabase Cloud EU staging (fictitious data)** → **self-host compose** for production, tested in CI | Demo reachable over TLS (**S-04, L-10**); deployment path proven (**L-03, J-05**); paid Pro only if the judging window needs it, justified (**C-09**) |
| Identity | Supabase Auth → **Entra single-tenant** (code flow + PKCE, system browser, RFC 8252); scopes `openid profile email offline_access`, optional claims `acct` and `xms_edov`, **no Graph permissions**; every other auth method disabled; hooks re-check tenant, guest and domain; identity keyed on `tid`+`oid` | Mandatory SSO (**F-01, S-01**); USJ-only access, guests rejected (**C-07, S-02**); minimal scopes (**S-06**) |
| Roles | Affiliation (étudiant/enseignant/PSG) from **app roles** (if P1), else **group object IDs**, else domain plus self-declaration marked low-trust; privileges (modérateur, admin STI) in `user_roles`, looked up live, changed only through an audited RPC | **S-03**; instant revocation (ASVS 8.3.2); honest fallback while USJ's licence is unknown (A.2 #1) |
| Data model | `profiles`, `profile_private`, `idp_links`, `user_roles`, `vehicles`/`vehicle_private`, `campuses`, `places` (zones, pickup points), `recurrence_rules`, `trips` (one row per occurrence, `route geography`), `trip_private_details`, `bookings`, `conversations`, `messages`, `notifications`, `notification_outbox`, `push_tokens`, `ratings`, `reports`, `moderation_actions`, `blocks`, `consents`, `fuel_prices`, `emission_factors`, `audit_log` (append-only) | Every field carries a purpose, visibility and retention in `data-inventory.yaml`, with a CI check that the inventory matches the schema (**S-05..S-10**, Law 81 Art. 87/90) |
| Matching | Tier 1: campus + pickup points + time window, deterministic and explainable. Tier 2: PostGIS corridor + OSRM detour | **F-05/F-06, O-13**; privacy (no home addresses) |
| Maps and geo | **MapLibre RN v11** + self-hosted style (FR/AR labels) on **OpenFreeMap** tiles, with a remote switch to **self-hosted PMTiles**; curated `places` (pg_trgm + unaccent + Arabic normalisation); OSM localities for pin labels; **OSRM self-hosted** | No API keys or billing accounts (**C-08/C-09**); no IP or viewport leak in production (**S-05**); works with Lebanese address reality |
| Chat | Supabase Realtime **private channels** with RLS on `realtime.messages`; plain text, quick replies, report and block; windows as in A.4 #5 | **F-10**; secure alternative to phone numbers (**S-11**); history protected (**S-10**) |
| Notifications | expo-notifications + **Expo Push** behind an outbox and worker; the in-app notification centre is the source of truth; generic lock-screen text; reminders scheduled server-side at T−60 and T−15 | **F-11/F-12**; free (**C-08**); works without iOS push until the Apple account exists |
| Location | App fully usable **without** permission; foreground When-In-Use, requested just in time, approximate accepted; **no background location**; consents logged with a version | **S-12**; Play and App Store policy |
| Privacy features | Zones until acceptance; no phone field; masked plate; export and delete my data (including Storage); nightly retention jobs; privacy notice FR/EN/AR (Art. 88 items); pre-filled Art. 96 declaration annex; DPIA-lite | **O-08, S-05..S-12**, Law 81, GDPR benchmark |
| Security SDLC ($0) | Semgrep CE (plus custom rules for `.or()` interpolation, `dangerouslySetInnerHTML`, `EXPO_PUBLIC_*SECRET`), gitleaks (with Lebanese PII rules), osv-scanner/npm audit, Dependabot (cooldown), Actions **pinned by SHA**, SBOM, pgTAP RLS matrix, Supabase advisors, ZAP baseline/API scan on staging, MobSF on APK/IPA, testssl; `npm run security:all` | **S-16..S-22**; SQL-injection negative tests matter given the organiser's research (**S-17**); the reviewer kit for STI validation (**S-23**) |
| Ops | Docker Compose with pinned digests, `.env.example`, key-generation, migrate, seed, backup, restore and rotate scripts; GlitchTip (MIT) rather than self-hosted Sentry; Uptime Kuma; encrypted nightly backups plus a monthly restore drill; **no OTA updates in production** (EAS Update code signing is paid) | **L-03, L-06/L-07, J-01, J-05** |
| iOS evidence | Weekly CI lane: `macos-26` (or Codemagic) → prebuild → simulator build → Maestro → video with commit SHA. Apple access by **Fri 13 Nov** (USJ organisation account first) → TestFlight + APNs | **C-05**; honest proof even without a device; tie-breaker #2 from 01 §2.5 |
| Cost | **$0 baseline.** Justified exceptions: Apple $99/yr unless USJ's account is used; optionally Supabase Pro $25/month during the judging window; Google Play $25 one-time only if USJ has no organisation account | **C-08/C-09** (a cost table ships in TD §7) |

**Scope for about 300 productive hours** (from 06 §3, adjusted by A.4):
- **Tier 0:**
  - the six brief functions;
  - the security floor;
  - the store-mandated items (report, block, filter, contact, account deletion).
- **Tier 1:**
  - recurring trips with holiday exceptions;
  - "mes trajets habituels";
  - multi-campus hubs and inter-campus trips;
  - pickup-point matching;
  - share-trip sheet and emergency screen;
  - double-blind ratings;
  - reliability score;
  - saved-search alerts and a "je cherche un trajet" board;
  - STI console (moderation, settings, KPIs, CSV export);
  - CO₂/fuel dashboard;
  - FR/EN/AR with RTL;
  - WCAG 2.2 AA;
  - dark mode;
  - an offline trip-day card.
- **Tier 2** (go/no-go at the end of week 10):
  - corridor and detour matching;
  - QR check-in;
  - event rides;
  - women-only (only if USJ approves);
  - phone reveal;
  - same-category preference.
- **Not built:** payments, live GPS, points economy, "AI" matching, PWA.

### B.3 Consolidated top risks and mitigations

| # | Risk | L / I | Mitigation | Trigger / date |
|---|---|---|---|---|
| R1 | **No STI SSO access in time** (no dev app registration or test accounts before the 24 Dec closure) | M / H | Keycloak mock with the same claim shape; tenant-configurable settings; a step-by-step Entra registration guide in the deployment guide; ask this week (Q-B1) | No answer by Fri 16 Oct → mock-only plan; any STI action must be done by **Fri 18 Dec** |
| R2 | **No Apple access**, so no real-iPhone demo and no iOS push | M / H | USJ organisation account (fee waiver), else $99 personal account; simulator CI videos; in-app notification centre; borrowed iPhone rehearsed twice | Decide by **Fri 13 Nov** |
| R3 | **Broken access control** (RLS, Realtime, Storage), the classic Supabase failure; leaks of chat or pickups would fail validation and could engage Law 81 Art. 106 | M / Critical | Schema and RLS written test-first; persona × table × operation matrix in CI; advisors at 0 ERROR; RPC-only state changes; column grants; private channels and buckets | Every PR (gate) |
| R4 | **SSO bypass or tenant confusion**: email sign-up left on, a guest (`acct=1`), a `usj.edu` look-alike, the ID-token path without tenant pin, authorisation read from `user_metadata` | M / Critical | Only the Azure provider enabled; tenant, guest, domain and `xms_edov` checks in **both** hooks; identity on `tid`+`oid`; lint 0015 = 0; tests PT-AUTH-01..04 | Spike week 1–2 |
| R5 | **Calendar squeeze**: own exams 7–19 Dec, USJ closure, deadline on the first day of semester 2 | H / H | Code-complete **Sat 5 Dec**; buffers from 20 Dec to 10 Jan; freeze **Mon 11 Jan**; submit **Thu 14 Jan** | Week-10 checkpoint |
| R6 | **Scope creep / solo bus factor** | H / H | Tier discipline, spikes first, docs written alongside the code, "one flow perfect" rule | Weekly review |
| R7 | **Ownership of the work**: an employer-provisioned Claude account (Commercial Terms) and Law 75 Art. 8 employee-work rule | M / H | Personal subscription or a written employer release **before production code**; personal time, equipment and accounts; AI-use disclosure | **Before week 2** |
| R8 | **Legal and reputational risk around money** (Law 243 "tariff"; taxi-syndicate sensitivity) | L–M / H | No payments; contribution display behind an admin switch, **OFF by default** pending Q-C1; never use "prix/tarif/أجرة"; non-profit charter | Q-C1 answer |
| R9 | **Demo failure**: MFA prompt, network, push delay, Cloud Free pause | M / H | Pre-authenticated fictitious accounts; hotspot; recorded video; one-command demo reset; staging kept active (or Pro) through judging; screenshots in the appendix | Two full rehearsals in week 16 |
| R10 | **STI rejects the stack as too heavy** (about 12 Supabase containers; PHP/Microsoft shop) or objects to the client secret (A.2 #4) | M / M | Ask Q-F1; pinned compose, health checks, runbooks, restore drill; Postgres-first exit path; secret rotation runbook, or the secret-less ID-token variant with the hook-enforced tenant pin | Q-F1 answer |
| R11 | **Role mapping is unavailable** (no P1, no groups; teachers vs PSG indistinguishable) | H / M | Three-level fallback (A.2 #1); `role_confidence` flag; admin correction queue; never authorise on email | Q-B3 answer |
| R12 | **Cold start / liquidity** (the "Carpolo trap") judged against "déployable" | H (for real deployment) / M | Staff-first seeding, recurring trips, request board, alerts, CST pilot then Rue de Damas, parking-perk proposal, KPIs on the dashboard | Pitch content |
| R13 | **Public services with no SLA** (OpenFreeMap, OSRM/Photon demo servers) failing on demo day | M / M | Self-hosted OSRM in the staging stack; remote switch to PMTiles; tile cache; backup video | Week 1–2 spike |
| R14 | **Privacy of patterns** (stalking through recurring trips, zones, plates) and harassment | M / H | Zones, hidden recurrence pattern, masked plate, blocking hides trips, report with legal hold, human moderation, charter, emergency screen with no monitoring promise | Tier 0/1 |
| R15 | **CO₂ or pitch numbers challenged** (greenwashing, stale fuel or headcount figures) | M / M | Conservative avoided-vehicle-km method; published methodology; dated sources; re-check in the week of 11 Jan; don't quote Carpolo's 7k, the Airbnb 7% or BlaBlaCar's 88/92/58 | Week 16 |
| R16 | **RTL or Arabic defects found late**; MapLibre Arabic label shaping unverified | M / M | Logical styles from day 1; Arabic in week 1 of the MapLibre spike; a Maestro suite in each of the three locales | Weeks 1 and 8 |
| R17 | **Supply-chain compromise** in CI (npm worms, hijacked Actions) | L–M / H | SHA-pinned Actions, lockfile with `npm ci`, min-release-age, Dependabot cooldown, least-privilege tokens, SBOM | CI setup, week 1 |

### B.4 Remaining unknowns (each is a question in `../questions-for-el-bitar.md`)

| Unknown | Question | Default until answered |
|---|---|---|
| Whether AI-assisted development is allowed and how to disclose it; whether registration is needed; solo eligibility | **Q-A1 (blocking)**, Q-A2 | Allowed with disclosure (`docs/AI-USAGE.md` + a deck slide); this email doubles as a declaration of intent |
| STI dev app registration, test accounts, and whether a mock identity provider is accepted for judging | **Q-B1 (blocking)** | Keycloak mock + registration guide |
| Community scope and role attributes (P1 licence, groups, HDF, guests, alumni, Dubai, PSG coverage) | **Q-B3 (blocking)** | Tenant members only; @usj.edu.lb + @net.usj.edu.lb; HDF, Dubai and alumni off (configurable) |
| Apple and Google accounts; what counts as a valid iOS demonstration | **Q-B2 (blocking)** | $99 personal account by 13 Nov; TestFlight + simulator video |
| STI stack and hosting preferences; which free services are acceptable; data residency | **Q-F1 (blocking)** | The stack in B.2; EU staging with fictitious data only |
| Submission package, video, how long the jury needs the demo hosted, security standard | Q-D1..Q-D4 | Links-based submission on Thu 14 Jan; staging up until results; OWASP 2025 / ASVS L1+ / MASVS L1 |
| Jury composition, grid, format, dates, results | Q-E1..Q-E3 | The rubric in 01 §2.3; a 10-minute French pitch + 5-minute demo |
| Cost-sharing, women-only, phone numbers, minors, safety, moderation owner, languages, campuses, retention and data controller, live location, parking perk, driver checks, CO₂ method | Q-C1..Q-C17 | The defaults listed in A.4 and in the question file |
| IP clause, public repository, branding, fictitious-data scope for surveys | Q-A4..Q-A7 | Private repo; Apache-2.0 + licence letter at submission; neutral branding |
| Handover dates and scope; ownership of production accounts; paid tiers at deployment | Q-F2..Q-F6 | 6 weeks × ~6 h/week, mostly remote; USJ-owned production accounts; $0 self-host |
| Not askable (research later, or accept) | — | Appetize limits; peer-university initiatives; 2026 bus network; Law 205/2020 primary text; MapLibre Arabic shaping and `pmtiles://` in the React Native wrapper (spike); macOS minute consumption on a private repo (spike) |

---

### Sources added in this pass (all fetched 2026-09-25)
- Entra group-based assignment licence: https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/assign-user-or-group-access-portal
- Entra group claims (object-ID format for any group, 200-group JWT cap, "groups assigned to the application"): https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-fed-group-claims
- Entra client-secret lifetime and production guidance: https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-credentials
- Supabase Auth session configuration (source): https://raw.githubusercontent.com/supabase/auth/master/internal/conf/configuration.go
- Supabase Auth ID-token path, Azure issuer handling (source): https://raw.githubusercontent.com/supabase/auth/master/internal/api/token_oidc.go · https://raw.githubusercontent.com/supabase/auth/master/internal/api/provider/azure.go
- Supabase Postgres extension versions: https://raw.githubusercontent.com/supabase/postgres/develop/nix/ext/versions.json
- MapLibre RN platforms: https://github.com/maplibre/maplibre-react-native
- GitHub Actions billing and included minutes: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- GitHub Student Developer Pack: https://education.github.com/pack
- Exchange Online message limits: https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits
- Apple app-transfer criteria: https://developer.apple.com/help/app-store-connect/transfer-an-app/app-transfer-criteria
- Google Play organisation account requirements: https://support.google.com/googleplay/android-developer/answer/13628312
- Not reachable in usable form: https://appetize.io/pricing (no plan data rendered) · https://docs.appetize.io/platform/account/plans-and-billing (404) · the Microsoft education plans page (no licensing detail)
