# 01 — Brief Requirements Backbone

**USJ student competition: carpooling (covoiturage) app for the USJ community**

| | |
|---|---|
| Prepared | 2026-09-25 (deep-research track 01: absorb the brief, build the requirements backbone) |
| Source of truth | `../00-brief-verbatim.md`. I re-fetched the live page on 2026-09-25 and it matches: https://usj.edu.lb/fr/a_venir/concours-etudiant-creation-dune-application-de-covoiturage-pour-la-communaute-de-lusj |
| Deadline | **Monday 18 January 2027, 13:00** (Beirut time, EET = UTC+2 in January [I]). That leaves about 16 weeks. |
| Participant | Solo USJ student with Claude Code as AI pair; 20+ h/week; Windows PC, no Mac |
| Legend | **[V]** VERIFIED: I read the source. **[I]** INFERRED: my reasoning, not confirmed. **[U]** UNKNOWN: becomes a question for M. Ibrahim El Bitar (Q-xx in §4). |
| Disclaimer | §3 (legal) is research to prepare questions. It is **not legal advice**. |

## Contents

- [0. Absorbed brief (one page)](#0-absorbed-brief-one-page)
- [0.1 What the research added: verified facts](#01-what-the-research-added-verified-facts)
- [1. Requirements traceability matrix](#1-requirements-traceability-matrix)
- [2. Hidden / implicit judging criteria and scoring rubric](#2-hidden--implicit-judging-criteria-and-scoring-rubric)
- [3. Legal and commercial clauses](#3-legal-and-commercial-clauses-not-legal-advice)
- [4. Ambiguities and questions for M. El Bitar](#4-ambiguities-and-questions-for-m-el-bitar)
- [Appendix A: draft email to M. El Bitar (French)](#appendix-a--draft-email-to-m-el-bitar-french)
- [Appendix B: gate checklist](#appendix-b--gate-checklist-pass-or-likely-eliminated)
- [Appendix C: sources](#appendix-c--sources)

---

## 0. Absorbed brief (one page)

**What USJ is asking for.** USJ wants a **working, demonstrable MVP** of a carpooling app for the **whole** USJ community: students, teachers (*enseignants*) and general-services staff (*personnel des services généraux, PSG*). Its architecture must already be designed for **scale** and for a **real deployment if it wins**. USJ is not buying a pitch. It is choosing a **codebase** that its IT department (STI) will finish, security-check and deploy.

**Why USJ wants it.** The intro gives four motives, and the product and the pitch should show all four:
1. **Environment:** fewer cars on the road, less fuel burned, fewer emissions.
2. **Money:** fuel costs *"pèsent lourdement sur les budgets"* (weigh heavily on budgets).
3. **Solidarity:** people helping each other every day.
4. **Social bonds:** *"tisser de nouveaux liens d'amitié"* (make new friendships) between people who share routes.

**Six must-have features** (*"devra notamment permettre"*: this is the minimum, not the full list):
1. Sign in with the institutional account.
2. Publish, edit and cancel a trip.
3. Search and view available trips.
4. Manage requests to join a trip.
5. Driver–passenger communication.
6. Notifications about trips and about requests.

**Suggested extras.** These are optional, but the organisers chose to list them, so treat them as their picture of what "innovative" means:
- profiles and verification (photo, vehicle details) with two-way ratings;
- reporting and moderation;
- care for personal data;
- environmental impact (shared kilometres, CO₂ avoided);
- recurring trips;
- multi-campus support.

**Hard constraints:**
- runs on **Android and iOS** at minimum;
- **USJ members only**;
- prefer **free and/or open-source** tools;
- **avoid paid commercial services, or justify them clearly**;
- hand over the **complete source code**.

**Security floor** (11 *"mesures minimales"* plus a validation gate):
- USJ SSO is mandatory;
- community-only access, with role-based access control;
- HTTPS/TLS between app and servers;
- collect only the data strictly needed;
- protect addresses, identifiers, trip data and chat history;
- do not expose personal phone numbers when a secure alternative exists;
- geolocation only with explicit consent;
- **fictitious data** for development, tests **and demos**;
- follow OWASP Top 10 and protect against injection, XSS, broken access control and sensitive-data exposure;
- **describe the security measures in the documentation**.

USJ runs a **security validation before any production release** and may require fixes.

**Deliverables:**
- complete source code;
- technical documentation;
- installation and deployment guide;
- user guide;
- presentation and demonstration.

Everything goes by email to **M. Ibrahim El Bitar** (ibrahim.bitar2@usj.edu.lb) before **18 Jan 2027, 13:00**. He is also the contact for questions.

**If you win:**
- $2,000;
- official adoption of the app by USJ, with the authors credited;
- collaboration with STI to finish and deploy it;
- an official certificate.

The winner commits to about **4–6 weeks of handover** after the results: a handover session, complete documentation, and availability for technical questions. Separately, simply by **participating** (not only by winning), authors agree that USJ may **use, adapt and evolve** their solution while crediting them.

**How USJ says it will judge:** *"fiables, ergonomiques, innovantes, facilement maintenables et susceptibles d'être déployées à l'échelle de l'Université"* (reliable, easy to use, innovative, easy to maintain, deployable across the university). **Three of the five adjectives are about running the system** (reliable, maintainable, deployable). The jury thinks like an IT department [I].

**Our three non-negotiables:**
- **(a) Pass every gate** (Appendix B): the six features working on Android and iOS, USJ SSO ready, all five deliverables, fictitious data only, submitted before 18 Jan at 13:00.
- **(b) Prove security and privacy with evidence**, not claims: a Security & Privacy Dossier mapped to every S-row below.
- **(c) Make STI's job easy:** a mainstream stack, one-command setup, tests and CI, infrastructure as code, a cost and licence table, and a ready-made handover pack.

**Timeline facts that shape the plan [V]:**
- USJ first-semester exams run **7–19 Dec 2026**.
- Christmas break runs **24 Dec 2026 – 3 Jan 2027**.
- **Semester 2 starts Monday 18 Jan 2027, the same day as the deadline.**
- Easter break is 25–30 Mar 2027, which falls inside any Feb–Mar handover.

- **[added in verification]** The colour legend shows three kinds of day. Mon 21–Wed 23 Dec and Mon 4–Tue 5 Jan are ordinary working days. Tue 6 Jan is Armenian Christmas. **Thu 7–Sat 16 Jan 2027 is marked "No Classes"** (between semesters). The Easter break is Annunciation Day (Thu 25 Mar) plus vacation on Fri 26–Sat 27 and Mon 29–Tue 30 Mar; Catholic Easter is Sun 28 Mar.

So: be feature-complete before exams, use the holidays and the class-free 7–16 Jan window for documentation and polish, submit around Friday 15 Jan.

---

## 0.1 What the research added: verified facts

| # | Fact | Status | Source | Why it matters |
|---|---|---|---|---|
| R1 | The brief is live on usj.edu.lb, dated Wednesday 23 Sep 2026. The page has **no English version** (the EN URL returns 404) and **no attached rules PDF or registration form**. | [V] | USJ page (above); EN URL 404 on 2026-09-25 | The page is the only rulebook, so every gap has to become a question. |
| R2 | Students use `<login>@net.usj.edu.lb` on "USJNET office 365" and sign in via login.microsoftonline.com. Passwords are changed through the etudiant.usj.edu.lb portal. The document is old (iOS 7 / Lync era) but still indicative. | [V] | https://mail.usj.edu.lb/office365.pdf | The institutional account is a Microsoft 365 account. |
| R3 | The public OpenID discovery documents for **both** `usj.edu.lb` and `net.usj.edu.lb` return the same issuer, `https://login.microsoftonline.com/2ad96934-43e5-41c2-9761-f335fe214cc3/v2.0`. So there is **one Microsoft Entra ID tenant** for staff and students. Both documents also report `tenant_region_scope: "AS"` **[added in verification]**. The Office 365 guide says student passwords are changed through the etudiant.usj.edu.lb portal, which suggests the tenant is synced with an on-premises directory [I]. | [V] | https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration and the `net.usj.edu.lb` equivalent | The SSO target is almost certainly Entra ID over OIDC. Only-USJ access can be enforced with the tenant ID (`tid`) claim. |
| R4 | The staff/teacher portal `enseignant.usj.edu.lb` has the footer "© 2024 … **Service de Technologie de l'Information** … sti@usj.edu.lb". Its sign-in is a Microsoft-logo button labelled **"Identifiants USJ"**, and the old username/password form is commented out in the HTML. The **student** portal `etudiant.usj.edu.lb` still uses a local form ("Matricule étudiant / Email" + password + CAPTCHA), with links to Office 365, Moodle and the Microsoft password portal. | [V] | https://enseignant.usj.edu.lb/ ; https://etudiant.usj.edu.lb/ (public HTML read only, nothing submitted) | STI already runs Microsoft SSO for its own apps, which supports Entra ID as "le compte institutionnel". The student side uses two sign-in systems, so confirm which one counts (Q-01). STI's contact address is sti@usj.edu.lb. |
| R5 | **CINIA** (Centre de l'innovation numérique et de l'IA) says it manages the institutional digital environment: Moodle ("plateforme officielle"), Office 365, Zoom, Teams, WordPress, LimeSurvey. | [V] | https://cinia.blogs.usj.edu.lb/en/services-plateformes-numeriques/ | Two IT bodies exist (STI and CINIA). It is unclear which one owns app registrations in the tenant [U → Q-02]. |
| R6 | USJ **does not ban generative AI** (*"ne pas interdire l'utilisation des IA génératives"*). Its FAQ says AI use must be cited transparently. | [V] | https://cinia.blogs.usj.edu.lb/en/orientations-strategiques/ ; https://cinia.blogs.usj.edu.lb/en/faq/ | Using Claude Code is very likely acceptable if we **disclose** it (Q-11). |
| R7 | Campuses. **Beirut (6):** Sciences médicales (CSM, rue de Damas); François Debbané Sciences sociales (CFDSS, rue Huvelin); Sciences et technologies (CST, Mar Roukoz–Mkallès); Sciences humaines (CSH, rue de Damas); Innovation et sport (CIS, rue de Damas); Campus Charles Corm (rue Habib Pacha Saad). **Regional (3):** Liban Nord (CLN, Ras Maska–Koura, Tripoli); Liban Sud (CLS, Bramieh, Saïda); Zahlé et Bekaa (CZB, Hazerta, Zahlé). **Abroad:** USJ Dubai. | [V] | https://www.usj.edu.lb/universite/campus.php | This is the multi-campus preset list. The CST campus is several km from the rue de Damas cluster, so inter-campus trips are real [I]. |
| R8 | Size: about **12,650 students, 2,000 academic staff and 540 support staff** (article text). The Wikipedia infobox gives different figures: 11,550 students, 2,000 faculty and **598** administrative staff **[corrected in verification]**. No year or citation is given for either set. | [V as reported] | https://en.wikipedia.org/wiki/Saint_Joseph_University_of_Beirut | Size the design for about 15k accounts and a few thousand daily users at peak [I]. |
| R9 | The organiser, "Ibrahim BITAR (EL)", is listed as **Professeur associé at INCI** (Institut National des Télécommunications et de l'Informatique). Search snippets also list him at ESIB, with a computer-engineering PhD and research in service-oriented architecture, semantic web, web-service composition and AI/ML. I could not open those profile pages. | [V] INCI listing; [I] the rest | https://usj.edu.lb/inci/enseignant.php ; ResearchGate/Scholar snippets | He is likely to value clean service/API architecture and documentation. His role on the jury and at STI is [U]. |
| R10 | 2026–27 calendar (approved 18 Jun 2025, valid for all institutions except the Law faculty): S1 exams 7–19 Dec 2026 (language exams 12 Dec); Christmas break 24 Dec–3 Jan; **S2 begins Mon 18 Jan 2027**; Easter break 25–30 Mar 2027. | [V] (read from the PDF layout) | https://www.usj.edu.lb/pdf/calendrier27-en.pdf | Crunch time overlaps the student's own exams. The handover would run during S2. |
| R11 | USJ takes part in Times Higher Education rankings, **including "Impact" and "Durabilité"** (sustainability). | [V] | https://www.usj.edu.lb/qualite/ranking.php | An anonymised institution-wide CO₂/km dashboard has real value to USJ [I]. |
| R12 | USJ's University Council approved, on 23 Feb 2022, a staff **personal-data confidentiality commitment** that cites **Lebanese Law 81/2018 and the EU GDPR (2016/679)**. | [V] | https://www.usj.edu.lb/pdf/conf-pers.pdf | USJ benchmarks itself against GDPR, so design privacy to that level. The winner may have to sign this commitment during handover [I]. |
| R13 | Search engines still list an old official "USJ" app (App Store id828959889; Play `com.usjapp`). Both listings return 404 today, and Apple's public lookup API finds no USJ-Beirut app in the LB, US or FR stores. | [V] (absence as of today); [I] delisted | apps.apple.com; itunes.apple.com lookup API | USJ **once had** store developer accounts [I]. Whether they still exist, and could publish the winner, is [U → Q-07]. |
| R14 | **OWASP Top 10:2025** is current: A01 Broken Access Control; A02 Security Misconfiguration; A03 Software Supply Chain Failures; A04 Cryptographic Failures; A05 Injection; A06 Insecure Design; A07 Authentication Failures; A08 Software or Data Integrity Failures; A09 Security Logging and Alerting Failures; A10 Mishandling of Exceptional Conditions. **OWASP Mobile Top 10 2024 (final):** M1 Improper Credential Usage … M10 Insufficient Cryptography. | [V] | https://top10.owasp.org/2025/ ; https://owasp.org/www-project-mobile-top-10/ | The brief's term "exposition de données sensibles" is the **2017** category name, so its author likely used an older checklist [I]. Map our controls to both 2025 and the older names. |
| R15 | The Apple Developer Program costs **99 USD per year**. A **fee waiver** exists for accredited educational institutions, nonprofits and government bodies. It is only for legal entities, not individuals, and only for organisations that distribute **free apps only**, have not signed the Paid Applications Agreement and sell no digital goods **[added in verification]**. The waiver page lists no eligible countries, so whether USJ qualifies is [U]. Google Play charges a **one-time US$25** (now confirmed from Google's own help page). **[added in verification]** *Personal* Play accounts created after 13 Nov 2023 must run a closed test with **≥12 testers opted in for 14 consecutive days** before they can publish to production. Organisation accounts are not subject to this rule. | [V] Apple; [V] Google (primary, re-checked) | https://developer.apple.com/support/membership-fee-waiver/ ; https://splitmetrics.com/blog/google-play-apple-app-store-fees/ | iOS store or TestFlight distribution is a paid dependency that must be justified (C-09), or USJ's own account could be used. |
| R16 | Expo EAS free plan: 15 Android and 15 iOS builds per month (low-priority queue); EAS Update for 1K monthly active users. **iOS simulator builds need no Apple account.** **iOS push notifications need a paid Apple account.** Remote push is no longer available in Expo Go on Android since SDK 53 (the current SDK is 57). **[added in verification]** Installing **Expo Go on a physical iPhone now itself requires an active Apple Developer Program membership**: it is built with `eas go` and installed through TestFlight. So Expo Go gives no free path onto a real iPhone. The free plan also has a 45-minute build timeout; Starter costs $19/month. | [V] | https://expo.dev/pricing ; https://docs.expo.dev/build-reference/simulators/ ; https://docs.expo.dev/push-notifications/push-notifications-setup/ ; https://docs.expo.dev/versions/latest/sdk/notifications/ | Without the $99 account we cannot run the app on a real iPhone via TestFlight, and we cannot demo iOS push notifications (F-11/F-12). This is **the key iOS question (Q-07)**. |
| R17 | Web Push works for Home-Screen web apps since **iOS/iPadOS 16.4**. | [V] | https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ | A PWA is a free fallback for iOS, if USJ accepts it as "utilisable sur iOS" (Q-07). |
| R18 | Microsoft Entra details. **[corrected in verification]** MC1097272 (mid-July to August 2025) did **not** switch tenants to "Do not allow user consent". For tenants still on the default (Microsoft-managed) setting, it requires **admin consent for third-party apps that ask for access to files and sites**. Tenants with custom consent policies were not affected. Microsoft Learn still says that *by default* users can consent to permissions that do not need admin consent, so basic sign-in scopes (openid/profile/email/offline_access/User.Read) are not affected by MC1097272. USJ's actual setting is [U]. Unverified-publisher restriction **[corrected in verification]**: it applies only **if risk-based step-up consent is enabled**, to multitenant apps registered after 8 Nov 2020, asking for more than basic sign-in and profile, in a tenant other than the one where the app is registered. By default **every member user can register applications** unless an admin restricts it. **App roles** appear in the `roles` claim. The `acct` claim is 0 for members and 1 for guests; it is an **optional claim that must be configured** in the app registration **[added in verification]**. Use `oid`, not email/UPN, as the identity key. | [V] (MC1097272 via a secondary source; the rest from Microsoft Learn) | https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent ; https://www.appgovscore.com/blog/microsoft-disables-user-consent-by-default-are-you-ready-for-mc1097272 ; https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview ; https://learn.microsoft.com/en-us/entra/fundamentals/users-default-permissions ; https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-app-roles-in-apps ; https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference | Real USJ SSO very likely needs **STI to register the app or give admin consent**. The reason is governance (we must not register anything in USJ's tenant without permission) and the fact that USJ's consent settings are unknown. MC1097272 is **not** the reason **[corrected in verification]**. Also **reject guest accounts** (acct=1): they are in the tenant but are not community members. |
| R19 | Microsoft 365 Developer Program: since 2024 the free E5 sandbox is limited to Visual Studio Professional/Enterprise subscribers and certain partners (ISV Success, eligible AI Cloud Partner Program tiers, Premier/Unified Support). **[added in verification]** Setup now also **requires linking a billing account** (a Microsoft Customer Agreement with an active Azure subscription), and Microsoft "may require tenants to be recreated every 90 days". Creating a new *workforce* Entra tenant yourself needs a paid customer or an **Azure free account**. | [V] (re-checked against the Microsoft FAQ updated 2026-09-04) | https://pnp.github.io/blog/post/microsoft-365-developer-program-status-summer-2024/ | We cannot easily get our own test tenant, so ask STI for test accounts, or use a mock OIDC identity provider (Q-03/Q-04). |
| R20 | OpenStreetMap public tile servers: free, **no service guarantee**, visible attribution required, bulk downloading prohibited. | [V] | https://operations.osmfoundation.org/policies/tiles/ | Fine for the MVP. A university-scale deployment needs a tile provider or a self-hosted tile server, so document the exit path (C-09, J-05). |
| R21 | In Lebanon, fare-taking drivers must hold a **public (red) plate**. The taxi union calls private white-plate ride-hailing illegal. | [V] (as reported, 2022, journalism quoting the union head). **[verification]** No primary law text was located, and the article cites no article number. Treat this as a credible risk, not a verified rule. | https://www.codastory.com/authoritarian-tech/beirut-bolt-taxi/ | **In-app payments or fares are a legal risk.** Keep the app a non-commercial solidarity tool unless USJ decides otherwise (Q-14). |
| R22 | Lebanese Law 75/1999 (copyright) and Law 81/2018 (e-transactions and personal data): article-level notes in §3. | [V] (texts read) | §3 sources | Licensing, the IP clause, and the privacy design. |
| R23 | Anthropic Commercial Terms: *"Customer … owns its Outputs"*, where Customer is *"you or the organization … that you represent"*. | [V] | https://www.anthropic.com/legal/commercial-terms | If the Claude Code seat belongs to the student's **employer**, output ownership may sit with the employer. See §3.1 item 6. |

---

## 1. Requirements traceability matrix

### 1.0 How to read this matrix

**Strength levels:**
- **GATE**: a MUST whose absence would probably eliminate the entry.
- **MUST**: the brief says *devra / doit / obligatoire / mesures minimales / chaque projet devra inclure*.
- **SHOULD**: the brief says *privilégier / éviter ou justifier*.
- **MAY**: optional (*"à titre d'exemples"*).
- **JUDGING**: a stated or implied evaluation criterion.
- **POST-WIN**: an obligation that only applies to the winner.

**Splitting rule.** Compound bullets are split into atomic rows. Where I decomposed a MUST into steps myself, the ID carries **[I]**.

**Evidence kit.** These are the codes used in the "Evidence" column. Each one is something we will produce.

| Code | What it is |
|---|---|
| **DEMO-n** | Scene *n* of the live demo, run on two phones side by side (Android + iPhone). The scenes are defined below. |
| **VID** | A recorded backup video of the same demo script, in case the live demo fails. |
| **TD §n** | Technical documentation: §1 Architecture overview; §2 Data model; §3 API; §4 Identity, SSO and roles; §5 Notifications; §6 Scalability and deployment architecture; §7 Dependencies, licences and cost justification (including the list of third-party components); §8 Testing and quality (including load tests); §9 Maintainability (conventions, architecture decision records, how to extend); §10 Roadmap and known limitations. |
| **SD §n** | Security & Privacy Dossier (part of TD; it satisfies S-22): §1 Threat model (STRIDE + abuse cases); §2 OWASP Top 10:2025 mapping (with 2017/2021 names); §3 OWASP Mobile Top 10 2024 / MASVS mapping; §4 Data inventory and minimisation (purpose, visibility and retention for every field); §5 Access-control matrix (role × resource × action) plus database-policy tests; §6 Transport security; §7 Secrets and configuration; §8 Location-consent design; §9 Phone-number privacy design; §10 Fictitious-data policy and seed generator; §11 Security test results (static analysis, dependency scan, dynamic scan, manual pentest checklist); §12 Logging, monitoring and incident response; §13 Law 81/2018 + GDPR alignment; §14 Validation pack for STI (scope, data-flow diagrams, open issues, fix backlog). |
| **IG / DG / UG** | Installation guide / Deployment guide / User guide. |
| **PD** | Presentation deck. |
| **RT** | Evidence in the repository: automated tests, CI runs, lint, migrations. |
| **RCM** | Requirements Compliance Matrix: a judge-facing, condensed copy of this table (✓ + pointer on every row), shipped **inside the submission** [I: a cheap, high-signal move]. |

**Demo scenes** (a proposal to be refined in the plan):

| Scene | What it shows |
|---|---|
| DEMO-1 | SSO sign-in on Android and iPhone; an account from outside USJ is refused. |
| DEMO-2 | A driver (teacher persona, CST campus) completes the profile and vehicle, then creates a **recurring** trip. At the location pre-prompt the user declines, and the app still works. |
| DEMO-3 | A passenger (student persona) searches by campus and time window, then opens a trip. The pickup point is shown approximately and no phone number appears. |
| DEMO-4 | The passenger requests a seat. The driver gets a push notification and accepts. Chat opens and the passenger gets a push notification. |
| DEMO-5 | The driver edits the departure time. The passenger is notified. |
| DEMO-6 | The driver cancels one occurrence of the recurring trip. Everyone affected is notified and seats are released. |
| DEMO-7 | Trip day: opt-in live location sharing and an "I'm here" quick message; no phone numbers are exchanged. |
| DEMO-8 | After the trip: two-way rating; a report flows into the moderator console; impact dashboard (shared km, CO₂, fuel/money saved) for the user and for all of USJ. |
| DEMO-9 | Security moment: an attempt to read someone else's data (IDOR) fails and the access-control tests run green; the privacy centre exports and deletes personal data. |

### 1.1 Scope and audience (C-01..C-03), from the intro

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| C-01 | "…une application de covoiturage destinée à l'ensemble de la communauté de l'USJ : étudiants, …" | The audience includes students. | GATE | Students sign in and use every feature. | DEMO-1 (student persona); TD §4 | Are all students provisioned in Entra ID? (Q-05) |
| C-02 | "… enseignants …" | The audience includes teachers. | GATE | Teachers sign in and their category is recognised; common teacher cases work (teaching at several campuses, part-time *vacataires*). | DEMO-2 (teacher persona); TD §4 | How to tell teachers from others; do part-time teachers have accounts? (Q-05) |
| C-03 | "… et membres du personnel des services généraux (PSG)." | The audience includes general-services staff. | GATE | PSG sign in; the UX works for less tech-savvy users, low-end Android phones, and possibly Arabic. | TD §4; UG; PD (inclusivity slide) | Do all PSG, including contracted staff, have institutional accounts? Language needs? (Q-05, Q-15) |

### 1.2 Deliverable level (L-01..L-03)

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| L-01 | "Le concours vise un prototype fonctionnel et démontrable (MVP)" | The target is a working, demonstrable MVP. | GATE | Installed builds on Android and iOS run the six core flows end-to-end against a **real backend**, not mock-ups or a clickable Figma. | DEMO-1..8; VID; RT | "fonctionnel" rules out design-only prototypes [I]. |
| L-02 | "…avec une architecture pensant déjà au passage à l'échelle…" | The architecture must already be designed to scale. | MUST / JUDGING | Stateless API that can run as several instances; indexed relational database; real-time/push handled by services that can scale; load test at USJ scale (≈15k users, peak around class start times); capacity and cost table. | TD §1, §6, §8 (load-test report); PD architecture slide | What scale target does USJ expect? (Q-37) |
| L-03 | "…et à un déploiement réel si le projet est retenu." | It must be ready for real deployment if selected. | MUST / JUDGING | Production deployment guide; containerised services and infrastructure as code; separate dev/staging/prod environments; a documented switch from mock SSO to USJ Entra ID; store-publishing checklist; backups and monitoring. | DG; TD §6 | Where would production run? (Q-13) |

### 1.3 Core features (F-00..F-12): all GATE

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| F-00 | "L'application devra notamment permettre :" | The app must at least allow the following. | GATE | F-01..F-12 all work. | RCM | "notamment" means the list is a floor [I]. |
| F-01 | "l'authentification des utilisateurs via leur compte institutionnel ;" | Users sign in with their institutional USJ account. | GATE | A "Se connecter avec mon compte USJ" button opens the system browser for Entra ID sign-in (OIDC, Authorization Code + PKCE) and creates a session. There are **no local passwords** in our app. Tokens are validated (issuer, audience, expiry, `tid` = USJ tenant). Logout works. | DEMO-1; TD §4; SD §2 (A07), §3 (M1, M3) | Which identity provider, and can we get test access? (Q-01..Q-04). Same requirement as S-01. |
| F-02 | "la publication, …, de trajets" | A driver publishes (offers) a trip. | GATE | Form with origin and destination (campus preset or map point), date and time, seats offered, optional stops and notes, and a recurring toggle. Inputs are validated server-side and the trip appears in search immediately. | DEMO-2; UG; RT | Can any member publish, or only drivers with a completed vehicle profile? [I: vehicle profile required] |
| F-03 | "…la modification … de trajets" | A driver edits their own trip. | GATE | Edit time, seats and details. Accepted passengers are notified of changes. Seats cannot drop below the number already accepted without asking those passengers. | DEMO-5; RT test "edit notifies passengers" | Edit rules after passengers are accepted (define a policy) [I] |
| F-04 | "…et l'annulation de trajets ;" | A driver cancels a trip. | GATE | Cancel with an optional reason. All requesters and passengers are notified. The trip leaves search results but stays in history. A recurring series can be cancelled one occurrence at a time or as a whole. | DEMO-6; RT | Penalties for late cancellation? [I: a soft reliability indicator] |
| F-05 | "la recherche … de trajets disponibles ;" | Search available trips. | GATE | Filter by origin/destination (campus or point), date and time window. Only future trips with free seats appear. Results are ranked by closeness in time and detour distance. Searches can be saved. | DEMO-3; RT | How smart should matching be (route proximity vs exact campus)? [I] |
| F-06 | "…et la consultation de trajets disponibles ;" | View the list and details of available trips. | GATE | Trip detail shows route and **approximate** pickup on a map, time, seats left, and a driver summary (first name, photo, rating, vehicle model/colour). **No phone number, no exact home address.** | DEMO-3; SD §4 | What profile data is visible before acceptance? (a privacy choice, SD §4) |
| F-07 [I] | "la gestion des demandes de participation à un trajet ;" (a) | A passenger sends a request to join. | GATE | "Demander à rejoindre" with seat count and an optional message; status "pending". Duplicate requests are blocked. | DEMO-4; RT | Offer an optional driver "auto-accept"? [I] |
| F-08 [I] | same (b) | The driver accepts or declines requests. | GATE | The driver sees pending requests and accepts or declines each. Seat counts update **atomically**, so a trip can never be overbooked even if two people accept at once. Both sides are notified. | DEMO-4; RT concurrency test | — |
| F-09 [I] | same (c) | Request lifecycle. | MUST | A passenger can withdraw. Requests expire at departure time. A full trip shows as "complet". A waitlist is optional. Every state change is logged. | RT; TD §2 (state diagram) | The decomposition itself is inferred. |
| F-10 | "la communication entre conducteurs et passagers ;" | Drivers and passengers can communicate. | GATE | A per-trip in-app chat (text plus quick replies such as "Je suis là" / "5 min de retard"), in real time. Only participants can read it. It is the **secure alternative to phone numbers** (S-11). | DEMO-4, DEMO-7; SD §9, §5 | Allow a question before requesting a seat, or only after acceptance? Chat retention? (Q-17, Q-28) |
| F-11 | "l'envoi de notifications relatives aux trajets …" | Notifications about trips. | GATE | Push notifications plus an in-app inbox for: trip edited or cancelled, departure reminder (for example 30 minutes before), a new trip matching a saved search. Users choose which notifications they receive. | DEMO-5, DEMO-6 (the notification visibly arrives on the other phone) | **iOS push needs a paid Apple account (R16)**; could email go through USJ's Office 365? (Q-07, Q-24) |
| F-12 | "… et aux demandes." | Notifications about requests. | GATE | Push for: new request (to the driver); accepted or declined (to the passenger); request withdrawn; new chat message. | DEMO-4 | same as F-11 |

### 1.4 Optional extras (O-00..O-13)

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| O-00 | "Les participants sont libres de proposer toute fonctionnalité complémentaire susceptible d'améliorer l'expérience utilisateur, la sécurité, la fiabilité ou l'efficacité du service." | Participants may add any feature that improves UX, security, reliability or efficiency. | MAY / JUDGING | Every extra is justified by one of these four axes on its slide or in TD §10. | PD; TD §10 | These four axes are a hint at the evaluation dimensions [I]. |
| O-01 | "un système de profils…" | User profiles. | MAY (strongly signalled) | Profile with display name (from SSO), photo, optional campus/faculty, short bio, trip preferences (smoking, music, how chatty), spoken languages. | DEMO-2; SD §4 | Richness vs data minimisation (S-06) |
| O-02 | "…/vérification (photo, …)" | Verification using a photo. | MAY | A "Vérifié USJ" badge comes from SSO, since identity is already verified by USJ. A photo is required for drivers [I]. A moderator can check photos. | DEMO-2; SD §4 | What does "vérification" mean beyond SSO: driving licence, photo review? (Q-18) |
| O-03 | "…informations sur le véhicule)" | Vehicle information. | MAY | Make, model, colour, seats. The **plate is shown only to accepted passengers**. | DEMO-2; SD §4 | The plate is personal data, hence restricted visibility [I]. |
| O-04 | "…et d'évaluation (notation conducteur…" | Rating the driver. | MAY | After the trip: 1–5 stars plus tags. Only participants of a completed trip can rate, once per trip. Averages appear only after a minimum number of ratings [I]. | DEMO-8; RT | — |
| O-05 | "…/passager)" | Rating the passenger. | MAY | The same, from driver to passenger. | DEMO-8 | — |
| O-06 | "un mécanisme de signalement … en cas d'abus ou de comportement inapproprié ;" | Reporting abuse or inappropriate behaviour. | MAY (high value for safety) | A report button on profiles, trips and chat messages; categories; a snapshot of the evidence is kept; the reporter gets an acknowledgement. | DEMO-8 | Who handles reports at USJ? (Q-06) |
| O-07 | "un mécanisme de …/modération…" | Moderation. | MAY | Web console for moderators: report queue, warn/suspend users, hide trips or messages, audit log. Access is role-gated. **No automatic bans without human review.** This is good practice in the spirit of GDPR Art. 22. Law 81 Art. 86 literally covers only "judicial or administrative" decisions, so it is not a clear legal requirement here **[corrected in verification]**. | DEMO-8; SD §5 | Who are the moderators; is a web console wanted? (Q-06, Q-36) |
| O-08 | "une attention particulière à la protection des données personnelles des utilisateurs ;" | Special care for personal data. | MAY here, but a MUST through S-05/S-06 | A privacy centre: see, export and delete my data; control visibility; retention rules shown. | SD §4, §13; DEMO-9 | Treat as a MUST. |
| O-09 | "une estimation/affichage de l'impact environnemental (par exemple, calcul du nombre de kilomètres mutualisés…" | Estimate and display environmental impact, e.g. shared kilometres. | MAY | "Km mutualisés" per trip, per user and for the whole community, with a transparent formula in TD §2 (e.g. passenger-km that would otherwise have been driven solo) [I]. | DEMO-8; TD §2 | How to define "km mutualisés" (state our definition) [I] |
| O-10 | "…et une estimation des émissions de CO₂ évitées, etc.);" | Estimated CO₂ avoided. | MAY | Emission factor (kg CO₂ per vehicle-km) is sourced and configurable by an admin; values are shown as estimates. | DEMO-8; TD §2 | Which emission factor (the Lebanese car fleet is older than the EU average) [I] |
| O-11 | "…etc." | Other impact metrics. | MAY | Fuel litres and money saved (fuel price configurable), cars taken off the road at peak, an **anonymised USJ-wide dashboard** that can be exported for sustainability reporting (R11). | DEMO-8; PD | — |
| O-12 | "la gestion des trajets récurrents…" | Recurring trips. | MAY (high value for commuting) | A weekly pattern (e.g. Mon/Wed/Fri 07:30 to CST) generates occurrences. Edit or cancel one occurrence or the whole series. Optionally skip USJ holidays. | DEMO-2, DEMO-6; RT | Link to the academic calendar? (Q-41) |
| O-13 | "…et le support du multi-campus." | Multi-campus support. | MAY, near-MUST [I] because the audience is *"l'ensemble de la communauté"* | Campus directory (9 Lebanese campuses) as origin/destination presets; inter-campus trips; filter by campus; regional campuses included. | DEMO-3; TD §2 | Which campuses; is Dubai included? (Q-16) |

### 1.5 Constraints (C-04..C-10)

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| C-04 | "L'application devra être utilisable sur les principales plateformes mobiles, au minimum Android et iOS." (Android part) | It must be usable on Android. | GATE | Installable build tested on at least two Android versions, including one low-end device. | DEMO (Android phone); IG | Minimum Android version [I] |
| C-05 | (same sentence, iOS part) | It must be usable on iOS. | GATE | **Best case:** a build running on a real iPhone via TestFlight, which needs the $99 Apple account. **Fallback:** an iOS simulator build shown in a video recorded on a borrowed Mac, plus a PWA running on the iPhone. **[added in verification]** A second fallback on a borrowed Mac: a free Apple Account "Personal Team" can install the app on a **real iPhone** from Xcode. Limits: up to 3 devices and 3 apps, provisioning profiles expire after 7 days, and there is **no push/APNs and no TestFlight**. Re-sign the app within 7 days of the demo. | DEMO (iPhone); VID | **How must iOS be demonstrated, and whose Apple account? (Q-07)** |
| C-06 | "…les principales plateformes mobiles, au minimum…" | Other platforms (web/PWA) are welcome. | MAY | Optional responsive web/PWA for members without a compatible phone, and for the admin console. | DEMO (web console) | Does a PWA count as "iOS"? (Q-07) |
| C-07 | "L'accès doit être aux membres de la communauté USJ uniquement." | Access is for USJ community members only. | GATE | The token must come from the USJ tenant (`tid`). Guest accounts (`acct = 1`) are rejected. No anonymous browsing of trips. The API and database refuse any token from outside USJ. | DEMO-1 (non-USJ account refused); RT; SD §5 | Alumni, the partner hospital (Hôtel-Dieu de France), USJ Dubai, guest accounts? (Q-05) |
| C-08 | "Les solutions proposées devront privilégier des technologies, bibliothèques et services gratuits et/ou open source." | Prefer technologies, libraries and services that are free and/or open source. | SHOULD / JUDGING | Every component listed with its licence and cost. The core stack is open source and self-hostable. | TD §7 (component list + licence table) | "gratuits et/ou open source": free *or* open source is acceptable [I]. |
| C-09 | "Les dépendances à des services commerciaux payants devront être évitées ou clairement justifiées." | Avoid paid commercial services, or clearly justify them. | MUST (avoid or justify) | A cost table: service, why it is needed, free-tier limits, cost at USJ scale, open-source alternative or exit plan. The Apple $99 fee is justified as the only way to distribute on iOS. | TD §7 | Would USJ's own store accounts remove this cost? (Q-07) |
| C-10 | "Le code source complet devra être fourni à l'USJ afin de garantir la maintenance et l'évolution de la solution." | The complete source code must be given to USJ so it can maintain and evolve the solution. | GATE | One repository containing the app, backend, database migrations and policies, seed generator, infrastructure config, CI and docs. It builds from scratch by following IG (checked on a clean machine). No secrets committed. No closed-source glue. Full Git history. | RT; IG | Submission format (Q-08); see §3.4 |

### 1.6 Security and data protection (S-00..S-24)

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| S-00 | "Les solutions proposées devront intégrer les mesures minimales suivantes :" | Solutions must include at least these measures. | GATE | Every row S-01..S-22 has evidence. | SD; RCM | "minimales" means a floor. |
| S-01 | "Authentification obligatoire via le compte institutionnel USJ (SSO)." | Mandatory sign-in with the USJ institutional account (SSO). | GATE | Nothing is reachable without an SSO session. OIDC Code + PKCE through the system browser (works with MFA and Conditional Access). Refresh tokens kept in secure storage (Keychain/Keystore). Short-lived access tokens. | DEMO-1; SD §2 (A07), §3 (M1/M3); TD §4 | Identity provider, test tenant or mock, MFA policy (Q-01..Q-04, Q-39) |
| S-02 | "Accès réservé à la communauté USJ…" | Access reserved to the USJ community. | GATE | Same as C-07, enforced at **both** the API and the database layer. | RT test "token from another tenant rejected" | Q-05 |
| S-03 | "…et contrôle des droits d'accès selon les rôles." | Access rights controlled by role. | MUST | Roles defined (member, driver with a verified vehicle, moderator, admin) plus an institutional category (student / teacher / PSG). Enforced server-side with deny-by-default database policies. Access matrix documented, with tests for each role. Moderator/admin can map to **Entra app roles** (R18). | SD §5; RT; DEMO-8 (moderator console) | Does "rôles" mean functional roles, institutional categories, or both? (Q-06) |
| S-04 | "Chiffrement des communications entre l'application et les serveurs (HTTPS/TLS)." | Encrypt app–server traffic with HTTPS/TLS. | MUST | TLS 1.2+ only; HSTS; cleartext disabled on Android and iOS; secure WebSockets (`wss`); an A grade on an SSL Labs-style test. | SD §6 (screenshot of the test) | Certificate pinning? [I: avoid for now, it complicates STI maintenance] |
| S-05 | "Protection des données personnelles…" | Protect personal data. | MUST | Privacy by design; encryption at rest; least-privilege access; privacy notice at first launch (Law 81, Art. 88). | SD §4, §13 | Who is the data controller? (Q-20) |
| S-06 | "…et limitation de la collecte aux informations strictement nécessaires." | Collect only what is strictly necessary. | MUST | A data inventory where every field has a purpose, legal basis, visibility and retention. No date of birth; no gender unless a feature needs it; **no home address stored** (pickup points instead). Optional fields are labelled "optionnel". | SD §4 | Is gender needed for a women-only option? (Q-18) |
| S-07 | "Les informations sensibles (adresses, …) doivent être protégées contre tout accès non autorisé." | Addresses must be protected from unauthorised access. | MUST | Store pickup/drop-off **points**, not homes. Before a request is accepted, other users see only an approximate location (e.g. a ~300 m grid). Database policies enforce this. | SD §4–5; RT | — |
| S-08 | "…identifiants…" | Identifiers must be protected. | MUST | Other users never see email, UPN or Entra `oid`. Internal random IDs are used. Tokens and credentials are never logged. | SD §4, §7 | "identifiants" could mean credentials or user IDs; cover both [I]. |
| S-09 | "…données de trajet…" | Trip data must be protected. | MUST | Trips are visible only to signed-in members. Exact details and live location go only to accepted participants. Trip history is private. | SD §5; RT | — |
| S-10 | "…historique des échanges…" | Chat history must be protected. | MUST | Chat is readable only by trip participants. Moderators see only **reported** messages, and every access is logged. Retention is limited (e.g. 90 days after the trip) [I]. | SD §5, §4; RT | Retention period (Q-28) |
| S-11 | "Les numéros de téléphone personnels ne doivent pas être exposés directement lorsqu'une alternative sécurisée est possible." | Do not expose personal phone numbers directly when a secure alternative exists. | MUST | Phone number **not collected by default**. In-app chat is the alternative. Any sharing is an explicit opt-in per trip, if kept at all. | SD §9; DEMO-7 | Is in-app chat enough; is an in-app call needed? (Q-17) |
| S-12 | "La géolocalisation ne doit être activée qu'avec le consentement explicite de l'utilisateur." | Geolocation only with explicit consent. | MUST | The app works fully **without** location (type an address or pick a campus). Permission is requested only when needed, after a screen explaining why. "While using the app" only, never background. Live sharing is opt-in per trip, stops automatically at arrival, and can be revoked in settings. | DEMO-2, DEMO-7; SD §8 | — |
| S-13 | "Utilisation de données fictives pour le développement, …" | Fictitious data for development. | MUST | A seed generator creates fake users, vehicles, trips and chats across the campuses. No real people. | IG (seed command); SD §10 | Conflicts with real SSO (Q-04) |
| S-14 | "…les tests…" | Fictitious data for tests. | MUST | Test fixtures are synthetic; CI uses a throwaway database. | RT | — |
| S-15 | "…et les démonstrations." | Fictitious data for demos. | MUST | Demo accounts are fictitious (mock identity provider or STI test accounts). Screenshots, video and deck show only fake data. | DEMO; VID; PD | May we demo with our own real account? (Q-04) |
| S-16 | "Respect des bonnes pratiques de développement sécurisé (OWASP Top 10)." | Follow OWASP Top 10 secure-development practice. | MUST | Each of A01–A10:2025 (with the 2017/2021 names alongside) mapped to controls and tests. Secure process: code review, static analysis and dependency scanning in CI. | SD §2, §11 | Which OWASP version? [I: map 2025 plus older names] |
| S-17 | "Protection contre les vulnérabilités courantes (injections, …" | Protect against injection. | MUST | Parameterised queries only; schema validation of every input; no string-built SQL; tests. | SD §2 (A05); RT | — |
| S-18 | "…XSS, …" | Protect against XSS. | MUST | Output encoding in the web console; no raw HTML rendering; Content-Security-Policy on web; chat rendered as plain text; no WebViews showing user content. | SD §2 | — |
| S-19 | "…contrôle d'accès défaillant, …" | Protect against broken access control. | MUST | Deny by default; an authorisation check on every object (IDOR tests prove user A cannot read B's chat or requests); database policy on every table. | SD §5; RT; DEMO-9 | — |
| S-20 | "…exposition de données sensibles, …" | Protect against sensitive-data exposure. | MUST | The API returns only the fields needed. No personal data in logs or URLs. Device secure storage for tokens. Encryption at rest. | SD §2 (A04), §3 (M9) | — |
| S-21 | "…etc.)." | Other common vulnerabilities. | MUST | Rate limiting, CSRF protection (web), SSRF protection, dependency updates, secure configuration, security logging (A09). | SD §2, §12 | — |
| S-22 | "Fourniture d'une description des mesures de sécurité mises en œuvre dans la documentation du projet." | Describe the security measures in the project documentation. | GATE | The Security & Privacy Dossier. | SD (all sections) | — |
| S-23 | "Les projets informatiques sont soumis à une validation de sécurité par l'USJ avant toute mise en production." | USJ security-validates IT projects before production. | JUDGING (implicit) / process | Make the reviewer's job easy: SD §14 is a pre-filled validation pack (scope, architecture and data-flow diagrams, test results, open issues). | SD §14 | Which checklist does USJ use? Will finalists be pentested? (Q-23) |
| S-24 | "L'USJ se réserve le droit de demander des corrections de sécurité avant le déploiement de la solution." | USJ may require security fixes before deployment. | POST-WIN | A fix-backlog process and a response-time commitment during handover. | SD §14; handover plan | Are fixes time-boxed within the handover? (Q-22) |

### 1.7 Deliverables (L-04..L-10)

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| L-04 | "Chaque projet devra inclure : le code source complet ;" | Complete source code. | GATE | See C-10 and §3.4. | RT | Q-08 |
| L-05 | "la documentation technique ;" | Technical documentation. | GATE | TD §1–10 plus SD, versioned in the repository and exported to PDF. | TD; SD | Format (PDF/Markdown)? (Q-08) |
| L-06 | "un guide d'installation…" | Installation guide. | GATE | IG: prerequisites; clone; environment file from `.env.example`; **one command** to start the backend; seed; start the app; run tests. Checked on a clean Windows **and** Linux machine. | IG | — |
| L-07 | "…et de déploiement ;" | Deployment guide. | GATE | DG: production architecture, provisioning, **step-by-step Entra app registration for STI**, secrets, backups and restore, monitoring, store publishing (Apple/Google), update process. | DG | Target infrastructure (Q-13) |
| L-08 | "un guide utilisateur ;" | User guide. | GATE | UG for passengers, drivers and moderators, in French first (EN/AR per Q-15), with screenshots of fake data, a FAQ and in-app help. | UG | Language (Q-15) |
| L-09 | "une présentation…" | Presentation. | GATE | A 10–12-slide deck: problem, personas, solution, demo, security, architecture, impact, roadmap, cost, team and AI disclosure. | PD | Date, format, language, duration (Q-09) |
| L-10 | "…et une démonstration de la solution." | Demonstration. | GATE | Live demo on Android and iPhone, plus a backup video. | DEMO; VID | Live or recorded? (Q-08, Q-09) |

### 1.8 Modalities, prize and legal (M-01..M-11)

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| M-01 | "La participation est ouverte aux étudiants de l'USJ…" | Open to USJ students. | GATE (eligibility) | Proof of enrolment in the cover email (name, student number, faculty). | Submission cover | Cycle, part-time status, being employed elsewhere (Q-12) |
| M-02 | "…individuellement ou en équipe." / "Le concours est ouvert aux candidatures individuelles ou en équipe" | Individual or team entry. | info | A solo entry, declared as such. | Cover email | Does an AI assistant affect "individual"? Changing the team later? (Q-11, Q-12) |
| M-03 | "La date limite pour soumettre le projet finalisé avec tous les livrables est le lundi 18 janvier 2027 à 13h00" | Deadline: Mon 18 Jan 2027, 13:00. | GATE | Internal target Friday 15 Jan 2027; ask for an acknowledgement of receipt; freeze a Git tag at submission. | Email receipt; Git tag | Late policy; fixes after the deadline? (Q-34) |
| M-04 | "…à M. Ibrahim El Bitar : ibrahim.bitar2@usj.edu.lb" | Submit by email to M. El Bitar. | GATE | One email: repository access, builds (APK, TestFlight link), PDF docs, video link, licence letter. | — | Format and size limits (Q-08) |
| M-05 | "Pour toute information ou demande d'explication, prière de contacter M. Ibrahim El Bitar" | Questions go to the same contact. | info | Send the Q&A email early (Appendix A). | — | Are answers shared with all participants? (Q-30) |
| M-06 | "Prix … 2000$" | $2,000 prize. | info | — | — | Tax, timing, split (Q-32) |
| M-07 | "Adoption officielle de l'application par l'USJ avec mention des auteurs" | Official adoption, with the authors credited. | info / JUDGING | An "À propos / Crédits" screen and a NOTICE file prepared. | App "À propos" screen | — |
| M-08 | "Collaboration avec le STI pour finaliser et déployer la solution" | Work with STI to finish and deploy. | POST-WIN | A handover plan (§3.3). | DG appendix | Scope, duration, compensation (Q-22) |
| M-09 | "Attestation officielle" | Official certificate. | info | — | — | — |
| M-10 | "En participant au concours, les auteurs acceptent que l'USJ puisse utiliser, adapter et faire évoluer la solution proposée dans le cadre de ses activités, tout en mentionnant les auteurs du projet." | By taking part, authors accept that USJ may use, adapt and evolve the solution for its activities, crediting the authors. | MUST (accepted by participating) | A deliberate licence choice, LICENSE and NOTICE files, and a licence-grant and attribution letter (§3.1–3.2). | LICENSE; NOTICE; cover letter | Exclusivity, scope, portfolio rights (Q-21) |
| M-11 | "Prix pour le gagnant ou l'équipe gagnante" | One winner (individual or team). | info | — | — | Runners-up; what happens to non-winning code (Q-33) |

### 1.9 Handover (H-01..H-05): POST-WIN

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| H-01 | "Le lauréat s'engage à accompagner le transfert de la solution vers les équipes techniques de l'USJ…" | The winner commits to supporting the transfer to USJ's technical teams. | POST-WIN | A handover plan and a stated availability. | PD (last slide); DG appendix | — |
| H-02 | "…pendant une période d'environ 4 à 6 semaines après l'annonce des résultats…" | About 4–6 weeks after the results. | POST-WIN | A weekly calendar that fits the S2 timetable (S2 starts 18 Jan; Easter 25–30 Mar) [V]. | Handover plan | Results date; expected hours per week; on-site or remote (Q-22) |
| H-03 | "…incluant une séance de passation…" | Including a handover session. | POST-WIN | A prepared agenda plus a recorded architecture walkthrough. | Handover pack | Format (Q-22) |
| H-04 | "…la documentation complète…" | Complete documentation. | POST-WIN | TD, DG, runbooks and architecture decision records, kept up to date. | TD; DG | — |
| H-05 | "…et la disponibilité pour répondre aux questions techniques." | Availability for technical questions. | POST-WIN | A Q&A channel and a response-time commitment (e.g. within 48 h on weekdays) [I]. | Handover plan | — |

### 1.10 Judging signals (J-01..J-13)

| ID | Verbatim (FR) | English meaning | Strength | What "done" looks like | Evidence for judges | Ambiguity → Q |
|---|---|---|---|---|---|---|
| J-01 | "L'USJ recherchera en particulier des solutions fiables, …" | Reliable. | JUDGING (stated) | Zero crashes in the demo. Clear error states, retries, offline caching for the flaky connections common in Lebanon [I]. Data stays consistent (no overbooking). Tests and CI. Uptime monitoring. | DEMO; RT; TD §8 | — |
| J-02 | "…ergonomiques, …" | Easy to use. | JUDGING (stated) | Core tasks in ≤ 3 taps. Usability sessions with volunteers using fake data. Accessibility (contrast, dynamic font size, screen readers). FR/AR right-to-left ready. | DEMO; PD (usability findings) | Accessibility expectations (Q-29) |
| J-03 | "…innovantes, …" | Innovative. | JUDGING (stated) | Two or three standout ideas rooted in USJ's context: campus-aware matching and recurring "carpool crews"; SSO-based trust ("everyone here is verified USJ"); an institution-wide CO₂ dashboard for USJ's sustainability reporting (R11); a "fuel saved" wallet view [I]. | PD; DEMO-8 | — |
| J-04 | "…facilement maintenables …" | Easy to maintain. | JUDGING (stated) | Mainstream typed stack; lint and format; tests; CI; modular architecture; decision records; "how to add a feature" guide. | TD §9; RT | STI's preferred stack (Q-13, Q-35) |
| J-05 | "…et susceptibles d'être déployées à l'échelle de l'Université." | Deployable across the whole university. | JUDGING (stated) | Architecture, capacity and cost for about 15k users and 9 campuses; Entra SSO integration; admin tooling; load-test numbers. | TD §6–7 | Scale and availability targets (Q-37) |
| J-06 | "Dans le cadre de son engagement en faveur de l'innovation, du développement durable et de la solidarité" | USJ's commitment to innovation, sustainability and solidarity. | JUDGING (implicit) | The pitch has one slide per value, with a feature proving each. | PD | — |
| J-07 | "…le covoiturage contribue à réduire le nombre de véhicules en circulation, la consommation de carburant et les émissions polluantes." / "…un geste concret de responsabilité sociale et écologique…" | Fewer cars, less fuel, fewer emissions; social and ecological responsibility. | JUDGING (implicit) | Impact metrics (O-09..O-11). | DEMO-8 | — |
| J-08 | "…les frais de carburant pèsent lourdement sur les budgets, cette application offre également une solution pratique, économique et solidaire." | Economic relief. | JUDGING (implicit) | "Money saved" shown; the app is free to use. | DEMO-8 | Cost-sharing between users? (Q-14) |
| J-09 | "…de mutualiser leurs déplacements, de s'entraider au quotidien…" | Pooling trips; everyday mutual help. | JUDGING (implicit) | Offering seats is effortless; recurring commutes; a solidarity framing ("offre un siège"). | DEMO-2 | — |
| J-10 | "…et de tisser de nouveaux liens d'amitié entre personnes partageant des itinéraires communs." | Build new friendships between people with shared routes. | JUDGING (implicit) | Interest tags, regular "crews", thank-you messages — all within privacy limits. | DEMO-8 | Balance with S-06 |
| J-11 | "…imaginer une solution utile, responsable et fédératrice." | Useful, responsible, unifying. | JUDGING (implicit) | Useful: solves a real problem. Responsible: privacy and safety. Unifying: all categories and all campuses. | PD | — |
| J-12 | "Nous comptons sur votre créativité, vos compétences et votre esprit d'initiative…" | Creativity, skills, initiative. | JUDGING (implicit) | Evidence of initiative: early questions to the organiser, a user survey, a pilot or launch plan. | PD | Is user research allowed? (Q-31) |
| J-13 | S-23 validation clause, read as a judging lens | Security readiness as a hidden criterion. | JUDGING (implicit) | A pre-validated SD §14 pack. | SD §14 | Q-23 |

---

## 2. Hidden / implicit judging criteria and scoring rubric

### 2.1 Reading the signals in the brief

| # | Signal in the text | What it probably means [I] | How we score |
|---|---|---|---|
| S1 | "prototype fonctionnel et démontrable (MVP), avec une architecture pensant déjà au passage à l'échelle et à un déploiement réel si le projet est retenu" | USJ is choosing **a base to deploy**, not an idea. A beautiful demo with a throwaway backend loses. | A real backend, clean architecture, infrastructure as code, a deployment guide, a load test. |
| S2 | The security section is the longest block (11 bullets) and ends with "validation de sécurité … avant toute mise en production" and "corrections de sécurité" | It reads like STI's **standard IT-project security clauses**. The jury probably includes STI engineers who will review the code [I]. | A Security & Privacy Dossier mapped row by row, test results, a validation pack. |
| S3 | Closing sentence: "fiables, ergonomiques, innovantes, facilement maintenables et susceptibles d'être déployées à l'échelle" | Five stated criteria; **three are operational**. Innovation is one out of five. | Put reliability, maintainability and deployability first; innovation is the tie-breaker. |
| S4 | "privilégier … gratuits et/ou open source" plus "dépendances … payantes … évitées ou clairement justifiées" | A tight budget (Lebanese economic context) and fear of vendor lock-in. **Total cost of ownership is scored.** | A monthly cost table at USJ scale (target ≈ $0–50/month [I]), a self-host path, no lock-in. |
| S5 | "Le code source complet devra être fourni … afin de garantir la maintenance et l'évolution" plus a 4–6-week handover | STI will **own and extend** this code, so their skills and tooling matter. | A mainstream stack, readable code, tests, onboarding docs, a handover pack. |
| S6 | Audience explicitly lists "enseignants et membres du personnel des services généraux (PSG)" | This is not a student toy. It must be inclusive: older users, low-end Android phones, possibly Arabic. | Simple UX, accessibility, i18n (FR/AR/EN), a low-data mode [I]. |
| S7 | "étudiants, enseignants et … PSG" plus "contrôle des droits d'accès selon les rôles" | Roles and categories come from the identity system. | Categories derived from Entra ID; moderator/admin via Entra app roles. |
| S8 | Environmental framing plus the suggested CO₂ estimate; USJ appears in THE Impact rankings (R11) | Impact numbers USJ can **reuse institutionally** [I]. | An anonymised community dashboard with export and a documented method. |
| S9 | "tisser de nouveaux liens d'amitié", "fédératrice" | Adoption and community building matter, not only the mechanics. | "Crews", recurring trips, a cold-start/launch plan by campus and faculty. |
| S10 | Security bullets on phone numbers, geolocation consent and fictitious data | Privacy failures would embarrass the university. **Safety and trust are implicit criteria.** | Privacy by default, reporting/moderation, SSO-verified trust badge. |
| S11 | "Collaboration avec le STI pour finaliser" (in the prize) | They expect gaps and value **a collaborator** who documents limits honestly. | A "known limitations and roadmap" section; realistic claims. |
| S12 | Contact person is an INCI/ESIB informatics academic (R9) | Architecture quality (service boundaries, API design) is likely read with an expert eye [I]. | A clear API contract (OpenAPI), architecture decision records, diagrams. |

### 2.2 Gates (pass/fail before any scoring)

An entry probably drops out if any of these fail [I]:
- the six core features (F-01..F-12) work;
- it runs on Android **and** iOS (C-04/C-05);
- institutional SSO is implemented, or credibly SSO-ready if USJ gives no access (S-01);
- access is limited to the USJ community (C-07);
- the complete source is provided (C-10);
- all five deliverables are included (L-04..L-10), with a security description (S-22);
- fictitious data only (S-13..S-15);
- submitted on time (M-03) by an eligible student (M-01).

See the checklist in Appendix B.

### 2.3 Weighted rubric (our estimate of how the jury scores)

| # | Criterion | Weight | Why this weight (grounded in the text) | What a 10/10 looks like |
|---|---|---|---|---|
| R1 | **Core functionality and reliability** | **25** | "prototype fonctionnel et démontrable"; six *"devra"* features; "fiables" is the first adjective. | Every core flow works on both platforms in a live demo with zero crashes; edge cases handled (overbooking, cancellations, expiry); automated tests. |
| R2 | **Security and data protection** | **20** | The biggest section (11 minimum measures), a mandatory validation before production, the right to demand fixes; USJ's own GDPR-referencing commitment (R12). | The security dossier maps every S-row and OWASP item to controls and tests; access-control tests; privacy by default; no finding in the reviewer's first pass. |
| R3 | **Maintainability and documentation** (including complete source and handover readiness) | **15** | "facilement maintenables"; 4 of the 5 deliverables are documents or code; handover clause. | New developer runs it in under 30 minutes via IG; typed, linted, tested code; decision records; STI can extend it without us. |
| R4 | **Deployability and scale** (architecture, total cost, free/open source, SSO integration, operations) | **15** | "susceptibles d'être déployées à l'échelle"; the deliverable-level sentence; two constraints about free/open-source and paid dependencies. | Entra SSO switch-over documented; cost table at USJ scale; load test; no lock-in; admin and monitoring tooling. |
| R5 | **Ergonomics and inclusivity** | **15** | "ergonomiques"; an audience that includes PSG and teachers. | Core tasks in ≤ 3 taps; accessible; FR/AR; clear onboarding; usability evidence. |
| R6 | **Innovation and mission impact** (sustainability, solidarity, social bonds, extras) | **10** | "innovantes"; the intro values; optional features listed only as examples. | Two or three memorable, context-specific ideas plus credible impact metrics. |
| | **Total** | **100** | | |

**Presentation and demo quality** is not a separate line. It is the lens through which R1–R6 are seen: a weak demo lowers every score.

**Sensitivity [I]:**
- If the jury is **STI-led**, R2–R4 matter even more (they could reach about 55 points).
- If it is **administration- or communication-led**, R5–R6 and pitch polish gain weight.

Our plan must hold up in both cases. That is why we invest in security and maintainability evidence **and** keep 2–3 "wow" moments (CO₂ dashboard, recurring crews, SSO trust).

### 2.4 Hidden criteria we should also satisfy [I]

| Code | Hidden criterion | What to show |
|---|---|---|
| H1 | **Fits USJ's identity system:** Entra ID tenant, guest exclusion, app roles. | DEMO-1; DG step-by-step for STI. |
| H2 | **Low total cost of ownership** in the Lebanese economic context. | Cost table (TD §7), free-tier limits, self-host path. |
| H3 | **Operable from day one:** moderation console, monitoring, backups, logs. | DEMO-8; DG. |
| H4 | **Inclusive:** PSG, low-end Android, Arabic (right-to-left), accessibility, low data use. | UG; PD. |
| H5 | **Safe and trusted:** SSO-verified identity (the strongest advantage over public carpool apps), reporting, trip-sharing link, emergency info. | DEMO-7/8. |
| H6 | **Adoption / cold start:** carpooling apps die without enough drivers and riders in the same place. | Recurring trips, campus-based matching, launch plan by faculty and student associations; a seeded demo that shows realistic density. |
| H7 | **Institutional reporting:** anonymised impact statistics useful for USJ's sustainability communication and rankings. | DEMO-8; export feature. |
| H8 | **Process integrity:** early clarification questions, a user survey, transparent AI-use disclosure (USJ guidance, R6). | PD; TD appendix. |
| H9 | **Resilient to local conditions:** unstable internet and power. | Retries, offline caching of the user's own trips, small payloads. |

### 2.5 Tie-breakers [I]
1. Real Entra SSO demonstrated with STI test accounts, rather than only a mock.
2. A real iPhone build (TestFlight), rather than simulator-only.
3. A security dossier that STI could sign off with minimal changes.
4. A credible launch and adoption plan.
5. Arabic support.

---

## 3. Legal and commercial clauses (not legal advice)

> This is research to help the student ask the right questions. It is not legal advice. The Lebanese texts were read in English translations (Ministry of Economy/WIPO for Law 75/1999; the official-gazette English translation hosted by SMEX for Law 81/2018). The Arabic originals prevail. For anything binding (a licence letter or a handover contract), have a lawyer or the USJ legal service review it.

### 3.1 The IP / usage clause, taken apart

**Verbatim:** *"En participant au concours, les auteurs acceptent que l'USJ puisse utiliser, adapter et faire évoluer la solution proposée dans le cadre de ses activités, tout en mentionnant les auteurs du projet."*

| Element | Reading | Status |
|---|---|---|
| **Who is bound** | "En participant au concours" means acceptance happens by **participating**, so it binds **every entrant, not only the winner**. Parts of a non-winning entry could in principle be reused by USJ. | [I] (grammar) |
| **What is granted** | "utiliser, adapter et faire évoluer" means using, adapting and evolving: rights of **use and modification** (a licence). It does **not** say "céder" (assign) or "propriété". Copyright stays with the authors. | [I] |
| **Which object** | "la solution proposée" is broad: probably code plus design plus documentation. Unclear whether pure ideas are covered (ideas are generally not protected by copyright). | [I] |
| **Scope** | "dans le cadre de ses activités": USJ's own activities. Unclear: commercialising or licensing it to other universities; letting outside contractors maintain it; USJ Dubai. | [U → Q-21] |
| **Condition** | "tout en mentionnant les auteurs": an attribution obligation. This matches the inalienable moral right to be named (Law 75/1999, Art. 21). | [V] (text) |
| **Not stated** | Exclusivity (so probably **non-exclusive** by default, and Art. 19 says copyright contracts are read restrictively); duration; territory; any payment beyond the prize; publication rights for the author; warranties and liability; what happens to non-winning submissions; the app name or trademark. | [I] |

**Lebanese law overlay (Law 75/1999 on literary and artistic property)** — source https://www.economy.gov.lb/public/uploads/files/4600_3516_9524.pdf (English translation) and WIPO Lex https://www.wipo.int/wipolex/en/legislation/details/2786

| Article | Content (paraphrased) [V] | Meaning for us [I] |
|---|---|---|
| Art. 1–2 | A "computer program" is defined, and **computer programs, including preparatory work**, are protected works. | Our code, and the design docs as preparatory work, are protected from creation. No registration needed. |
| Art. 6 | Joint work: co-authors cannot exploit it without each other's consent, unless agreed in writing. | Solo entry keeps this simple. If anyone contributes, sign a short written agreement. |
| Art. 7 | Collective work (created on someone's initiative and under their supervision): that person or entity holds the rights, unless agreed otherwise. | USJ is not supervising our work, so this should not apply. Keep it that way: no STI co-development before submission unless clarified. |
| **Art. 8** | A work created by an **employee under a work contract, in the course of their duties**, belongs to the **employer**, unless agreed otherwise. | **Important:** the student is an intern at a company. Keep the project clearly **outside work duties, on personal time, equipment and accounts**. Check the internship agreement's IP clause, and ideally get a short written confirmation from the employer that it claims no rights. |
| Art. 15–16 | Exclusive economic rights (reproduction, adaptation, distribution, communication to the public). They can be transferred in whole or in part. | "Adapter" and "faire évoluer" are adaptation rights, so USJ needs our permission for them. The clause provides it. |
| **Art. 17** | Any contract to exploit or assign economic rights **must be in writing, or it is void**. It must **detail the rights, the time and the place**, and the contract "shall also require that the author gets a percentage of the exploitation revenues". Without a time limit it is **valid for 10 years only**. | A web-page clause accepted by participating is **thin** as a formal licence. USJ will probably want (and we benefit from) a **signed agreement with the winner**. The "percentage of revenues" wording is odd for free institutional use; have a lawyer check the Arabic original. |
| Art. 18 | Assigning future works as a whole is void. | USJ cannot claim our later, separate projects through this clause. |
| Art. 19 | Assignment is limited to the right named; copyright contracts are **interpreted restrictively**. | Anything not granted (e.g. selling the app to third parties) stays with us. |
| **Art. 21–22** | Moral rights that remain with the author even after assignment: disclosure, **being named on every public use**, objecting to prejudicial distortion, and in some cases withdrawal. They **cannot be assigned**. | "Mention des auteurs" is a legal right anyway. Put credits in the app's "À propos" screen, the NOTICE file and the repository README. |
| Art. 49, 53 | Economic rights last for the author's life plus 50 years; moral rights are perpetual. | — |
| Art. 76 | Works may be **deposited** with the IP Protection Office (Ministry of Economy and Trade); deposit creates a rebuttable **presumption of ownership**. | An optional, cheap way to timestamp authorship before submission. Cost and procedure are [U]. Signed Git commits and a dated archive also help. |

**AI-assisted code and tooling ownership:**
- The Anthropic Commercial Terms say *"Customer … owns its Outputs"*, where Customer is *"you or the organization … you represent"* [V]. If the Claude Code seat used here is provisioned by the student's employer, the **employer is the contractual owner of outputs** [I]. It may also have an acceptable-use policy on personal projects.
  - **Recommendation:** use a **personal** Claude subscription for this competition, or get a written release from the employer. Decide this **before** writing production code.
- Law 75/1999 protects *"every production of the human spirit"* (Art. 2). Purely machine-generated fragments may be weakly protected [I].
  - Keep human authorship substantial and documented: architecture decisions, reviews, edits, a development log.
  - Disclose AI use, as USJ guidance asks (R6).

### 3.2 Licence choice

The USJ clause gives USJ its rights **whatever licence we pick**. The licence decides what **everyone else** (the public, other universities, future contributors) may do. It also shapes how "open" the entry looks against C-08.

| Option | What it does | Pros | Cons | Fit |
|---|---|---|---|---|
| **A. Proprietary (all rights reserved) + a written licence to USJ** | We keep every right. A signed letter grants USJ a non-exclusive, perpetual, irrevocable, royalty-free right to use, modify and have contractors maintain it for USJ's activities, with attribution. | Keeps commercial options (e.g. offering it to other universities); simple to explain. | Looks less aligned with the "open source" preference; USJ may ask for more. | Good if the student wants to build a business later. |
| **B. MIT** | Very permissive; only the copyright notice must be kept. | Simplest; no friction for STI or anyone. | Anyone may commercialise it; attribution only in the source (weak for "mention des auteurs" in the product); no patent clause. | OK. |
| **C. Apache-2.0** | Permissive, plus an **explicit patent grant**, plus a **NOTICE file whose attribution notices must be kept in derivative works** (Sec. 4(d)) [V]. | Strong fit with "mentionnant les auteurs"; widely understood by IT departments; compatible with the App Store; open source satisfies C-08. | Anyone may commercialise it. | **Recommended default.** |
| **D. MPL-2.0** | File-level weak copyleft: changes to our files must stay open. | Improvements stay open; works on the App Store (VLC moved to MPL to return to iOS) [V]. | More friction for STI's internal changes. | Possible. |
| **E. GPL-3.0 / AGPL-3.0** | Strong copyleft. AGPL: users interacting with a modified version over a network must be offered its source [V]. | Maximum openness. | The FSF considers the GPL incompatible with App Store terms (VLC was removed in 2011) [V]; heavy compliance burden on USJ; looks hostile to an adopter. | **Avoid**, at least for the mobile client. |

**Default recommendation (until M. El Bitar answers Q-21) [I]:**
1. Keep the repository **private** during the competition so other entrants cannot copy it. Share access with the jury at submission.
2. Add an **Apache-2.0 LICENSE** and a **NOTICE** file ("Original author: Christopher Yazigi — USJ Covoiturage, 2026–2027; developed with AI assistance, see docs/AI-USAGE.md").
3. Attach a one-page **licence-grant and attribution letter** that restates the USJ clause in the form Art. 17 expects: the rights (use, reproduce, adapt, evolve, deploy, have maintained by contractors), **duration** (perpetual, or the longest period allowed by law), **territory** (worldwide, for USJ's activities), non-exclusive, attribution method (in-app credits + NOTICE). Mark it as a draft for USJ's legal service.
4. If the student prefers to keep commercial exclusivity, use Option A instead. **Decide before the first public commit**, because an open licence cannot be withdrawn from copies already distributed.
5. Keep a **licence inventory of third-party components**: generate a licence report, keep GPL out of the mobile bundle, credit OpenStreetMap, and list icon and font licences (TD §7).

**Portfolio copy.** A non-exclusive licence normally leaves the author free to show and reuse their own work [I]. Still ask (Q-21) before publishing the repository or a demo video that shows USJ branding. Keep a private mirror, strip USJ-specific configuration and secrets, and use fake data only.

### 3.3 Handover obligation

- **Who:** only the winner ("Le lauréat s'engage"). **When:** "environ 4 à 6 semaines après l'annonce des résultats". The results date is [U].
- **Clash with studies [V + I]:** S2 starts **18 Jan 2027** (the deadline day). If results come in February, the handover runs **Feb–Mar 2027**, during classes, with the Easter break on 25–30 Mar.
  - Budget an estimated **4–8 h/week for 6 weeks** [I].
  - Agree a format early: mostly remote, plus 1–2 on-site sessions.
- **Content:** a handover session, complete documentation, availability for questions. The prize also mentions "Collaboration avec le STI pour finaliser et déployer". That **could exceed 6 weeks** and include the security fixes of S-24.
  - Clarify: time-box, deliverables, whether work beyond the prize is paid, and who fixes what (Q-22).
- **Keep the handover light by preparing it inside the submission:**
  - a recorded architecture walkthrough;
  - operational runbooks;
  - architecture decision records;
  - admin and moderator guide;
  - a "first week for STI" checklist;
  - known-issues backlog;
  - a **transfer procedure for all third-party accounts**: Apple and Google developer accounts, Expo/EAS, cloud hosting, map/tile provider, error monitoring.
- **Account ownership:** create project-specific accounts that can be transferred to USJ. Never use personal or employer accounts for production resources (Q-38).

### 3.4 What "code source complet" requires

- **Everything needed to rebuild and run it:**
  - mobile app;
  - backend/API;
  - database schema and migrations;
  - access policies;
  - seed generator;
  - infrastructure config (containers / infrastructure as code);
  - CI pipelines and scripts;
  - design assets with their licences;
  - documentation;
  - the **full Git history**, which also documents authorship.
- **No closed glue that USJ cannot take over** [I]. Avoid:
  - business logic that lives only in proprietary no-code or low-code hosted tools, or automation SaaS flows;
  - any managed service with no self-host path.

  Prefer components that are open source **and** self-hostable. If a managed service is used for the MVP (e.g. a hosted database), give the self-host procedure and the exit plan (C-09).
- **Reproducible builds:** lockfiles, pinned versions, documented build steps for Android and iOS (EAS or local Xcode), a documented `.env.example`, **no secrets in the repository**. Rotate every credential at handover.
- **Licences:** the project LICENSE plus third-party notices; OpenStreetMap attribution in the app.

### 3.5 What "données fictives" requires

- **Dev, test and demo use only synthetic identities:**
  - names;
  - avatars: illustrations or generated images, **not photos of real people**;
  - fake phone numbers, or better, none at all;
  - fake plate numbers;
  - pickup points near campuses rather than real homes;
  - chat content.
- **Conflict with real SSO (S-01 vs S-13..S-15):** signing in with a real USJ account during a demo brings a real identity into the database. Options:
  - **(a)** STI provides test accounts in the USJ tenant (best);
  - **(b)** a mock OIDC identity provider (e.g. the open-source Keycloak) with fictitious users for the demo, plus a separate proof of real Entra sign-in in a clean environment that is wiped afterwards;
  - **(c)** only the student's own real account, then purged.

  Default: **(b)**, and **(a)** if STI agrees (Q-03/Q-04).
- **Never** scrape the USJ directory, Moodle or friends' data to seed the app. Keep user-research survey data anonymous and separate from the app database.
- **The seed generator is itself evidence:** it is an IG step and is described in SD §10.
- Development telemetry and crash reports must strip personal data. Never point development tools at a production database.

### 3.6 Personal-data law (Law 81/2018), with GDPR as the benchmark

Source: official-gazette English translation https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf ; summary by DLA Piper https://www.dlapiperdataprotection.com/?t=law&c=LB

| Article [V] | Content (paraphrased) | Design implication [I] |
|---|---|---|
| 85 | Applies to all processing; data-subject rights cannot be waived by contract. | Terms of use cannot remove users' rights. |
| 86 | Right to review and object, before the controller, to the information and analyses used in automated processing. No **judicial or administrative decision** that requires assessing human behaviour may rely **solely** on automated processing that profiles the person. **[corrected in verification]**: the earlier paraphrase ("no decision assessing a person") was broader than the text. | Ratings and "reliability" signals should **not auto-ban**, and a human moderator should decide. This is **good practice** (GDPR Art. 22 benchmark, R12). It is not clearly required by Art. 86, whose wording targets judicial and administrative decisions. Still offer a "review / contest" path, since the right to review and object applies to all automated processing. |
| 87 | Collection must be fair, for legitimate, specific and explicit purposes; adequate and not excessive; no reuse for incompatible purposes. | Supports S-06: a data inventory and purpose limitation (no marketing use). |
| **88** | Tell people: who the controller is, the purposes, which answers are mandatory or optional, what happens if they don't answer, who receives the data, and their right of access and correction. Collection forms must say this. | A **privacy notice at first launch** plus "optionnel" labels on fields. |
| 90 | Data may be kept only for the declared period. | A retention schedule (SD §4). |
| **91** | **No collection of data revealing health, genetic identity or sexual life** (limited exceptions). | Do **not** collect disability or health information. Avoid free-text fields that invite it. Moderate if it appears. |
| 92 | Right to object to processing (with exceptions). | Account deletion and objection path. |
| **93** | The controller must take measures to ensure integrity and security and prevent unauthorised access. | The whole of S-05..S-21. |
| **94** | No permit or licence needed for, among others: (4) processing about **pupils and students by educational institutions for educational or administrative purposes**; (7) processing with the person's **prior consent**. | A carpooling service may not count as "educational/administrative". Rely on **explicit consent at onboarding**, and let USJ legal decide whether a declaration is needed (Q-20). |
| 95 | Otherwise, the Ministry of Economy and Trade must be notified (permit against a receipt). | USJ's job as controller [I]. |
| 99–101 | Rights of access, copy and correction; the controller must correct data. | "Mes données": view, export and edit (DEMO-9). |
| DLA Piper summary | No legal requirement for a DPO or for breach notification; no cross-border transfer rules. | But USJ references **GDPR** (R12), so follow GDPR good practice: a data-protection impact assessment, privacy by design, a breach playbook. Hosting location is [U → Q-13]. |

### 3.7 Other legal and commercial exposures

| Risk | Detail | Default | Q |
|---|---|---|---|
| **Paid rides / cost sharing** | Fare-taking drivers are expected to hold public red plates (R21). In-app payments would also add a paid commercial dependency and payment regulation. | No payments and no fares in the MVP. Show estimated savings only. Present it as a **solidarity** tool. A "suggested fuel contribution" only if USJ explicitly asks for it. | Q-14 |
| **Liability and safety** | Accidents, harassment and disputes on trips arranged through an official USJ app. | Draft terms of use, a code of conduct and a disclaimer marked "à valider par le service juridique"; emergency-number screen; reporting. | Q-18, Q-20 |
| **Minors** | Some first-year students may be under 18. | Drivers must confirm they are 18+ and hold a valid licence. Passenger policy per USJ answer. | Q-19 |
| **Branding** | Using the USJ name, logo and colours. | Neutral placeholder name ("USJ Covoit" as working title); logo only if allowed. | Q-27 |
| **Store publishing** | Publishing under the student's own account vs USJ's. USJ may qualify for Apple's fee waiver as an educational institution (R15). | Build under transferable accounts; production publishing by USJ. | Q-07, Q-38 |
| **Employer and AI tooling** | Law 75/1999 Art. 8 (employee works) plus the Anthropic Commercial Terms on output ownership (§3.1). | Personal subscription or a written release; keep personal time and equipment separate. | (internal) |
| **Other entrants copying** | A public repository during the competition. | Private until results. | Q-21 |

---

## 4. Ambiguities and questions for M. El Bitar

### 4.1 Tensions inside the brief (why the questions exist)

| # | Tension | Rows involved | Our default resolution [I] |
|---|---|---|---|
| T1 | **Mandatory real SSO** vs **fictitious data for demos** | S-01 vs S-13..S-15 | Mock OIDC identity provider with fictitious users for the demo, the Entra configuration ready to switch, and real Entra shown with STI test accounts if provided. |
| T2 | **"au minimum Android et iOS"** vs **"free/open source, avoid paid services"** | C-05 vs C-08/C-09 | The Apple Developer fee ($99/yr) is the only unavoidable paid item. Justify it, or use USJ's account. PWA as fallback. |
| T3 | **Push notifications on iOS** need a paid Apple account (R16) | F-11/F-12 vs C-09 | Push via free services where possible. On iOS without a paid account: in-app inbox, real-time updates while the app is open, and Web Push via PWA. |
| T4 | **"Code source complet"** vs managed backend services | C-10 vs L-03 | Only open-source, self-hostable components. A managed tier only for the MVP, with a documented self-host path. |
| T5 | **"rôles"** is undefined | S-03 | Two layers: institutional category (student/teacher/PSG) and functional role (member/driver/moderator/admin). |
| T6 | **PSG are in the audience**, but some may have no institutional account | C-03 vs S-01 | SSO only. Flag the gap to USJ; no alternative sign-in unless USJ asks for it. |
| T7 | **Photo "vérification"** vs **data minimisation** | O-02 vs S-06 | Photo optional for passengers and required for drivers. No facial recognition. SSO is the identity proof. |
| T8 | **"économique"** motive vs **no payments** (legal risk R21 and paid-service constraint) | J-08 vs C-09 | Show savings; no money flows through the app. |
| T9 | **Rich profiles for "liens d'amitié"** vs **minimisation** | J-10 vs S-06 | Profile fields optional, visibility controls, sensible defaults. |
| T10 | **Deployable "à l'échelle"** vs **a 16-week solo MVP** | L-02/J-05 vs time | Scalable architecture and documentation now; some features on the roadmap. Be honest in TD §10. |
| T11 | **IP clause accepted by participating** vs **Art. 17 written-contract formalities** | M-10 | Licence letter plus a request for USJ's formal agreement. |
| T12 | **Handover "après l'annonce des résultats"** with no date vs the student's S2 courses | H-02 | Propose a time-boxed, mostly remote plan. |

### 4.2 Prioritised question list

**Priority levels:**
- **P0:** blocks architecture or demo decisions. Ask in the first email, **this week**, because STI provisioning takes time.
- **P1:** shapes design and documents.
- **P2:** nice to know.

**Default** = what we do if there is no answer by about 15 Oct 2026.

| ID | Pri | Question | Why it matters | Default if unanswered |
|---|---|---|---|---|
| **Q-01** | P0 | Is "compte institutionnel USJ (SSO)" the **Microsoft Entra ID / Office 365 tenant** used for @usj.edu.lb and @net.usj.edu.lb? Or should another system be used (e.g. the etudiant.usj.edu.lb portal, ADFS, CAS)? | Decides the protocol and library, and the evidence for S-01. R3/R4 strongly suggest Entra ID. | Standard OIDC (Code + PKCE) against Entra ID v2.0, with provider-agnostic configuration. |
| **Q-02** | P0 | Can STI **register an app** in the USJ tenant for the competition (mobile/web redirect URIs), or **grant admin consent** to an app we register in our own tenant? The scopes would be only openid, profile, email, offline_access (and possibly User.Read). Who is responsible: STI or CINIA? | USJ may have restricted user consent (whether it has is [U]). MC1097272 itself only affects files/sites permissions, not basic sign-in (R18) **[corrected in verification]**. Without this, a real USJ sign-in cannot be demonstrated. We will not register anything in USJ's tenant without written permission, even if technically possible. | Build against a mock identity provider. Ship a step-by-step Entra registration guide for STI in DG. |
| **Q-03** | P0 | If real SSO access is not possible before the deadline, is a **simulated SSO** (standard OIDC with an open-source identity provider such as Keycloak and fictitious USJ users) acceptable for judging, with the Entra configuration ready to switch on? | Otherwise the S-01 gate could be judged as failed. | Assume yes. Document it clearly and show switch-over readiness. |
| **Q-04** | P0 | Can STI provide a few **test accounts** (student / teacher / PSG / moderator) that respect the "données fictives" rule? Or may we demo with our own real USJ account? | Resolves T1 (S-01 vs S-15). | Fictitious accounts in the mock provider. Our real account only to show the real Microsoft sign-in screen, with nothing stored. |
| **Q-05** | P0 | **Who counts as community and how do we classify them?** Are all students, teachers (including part-time *vacataires*) and PSG (including contracted staff) in Entra ID? How do we tell categories apart: email domain (net. = student?), directory attributes (jobTitle, employeeType, department), or groups? Should **alumni, Hôtel-Dieu de France staff, USJ Dubai, exchange students and guest accounts** be excluded? | Drives C-01..C-03, C-07 and S-02/S-03, and closes a real hole: guest accounts exist in the tenant. | Allow members of the USJ tenant (acct = 0) and reject guests. Category from domain plus self-declaration. Alumni and Dubai out of scope. |
| **Q-06** | P0 | What does **"contrôle des droits d'accès selon les rôles"** cover: functional roles (passenger/driver/moderator/admin), institutional categories, or both? **Who at USJ would moderate** (STI, student life office, security)? Should roles be managed through Entra app roles or groups? | Decides the access model and the admin console. | Both layers. Moderator/admin as Entra app roles when available, with a database fallback. |
| **Q-07** | P0 | **iOS:** what counts as showing iOS — a native app on a real iPhone (needs TestFlight, the Apple Developer Program at 99 USD/yr, also needed for iOS push), an iOS simulator, or a web app (PWA) on Safari? Can USJ give access to its **Apple and Google developer accounts** (USJ once published an official app, R13; educational institutions can get Apple's fee waiver, R15)? Or is the $99 an acceptable "justified" cost? | Gate C-05 plus F-11/F-12 on iOS; the student has no Mac. | Cross-platform native app. Android APK. iOS via TestFlight if a paid account is available, otherwise a simulator video plus PWA. The cost justified in TD §7. |
| **Q-08** | P0 | **Submission format:** private Git repository invitation (which platform and account to invite?), a zip link (OneDrive?), maximum size, APK/IPA builds wanted, documentation format (PDF/Markdown)? Is a **recorded demo video** acceptable in addition to, or instead of, a live demo? | Gates L-04..L-10 and M-04. | One email with a private GitHub repository invitation, a zip mirror on OneDrive, the APK, PDF docs and a video link. |
| **Q-09** | P0 | **Presentation logistics:** date, place, duration, language (FR/EN/AR), live or online, jury composition, and whether there is a shortlist stage? | Planning and the demo hardware. | A 10-minute pitch in French plus a 5-minute demo plus Q&A; an English version ready. |
| **Q-10** | P0 | Is there an **evaluation grid** with weights? Who sits on the jury (STI, faculty, administration, sustainability office, students)? | Calibrates §2. | Use our rubric (§2.3). |
| **Q-11** | P0 | Is **AI-assisted development** (e.g. Claude Code) allowed? Should it be disclosed, and how? (CINIA guidance asks for AI use to be cited, R6.) | Integrity and eligibility; affects the "individual" status. | Assume allowed. Disclose in TD and PD with a statement of human ownership. |
| **Q-12** | P0 | **Eligibility and team:** must participants be enrolled in 2026–27 (any cycle, including master's or part-time)? Is holding a job or internship elsewhere a problem? Is a **registration or declaration of intent** needed before the deadline? Can a solo entrant add members later? Can non-USJ mentors advise? | Avoids a late disqualification. | Solo, enrolled. Send a declaration of intent anyway with the Q&A email. |
| **Q-13** | P1 | **Hosting and STI stack:** should the MVP be **hosted online** for the jury, or runnable locally (Docker)? Where would production run (USJ datacentre, Azure, other cloud)? Preferred operating system, database, languages, container platform? Any **data-residency** constraint (Lebanon, EU)? | L-03, J-04, J-05; privacy (Law 81 is silent on transfers, but USJ references GDPR). | Containerised, cloud-agnostic, PostgreSQL. Demo hosted on a free tier in an EU region. Self-host guide in DG. |
| **Q-14** | P1 | **Cost sharing / payments:** in scope or not? Given Lebanese rules on paid passenger transport (red plates, R21), should the app stay strictly non-commercial? | Legal risk and a paid-service dependency. | No payments. Show estimated savings only. |
| **Q-15** | P1 | **Languages:** app in FR only, or FR/EN/AR (with right-to-left)? Language of the documents and presentation? | UX for PSG; scope. | App i18n-ready: FR complete, EN, AR if time allows. Documents in French. |
| **Q-16** | P1 | **Campuses in scope:** all 9 Lebanese campuses? Dubai? Is there an official list with coordinates, gates or parking and recommended pickup points? | O-13 and seed data. | 9 Lebanese campuses from R7. Dubai excluded. |
| **Q-17** | P1 | Is **in-app chat** enough as the "alternative sécurisée" to phone numbers? Is an in-app voice call expected? May users ever choose to share their number? | S-11, F-10. | Chat only. No phone collected by default. |
| **Q-18** | P1 | **Safety features:** is there interest in an SOS / emergency screen, sharing a trip with a trusted contact, and a **women-only** preference (which needs gender data)? Should drivers' licences be checked? | Safety vs minimisation (T7, T9). | Trip-share link and emergency screen. No gender field, no licence scan, unless USJ asks. |
| **Q-19** | P1 | **Minors:** can students under 18 use the service, as drivers or as passengers? | Liability. | Drivers must confirm they are 18+ with a valid licence. Passengers follow USJ's guidance. |
| **Q-20** | P1 | **Legal framework:** is USJ the **data controller**? Will USJ supply or validate the terms of use, privacy notice, code of conduct and disclaimer? Does USJ handle any Law 81/2018 declaration? | S-05, Art. 88/94/95. | Draft templates marked "à valider par le service juridique". |
| **Q-21** | P1 | **IP and licensing:** does the usage clause apply to **all** submissions? Is it **non-exclusive**? May authors **publish the code (open source) or show it in a portfolio**? Will the winner sign a formal agreement (Law 75/1999 Art. 17 requires written detail)? Is there a preferred licence? What happens to non-winning submissions? | §3.1–3.2. | Apache-2.0 plus a licence-grant letter. Repository private until results. |
| **Q-22** | P1 | **Handover and after the win:** expected results date? Handover format (on-site/remote), hours per week, fit with S2 courses? Scope and duration of "collaboration avec le STI"? Any compensation beyond the prize? Who owns the production accounts? | H-01..H-05, M-08, S-24. | Propose 6 weeks × about 6 h/week, mostly remote, 2 on-site sessions. |
| **Q-23** | P1 | **Security validation:** which standard or checklist does USJ use (OWASP ASVS level? MASVS?)? Will STI pentest or code-review finalists? Preferred report format or tools (e.g. a code-quality server)? | S-23, R2. | Map to OWASP Top 10:2025 + Mobile Top 10 2024 + MASVS. Include static-analysis, dependency-scan and dynamic-scan results. |
| **Q-24** | P1 | **Notification channels:** is push expected? Could email notifications go through USJ's Office 365 (a no-reply mailbox)? SMS? | F-11/F-12; iOS push cost. | Push plus in-app inbox. Email optional through configurable SMTP. |
| **Q-25** | P2 | May we read Microsoft Graph profile data (photo, department, job title) with user consent to pre-fill profiles? | Minimisation vs convenience; consent scopes. | OIDC basic claims only; the user uploads a photo. |
| **Q-26** | P2 | Any objection to OpenStreetMap-based maps and geocoding (free/open data)? Any preference for Google Maps (paid, needs billing)? | C-08/C-09. | OSM-based, with the self-host / paid-provider path documented (R20). |
| **Q-27** | P2 | May we use the **USJ name, logo and colours** in the app and presentation? Is there an official app name? | Branding and legal. | Neutral working title; logo only with permission. |
| **Q-28** | P1 | **Retention and account lifecycle:** how long to keep trips, chats and ratings? What happens when someone leaves USJ (graduation), e.g. automatic deactivation when SSO fails? | S-06, S-10, Law 81 Art. 90. | Chat 90 days after the trip; trips 12 months; account deactivated on SSO failure or on request. |
| **Q-29** | P2 | Any **accessibility** requirement? | J-02. | WCAG 2.2 AA as a guide; native accessibility APIs. |
| **Q-30** | P1 | Are answers to questions **shared with all participants**? May we contact STI directly for technical points? | Fairness; speed. | Everything goes through M. El Bitar. |
| **Q-31** | P1 | May we run a **user survey** or small usability tests with USJ volunteers during development (the app itself stays on fictitious data)? Through USJ tools (LimeSurvey/Forms)? | J-02, J-12 evidence. | An anonymous survey; no personal data stored in the app. |
| **Q-32** | P2 | Prize payment timing and form (tax, currency)? | Admin. | — |
| **Q-33** | P2 | Is there any recognition for runners-up? Will USJ reuse non-winning code (see Q-21)? | IP clause. | — |
| **Q-34** | P1 | **Deadline mechanics:** Beirut time? Will receipt be acknowledged? May bug fixes be pushed **after** the deadline and before the presentation? | M-03. | Freeze a Git tag at submission; no changes after. |
| **Q-35** | P1 | Any preference between **native and cross-platform** frameworks (React Native/Expo, Flutter, .NET MAUI, Kotlin Multiplatform)? | J-04: STI will maintain it. | Choose per the stack research track; justify with an architecture decision record. |
| **Q-36** | P1 | Is a **web back-office** expected for STI or moderators (statistics, moderation)? | O-07, H3. | A minimal web console. |
| **Q-37** | P1 | **Scale and availability targets:** expected number of users, peak hours, availability expectations? | L-02, J-05. | Design for 15k accounts, 3k daily users at peak, 99.5% availability [I]. |
| **Q-38** | P2 | Should the third-party accounts used in development (Expo, cloud, stores) be created with a USJ-provided email so they are easy to transfer? | Handover. | Project-specific, transferable accounts. |
| **Q-39** | P1 | Does USJ enforce **MFA or Conditional Access** (e.g. compliant devices only) that could affect sign-in from a mobile app? | S-01 feasibility. | System-browser sign-in (Custom Tabs / ASWebAuthenticationSession), compatible with Conditional Access. |
| **Q-40** | P1 | Are there **intermediate milestones** (proposal, mid-term check-in), or only the final submission? | Planning. | Final submission only. Offer an informal progress update in December. |
| **Q-41** | P2 | Could recurring trips use the **academic calendar or timetable** (e.g. from Moodle) to skip holidays? | O-12 innovation. | Built-in holiday list from the public calendar (R10); no Moodle integration. |
| **Q-42** | P2 | Do existing informal carpool groups (WhatsApp, student associations) exist that we could learn from or partner with for launch? | H6 adoption. | Research independently; plan a launch with student associations. |

---

## Appendix A — Draft email to M. El Bitar (French)

> Draft for the student to review and send **himself** from his USJ address. Nothing has been sent. It covers the P0 questions and the most important P1 questions. The full list is in §4.2.

**Objet :** Concours covoiturage USJ — déclaration d'intention et questions de clarification

Monsieur El Bitar,

Je suis [Prénom Nom], étudiant(e) en [cursus / faculté] (matricule [xxxx]). Je souhaite participer, à titre individuel, au concours « Création d'une application de covoiturage pour la communauté de l'USJ ». Afin de concevoir une solution conforme à vos attentes, je me permets de vous soumettre les questions suivantes.

**1. Authentification (SSO) et accès**
1. Le « compte institutionnel USJ (SSO) » correspond-il bien au tenant Microsoft Entra ID / Office 365 (@usj.edu.lb et @net.usj.edu.lb) ?
2. Le STI (ou le CINIA) peut-il enregistrer une application de test dans ce tenant, ou accorder un consentement administrateur, pour les seules permissions de connexion (openid, profile, email) ?
3. À défaut, une authentification simulée (OIDC standard, fournisseur d'identité open source, utilisateurs fictifs), prête à basculer sur Entra ID, est-elle acceptable pour l'évaluation ?
4. Pouvez-vous fournir quelques comptes de test fictifs (étudiant, enseignant, PSG, modérateur), afin de respecter l'exigence de données fictives lors de la démonstration ?
5. Tous les membres du PSG et les enseignants vacataires disposent-ils d'un compte institutionnel ? Comment distinguer les catégories (domaine, attributs de l'annuaire, groupes) ? Les diplômés, le personnel de l'HDF, USJ Dubaï et les comptes invités doivent-ils être exclus ?
6. Que recouvre « le contrôle des droits d'accès selon les rôles » (rôles fonctionnels et/ou catégories), et quel service assurerait la modération ?

**2. Plateformes**

7. Pour iOS, quelle démonstration est attendue : application sur iPhone via TestFlight (compte Apple Developer payant, également nécessaire pour les notifications push), simulateur, ou application web (PWA) ? L'USJ dispose-t-elle de comptes développeur Apple et Google utilisables, ou le coût de 99 USD/an est-il une dépense justifiable au sens du règlement ?

**3. Livrables, soumission et présentation**

8. Sous quel format remettre le code et les livrables (dépôt Git privé — sur quelle plateforme et à quel compte donner l'accès ? archive ? taille maximale ?) ? Une vidéo de démonstration est-elle acceptée en complément ?
9. Pouvez-vous préciser la date, le lieu, la durée, la langue et le format de la présentation, ainsi que la composition du jury et, le cas échéant, la grille d'évaluation ?
10. L'utilisation d'outils d'assistance au développement basés sur l'IA est-elle autorisée, sous réserve de la mentionner dans la documentation ?
11. Une inscription préalable est-elle nécessaire ? Existe-t-il des conditions d'éligibilité particulières (cycle d'études, statut) ?

**4. Périmètre et cadre**

12. Le MVP doit-il être hébergé en ligne pour le jury ? Quelles sont les préférences du STI en matière d'hébergement (sur site / cloud), de technologies et de localisation des données ?
13. Le partage de frais entre utilisateurs est-il souhaité, ou l'application doit-elle rester strictement non commerciale ?
14. Langues attendues (français, anglais, arabe) et campus concernés (les neuf campus au Liban ? Dubaï ?)
15. La clause d'utilisation s'applique-t-elle à tous les participants ? Est-elle non exclusive ? Les auteurs peuvent-ils publier le code (licence open source) ou le présenter dans un portfolio ? Un accord écrit est-il prévu avec le lauréat ?
16. Quand les résultats seront-ils annoncés, et quelles seront les modalités concrètes de la période de passation (présentiel/à distance, volume horaire, durée de la collaboration avec le STI) ?

Je vous remercie par avance pour votre retour et reste à votre disposition pour tout complément.

Veuillez agréer, Monsieur, l'expression de mes salutations distinguées.

[Prénom Nom] — [faculté] — [e-mail @net.usj.edu.lb] — [téléphone, facultatif]

---

## Appendix B — Gate checklist (pass, or likely eliminated)

- [ ] F-01 Institutional SSO sign-in (real Entra, or an accepted mock plus an Entra-ready configuration)
- [ ] F-02 Publish a trip · [ ] F-03 Edit a trip · [ ] F-04 Cancel a trip
- [ ] F-05 Search trips · [ ] F-06 View trips
- [ ] F-07 Request a seat · [ ] F-08 Accept or decline (no overbooking) · [ ] F-09 Request lifecycle
- [ ] F-10 Driver–passenger chat
- [ ] F-11 Trip notifications · [ ] F-12 Request notifications
- [ ] C-04 Android build · [ ] C-05 iOS build or an accepted iOS proof
- [ ] C-07 / S-02 USJ-only access (tenant check, guests rejected)
- [ ] C-10 / L-04 Complete source (builds from scratch, no secrets)
- [ ] L-05 Technical documentation · [ ] S-22 Security description (Security & Privacy Dossier)
- [ ] L-06 Installation guide · [ ] L-07 Deployment guide · [ ] L-08 User guide
- [ ] L-09 Presentation · [ ] L-10 Demonstration (+ backup video)
- [ ] S-13..S-15 Fictitious data in dev, tests, demo, screenshots and video
- [ ] S-04 TLS everywhere · [ ] S-11 No phone exposure · [ ] S-12 Location consent · [ ] S-03 Roles enforced
- [ ] M-01 Eligibility confirmed · [ ] M-03 Submitted before 18 Jan 2027, 13:00 (target 15 Jan), receipt acknowledged
- [ ] M-10 Licence decision made (LICENSE, NOTICE, licence letter)

---

## Appendix C — Sources

All accessed 2026-09-25. Only public pages or public metadata endpoints were used (plain GET requests; no sign-in, no forms submitted).

**USJ**
- Competition page: https://usj.edu.lb/fr/a_venir/concours-etudiant-creation-dune-application-de-covoiturage-pour-la-communaute-de-lusj
- USJNET Office 365 guide (student accounts @net.usj.edu.lb): https://mail.usj.edu.lb/office365.pdf
- Entra OpenID discovery documents: https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration ; https://login.microsoftonline.com/net.usj.edu.lb/v2.0/.well-known/openid-configuration
- Staff portal (STI, "Identifiants USJ"): https://enseignant.usj.edu.lb/ — student portal: https://etudiant.usj.edu.lb/
- CINIA platforms: https://cinia.blogs.usj.edu.lb/en/services-plateformes-numeriques/ — AI orientations: https://cinia.blogs.usj.edu.lb/en/orientations-strategiques/ — FAQ: https://cinia.blogs.usj.edu.lb/en/faq/
- Campuses: https://www.usj.edu.lb/universite/campus.php
- INCI teaching staff (Ibrahim BITAR (EL)): https://usj.edu.lb/inci/enseignant.php
- 2026–27 calendar: https://www.usj.edu.lb/pdf/calendrier27-en.pdf
- Rankings: https://www.usj.edu.lb/qualite/ranking.php
- Personal-data confidentiality commitment (2022): https://www.usj.edu.lb/pdf/conf-pers.pdf
- Wikipedia, USJ statistics: https://en.wikipedia.org/wiki/Saint_Joseph_University_of_Beirut

**Lebanese law**
- Law 75/1999, English translation (Ministry of Economy and Trade): https://www.economy.gov.lb/public/uploads/files/4600_3516_9524.pdf — WIPO Lex: https://www.wipo.int/wipolex/en/legislation/details/2786
- Law 81/2018, official-gazette English translation: https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf — DLA Piper summary: https://www.dlapiperdataprotection.com/?t=law&c=LB
- Red plates and ride-hailing (Coda Story, 2022): https://www.codastory.com/authoritarian-tech/beirut-bolt-taxi/

**Microsoft Entra ID**
- User consent: https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent
- MC1097272 (secondary): https://www.appgovscore.com/blog/microsoft-disables-user-consent-by-default-are-you-ready-for-mc1097272
- Publisher verification: https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview
- Default user permissions: https://learn.microsoft.com/en-us/entra/fundamentals/users-default-permissions
- App roles: https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-app-roles-in-apps
- Optional claims (acct, upn/oid guidance): https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference
- M365 developer sandbox changes: https://pnp.github.io/blog/post/microsoft-365-developer-program-status-summer-2024/

**Mobile and platforms**
- Apple fee waiver / 99 USD fee: https://developer.apple.com/support/membership-fee-waiver/
- Store fees (secondary): https://splitmetrics.com/blog/google-play-apple-app-store-fees/
- Expo pricing: https://expo.dev/pricing
- iOS simulator builds: https://docs.expo.dev/build-reference/simulators/
- Push setup: https://docs.expo.dev/push-notifications/push-notifications-setup/
- Notifications (Expo Go SDK 53 note): https://docs.expo.dev/versions/latest/sdk/notifications/
- iOS 16.4 Web Push: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- OSM tile usage policy: https://operations.osmfoundation.org/policies/tiles/

**Security**
- OWASP Top 10:2025: https://top10.owasp.org/2025/
- OWASP Mobile Top 10 (2024): https://owasp.org/www-project-mobile-top-10/

**Licensing and terms**
- Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0
- AGPL-3.0 summary: https://choosealicense.com/licenses/agpl-3.0/
- FSF on GPL and the App Store (VLC): https://www.fsf.org/blogs/licensing/more-about-the-app-store-gpl-enforcement ; VLC relicensing: https://en.wikipedia.org/wiki/VLC_media_player
- Anthropic Commercial Terms: https://www.anthropic.com/legal/commercial-terms

---

## Verification (adversarial fact-check)

Fact-check run on 2026-09-25 with read-only GET requests to public pages and public metadata endpoints. Nothing was signed in to, submitted or sent. PDFs were read locally after download. The fixes are made inline and marked **[corrected in verification]**; new facts are marked **[added in verification]**.

**Overall result:** the backbone holds up. 32 claims were checked: 27 confirmed (several with extra detail), 2 corrected, and 3 that could not be verified against a primary source. The two corrections both touch decisions:
- **MC1097272 was overstated.** It does not turn off user consent; it only blocks self-consent for files and sites permissions. We still need STI's cooperation, for governance reasons.
- **Law 81 Art. 86 was paraphrased too broadly.** The ban on purely automated decisions targets "judicial or administrative" decisions. A human-review rule for bans stays in the design as good practice, not as a clear legal requirement.

The most useful new finding: **installing Expo Go on a real iPhone now needs a paid Apple Developer Program membership**, so there is no free route onto a physical iPhone without a Mac. That makes Q-07 (who pays for, or lends, the Apple account) even more important.

### Verdict table

| # | Claim (as written in this file) | Verdict | Correction / nuance | Source |
|---|---|---|---|---|
| V1 | R3: `usj.edu.lb` and `net.usj.edu.lb` resolve to one Entra tenant `2ad96934-43e5-41c2-9761-f335fe214cc3` | **Confirmed** | Both discovery documents return the same issuer and authorisation endpoint, plus `tenant_region_scope: "AS"`. | https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration ; https://login.microsoftonline.com/net.usj.edu.lb/v2.0/.well-known/openid-configuration |
| V2 | Deadline Mon 18 Jan 2027 13:00, Beirut = UTC+2 in January | **Confirmed** | The competition page still shows "lundi 18 janvier 2027 à 13h00". Windows time-zone data: Beirut UTC+02:00 on that date, no DST, a Monday. There is still no attachment, no registration link and no language switcher, and the `/en/` URL returns 404. | Competition page (URL at top); Windows TimeZoneInfo "Middle East Standard Time" |
| V3 | R10: S1 exams 7–19 Dec 2026 (language exams 12 Dec); Christmas break 24 Dec–3 Jan; S2 starts Mon 18 Jan 2027; Easter break 25–30 Mar; approved 18 Jun 2025; valid for all institutions except Law | **Confirmed** (+ detail) | Read from a render of the PDF. Also: **7–16 Jan marked "No Classes"**; 21–23 Dec and 4–5 Jan are working days; the exception is the "Faculty of Law and Political Science"; Catholic Easter Sun 28 Mar; vacation 29–30 Apr before Orthodox Easter (Sun 2 May). | https://www.usj.edu.lb/pdf/calendrier27-en.pdf |
| V4 | R14: OWASP Top 10:2025 A01–A10 names | **Confirmed** | All ten names match exactly. The page calls it "the 2025 version" and states no release date. | https://top10.owasp.org/2025/ |
| V5 | R14 [I]: "exposition de données sensibles" is the 2017 category name | **Confirmed** | OWASP 2021 A02 Cryptographic Failures: "previously known as *Sensitive Data Exposure*" (it was #3 in 2017). XSS, which the brief also lists separately, was its own 2017 category too, so the brief's author very likely used a 2017-era checklist [I]. | https://top10.owasp.org/2021/A02_2021-Cryptographic_Failures |
| V6 | R14: OWASP Mobile Top 10 2024 is final, M1 Improper Credential Usage … M10 Insufficient Cryptography | **Confirmed** | Marked "Final release 2024". M1–M10 match. | https://raw.githubusercontent.com/OWASP/www-project-mobile-top-10/master/index.md |
| V7 | R15: Apple Developer Program 99 USD/yr; fee waiver for educational institutions, legal entities only | **Confirmed** (+ conditions) | The waiver also requires free apps only, no Paid Applications Agreement and no digital-goods sales. The page lists no eligible countries, so USJ's eligibility is [U]. | https://developer.apple.com/support/membership-fee-waiver/ |
| V8 | R15: Google Play one-time $25 (was a secondary source) | **Confirmed** (now primary) | New rule: personal accounts created after 13 Nov 2023 need **≥12 testers opted in for 14 consecutive days** of closed testing before production. Organisation accounts are exempt, so publishing via USJ's organisation account avoids this. | https://support.google.com/googleplay/android-developer/answer/6112435 ; https://support.google.com/googleplay/android-developer/answer/14151465 |
| V9 | R16: EAS free plan 15 Android + 15 iOS builds/month, low-priority queue, updates to 1K MAU | **Confirmed** | Also a 45-minute build timeout. Starter is $19/month with $45 of build credit and 3K MAU. | https://expo.dev/pricing |
| V10 | R16: iOS simulator builds need no Apple account; iOS push needs a paid account; no remote push in Expo Go on Android since SDK 53 | **Confirmed** | Docs: "A paid Apple Developer Account is required to generate credentials." Latest SDK is 57. **New:** Expo Go on a physical iPhone now needs the paid program (`eas go` + TestFlight). | https://docs.expo.dev/build-reference/simulators/ ; https://docs.expo.dev/push-notifications/push-notifications-setup/ ; https://docs.expo.dev/versions/latest/sdk/notifications/ ; https://docs.expo.dev/get-started/expo-go/ |
| V11 | R17: Web Push for Home Screen web apps since iOS/iPadOS 16.4 | **Confirmed** | WebKit also says the Apple Developer Program is *not* needed, which strengthens the free PWA fallback. | https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ |
| V12 | R18: "In mid-2025 Microsoft moved tenants still on default settings to 'Do not allow user consent' (MC1097272)" | **Wrong** (fixed inline) | MC1097272 only requires **admin consent for third-party apps accessing files and sites**, for tenants on the default setting (mid-July–Aug 2025). Custom-policy tenants were unaffected. Microsoft Learn still says users can by default consent to permissions that do not need admin consent. Q-02 and the R18 conclusion were rewritten. | https://www.appgovscore.com/blog/microsoft-disables-user-consent-by-default-are-you-ready-for-mc1097272 ; https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent |
| V13 | R18: unverified-publisher multitenant apps restricted beyond basic sign-in/profile | **Confirmed** (a condition was missing) | Applies only **if risk-based step-up consent is enabled**, to apps registered after 8 Nov 2020, for cross-tenant consent. An app that STI registers in its own tenant is unaffected. | https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview |
| V14 | R18: members can register apps by default; `acct` 0 = member, 1 = guest; `roles` claim; use `oid`, not email/UPN | **Confirmed** (+ detail) | `acct` is an **optional claim** and must be added in the token configuration. Microsoft warns never to use `email` or `upn` for authorisation. | https://learn.microsoft.com/en-us/entra/fundamentals/users-default-permissions ; https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference ; https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-app-roles-in-apps |
| V15 | R19: M365 E5 sandbox restricted to Visual Studio Pro/Enterprise subscribers and partners (was a secondary source) | **Confirmed** (now primary) | The PnP 2024 post said "Enterprise" only; Microsoft's FAQ now says Professional **or** Enterprise standard subscriptions, plus ISV Success/AI Cloud Partner Program/Premier. A billing account is mandatory and tenants may be recreated every 90 days. **Not a realistic path for the student.** | https://learn.microsoft.com/en-us/office/developer-program/microsoft-365-developer-program-faq |
| V16 | R20: OSM tiles are best-effort, attribution required, no bulk downloads | **Confirmed** (+ detail) | Also: send a unique User-Agent, cache tiles ≥7 days, access "may be withdrawn at any point" and may be blocked without notice. This supports planning a tile-provider exit path. | https://operations.osmfoundation.org/policies/tiles/ |
| V17 | R21: fare-taking drivers need a public (red) plate | **Unverifiable** (primary) | Only a 2022 journalistic source quoting the taxi-union head; no law article is cited. Kept as a risk, not a rule. | https://www.codastory.com/authoritarian-tech/beirut-bolt-taxi/ |
| V18 | R23: Anthropic Commercial Terms, "Customer … owns its Outputs" | **Confirmed** (+ detail) | Commercial Terms effective 17 Jun 2025. The **Consumer Terms** (effective 8 Oct 2025) also assign output rights to the individual, so a **personal** subscription removes the employer-ownership ambiguity. The recommendation stands. | https://www.anthropic.com/legal/commercial-terms ; https://www.anthropic.com/legal/consumer-terms |
| V19 | Law 75/1999: Art. 8 (employer owns works made under a work contract), Art. 17 (written contract, time/place, revenue percentage, 10 years if no term), Art. 19 (restrictive reading), Art. 21–22 (moral rights), Art. 76 (deposit gives a presumption of ownership) | **Confirmed** | Text matches the English translation. Nuance: Art. 8 speaks of a "work contract"; whether an **internship** agreement is one is a legal question for a lawyer [U]. | https://www.economy.gov.lb/public/uploads/files/4600_3516_9524.pdf |
| V20 | Law 81/2018 Art. 86: "no decision assessing a person may rely solely on automated processing" | **Wrong** (fixed inline) | The text limits this to a "judicial or administrative decision requiring an assessment of human behavior". The anti-auto-ban rule is kept as good practice (GDPR Art. 22 benchmark), not as a clear legal requirement. The right to review and object applies to automated processing generally. | https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf |
| V21 | Law 81/2018 Art. 85, 87, 88, 90, 91, 93, 94(4)/(7), 95 as paraphrased in §3.6 | **Confirmed** | Art. 91's ban on health, genetic and sexual-life data has exceptions, including explicit consent. Art. 94(5) (members of institutions) may also apply to USJ [I]. | same as V20 |
| V22 | DLA Piper: no DPO requirement, no breach notification, silent on transfers; declaration to the Ministry of Economy and Trade | **Confirmed** (possibly stale) | The page was last updated 21 Dec 2022, so the law may have changed since. | https://www.dlapiperdataprotection.com/?t=law&c=LB |
| V23 | R8: about 12,650 students, 2,000 academic staff, 540 support staff | **Confirmed as reported** (fixed inline) | The infobox says 11,550 / 2,000 / **598**, and neither set is dated. This is a secondary source: ask USJ for official figures (Q-37). | https://en.wikipedia.org/wiki/Saint_Joseph_University_of_Beirut |
| V24 | R7: 6 Beirut campuses + 3 regional + Dubai, with the addresses listed | **Confirmed** | CLS full name: "Campus du Liban Sud – R.P. André Masse s.j.". | https://www.usj.edu.lb/universite/campus.php |
| V25 | R9: "Ibrahim BITAR (EL)" is Professeur associé at INCI (Institut national des télécommunications et de l'informatique) | **Confirmed** | His role on the jury is still [U]. | https://usj.edu.lb/inci/enseignant.php ; https://usj.edu.lb/inci/ |
| V26 | R4: enseignant portal uses "Identifiants USJ" with a Microsoft logo and an STI footer; the étudiant portal has a local form with CAPTCHA | **Confirmed** | Footer: "©2024 … Service de Technologie de l'Information … sti@usj.edu.lb". | https://enseignant.usj.edu.lb/ ; https://etudiant.usj.edu.lb/ |
| V27 | R2: students sign in as `<login>@net.usj.edu.lb` via login.microsoftonline.com and change passwords on etudiant.usj.edu.lb | **Confirmed** | Quoted in the Office 365 guide (a Lync-era document). | https://mail.usj.edu.lb/office365.pdf |
| V28 | R12: University Council approved a confidentiality commitment on 23 Feb 2022 that cites Law 81/2018 and GDPR 2016/679 | **Confirmed** | The text reads "approuvé par le Conseil de l'Université en date du 23 février 2022" and cites both texts. | https://www.usj.edu.lb/pdf/conf-pers.pdf |
| V29 | R11: USJ takes part in THE "Impact" and "Durabilité" rankings | **Confirmed** (+ detail) | It also lists **QS "Durabilité"**. No ranks or years are shown. | https://www.usj.edu.lb/qualite/ranking.php |
| V30 | R13: the old USJ app is delisted (App Store id828959889, Play `com.usjapp`) | **Confirmed** | iTunes lookup returns `resultCount: 0`; the Play listing returns 404. | https://itunes.apple.com/lookup?id=828959889 ; https://play.google.com/store/apps/details?id=com.usjapp |
| V31 | R5/R6: CINIA manages the platforms; USJ does not ban generative AI but requires citation | **Unverifiable on re-check** | cinia.blogs.usj.edu.lb now serves a bot-protection challenge (and a TLS chain error), which was not bypassed. Kept as the original author's [V]; re-read it in a normal browser before quoting it in the deck (Q-11). | https://cinia.blogs.usj.edu.lb/en/faq/ |
| V32 | §3.2: Apache-2.0 §4(d) NOTICE rule; FSF on GPL vs the App Store; VLC pulled in 2011 and back in 2013 under MPL-2.0 | **Confirmed** | FSF post dated 26 May 2010. VLC's engine was relicensed to LGPL-2.1+ from Oct 2011, and the iOS app returned under MPL-2.0 in Jul 2013. | https://www.apache.org/licenses/LICENSE-2.0 ; https://www.fsf.org/blogs/licensing/more-about-the-app-store-gpl-enforcement ; https://en.wikipedia.org/wiki/VLC_media_player |

### What changes for the plan

1. **iOS gate (C-05) is harder than assumed.** Expo Go no longer gives a free route onto a real iPhone. Without a paid Apple account, only three free paths remain: (a) a borrowed Mac with a free Personal-Team sideload (7-day profile, no push); (b) a simulator build shown on a borrowed Mac or a browser streaming service; (c) a PWA with Web Push on iOS 16.4+. **Ask Q-07 in the first email**, and budget the $99 as the fallback cost, justified under C-09.
2. **SSO (Q-02):** Q-02 now rests on governance (we will not register anything in USJ's tenant without permission) and on USJ's unknown consent settings, not on MC1097272. A demo login may be technically possible if STI registers a single-tenant app. STI's cooperation is still the critical path.
3. **Moderation design:** keep human review of suspensions, justified as GDPR-grade good practice rather than by "Law 81 Art. 86".
4. **Schedule:** 7–16 Jan 2027 is class-free, a real buffer for the final polish and a 15 Jan submission.
5. **Play Store:** for the competition, an APK sideload is enough. Publish production builds under **USJ's organisation account**, which avoids the 12-tester/14-day rule for personal accounts.

### Important missing topics (not covered above; to research or ask)

- **iOS without a Mac:** browser-based iOS simulator streaming (e.g. Appetize) for judges and for our own testing. Pricing and free-tier limits are unverified, since the pricing page did not render. Also cloud Mac rental cost, and whether a friend's or a USJ lab Mac is available.
- **Free Entra test tenant for our own OIDC tests:** a new workforce tenant needs a paid customer or an **Azure free account** (card and phone checks may apply). Compare with a Microsoft Entra External ID trial tenant (not verified here) and with a pure Keycloak mock.
- **Apple organisation enrolment for USJ:** whether USJ already has an Apple or Google organisation account (the old app suggests it once did), who at USJ is the Account Holder, and the D-U-N-S requirement for organisation enrolment (not verified here).
- **Group-based app-role assignment in Entra may need a paid Entra ID P1** licence. Check USJ's licence tier (education A3/A5 plans usually include it; not verified).
- **How to declare the processing to the Ministry of Economy and Trade** under Law 81 Art. 95 (form, delay, cost), in case USJ decides the carpooling processing is not covered by Art. 94.
- **The primary Lebanese traffic-law text** on paid passenger transport (red plates) and whether voluntary cost-sharing is treated differently. The only source so far is journalism.
- **Hybrid identity at USJ:** is Entra synced from on-premises AD? Which directory attributes (employeeType, department, jobTitle) are populated, since that determines how we tell students, teachers and PSG apart (add to Q-05).
- **Data residency:** the tenant region is "AS". Ask STI whether production data must stay in Lebanon or within a given cloud region (Q-13).
- **Accessibility and Arabic right-to-left:** no USJ policy was found. Ask Q-29 and Q-15.
