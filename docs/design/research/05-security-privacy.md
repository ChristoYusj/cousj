# 05 — Security & Data Protection (Sécurité & protection des données)

> Research track 05 for the USJ carpooling competition (*Concours étudiant – application de covoiturage pour la communauté de l'USJ*).
> Prepared 2026-09-25 · deadline 2027-01-18 13:00 · single source of truth for requirements: `../00-brief-verbatim.md`.
> Audience: the student (planning), and later the STI reviewers (this is the skeleton of the "Security & Privacy" dossier).

## Evidence legend

| Tag | Meaning |
|---|---|
| **[V]** | VERIFIED: I read the source page or primary text myself (URL in the reference list, §11). |
| **[V-s]** | Verified only through a search-engine result summary. Lower confidence: re-read the page before quoting it to the jury. |
| **[I]** | INFERRED: my reasoning or well-known platform behavior, not checked against a source this session. |
| **[U]** | UNKNOWN: needs an answer from M. Ibrahim El Bitar / STI. Every [U] item is also in §10 (questions). |

**Architecture assumption.** The stack is decided in another track. This document assumes the most likely candidate: **Expo (React Native + TypeScript) for Android/iOS, Supabase as the backend** (Postgres + Row-Level Security, PostgREST, Auth, Realtime, Storage, Edge Functions; open source and self-hostable), **Microsoft Entra ID (the USJ tenant) as the identity provider**, Expo Push (FCM/APNs), and a small React web console for moderation and admin. Each control is written so it still applies on another stack. For example, "RLS policy" becomes "authorization check in the API service layer plus DB constraints".

---

## 0. Executive summary: how security wins this competition

1. **The jury has a veto.** The brief says every project goes through a USJ security validation before production, and USJ can demand fixes (*"validation de sécurité par l'USJ avant toute mise en production"*). Most student entries will treat security as a paragraph. We will hand STI a **reviewer kit**: a threat model, a control matrix tied to named OWASP standards, automated test evidence, and one command that re-runs every scan.
2. **The biggest real risk is broken authorization, not exotic attacks.** OWASP Top 10:2025 keeps **A01 Broken Access Control** at #1 and now explicitly folds in BOLA/BFLA and SSRF [V]. The best-known Supabase failure is missing or incorrect RLS: **CVE-2025-48757** (Lovable-generated apps, CVSS 9.3, disputed by the vendor) let unauthenticated users read and write arbitrary tables [V]. The student knows this ecosystem, so the pitch writes itself: *"we built the test suite that would have caught CVE-2025-48757"*. That means an automated **RLS permission matrix** of every table × role × operation, run in CI.
3. **Privacy by design, visible in the demo.** Four features the jury can see:
   - pickup points stay fuzzy until a booking is accepted;
   - phone numbers are never shown by default;
   - moderators can read a conversation only when it is attached to a report;
   - chats and exact coordinates are deleted automatically after the trip.
4. **Lebanese law, precisely.** Law No. 81/2018, Part V (Art. 85–109) sets the rules [V]:
   - Art. 88: what the user must be told;
   - Art. 90: retention is limited to the period that was declared;
   - Art. 94: exemptions from declaration, including prior consent and educational institutions processing student data;
   - Art. 96: the 14 items a declaration to the Ministry of Economy and Trade must contain;
   - Art. 99–101: right to a copy, and correction within 10 days, free of charge.

   We ship a **pre-filled Art. 96 declaration annex**, so USJ's counsel can file it or decide an exemption applies. GDPR serves as the benchmark (DPIA, minimization, retention).
5. **Supply-chain hardening, which is new in 2025–2026.** OWASP added **A03:2025 Software Supply Chain Failures** [V]. The npm "Shai-Hulud" worm hit 500+ packages in Sept 2025 [V-s], and Trivy's own GitHub Action tags were hijacked in March 2026 [V-s]. Our CI pins Actions by commit SHA, uses lockfiles with `npm ci`, delays brand-new package versions (npm `min-release-age`, Dependabot cooldown) [V-s], and produces an SBOM.
6. **$0 tooling that stands up to scrutiny:**
   - Semgrep CE (LGPL-2.1) [V-s];
   - gitleaks;
   - osv-scanner / `npm audit`;
   - Dependabot;
   - ZAP baseline/API scan;
   - MobSF on the APK and IPA (Docker, so no Mac needed) [V];
   - Supabase advisors;
   - pgTAP RLS tests.

   Caveat: **CodeQL is free only for open-source code hosted on GitHub.com.** Its CLI license forbids CI use on private, closed-source code [V]. That drives a repo-visibility question for Bitar.
7. **Target levels:**
   - **OWASP ASVS 5.0:** all of L1, plus L2 on the chapters that matter for this app (V2 business logic, V8 authorization, V10 OIDC, V14 data protection, V16 logging), plus three cheap L3 privacy items (14.2.6 masking, 14.2.7 retention, 14.2.8 metadata stripping).
   - **OWASP MASVS 2.1.0:** the MAS-L1 profile, plus L2 for storage and privacy.
   - Resilience (root/jailbreak detection) and certificate pinning are **deliberately excluded, with written justification** (§7.4).

---

## 1. Standards baseline (what the brief's "OWASP Top 10" means in 2026)

### 1.1 OWASP Top 10:2025 [V]
The official site presents it as the 8th installment. It carries no "release candidate" label; the exact finalization date is not verified. Categories:

| Code | Category | What it means for this app |
|---|---|---|
| A01:2025 | Broken Access Control (now includes SSRF) | BOLA on trips, bookings and messages; Realtime channel eavesdropping; Storage bucket listing; Edge Functions fetching user-supplied URLs |
| A02:2025 | Security Misconfiguration | Unsafe Supabase defaults: email sign-up left on, public Realtime, public buckets, unneeded exposed schemas. Also CORS and missing headers on the admin console |
| A03:2025 | Software Supply Chain Failures | npm worms; compromised GitHub Actions; typosquatting; unpinned Expo config plugins |
| A04:2025 | Cryptographic Failures | Missing TLS, tokens in plain AsyncStorage, weak share-link tokens |
| A05:2025 | Injection | PostgREST filter-string injection; dynamic SQL in RPCs; XSS in the admin console; log injection; CSV injection in exports |
| A06:2025 | Insecure Design | Seat double-booking races; exact home addresses exposed by design; cold DMs that enable harassment |
| A07:2025 | Authentication Failures | Bypassing SSO through other auth providers; tenant/guest confusion; redirect-URI hijack |
| A08:2025 | Software or Data Integrity Failures | Unsigned OTA updates; CI artifact tampering; unverified webhooks |
| A09:2025 | Security Logging & Alerting Failures | Supabase Free keeps API & database logs for only **1 day** and Auth audit logs for **1 hour** [V] [corrected in verification], so a moderation or admin action leaves no durable trail unless we keep our own audit log |
| A10:2025 | Mishandling of Exceptional Conditions | Hooks or RPCs that fail open; half-applied bookings; leaking stack traces |

### 1.2 OWASP API Security Top 10 – 2023 [V]
The app's API is PostgREST plus RPCs plus Edge Functions:
- **API1** Broken Object Level Authorization
- **API2** Broken Authentication
- **API3** Broken Object Property Level Authorization (mass assignment / excessive data exposure)
- **API4** Unrestricted Resource Consumption
- **API5** Broken Function Level Authorization
- **API6** Unrestricted Access to Sensitive Business Flows (e.g., booking every seat, spamming requests)
- **API7** SSRF
- **API8** Security Misconfiguration
- **API9** Improper Inventory Management
- **API10** Unsafe Consumption of APIs (geocoding/maps responses)

### 1.3 OWASP MASVS v2.1.0 (24 controls, 8 groups) + MASTG [V]
MASVS-PRIVACY was added in v2.1.0 (Jan 2024) [V]. The testing profiles are MAS-L1 (baseline), MAS-L2 (defense-in-depth for highly sensitive data) and MAS-R (resilience against reverse engineering) [V-s]. Root detection is described as bypassable and "cost raising", to be used only when device compromise materially matters [V-s].

| Control | Statement (short) | Profile we target | Our control (details in §6) |
|---|---|---|---|
| STORAGE-1 | Securely stores sensitive data | L1 ✅ | Session in Keychain/Keystore (LargeSecureStore); no PII cached in plain text |
| STORAGE-2 | Prevents leakage of sensitive data | L1 ✅ | No PII in logs or notifications; Android backup exclusions; clipboard hygiene |
| CRYPTO-1 | Current strong crypto used correctly | L1 ✅ | Platform crypto only; TLS; 128-bit random share tokens |
| CRYPTO-2 | Key management per best practice | L1 ✅ | No app-held secret keys; publishable key only |
| AUTH-1 | Secure authN/authZ protocols | L1 ✅ | OIDC Authorization Code + PKCE via system browser; server-side authorization |
| AUTH-2 | Secure local authentication | Optional | Optional biometric gate before revealing a phone number (v2) |
| AUTH-3 | Extra auth for sensitive operations | L2 partial | Re-authentication before account deletion |
| NETWORK-1 | Secures all network traffic | L1 ✅ | TLS only; ATS and Android cleartext disabled |
| NETWORK-2 | Identity pinning for own endpoints | L2 ⏸ deferred | Justified in §7.4 |
| PLATFORM-1 | IPC used securely | L1 ✅ | Deep-link parameter validation; no exported components beyond launcher |
| PLATFORM-2 | WebViews used securely | L1 ✅ | No WebViews for user content or login |
| PLATFORM-3 | UI used securely | L1 ✅ | Masked plates and phone numbers; generic lock-screen notifications |
| CODE-1 | Requires up-to-date platform | L1 ✅ | minSdk/iOS deployment target policy |
| CODE-2 | Mechanism to enforce updates | L1 ✅ | Server-side minimum app version check |
| CODE-3 | No known-vulnerable components | L1 ✅ | SCA in CI |
| CODE-4 | Validates/sanitizes untrusted input | L1 ✅ | zod + DB constraints |
| RESILIENCE-1..4 | Platform integrity, anti-tamper, anti-static and anti-dynamic analysis | R ❌ out of scope | Justified in §7.4 |
| PRIVACY-1 | Minimizes access to sensitive data/resources | L1 ✅ | Foreground-only, approximate location; no contacts or photo-library permission |
| PRIVACY-2 | Prevents identification of the user | L1 ✅ | Pseudonymous display (first name + initial); location fuzzing; no trackers |
| PRIVACY-3 | Transparent about data collection | L1 ✅ | Just-in-time explainers; privacy notice in FR/EN/AR; store privacy labels |
| PRIVACY-4 | User control over their data | L1 ✅ | Self-service export, deletion, consent withdrawal |

### 1.4 OWASP ASVS 5.0.0 (released May 2025, ~350 requirements, 17 chapters) [V]
Chapters:
- V1 Encoding & Sanitization
- V2 Validation & Business Logic
- V3 Web Frontend Security
- V4 API & Web Service
- V5 File Handling
- V6 Authentication
- V7 Session Management
- V8 Authorization
- V9 Self-contained Tokens
- V10 OAuth & OIDC
- V11 Cryptography
- V12 Secure Communication
- V13 Configuration
- V14 Data Protection
- V15 Secure Coding & Architecture
- V16 Security Logging & Error Handling
- V17 WebRTC

Level definitions (all [V]):
- **L1** is roughly 20% of the requirements: the first-layer baseline.
- **L2** is roughly 50% more; the standard says most applications should target it.
- **L3** is the remaining ~30%, for the highest assurance.
- Level choice is risk-based: "an early-stage startup … may decide to focus on Level 1".

**Decision:** **L1 in full + L2 on V2, V8, V10, V14, V16**, plus these L3 items: **8.3.2** (authorization changes take immediate effect: privileged roles are looked up live, not only from the JWT), **14.2.6** (return the minimum data and mask it), **14.2.7** (automatic retention deletion), **14.2.8** (strip photo metadata). Rationale: the app handles location patterns, identities and private messages of ~15,000+ people ([I] on the size), so it sits above "early-stage startup". ASVS is web/API-focused and does not cover mobile [V], which is why MASVS covers the app itself.

ASVS requirement IDs used in this document (all [V], from the 5.0 chapter files):

| Area | Requirement IDs |
|---|---|
| V2 Validation & Business Logic | 2.2.1, 2.2.2 (validate at the trusted service layer), 2.3.1 (sequential flows), 2.3.3 (transactions), 2.3.4 (locking against double-booking; L2, and it fits "seats" exactly), 2.4.1 (anti-automation) |
| V3 Web Frontend | 3.3.1–3.3.4 (cookies), 3.4.1 (HSTS ≥ 1 year, subdomains at L2), 3.4.2 (CORS allowlist), 3.4.3 (CSP), 3.4.4 (nosniff), 3.4.5 (Referrer-Policy), 3.4.6 (frame-ancestors), 3.5.4 (separate hostnames) |
| V8 Authorization | 8.1.1 (documented authorization rules), 8.2.1 (function level), 8.2.2 (IDOR/BOLA), 8.2.3 (field level), 8.3.1 (enforced at a trusted service layer) |
| V9 Self-contained Tokens | 9.1.1–9.1.3, 9.2.1–9.2.3 |
| V10 OAuth & OIDC | 10.2.1 (PKCE/state), 10.2.2 (mix-up), 10.2.3 (minimal scopes, L3), 10.5.1–10.5.4 (nonce, non-reassignable `sub`, exact issuer, audience) |
| V12 Secure Communication | 12.1.1 (TLS 1.2/1.3 only), 12.2.1, 12.2.2, 12.3.1, 12.3.2 |
| V13 Configuration | 13.2.1–13.2.3, 13.3.1 (secrets manager), 13.4.1 (no .git), 13.4.2 (no debug in prod), 13.4.5 (restrict docs/monitoring endpoints) |
| V14 Data Protection | 14.1.1, 14.1.2 (classification), 14.2.1 (no sensitive data in URLs), 14.2.3 (no leaks to trackers), 14.3.1–14.3.3 |
| V16 Logging & Error Handling | 16.2.5 (mask sensitive data in logs), 16.3.1–16.3.3 (auth, authorization and security events), 16.4.1–16.4.3 (log protection), 16.5.1 (generic errors), 16.5.3 (fail safely) |

### 1.5 OWASP Mobile Top 10 – 2024 [V-s]
- M1 Improper Credential Usage
- M2 Inadequate Supply Chain Security
- M3 Insecure Authentication/Authorization
- M4 Insufficient Input/Output Validation
- M5 Insecure Communication
- M6 Inadequate Privacy Controls
- M7 Insufficient Binary Protections
- M8 Security Misconfiguration
- M9 Insecure Data Storage
- M10 Insufficient Cryptography

This is the first major update since 2016 [V-s]. M7 maps to MAS-R, which is out of scope (§7.4).

---

## 2. Control matrix: every security requirement in the brief → controls → verification

Brief bullets are numbered **S-01 … S-11** in the order they appear under *"Exigences de Sécurité et de Protection des Données"*. **S-12** is the brief's security-validation clause. **F-xx** are functional features whose security implications the jury will probe. "Doc §" is the chapter number in the proposed Security & Privacy dossier (TOC in §9.1), not a section of this file.

Personas used in the tests (seeded, fictitious):
- **U1**: student, driver of trip T1
- **U2**: student, accepted passenger of T1
- **U3**: teacher, pending passenger of T1
- **U4**: PSG staff, unrelated user
- **U5**: user blocked by U1
- **M**: moderator
- **A**: STI admin
- **W**: woman, women-only eligible
- **anon**: no session

### S-01 — *Authentification obligatoire via le compte institutionnel USJ (SSO)*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-01.1 | USJ Entra ID is the **only** way in; every other Supabase Auth method is disabled | Supabase Auth → Providers: enable **Azure** only. Turn off Email (email sign-up is on by default in new projects [I]), phone, magic link and anonymous sign-ins. Set Azure Tenant URL to `https://login.microsoftonline.com/<USJ-tenant-id>` [V]. Public OIDC discovery shows **one tenant for both `usj.edu.lb` and `net.usj.edu.lb`**: `2ad96934-43e5-41c2-9761-f335fe214cc3` [V] | PT-AUTH-01: `POST /auth/v1/signup` with any email → 4xx. PT-AUTH-02: `signInAnonymously()` → error. Screenshot of the Auth config | A07:2025, API2, MASVS-AUTH-1, ASVS V6, M3 | §4 |
| S-01.2 | Server-side **tenant / domain / member gate**, not just a UI filter | **Before User Created** hook (available on the Free plan [V]) as a Postgres function. Reject when: provider ≠ azure; `tid` ≠ USJ tenant; email domain ∉ {usj.edu.lb, net.usj.edu.lb}; `xms_edov` ≠ true (Supabase's docs warn Entra can send unverified email domains [V]); `acct` = 1 (a **guest** in the tenant [V]) | pgTAP unit tests that feed crafted payloads to the hook. PT-AUTH-03: a personal Microsoft account is rejected (needs a test account) | A01/A07:2025, ASVS 10.5.3, 8.2.1 | §4 |
| S-01.3 | Identity keyed on **immutable** claims | Use `oid` + `tid` (Entra) and `auth.users.id` (Supabase) as keys. Never use email or UPN for authorization or as a DB key; Microsoft warns both are mutable [V] | Code review checklist; grep that no policy compares `email` | ASVS 10.5.2 | §4 |
| S-01.4 | Native-app OAuth best practice | System browser (Expo AuthSession/WebBrowser → ASWebAuthenticationSession / Custom Tabs [I]); PKCE (best practice for native apps per RFC 8252/7636; the Supabase docs read in verification do **not** state PKCE is mandatory for mobile, so set `flowType: 'pkce'` explicitly in supabase-js [I] [corrected in verification]); exact redirect-URI allowlist; no login inside an embedded WebView (RFC 8252) | MobSF (no WebView login); redirect allowlist export; PT-AUTH-04: an attacker app registering the same custom scheme cannot redeem the code without the PKCE verifier | MASVS-AUTH-1, PLATFORM-2, ASVS 10.2.1, M3 | §4, §9 |
| S-01.5 | Session hygiene | Access-token lifetime 15–60 min (Supabase default is 1 hour [V]; refresh-token reuse interval defaults to 10 s [V]); refresh-token rotation; "sign out of all devices" (`signOut({scope:'global'})`); refresh token deleted from secure storage on logout; forced re-login every 30 days to re-check USJ membership | PT-SESS-01: refresh token replayed after logout → rejected. PT-SESS-02: expired JWT → 401 | ASVS V7, 9.1.1, 9.2.1, MASVS-AUTH-1 | §4 |
| S-01.6 | **Leaver handling**: someone who leaves USJ loses access | Supabase does not re-check Entra on refresh [I]. Options: (a) STI grants `User.Read.All` so a nightly Graph job flags disabled accounts and deactivates them; (b) the 30-day re-login above; (c) Supabase time-boxed sessions / inactivity timeout / single session per user, which are **Pro plan and up only** [V] [corrected in verification]. On the Free plan sessions last until sign-out [V], so the 30-day re-login must be enforced app-side (e.g., a Custom Access Token hook or RPC that rejects when the last SSO sign-in is older than 30 days) [I] | Documented runbook; job unit test | ASVS 8.3.2 (L3), A07 | §4, §15 |

### S-02 — *Accès réservé à la communauté USJ et contrôle des droits d'accès selon les rôles*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-02.1 | **Deny by default** | RLS enabled on **every** table in exposed schemas. Role `anon` gets no grants on app tables. Internal tables go in a non-exposed `private` schema. Disable pg_graphql if unused [I] | Supabase advisors report **0 ERROR** (lints 0013 rls_disabled_in_public, 0007 policy_exists_rls_disabled, 0002 auth_users_exposed, 0023 sensitive_columns_exposed) [V]. pgTAP asserts no table in `public` has `relrowsecurity=false`. PT-AUTHZ-01: anon on every REST path → 401 or empty | A01/A02:2025, API1/API8, ASVS 8.2.1, 8.3.1 | §5 |
| S-02.2 | Role model (see §6 of this file) | *Affiliation* (étudiant / enseignant / PSG) comes from the IdP. *Privilege* (modérateur, admin STI) lives in `user_roles`, writable only through an audited `admin_set_role()` RPC | RLS matrix. PT-BFLA-01: self-escalation by inserting into `user_roles` or patching `profiles.affiliation` → denied | API5, ASVS 8.1.1, 8.2.1 | §5 |
| S-02.3 | Object-level authorization (BOLA) | Every policy is anchored on `auth.uid()` relationships (driver of, accepted passenger of, participant of). UUIDv4 keys | **Automated cross-persona matrix** (§9.4): U4 attempts CRUD on U1's trips, bookings and messages → denied | API1, A01, ASVS 8.2.2 | §5, §14 |
| S-02.4 | Property-level authorization (BOPLA / mass assignment) | Column-level privileges: `REVOKE UPDATE ON bookings FROM authenticated`, then `GRANT UPDATE (note) …`. State transitions only through `SECURITY DEFINER` RPCs with `set search_path = ''`. Public **views** expose only minimal columns | PT-BOPLA-01: passenger PATCHes `bookings.status='accepted'` → denied. PT-BOPLA-02: PATCH `trips.driver_id` → denied. PT-BOPLA-03: `select=*` on `profiles` returns no phone or plate | API3, ASVS 8.2.3, 2.3.1 | §5 |
| S-02.5 | Function-level authorization (BFLA) | Each moderation/admin RPC starts with `if not public.has_role('moderateur') then raise …`. The admin console runs on a separate hostname | PT-BFLA-02: every admin RPC called as a student → error | API5, ASVS 8.2.1, 3.5.4 | §5 |
| S-02.6 | Realtime is private | Turn off "Allow public access" and use `private: true` channels. RLS on `realtime.messages` using `realtime.topic()`. Postgres Changes respect table RLS [V] | PT-RT-01: U4 subscribes to `conv:<U1-U2>` → refused | A01, ASVS 8.2.2 | §5 |
| S-02.7 | Storage is private | Private buckets; path policy `(storage.foldername(name))[1] = auth.uid()::text` for writes; reads through short-lived signed URLs, members only | PT-STO-01: anon or another user lists or fetches the bucket → denied | A01, API1 | §5 |

### S-03 — *Chiffrement des communications (HTTPS/TLS)*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-03.1 | TLS 1.2+ everywhere; no cleartext | Supabase Cloud terminates TLS. If self-hosted: reverse proxy (Caddy/Nginx) with the Mozilla "intermediate" profile. Android: `usesCleartextTraffic=false` (the default since API 28 [I]). iOS: ATS with no exceptions [I] | testssl.sh / SSL Labs report for the API and console domains. MobSF check for cleartext and ATS exceptions. CI grep for `http://` literals | A04:2025, M5, MASVS-NETWORK-1, ASVS 12.1.1, 12.2.1, 12.2.2 | §7 |
| S-03.2 | Web security headers on the console | `Strict-Transport-Security: max-age=31536000; includeSubDomains`, CSP (§7.4), nosniff, Referrer-Policy | ZAP baseline (0 High/Medium); header screenshot | ASVS 3.4.1–3.4.6 | §7 |
| S-03.3 | Server-to-server TLS | Edge Functions call HTTPS only. Self-hosted DB uses `sslmode=verify-full` | Config review | ASVS 12.3.1, 12.3.2 | §7 |
| S-03.4 | No secrets in URLs | Tokens in `Authorization` headers; realtime over WSS | ZAP passive rule (session ID in URL) | ASVS 14.2.1 | §7 |
| S-03.5 | Certificate pinning: considered and **deferred** with written rationale | See §7.4 | n/a | MASVS-NETWORK-2 (L2) | §7 |

### S-04 — *Protection des données personnelles et limitation de la collecte au strict nécessaire*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-04.1 | Data inventory with purpose, retention and visibility **per field** (§4.4) | `docs/security/data-inventory.yaml` is the source of truth | **CI "schema-vs-inventory" check**: a script lists every DB column and fails if one is missing from the inventory (a distinctive control) | ASVS 14.1.1, 14.1.2, MASVS-PRIVACY-1, M6, Law 81 Art. 87 [V], GDPR Art. 5(1)(c) | §6 |
| S-04.2 | Device location is never stored | Only the meeting point the user chooses is stored | pgTAP: no location columns other than those in the inventory | MASVS-PRIVACY-1 | §6 |
| S-04.3 | No third-party analytics, ads or trackers | No Firebase Analytics or Facebook SDK. If crash reporting is needed, self-hosted GlitchTip/Sentry with PII scrubbing, or none [I] | MobSF tracker section; dependency review | ASVS 14.2.3, MASVS-PRIVACY-2 | §6, §9 |
| S-04.4 | Minimal IdP scopes | `openid profile email offline_access` only | Show the app-registration permissions | ASVS 10.2.3 | §4 |
| S-04.5 | Automatic retention (§4.6) | `pg_cron` jobs [I] | Retention test: time-travel fixtures, run the job, assert rows gone | ASVS 14.2.7 (L3), Law 81 Art. 90 [V] | §6 |

### S-05 — *Informations sensibles (adresses, identifiants, données de trajet, historique des échanges) protégées contre tout accès non autorisé*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-05.1 | Sensitive columns split into **private tables** | `trip_private_details` (exact pickup), `profile_private` (phone, gender), `vehicle_private` (plate). Strict RLS: owner, plus accepted counterparties inside a time window | RLS matrix rows | A01, API3, ASVS 8.2.3 | §5, §6 |
| S-05.2 | **Location fuzzing** until acceptance (§4.3) | Public rows carry only a zone. The server never returns exact coordinates to non-accepted users (not merely hidden in the UI) | PT-LOC-01: intercept API traffic as U3 (pending) with mitmproxy/Burp CE on an emulator → no exact coordinates | MASVS-PRIVACY-2, ASVS 14.2.6 | §6 |
| S-05.3 | Message confidentiality | Participants-only RLS; moderators get **report-scoped** access; admin STI gets **no** body access; no message content in push payloads or logs; auto-deletion | PT-BOLA-05/06; log grep test | ASVS 8.2.2, 16.2.5 | §5, §12 |
| S-05.4 | On-device storage | Supabase session through **LargeSecureStore** (AES-256 key in SecureStore, ciphertext in AsyncStorage), because SecureStore values over ~2 KB can be rejected [V]. Keychain accessibility `WHEN_UNLOCKED_THIS_DEVICE_ONLY` [V]. Exclude SecureStore from Android Auto Backup [V]. Clear caches on logout | MobSF; `adb backup`/filesystem inspection on an emulator; iOS check through a cloud build + MobSF | MASVS-STORAGE-1/2, M9 | §9 |
| S-05.5 | At rest and backups | Provider disk encryption [I]. Backups are not included on Supabase Free [V], so use a paid plan or USJ self-hosting for production. The secret/service key never ships in the app (it bypasses RLS [V]) | Bundle grep for `sb_secret_` / `service_role` (PT-MOB-02) | A04, M1, ASVS 13.3.1 | §7 |
| S-05.6 | Lock-screen privacy | Push text is generic, e.g. "Nouvelle demande pour votre trajet de 07:30". No names, addresses or message previews by default | PT-PRIV-05: screenshot of the lock screen | MASVS-PLATFORM-3, STORAGE-2 | §9 |
| S-05.7 | Photo metadata | Re-encode images client-side (drops EXIF/GPS [I]) **and** check on the server in the upload Edge Function | Upload a JPEG with GPS EXIF, then download → no GPS tag (exiftool) | ASVS 14.2.8 (L3) | §8 |
| S-05.8 | Masking by default | Plate `B ••• 456`; name "Rita H."; full values only when needed | UI test | ASVS 14.2.6 (L3) | §6 |

### S-06 — *Numéros de téléphone personnels non exposés directement lorsqu'une alternative sécurisée est possible*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-06.1 | **No phone collected by default**; in-app chat is the channel (options in §5 of this file) | The phone field is optional and hidden under "Préférences de contact" | Inventory; UI walkthrough | MASVS-PRIVACY-1 | §6 |
| S-06.2 | Optional **reveal-on-accept**, with consent from the number's owner, inside a time window | RPC `get_counterparty_phone(booking_id)` checks: booking accepted; now ∈ [departure − 2 h, departure + 1 h]; owner opted in; not blocked. Each access is audit-logged | PT-PHONE-01: U3 (pending) → denied. PT-PHONE-02: U2 outside the window → denied. PT-PHONE-03: `profiles?select=*` never contains the phone | API3, ASVS 8.2.3, 16.3.2 | §6 |
| S-06.3 | Nudge against pasting numbers in chat | A client-side regex for Lebanese mobile formats shows a safety tip. Nothing is blocked (friction only) | UI test | Safety UX | §12 |

### S-07 — *Géolocalisation activée uniquement avec le consentement explicite de l'utilisateur*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-07.1 | Foreground-only, just-in-time, approximate by default | An explainer screen appears first; the OS prompt fires only when the user taps "Utiliser ma position". Request `ACCESS_COARSE_LOCATION` first (Android's approximate location is about 3 km²; precise is about 50 m [V]). **No `ACCESS_BACKGROUND_LOCATION`** in the MVP [V: Android restricts background location]. iOS: `NSLocationWhenInUseUsageDescription` only | MobSF manifest / Info.plist check. Manual test: with location **denied**, the app still works (zone picker and campus list) | MASVS-PRIVACY-1/3/4, M6, Apple guideline 5.1.5 [V] | §6, §9 |
| S-07.2 | Consent recorded and revocable | Table `consents(user_id, purpose, version, granted_at, withdrawn_at)`; a settings screen to withdraw. Apple requires an easy way to withdraw consent [V] | pgTAP; UI test | MASVS-PRIVACY-4, Law 81 Art. 94(7) [V] | §6 |
| S-07.3 | Live trip-location sharing (if built, v2) | A separate opt-in; Realtime broadcast only (never persisted); auto-off at trip end | Test that no rows are written | MASVS-PRIVACY-1 | §6 |

### S-08 — *Utilisation de données fictives pour le développement, les tests et les démonstrations*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-08.1 | Deterministic fictitious seed (§8) | `scripts/seed/seed.ts` with `faker.seed(20270118)`. A guard refuses non-local targets | Rerun gives an identical hash of the dataset | Brief S-08 | §13 |
| S-08.2 | Zero real PII in the repo, fixtures, screenshots or video | gitleaks custom rules for Lebanese phone numbers, `@usj.edu.lb` addresses and plates; pre-commit + CI | CI log `pii-scan: 0 findings` | A02, M8 | §13 |
| S-08.3 | Production data never copied to dev or staging | Documented policy; separate projects and keys | Runbook | Law 81 Art. 87 [V] | §13, §15 |

### S-09 — *Respect des bonnes pratiques de développement sécurisé (OWASP Top 10)*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-09.1 | Secure SDLC pipeline (§7 of this file) | SAST, SCA, secrets, DAST, mobile static analysis, DB advisors, RLS tests, all as PR gates | Green CI badge; SARIF / HTML reports in `security/reports/` | A03, A06 | §10 |
| S-09.2 | Repo and CI hardening | Branch protection on `main`, PR review, Actions **pinned by full SHA** (the lesson of the Trivy tag hijack [V-s]), `permissions: contents: read` by default, no `pull_request_target` | OpenSSF Scorecard (free) [I]; workflow review | A03, A08 | §10 |
| S-09.3 | Top 10:2025 traceability | Table in §1.1 with evidence per category | Checklist | All | §2, §16 |

### S-10 — *Protection contre les vulnérabilités courantes (injections, XSS, contrôle d'accès défaillant, exposition de données sensibles…)*

| # | Control | Implementation hint | How we verify | Standards | Doc § |
|---|---|---|---|---|---|
| S-10.1 | SQL injection | PostgREST parameterizes queries [I]. RPCs use static SQL; any dynamic SQL uses `format('%I', …)` / `%L` | Semgrep rules; ZAP API active scan on **staging**; SQLi payloads in search fields | A05, ASVS V1 | §8 |
| S-10.2 | **PostgREST filter-string injection** (supabase-js specific) | Never interpolate user input into `.or()` / `.filter()` strings; use typed `.eq()`, `.in()`, `.gte()` after zod validation [I]. RLS still caps the damage | Semgrep custom rule matching `` .or(`${ `` | A05, API8 | §8 |
| S-10.3 | XSS | React Native `<Text>` does not render HTML [I]. No WebViews with user content. Console: React escaping, **no `dangerouslySetInnerHTML`**, strict CSP. Links open externally after confirmation; only `https:` allowed (no `javascript:`) | Semgrep `react` ruleset; ZAP baseline; `<img src=x onerror=alert(1)>` in chat, report text and names renders inert | A05, M4, ASVS 3.2.2 | §8 |
| S-10.4 | Broken access control | S-02 and the RLS matrix | §9.4 | A01, API1/3/5 | §5 |
| S-10.5 | Sensitive data exposure | S-05 and S-06 | PT-LOC, PT-PHONE | A01/A04, API3 | §6 |
| S-10.6 | Business-logic abuse | Seat locking (`SELECT … FOR UPDATE` inside the accept RPC; `CHECK (seats_available >= 0)`), per-user limits, anti-spam (§7.4) | PT-BIZ-01: 20 parallel accepts on a 1-seat trip → exactly 1 succeeds | API6, A06, ASVS 2.3.3, 2.3.4, 2.4.1 | §8 |
| S-10.7 | Error handling | Hooks and RPCs **fail closed**; generic client errors with a correlation ID; no stack traces | PT-ERR-01: malformed payloads → generic 4xx | A10:2025, ASVS 16.5.1, 16.5.3 | §8 |
| S-10.8 | CSV / formula injection in admin exports | Prefix cells starting with `= + - @` with a `'` (CWE-1236) [I] | Unit test | A05 | §8 |
| S-10.9 | SSRF | No Edge Function fetches user-supplied URLs. Outbound allowlist (geocoder only) | Code review | A01:2025 (SSRF merged in), API7, ASVS 13.2.4 | §8 |

### S-11 — *Description des mesures de sécurité dans la documentation* → the dossier TOC in §9.1, plus the checklist, test plan and evidence pack in §9.2–9.4.

### S-12 — *Validation de sécurité par l'USJ avant mise en production / corrections demandées*
- **Reviewer kit:**
  - `docs/security/` (the dossier);
  - `npm run security:all`, which runs Semgrep, gitleaks, osv-scanner, the pgTAP RLS suite, Supabase advisors and the ZAP baseline against the local stack;
  - a **known-issues register** with severity and planned fix;
  - an offered fix SLA during the 4–6-week handover (*"transfert de compétences"*).
- Ask STI for their validation checklist or template in advance [U]. If they use a standard (ASVS level, internal grid), we mirror its numbering.

### Functional features with security implications

| # | Feature (brief) | Security design |
|---|---|---|
| F-01 | Notifications | Generic content (S-05.6). Delete push tokens on logout or account deletion. Validate deep-link parameters (UUID format, and the user is authorized) before navigating. Expo's push service keeps payloads only in memory and queues until handed to FCM/APNs [V-s]: still, **no PII in payloads**. The app fetches details after opening |
| F-02 | Driver–passenger communication | Chat exists **only inside a booking request**: no cold DMs to arbitrary users (a harassment-by-design fix). Read-only 48 h after the trip, deleted at D+30. Text only in the MVP (no images, so no unsolicited pictures). Block and report on every message |
| F-03 | Profile / verification (photo, vehicle) | "Vérifié USJ" badge and affiliation badge **derived from the IdP**, not user-editable. Optional photo (moderated when reported). Vehicle make, model and colour public to members; plate masked (S-05.8) |
| F-04 | Ratings | Allowed only after a *completed* trip with an *accepted* booking, once per pair per trip, enforced by a DB unique constraint and an RPC. **Double-blind reveal**: both ratings are revealed after both submit or after 7 days, which limits retaliation. The average is shown only once a user has ≥ 3 ratings. Comments are moderated |
| F-05 | Reports / moderation | Categories (harassment, impersonation, dangerous driving, no-show, other). The report snapshots the offending messages under legal hold. Moderator SLA. Escalation to USJ's harassment procedure: Lebanon's Law No. 205/2020 criminalizes sexual harassment, including by electronic means, with aggravated penalties in certain contexts such as a relationship of subordination or work [V, HRW summary]. A university-specific aggravation could not be confirmed from a primary text [corrected in verification] |
| F-06 | Recurring trips / multi-campus | Recurrence reveals a routine ("every weekday 07:15 from X"). Non-accepted users see only the "récurrent" flag and the zone, never the schedule pattern. Campus is a public attribute |
| F-07 | CO₂ / km impact | Computed at trip creation from the route distance. Only aggregate km/CO₂ is stored long-term (after anonymization at 12 months), never location history |

---

## 3. Threat model (STRIDE + abuse cases)

### 3.1 System context and trust boundaries

```mermaid
flowchart LR
  subgraph Device["TB1: User device (untrusted)"]
    APP["Expo app (Android/iOS)\nLargeSecureStore session"]
  end
  subgraph MS["TB2: USJ Microsoft Entra ID (external, trusted IdP)"]
    ENTRA["Tenant 2ad96934-…\nusj.edu.lb + net.usj.edu.lb"]
  end
  subgraph BE["TB3: Backend (Supabase Cloud EU or USJ self-hosted)"]
    AUTH["Supabase Auth\n+ Before-User-Created hook\n+ Custom-Access-Token hook"]
    API["PostgREST Data API\n+ RPCs (SECURITY DEFINER)"]
    RT["Realtime (private channels)"]
    STO["Storage (private buckets)"]
    EF["Edge Functions\n(export, delete, phone reveal, push fan-out)"]
    DB[("Postgres + RLS\npublic / private schemas\naudit_log, pg_cron")]
  end
  subgraph EXT["TB4: Third parties"]
    PUSH["Expo Push → FCM / APNs"]
    MAP["Maps / geocoding (OSM-based)"]
  end
  subgraph ADM["TB5: Admin / moderation console (separate origin)"]
    CON["React SPA, strict CSP"]
  end
  subgraph CI["TB6: Supply chain"]
    GH["GitHub repo + Actions\nEAS Build"]
  end
  APP -- "OIDC code+PKCE (system browser)" --> ENTRA
  APP -- "id_token exchange" --> AUTH
  APP -- "HTTPS JWT" --> API
  APP -- "WSS JWT" --> RT
  APP -- "signed URLs" --> STO
  APP -- "HTTPS JWT" --> EF
  API --> DB
  RT --> DB
  EF --> DB
  EF --> PUSH
  PUSH --> APP
  APP --> MAP
  CON -- "SSO + role check" --> API
  GH -- "builds / migrations" --> BE
```

**Assets, by sensitivity:**
1. Exact pickup/drop-off points and recurring schedules: these yield a pattern of life and home addresses.
2. Private messages.
3. Identity: name, email, affiliation, photo.
4. Phone numbers.
5. Vehicle plate.
6. Gender self-declaration (for the women-only feature).
7. Reports and moderation notes.
8. Ratings.
9. Sessions and tokens; Supabase secret keys; the Entra client secret, if any.
10. Audit logs.

**Threat actors:**
- a curious member;
- an ex-partner or stalker who is a USJ member;
- a harasser;
- a scraper, e.g. someone building a "who lives where" list;
- a griefer (no-shows);
- an outsider with no USJ account;
- a USJ guest account or leaver;
- a malicious or compromised moderator or admin;
- a thief of an unlocked phone;
- a supply-chain attacker;
- the dev team's own mistakes (misconfiguration).

### 3.2 STRIDE per component

| Component | STRIDE | Threat | Mitigation | Test |
|---|---|---|---|---|
| App ↔ Entra | S | Phishing page imitating USJ login | System-browser login shows the real domain; Entra MFA / Conditional Access is STI's responsibility [U] | Manual |
| App ↔ Entra | S/E | Authorization-code interception via custom-scheme hijack | PKCE; exact redirect URIs; Android App Links / iOS Universal Links where possible [I] | PT-AUTH-04 |
| Supabase Auth | S | Sign-up through a non-SSO method (email/anonymous) | Disable all other providers + Before-User-Created hook | PT-AUTH-01/02 |
| Supabase Auth | S | Personal Microsoft account, other tenant, or guest (`acct=1`) signs in | Single-tenant URL + `tid`/`acct`/domain/`xms_edov` checks | PT-AUTH-03 |
| Supabase Auth | E | Role claim forged via `user_metadata` (user-editable) | Roles read from `user_roles` / `app_metadata` only. Advisor lint 0015 `rls_references_user_metadata` = 0 [V] | Advisors |
| PostgREST/DB | I/E | BOLA: read or modify other users' trips, bookings, messages | RLS + matrix tests | PT-BOLA-* |
| PostgREST/DB | T/E | BOPLA / mass assignment (status, seats, driver_id, affiliation) | Column grants + RPC-only transitions | PT-BOPLA-* |
| PostgREST/DB | I | Excessive data exposure via `select=*` | Minimal views; no `profiles` directory endpoint; PostgREST max rows [I] | PT-BOPLA-03 |
| PostgREST/DB | D | Resource exhaustion (huge queries, spam inserts) | Max rows; per-user business limits in RPCs/triggers; Auth rate limits (defaults e.g. 30 sign-ins / 5 min / IP [V]) | PT-RATE-* |
| PostgREST/DB | T | Double-booking race | `FOR UPDATE` lock + CHECK constraint + transaction | PT-BIZ-01 |
| PostgREST/DB | E | `SECURITY DEFINER` functions callable by anon or any user | `REVOKE EXECUTE … FROM anon, public`; advisor lints 0028/0029 [V]; `set search_path=''` | Advisors, PT-BFLA-02 |
| Realtime | I | Eavesdropping on someone else's chat channel | Private channels + RLS on `realtime.messages` | PT-RT-01 |
| Realtime | I | Stale authorization during a long connection (policies cached per connection [V]) | Short JWT expiry. On block or ban, force the client to reconnect; server-side check on message insert | PT-RT-02 |
| Storage | I | Bucket listing or photo scraping; EXIF GPS leak | Private bucket; signed URLs with short TTL; EXIF stripping | PT-STO-01..03 |
| Edge Functions | E | Missing JWT verification; service key misuse | Verify JWT; take the user ID from the verified token, never from the body | PT-EF-01 |
| Edge Functions | I | SSRF | No user-supplied URLs; outbound allowlist | Code review |
| Push | I | Lock-screen disclosure; token reuse after logout | Generic text; token deletion | PT-PRIV-05 |
| Console | S/E | Moderator account takeover → mass data access | SSO + MFA (STI); report-scoped access; no bulk export; audit | PT-BFLA-03 |
| Console | T | XSS through user-generated content (report text, names) | React escaping + CSP + no raw HTML | PT-XSS-02 |
| Console | R | Admin denies having banned or unmasked someone | Append-only `audit_log` (insert via trigger; no UPDATE/DELETE grants) | pgTAP |
| Device | I | Stolen unlocked phone; backups | Keychain `WHEN_UNLOCKED_THIS_DEVICE_ONLY`; backup exclusion; remote "sign out all devices" | PT-MOB-04 |
| Device | T | Modified APK calling the API directly | **Irrelevant by design**: every rule is enforced server-side, so a tampered client gains nothing | Matrix tests with raw HTTP |
| CI/CD | T | Compromised dependency or Action | Lockfile, `npm ci`, min-release-age, cooldown, SHA pins, SBOM, least-privilege tokens | PT-SC-* |
| CI/CD | I | Secret committed to git | gitleaks pre-commit + CI + history scan; publishable keys only in the app | PT-SC-02 |
| Maps/geocoder | I | Queries leak users' addresses to a third party | Geocode meeting points in the app with no user ID attached; prefer self-hostable OSM stacks (Nominatim/Photon) [I] | Review |
| Maps/geocoder | T | Malicious or unexpected API response | Validate with zod; timeouts (API10) | Unit test |

### 3.3 Abuse cases (carpool-specific)

Scores are Likelihood/Impact on a 1–3 scale, before → after mitigation.

| ID | Abuse case | Scenario | L/I (before) | Mitigations | L/I (after) | Tests |
|---|---|---|---|---|---|---|
| AC-01 | **Stalking through trip history and home address** | An ex-partner watches a target's trips to learn where she lives and when she leaves. Daily 07:15 trips "from home" pin the address; Strava-style inference studies de-anonymized privacy zones with up to 85% success [V-s] | 2/3 | No one can browse another user's trips or history. Public data is zone-level and **deterministic** (no fresh random noise per query, which averaging would defeat [V-s]). The exact point is revealed only to accepted passengers. The recurrence pattern is hidden. UI nudges users towards public meeting points. **Blocking hides the blocker's trips from the blocked user** (RLS `not is_blocked()`) | 1/2 | PT-LOC-01..03, PT-BOLA-02 |
| AC-02 | **Harassment in chat** | Unwanted messages, sexual comments, pressure after a trip | 3/3 | No cold DMs; chat read-only 48 h after the trip; block; report with an evidence snapshot kept under legal hold; moderator SLA; charter; escalation to USJ procedure (Law 205/2020 [V-s]); rate limit on messages | 2/2 | PT-BIZ-05, PT-BOLA-05 |
| AC-03 | **Fake accounts / impersonation** | An outsider, or a member posing as someone else, with a fake photo or name | 2/2 | SSO-only plus the tenant/guest gate. Display name comes from the IdP. The "Vérifié USJ" and affiliation badges are not editable. An "impersonation" report category. [U] whether alumni and guests exist in the tenant | 1/2 | PT-AUTH-01..03 |
| AC-04 | **Account takeover** | Phished USJ credentials, stolen refresh token, or an unlocked phone | 2/3 | Entra MFA (STI) [U]; short JWTs; refresh rotation; secure storage; "sign out all devices"; re-authentication before account deletion or unmasking a phone number | 1/3 | PT-SESS-01..03 |
| AC-05 | **IDOR / BOLA on trips, bookings, messages** | Changing a UUID in a request to read another booking or conversation | 3/3 | RLS on every table; automated matrix; no client-supplied `user_id` trusted | 1/3 | PT-BOLA-01..08 |
| AC-06 | **Mass assignment** | A passenger PATCHes `status='accepted'` or `seats_available=99`; a user sets `affiliation='enseignant'` | 3/2 | Column grants; RPC-only transitions | 1/2 | PT-BOPLA-01..05 |
| AC-07 | **Location leakage in API responses** | The UI hides the pin, but the JSON contains `lat/lng` | 3/3 | Exact coordinates live in a separate table with strict RLS; zone-only views | 1/2 | PT-LOC-01 |
| AC-08 | **Scraping the user directory** | Enumerating profiles to build a list of names, faculties and photos | 2/2 | No directory or search endpoint. A profile is visible only through a relationship (driver of a visible trip). Max rows; per-user rate limits; photos behind signed URLs | 1/1 | PT-BOPLA-03, PT-RATE-02 |
| AC-09 | **No-shows / griefing** | Booking seats and not showing up; mass-requesting to block others; last-minute cancellations | 3/2 | ≤ 1 seat per request (v1); ≤ N pending requests per passenger per day; a cancellation under 2 h counts as late; no-show marking only after departure, disputable; a visible reliability indicator; auto-suspension after repeated no-shows (moderator review) | 2/1 | PT-BIZ-02..04 |
| AC-10 | **Minors** | A 17-year-old first-year carpools with an adult stranger | ?/3 [U] | Ask USJ. Options: 18+ attestation in the charter; minors cannot be drivers (driving age [I]); or USJ policy | ? | Doc |
| AC-11 | **Gender-safety abuse** | A man self-declares as a woman to get into women-only rides | 1/3 | "Trajet entre femmes" is a **preference** (in the spirit of Uber's "Women Preferences": available to drivers in 40+ countries, and to riders in 7 countries including France and Saudi Arabia [V] [corrected in verification]). Enforced server-side (RLS/RPC), not just a UI filter. Misuse is reportable and bannable. Gender is collected **only** from users who opt into the feature, with explicit consent. Acceptability to USJ policy [U] | 1/2 | PT-BOLA-08 |
| AC-12 | **Breach of vehicle plates** | A dump of plates and owners enables tracking cars around campus | 2/2 | Plate optional; stored in `vehicle_private`; masked; full plate only to accepted passengers within the trip window | 1/1 | PT-BOPLA-04 |
| AC-13 | **Admin / moderator abuse** | A moderator reads chats out of curiosity or unmasks a phone number | 2/3 | Moderators read only **report-attached** conversations. Admin STI has no message-body access by default; break-glass needs a reason field and is audited. Append-only audit log. Role changes only via an audited RPC. Optional two-person rule for permanent bans (ASVS 2.3.5, L3) | 1/2 | PT-BFLA-03, pgTAP audit |
| AC-14 | **Seat double-booking race** | Two passengers accepted into the last seat | 2/2 | Lock + CHECK + transaction | 1/1 | PT-BIZ-01 |
| AC-15 | **Social-engineering / phishing links in chat** | "Pay here" links; fake USJ login links | 2/2 | No in-app payments. Links shown as plain text with a warning and an external-open confirmation. Report category | 1/1 | PT-XSS-03 |
| AC-16 | **Retaliatory ratings** | Low rating in revenge for a report | 2/1 | Double-blind reveal; aggregate only once there are ≥ 3 ratings; moderation | 1/1 | PT-BIZ-06 |
| AC-17 | **Leaver retains access** | A graduate or former employee keeps using the app | 3/1 | S-01.6 (Graph check / periodic re-login) [U] | 1/1 | Doc |
| AC-18 | **Supply-chain compromise** | A malicious npm version steals EAS or Supabase secrets from CI | 2/3 | §7.3 | 1/2 | PT-SC-01..03 |
| AC-19 | **Payment and legal exposure** | Drivers charging fares means operating an unlicensed taxi. Lebanese ride-hailing is regulated like taxis with red plates [V-s] | 2/2 | No money in the app; explicit "partage de frais, non commercial" rule in the charter; USJ legal view [U] | 1/1 | Doc |

---

## 4. Privacy and legal (Lebanon Law No. 81/2018 + GDPR benchmark)

### 4.1 Law No. 81 of 10 Oct 2018 on Electronic Transactions and Personal Data: Part V [V]
Read in the SMEX English translation of the Official Gazette text. Other sources give: enacted 10 Oct 2018, effective 31 Mar 2019 [V-s]; enforced by the **Ministry of Economy and Trade (MoET)**, with no independent DPA [V-s].

| Article | What it requires | Design consequence |
|---|---|---|
| Art. 85 | Applies to all automated and non-automated processing, except purely personal activity. The data-subject rights **cannot be waived by contract** | The terms of use cannot contract away rights |
| Art. 86 | Right to review and object to automated analysis. The text is narrower than "any decision": no **judicial or administrative** decision assessing human behaviour may rest *solely* on automated processing [V] [corrected in verification]. Whether a university app's suspension counts as an "administrative decision" is untested [U] | Auto-suspension for no-shows is still **reviewed by a human moderator** before taking effect (best practice and the safe reading of Art. 86) |
| Art. 87 | Collected fairly, for legitimate, specific, explicit purposes; adequate and not excessive; accurate; no incompatible further use (except statistics/research) | Purpose per field in the inventory; CO₂ statistics are fine |
| **Art. 88** | Must tell the user: (1) controller identity, (2) purposes, (3) mandatory vs optional answers, (4) consequences of not answering, (5) recipients, (6) rights of access/correction and how. **Collection forms must state this explicitly** | The privacy notice and **each form** (profile, vehicle, phone) carry this info inline ("Facultatif — utilisé uniquement pour …") |
| Art. 89 | If data comes from a third party (here: **the IdP**), inform the person of the content, the purposes and the right to object | The onboarding screen lists which IdP attributes we receive (name, email, affiliation) |
| **Art. 90** | Retention is legitimate only for the period **stated in the declaration or authorization** | The retention schedule (§4.6) is contractual. It must match the Art. 96 declaration |
| **Art. 91** | **No collection of data revealing health, genetic identity or sexual life**, except with explicit consent, medical need, legal claims, or a licence | Do **not** add "accessibility / health needs" fields in the MVP (they reveal health). Gender is not in the list, but collect it only by opt-in. Avoid free-text fields that invite health disclosures |
| Art. 92 | Right to object for legitimate reasons (including marketing); no objection where consent was given | No marketing use at all |
| **Art. 93** | Controller must take all measures, in light of the data and the risks, to ensure integrity and security and prevent unauthorized access | This entire document is the Art. 93 evidence |
| **Art. 94** | **No permit or licence needed** for, among others: (4) *pupils and students by educational institutions for educational or administrative purposes*; (5) members of institutions/associations for the needs of their activities; (6) clients; (7) **when the person agrees in advance, unless there is a legal impediment**. Other cases may be exempted by decree | See the exemption analysis below |
| Art. 95 | Otherwise: **inform MoET** "under a permit issued duly against a receipt" (a declaration regime) | USJ, as controller, files if needed |
| **Art. 96** | The declaration must list: objectives; data and sources; categories of persons; third parties with access; retention period; controller identity and address; representative if abroad; processing agencies; the person handling access requests; subcontractors; interconnections; transfers abroad; integrity/secrecy measures; a statement of lawfulness | **Annex C: pre-filled declaration** (all 14 items), which is a strong differentiator |
| Art. 97 | **Licence** needed for processing about state security, **penal offences and judicial proceedings** (Minister of Justice), and health/genetics/sexual life (Minister of Public Health). Decided within 2 months; silence means refusal | ⚠️ **Harassment reports could be read as "penal offence" data** (Law 205/2020 makes harassment a crime). Keep reports minimal (category + short description + message snapshot), short retention, and route serious cases to USJ's official process outside the app. Ask USJ counsel [U] |
| Art. 98 | MoET publishes the list of declared/licensed processing | — |
| **Art. 99** | Right to know whether data is processed and to **get a copy in an understandable form**, plus purposes, categories, source, recipients, and access times and purposes | **"Télécharger mes données"** gives JSON plus a readable HTML summary, including who accessed my phone number and when (from the audit log) |
| Art. 100 | May charge at most the copying cost; may refuse abusive requests (burden of proof on the controller) | Free, self-service |
| **Art. 101** | Right to **correct, complete, update, erase** data that is incorrect, obsolete, incompatible with purposes, etc. Free of charge, **within 10 days**; propagate to third parties who received it | Self-service editing and **account deletion** (instant, beating 10 days); propagate to the push provider (token deletion) |
| Art. 102 | Recourse to the courts (Magistrate of Summary Justice) | Contact path in the notice |
| Art. 106–109 | Penalties: **1–30 million LBP fine and/or 3 months–3 years' imprisonment** for processing without a permit, breaking the collection rules, or **disclosing personal data even negligently**. 1–15 M LBP for failing to answer access/correction requests (the translation reads "ten (1) working days", a typo) | At the official rate of 89,500 LBP/USD [V-s], the fines are about **US$11–335**, trivial in money. **Imprisonment and reputational risk** are what matter. The "negligent disclosure" clause is why RLS testing matters |
| Art. 110 ff. | Crimes: **illegal access to an information system** (3 months–2 years) | Our pentests target **only our own staging**. Never probe USJ systems (Entra, websites) |

**Silent in the text** [V, from reading Part V]: no breach-notification duty, no DPO requirement, no explicit cross-border transfer rule. DLA Piper agrees that the law is silent on transfers and breach notification [V]. Clym claims otherwise, but I found no supporting article in the primary text, so treat Clym as **unreliable** [V].

**Exemption analysis for this app** [I, to confirm with USJ counsel]:
- During the **competition**, only fictitious data is processed (S-08), so no real personal data exists and nothing needs to be declared.
- In **production**, USJ is the controller (*responsable du traitement*). Possible routes:
  - **Art. 94(4)** covers students "for educational or administrative purposes". Carpooling is a community service, so this exemption is **doubtful**.
  - **Art. 94(5)** covers members of an institution "for the needs of exercising their activities". It plausibly covers staff and faculty.
  - **Art. 94(7) prior consent** is the most robust route. Onboarding therefore collects an explicit, logged, versioned consent to the Art. 88 notice.
  - Belt and braces: Annex C (the Art. 96 declaration) is ready if counsel prefers to declare.

### 4.2 GDPR as the best-practice benchmark
GDPR likely does **not** apply legally: USJ is established in Lebanon and does not target EU residents (Art. 3). An EU-established processor is subject to GDPR even when serving a non-EU controller [V-s, EDPB Guidelines 3/2018]. That could matter if USJ hosts with an EU-established provider [I]. We adopt GDPR as the *benchmark* because of USJ's French ties, and because the jury will recognize it.

| GDPR principle / article | Our implementation |
|---|---|
| Art. 5(1)(b) purpose limitation | Purpose per field (§4.4); no marketing; no analytics profiling |
| Art. 5(1)(c) minimization | Phone and plate optional; no location history; zones instead of points |
| Art. 5(1)(e) storage limitation | Retention jobs (§4.6) |
| Art. 5(1)(f) integrity & confidentiality | This document |
| Art. 6 lawful basis | Consent (Law 81 Art. 94(7)) + USJ's legitimate interest in a community service [I] |
| Art. 9 special categories | None collected (gender is not special under GDPR [I]) |
| Art. 12–22 rights | Access/export, rectification, erasure, objection, all self-service |
| Art. 25 privacy by design & default | Defaults: phone hidden, approximate location, previews off, women-only opt-in |
| Art. 28 processors | List Supabase, Expo, Apple/Google push, map tiles; sign DPAs at deployment |
| Art. 30 record of processing | `data-inventory.yaml` exported as a "registre des traitements" |
| Art. 32 security | §5–§6 |
| Art. 33–34 breach | Internal incident runbook with a 72-hour target (best practice) |
| **Art. 35 DPIA** | The CNIL list of processing requiring a DPIA includes **large-scale location data** [V-s]. We ship a **DPIA-lite (AIPD)** using the CNIL method (the CNIL's free PIA software exists [I]) |

The CNIL's June 2026 recommendation on location data from connected vehicles is not about carpooling, but its principles apply by analogy [V]: consent unless strictly necessary for the requested service; minimization; limited retention; user control, including remote disconnect.

The CNIL's logging recommendation (2021) advises **6 months to 1 year** of log retention [V]. We use 12 months for `audit_log`.

### 4.3 Location privacy: approximate display until acceptance

1. **Two data layers.** `trips.origin_zone` is public to members. `trip_private_details.pickup_point` holds the exact geography and label, readable only by the driver and **accepted** passengers, from acceptance until departure + 2 h.
2. **Zone computation, deterministic and server-side.** Prefer **named zones**: a curated list of ~100 neighbourhoods and landmarks (Achrafieh–Sassine, Hamra, Jounieh–Kaslik…). They give better UX than a map blur. Fallback: snap to a ~550 m grid (0.005° latitude × 0.006° longitude at ~34° N, where 1° longitude ≈ 92 km [I]). The same input always gives the same output, which defeats averaging attacks that exploit fresh random noise per query [V-s].
3. **Never** send exact coordinates to a non-accepted client, not even to "blur in the UI".
4. **Meeting points ≠ home.** The UI suggests public points (campus gates, main roads, known landmarks) and warns: *"Évitez d'indiquer l'adresse exacte de votre domicile."*
5. **Recurring trips.** Hide the weekday pattern from non-accepted users.
6. **Minimum k.** If a zone contains fewer than k = 3 active drivers, widen it to the parent zone. Optional; it helps against low-density re-identification [I].
7. **Device GPS** is used only to prefill the meeting-point picker. It is not persisted (S-04.2).
8. **After the trip.** Null the exact pickup point at departure + 24 h. Keep the zone and distance for statistics.

### 4.4 Data inventory (initial; the source of truth becomes `data-inventory.yaml`)

| Data | Source | Purpose | Mandatory? | Who sees it | Retention | Protection |
|---|---|---|---|---|---|---|
| Entra `oid`/`tid`, Supabase user ID | IdP | Account identity, membership gate | Yes | System only | Account lifetime | Not exposed via the API |
| First name, last name | IdP | Identification, trust | Yes | Members: "Prénom + initiale"; full name to accepted counterparties | Account lifetime | View-level masking |
| USJ email | IdP | Account recovery, notices | Yes | Owner, admin | Account lifetime | Never displayed to other users |
| Affiliation (étudiant / enseignant / PSG), campus | IdP (+ user-chosen campus) | Badges, matching, statistics | Yes | Members | Account lifetime | Not user-editable (affiliation) |
| Profile photo | User | Recognition at pickup | Optional | Members (signed URL) | Until replaced or account deleted | EXIF stripped; private bucket |
| Phone number | User | Optional direct contact | **Optional, default none** | Accepted counterparty in window, if opted in | Until removed or account deleted | `profile_private`; RPC + audit |
| Self-declared gender | User | **Only** for women-only trips | Optional, opt-in | System (eligibility flag only, never displayed) | Until the feature is disabled | `profile_private`; explicit consent |
| Vehicle make, model, colour, seats | User (drivers) | Recognition, capacity | Drivers only | Members | Until removed | — |
| Plate | User (drivers) | Recognition at pickup | Optional (recommended) | Masked to members; full to accepted passengers in window | Until removed | `vehicle_private` |
| Trip (zone, campus, time, seats, recurrence, women-only flag) | User | Matching | Yes | Members (women-only trips: eligible users) | Anonymized at 12 months | RLS |
| Exact pickup point + label | User | Meeting | Yes | Driver + accepted passengers | **Nulled at departure + 24 h** | Separate table |
| Booking requests | User | Seat management | Yes | Driver + requester | Anonymized at 12 months | RLS |
| Messages | Users | Coordination | — | Participants; moderators only when reported | **Deleted at trip end + 30 days**, unless under legal hold | RLS; no logs; no push previews |
| Ratings | Users | Trust | Optional | Aggregate (≥ 3) | Aggregated at 12 months | Double-blind |
| Reports + moderator notes | Users/moderators | Safety | — | Reporter (status only), moderators | 12 months after closure (align with USJ discipline policy [U]) | Report-scoped access |
| Blocks | User | Safety | — | Blocker | Until unblocked or account deleted | RLS |
| Consents | System | Proof of consent | Yes | Owner, admin | Account lifetime + 12 months [I] | Append-only |
| Push token, platform | Device | Notifications | Optional (OS permission) | System | Deleted on logout or deletion | — |
| App version, OS version | Device | Compatibility, forced update | Yes | System | 90 days | No device ID |
| Audit log | System | Security, accountability | — | Admin STI | 12 months (CNIL range [V]) | Append-only, no PII payloads |
| km / CO₂ aggregates | Derived | Impact display | — | User (own); public (campus totals) | Indefinite, anonymized | Aggregates only |

**Deliberately NOT collected:**
- date of birth;
- national ID;
- driving licence (replaced by an attestation checkbox that the driver holds a valid licence and insurance; USJ to confirm [U]);
- health or accessibility needs (Law 81 Art. 91);
- contacts;
- the photo library, beyond the single picked photo;
- background location;
- device advertising IDs.

### 4.5 Consent and just-in-time screens

| Screen | When | Content | Stored |
|---|---|---|---|
| C1 Onboarding: Charte + Politique de confidentialité | First login | The Art. 88 items in plain FR/EN/AR; the list of IdP attributes received (Art. 89); community rules (non-commercial cost sharing, respect, no harassment) | `consents(purpose='terms', version)` |
| C2 Location | Tap on "Utiliser ma position" | Why, what is stored (nothing), "approximate is enough" → OS prompt | `consents('location')` + OS state |
| C3 Notifications | After the first trip publish or request | Which events; generic content | OS state |
| C4 Phone sharing | Settings or first acceptance | Who, when (the window), revocable; per-booking confirmation | `consents('phone_share')` |
| C5 Women-only trips | Opt-in in settings | Explains that self-declared gender is used only for eligibility and never displayed; misuse can be sanctioned | `consents('women_only')` |
| C6 Photo | Profile edit | Optional; visible to members | — |
| C7 Account deletion | Settings → "Supprimer mon compte" | What is deleted and what is kept anonymized or under legal hold; re-authentication | Audit event |

Store listings (both are [V] or [V-s]):
- Apple: guideline **5.1.1(v)** requires in-app account deletion. Guideline **4.8** exempts education or enterprise apps that use institutional accounts from offering Sign in with Apple.
- Google Play requires an **in-app deletion path plus a web deletion link** declared in the Data safety form.

The web link is a console route with SSO login, then deletion.

### 4.6 Retention jobs (`pg_cron`, nightly) [I: pg_cron on Supabase]

```sql
-- Nightly privacy retention (runs as a dedicated owner role; results logged to audit_log)
select cron.schedule('privacy-retention', '15 2 * * *', $$
  -- 1) exact pickup points: nulled 24 h after departure
  update private.trip_private_details d set pickup_point = null, pickup_label = null
  from public.trips t where t.id = d.trip_id and t.departure_at < now() - interval '24 hours'
    and d.pickup_point is not null;
  -- 2) messages: deleted 30 days after trip end unless under legal hold (open report)
  delete from public.messages m using public.conversations c, public.trips t
  where m.conversation_id = c.id and c.trip_id = t.id
    and t.departure_at < now() - interval '30 days'
    and not exists (select 1 from public.reports r where r.conversation_id = c.id and r.legal_hold);
  -- 3) trips/bookings older than 12 months: pseudonymize (keep km/CO2 aggregates)
  update public.bookings set passenger_id = null where created_at < now() - interval '12 months';
  -- 4) audit log > 12 months
  delete from private.audit_log where at < now() - interval '12 months';
  -- 5) closed reports > 12 months after closure
  delete from public.reports where status = 'closed' and closed_at < now() - interval '12 months' and not legal_hold;
$$);
```
Test by seeding back-dated rows, running the job body inside a pgTAP test, and asserting the counts.

### 4.7 Account deletion and export flows
- **Export** (Edge Function `export-my-data`, JWT-verified, rate-limited to 1 per 24 h). It returns JSON plus an HTML summary containing:
  - profile, vehicles, consents;
  - my trips and bookings;
  - messages in my conversations (I already have access to them);
  - ratings I gave, and the aggregate I received (not the raters' identities);
  - reports *I filed* (status only);
  - an **access log** of who unmasked my phone number or plate, and when (Law 81 Art. 99 "timing and purposes of such access" [V]).
- **Deletion** (Edge Function `delete-my-account`, re-authenticated). Steps:
  1. Deactivate immediately.
  2. Cancel future trips and bookings and notify counterparties.
  3. Delete profile, `profile_private`, vehicles, photos (**Storage objects too**), push tokens, blocks and consents. Keep one consent-withdrawal proof row [I].
  4. Delete my messages.
  5. Pseudonymize past bookings and trips (nulled IDs) so aggregates survive.
  6. Keep reports *against* me under legal hold, pseudonymized, until closure plus the retention period.
  7. `auth.admin.deleteUser()`.
  8. Write an audit event without PII.

  Logging in again through SSO creates a fresh, empty account.

### 4.8 Privacy notice outline (FR / EN / AR). Arabic draft; needs native review [I]

| # | Français | English | العربية |
|---|---|---|---|
| 1 | Qui sommes-nous ? Responsable du traitement | Who we are: data controller | من نحن – الجهة المسؤولة عن معالجة البيانات |
| 2 | Données collectées (et données reçues de Microsoft/USJ) | Data we collect (and data received from USJ's Microsoft account) | البيانات التي نجمعها (والبيانات الواردة من حساب الجامعة) |
| 3 | Finalités | Why we use your data | أغراض المعالجة |
| 4 | Caractère obligatoire ou facultatif ; conséquences d'un refus | Mandatory vs optional fields; consequences of not answering | الحقول الإلزامية والاختيارية وعواقب عدم الإجابة |
| 5 | Qui voit quoi (destinataires) | Who can see your data | من يمكنه الاطلاع على بياناتك |
| 6 | Géolocalisation (position approximative, consentement) | Location data (approximate, consent) | بيانات الموقع الجغرافي (تقريبية وبموافقتك) |
| 7 | Numéro de téléphone (jamais affiché par défaut) | Phone number (never shown by default) | رقم الهاتف (لا يُعرض افتراضياً) |
| 8 | Messagerie, signalements et modération | Messaging, reports and moderation | المراسلة والتبليغ والإشراف |
| 9 | Durées de conservation | Retention periods | مدة الاحتفاظ بالبيانات |
| 10 | Sécurité | Security | أمن البيانات |
| 11 | Hébergement, sous-traitants, transferts hors du Liban | Hosting, processors, transfers outside Lebanon | الاستضافة والجهات المعالِجة ونقل البيانات خارج لبنان |
| 12 | Vos droits (accès, copie, rectification, suppression, opposition) et comment les exercer | Your rights and how to exercise them | حقوقك (الاطلاع، الحصول على نسخة، التصحيح، الحذف، الاعتراض) وكيفية ممارستها |
| 13 | Mineurs | Minors | القاصرون |
| 14 | Modifications de la politique | Changes to this notice | التعديلات على هذه السياسة |
| 15 | Contact (et recours) | Contact (and remedies) | الاتصال بنا وسُبل المراجعة |

Items 1, 3, 4, 5 and 12 are the **Art. 88** mandatory content [V].

---

## 5. Phone-number non-exposure: design options

| Option | Description | Privacy | Cost / complexity | Verdict |
|---|---|---|---|---|
| **A. None by default: in-app chat only** | No phone field is needed. Realtime chat inside the booking context; push for new messages | ★★★ | Free; already required by the brief ("communication entre conducteurs et passagers") | **Default (MVP)** |
| **B. Reveal-on-accept with consent** | The owner opts in. Visible only to an **accepted** counterparty, T − 2 h to T + 1 h. Fetched through an audited RPC; the UI offers "Appeler" / "WhatsApp" deep links. Same pattern as BlaBlaCar, which shows numbers only after booking confirmation and with the member's consent [V-s] | ★★☆ | Low | **MVP option**: fits Lebanese WhatsApp habits and avoids users pasting numbers in chat anyway |
| C. In-app VoIP (WebRTC) | Calls without numbers | ★★★ (if relayed) | P2P WebRTC exposes IP addresses unless relayed via TURN, so it needs a self-hosted coturn server. ASVS V17 applies [V]. Ops burden | **v2 / roadmap** |
| D. Masked proxy numbers (Twilio-style) | Temporary relay numbers | ★★★ | **Paid** (per number and per minute/message). The Twilio Proxy docs label it a **Public Beta** not covered by a Twilio SLA [V]; no "closed to new customers" notice was found on 2026-09-25 [corrected in verification]. Conflicts with the brief's free/open-source constraint | **Rejected** (document why) |

Safety add-ons:
- "Partager mon trajet": a time-limited read-only link with a 128-bit random token that expires at trip end (v2).
- An in-app list of Lebanese emergency numbers, **to verify** [I]: 112 Internal Security Forces, 140 Red Cross, 125 Civil Defence.

---

## 6. Role-based access control (RBAC)

### 6.1 Roles

| Role | Type | Source | Notes |
|---|---|---|---|
| `etudiant` | Affiliation | IdP | Preferred: Entra **app role** or group assigned by STI, emitted in the `roles` claim [V]. Fallback heuristic: `@net.usj.edu.lb` means student [V-s: both domains are used by USJ], confirmed by STI [U] |
| `enseignant` | Affiliation | IdP | App role or group from STI [U] |
| `psg` (personnel des services généraux) | Affiliation | IdP | App role or group from STI [U]. `@usj.edu.lb` alone can't separate faculty from staff [I] |
| "conducteur" | **Capability**, not a role | Data | Has ≥ 1 vehicle + licence attestation. Any affiliation can drive |
| `moderateur` | Privilege | App DB (`user_roles`) | Granted by `admin_sti` through an audited RPC |
| `admin_sti` | Privilege | App DB; optionally also an Entra app role | Bootstrap: the first admin is inserted by migration from an env-provided `oid` |
| `service` | System | Server | Edge Functions/cron only; `service_role`/secret key, never in the app |

**Why affiliation and privilege are split:** the IdP knows *who you are*. The app decides *what you may moderate*. Privilege checks read `user_roles` **live** in RLS (instant revocation, ASVS 8.3.2). The affiliation claim goes into the JWT through the **Custom Access Token hook** (Free plan [V]) for UI and cheap policies.

### 6.2 Permission matrix (✅ allowed · 🔒 conditional · ❌ denied)

| Action | Étudiant / Enseignant / PSG | Driver (own trip) | Accepted passenger | Modérateur | Admin STI |
|---|---|---|---|---|---|
| Publish / edit / cancel **own** trip | ✅ (needs a vehicle) | ✅ | — | ❌ | ❌ (can suspend) |
| Search trips (zone-level) | ✅ (women-only trips: eligible only) | ✅ | ✅ | ✅ | ✅ |
| See exact pickup point | ❌ | ✅ | 🔒 after acceptance, until T + 2 h | ❌ | ❌ |
| Request a seat | ✅ (not on own trip, not if blocked, within limits) | ❌ | — | ✅ as user | ✅ as user |
| Accept / reject requests | ❌ | ✅ via RPC | ❌ | ❌ | ❌ |
| Chat | 🔒 only within a booking | ✅ | ✅ | 🔒 read only if reported | ❌ (break-glass, audited) |
| See phone | ❌ | 🔒 accepted + window + consent | 🔒 same | ❌ | ❌ |
| See full plate | ❌ | ✅ own | 🔒 window | ❌ | 🔒 audited |
| Rate | ❌ | 🔒 completed trip | 🔒 completed trip | ❌ | ❌ |
| Report / block | ✅ | ✅ | ✅ | ✅ | ✅ |
| Review reports, warn, suspend | ❌ | ❌ | ❌ | ✅ | ✅ |
| Permanent ban / role changes | ❌ | ❌ | ❌ | ❌ | ✅ (audited; optional two-person rule) |
| View audit log | ❌ | ❌ | ❌ | ❌ | ✅ |
| Export aggregate statistics | ❌ | ❌ | ❌ | ❌ | ✅ (aggregates only) |

### 6.3 Enforcement layers
1. **IdP gate.** Single-tenant app registration ("My organization only"). STI optionally sets "Assignment required" so only assigned groups can sign in [I].
2. **Before User Created hook**: tenant, domain, guest and `xms_edov` checks.
3. **Role sync at login.** The `roles` claim, if STI configures app roles, is copied into `private.user_affiliation` by the Custom Access Token hook or a login trigger. It is **never** read from `user_metadata`, which the user can edit. Supabase advisor lint 0015 flags policies that rely on it [V].
4. **RLS on every table.** Policies call `auth.uid()` wrapped in `(select …)` for performance [I].
5. **RPCs for state transitions**: `SECURITY DEFINER`, `set search_path = ''`, explicit checks, `REVOKE EXECUTE FROM public, anon`.
6. **Edge Functions**: verify the JWT and derive the user from it.
7. **Console**: the same API and policies. No service key in the browser; privileged operations through RPCs.

### 6.4 Policy sketches (illustrative; the real ones live in migrations with pgTAP tests)

```sql
-- helper: privilege check (live table lookup → instant revocation)
create or replace function public.has_role(r public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.user_roles ur
                 where ur.user_id = (select auth.uid()) and ur.role = r);
$$;
revoke execute on function public.has_role(public.app_role) from public, anon;

alter table public.trips enable row level security;
create policy trips_read on public.trips for select to authenticated using (
  driver_id = (select auth.uid())
  or ( status in ('published','full')
       and departure_at > now() - interval '2 hours'
       and not public.is_blocked_between(driver_id, (select auth.uid()))
       and (not women_only or public.is_women_only_eligible()) )
);
create policy trips_insert on public.trips for insert to authenticated
  with check (driver_id = (select auth.uid()) and public.owns_vehicle(vehicle_id));
-- no client UPDATE of status/seats: only via RPCs
revoke update on public.trips from authenticated;
grant update (departure_at, notes) on public.trips to authenticated;
create policy trips_update_own on public.trips for update to authenticated
  using (driver_id = (select auth.uid())) with check (driver_id = (select auth.uid()));

alter table private.trip_private_details enable row level security;  -- exposed via RPC/view only
-- exact pickup: driver or accepted passenger, until departure + 2h

alter table public.bookings enable row level security;
create policy bookings_read on public.bookings for select to authenticated using (
  passenger_id = (select auth.uid())
  or exists (select 1 from public.trips t where t.id = trip_id and t.driver_id = (select auth.uid()))
);
create policy bookings_request on public.bookings for insert to authenticated
  with check (passenger_id = (select auth.uid()) and status = 'pending');
revoke update, delete on public.bookings from authenticated;  -- accept/reject/cancel = RPCs

alter table public.messages enable row level security;
create policy messages_read on public.messages for select to authenticated using (
  public.is_conversation_participant(conversation_id)
  or (public.has_role('moderateur') and public.conversation_is_reported(conversation_id))
);
create policy messages_send on public.messages for insert to authenticated with check (
  sender_id = (select auth.uid())
  and public.is_conversation_participant(conversation_id)
  and public.conversation_is_writable(conversation_id)   -- not blocked, not >48h after trip
);
```

```sql
-- accept a booking atomically (ASVS 2.3.3 / 2.3.4) — sketch
create or replace function public.accept_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_trip uuid;
begin
  select b.trip_id into v_trip from public.bookings b where b.id = p_booking and b.status = 'pending';
  if v_trip is null then raise exception 'not_found_or_not_pending'; end if;
  perform 1 from public.trips t where t.id = v_trip and t.driver_id = (select auth.uid())
    and t.seats_available > 0 for update;            -- row lock prevents double-booking
  if not found then raise exception 'forbidden_or_full'; end if;
  update public.trips set seats_available = seats_available - 1 where id = v_trip;
  update public.bookings set status = 'accepted', decided_at = now() where id = p_booking;
  insert into private.audit_log(actor_id, action, target_id) values ((select auth.uid()), 'booking.accept', p_booking);
end $$;
revoke execute on function public.accept_booking(uuid) from public, anon;
grant execute on function public.accept_booking(uuid) to authenticated;
```

Membership gate (Before User Created hook). The pseudocode must be adapted to the payload shape in the Supabase docs [I]:
```sql
-- reject: provider != azure, tid != USJ tenant, domain not allowlisted, guest (acct=1), unverified email domain
-- allowlist comes from a config table so staging can add a '.test' demo domain; prod config test asserts it is absent
```

---

## 7. Secure SDLC on a $0 budget

### 7.1 Tooling

| Purpose | Tool | Cost / licence | Where | Gate |
|---|---|---|---|---|
| SAST | **Semgrep CE** (engine LGPL-2.1, 2,800+ community rules, no login) [V-s]; rulesets `p/typescript`, `p/react`, `p/secrets`, `p/owasp-top-ten` + custom rules (`.or(` interpolation, `dangerouslySetInnerHTML`, `EXPO_PUBLIC_.*SECRET`). The Semgrep AppSec Platform is free up to 10 contributors [V-s] | $0 | Pre-commit + CI (SARIF) | Fail on High |
| SAST (alt) | **CodeQL**: free on public GitHub repos. The **CLI licence forbids CI on non-open-source code** without a paid GHAS licence [V]. GitHub Code Security is $30/committer/month [V-s] | $0 only if the repo is public / open source | CI | Only if public [U] |
| Secrets | **gitleaks** CLI (run the binary directly). The gitleaks *Action* needs a free licence key for organization-owned repos [V-s]. GitHub secret scanning + push protection is free on public repos; private repos need Secret Protection ($19/committer/month) [V-s] | $0 | Pre-commit + CI + full-history scan | Fail on any finding |
| SCA | **Dependabot** (free) with **cooldown** (Dependabot applies a 3-day default cooldown to version updates even when `cooldown` is not configured; security updates are not delayed [V]. The "from July 2026" start date is not confirmed [corrected in verification]); `npm audit --audit-level=high`; **osv-scanner** (Apache-2.0) [I] | $0 | CI weekly + PR | Fail on High / Critical with a fix available |
| Install hygiene | `npm ci` with the lockfile; npm ≥ 11.10 `min-release-age=7` (or pnpm `minimumReleaseAge`) [V-s]; `ignore-scripts` where feasible [I]; minimal dependencies; no unmaintained Expo plugins | $0 | Dev + CI | Policy |
| SBOM | CycloneDX (`@cyclonedx/cyclonedx-npm`) or syft [I] | $0 | Release | Artifact |
| Containers (only if self-hosting) | **Trivy**, but **pin by SHA and use a verified version**: in March 2026 (CVE-2026-33634, advisory published 21 Mar 2026), 76 of 77 `trivy-action` tags and all 7 `setup-trivy` tags were force-pushed to malicious commits; the Trivy v0.69.4 binary and Docker Hub images v0.69.5/v0.69.6 were malicious; Trivy v0.69.2/v0.69.3, trivy-action v0.35.0 and setup-trivy v0.2.6 are listed as safe [V] [corrected in verification: setup-trivy added] | $0 | CI | Fail on Critical |
| DAST | **ZAP** baseline (web console) + **API scan** fed with PostgREST's OpenAPI definition [V-s]; **staging only** | $0 | Nightly CI | Fail on High |
| Mobile static | **MobSF** (GPL-3.0). Docker `opensecurity/mobile-security-framework-mobsf`; APK **and IPA** static analysis in the Linux container, so **no Mac needed** [V] | $0 | Per release build (EAS artifacts) | No High left unexplained |
| DB security | **Supabase advisors** (`supabase db advisors`, dashboard, MCP `get_advisors`) [V]; **pgTAP** via `supabase test db` [V] | $0 | CI with local `supabase start` | 0 ERROR; all tests green |
| TLS | testssl.sh / SSL Labs | $0 | Pre-release | Grade A |
| Repo posture | OpenSSF Scorecard [I]; branch protection; CODEOWNERS | $0 | CI | Advisory |
| Load / rate limits | k6 (OSS) [I] | $0 | Manual | Evidence |

### 7.2 Secrets management
- Mobile: **publishable key only**. Publishable keys are safe to ship; secret keys bypass RLS and must never appear in an app, browser or source control. Legacy `anon`/`service_role` keys are being deprecated by end of 2026 [V]. `EXPO_PUBLIC_*` variables are **inlined in plain text in the compiled app**, so no secrets in them [V].
- Server: `supabase secrets set` for Edge Functions [I]; EAS environment variables for build-time values [I]; GitHub Actions secrets scoped to environments; `.env*` git-ignored with a committed `.env.example`.
- Rotation runbook: Supabase secret keys, the Entra client secret (the Supabase Azure guide has you create one, so it is needed [V] [corrected in verification]; Entra secrets expire, so calendar the rotation and hand it over to STI [I]), push credentials (FCM v1 service-account key, APNs key).

### 7.3 CI hardening (after Shai-Hulud and the Trivy compromise)
- Pin every `uses:` to a 40-character commit SHA; Dependabot updates the pins.
- `permissions: {contents: read}` at the top of each workflow; grant write only per job.
- Never run untrusted PR code with secrets (`pull_request_target` banned).
- Separate the "release" workflow, which holds the EAS token, and require manual approval (GitHub Environments).
- Rotate every CI token on any suspicion. Keep in mind the Trivy post-mortem: **rotation that is not atomic let the attacker keep access** [V-s].

### 7.4 Hardening details: pinning, root detection, token storage, validation, CSP, rate limiting, logging

**7.4.1 Certificate pinning: deferred.**
- MASVS-NETWORK-2 is an L2 control [V].
- In Expo it needs a native module (e.g., `react-native-ssl-public-key-pinning`, OkHttp CertificatePinner on Android and TrustKit on iOS) and a development build [V-s].
- With Supabase Cloud, the certificates belong to a third party and rotate outside our control. A wrong pin **locks every user out** until they update from the store [V-s: operational overhead and lockout risk].
- Android already ignores user-installed CAs by default for apps targeting API 24+ [I], which blocks casual man-in-the-middle attacks.
- **Plan:** if USJ self-hosts, pin the SPKI of the intermediate CA plus a backup pin, with a remote kill switch, before production.

**7.4.2 Root/jailbreak detection: not needed; justified.**
- MAS-R is for apps whose binary faces motivated reverse engineers (payments, DRM). Detection is bypassable [V-s].
- Our security model assumes a hostile client. Every rule is server-enforced, so a rooted device gains nothing it could not do with `curl`.
- False positives would lock out legitimate users. At most, show a soft warning (v2).

**Token storage:** LargeSecureStore (S-05.4) [V].

**7.4.3 Input validation.**
- Shared **zod** schemas in a `packages/schemas` workspace are used by the app, the console and the Edge Functions [I].
- DB constraints: `CHECK (seats_total between 1 and 7)`, text lengths, enum types, `departure_at > now()` on insert via trigger, a unique `(trip_id, passenger_id)` on bookings.
- Validation happens at the trusted layer; client checks are UX only (ASVS 2.2.2 [V]).

**7.4.4 Output encoding and CSP for the console:**
```
Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none';
  frame-ancestors 'none'; form-action 'self'; img-src 'self' data: https://<project>.supabase.co;
  connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co; upgrade-insecure-requests
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: geolocation=(), camera=(), microphone=()
```
A Vite SPA build has no inline scripts, so `script-src 'self'` works without nonces [I]. If Tailwind or UI libraries inject styles, add hashes instead of `'unsafe-inline'` where possible.

**7.4.5 Rate limiting and anti-automation (API4/API6, ASVS 2.4.1):**
- Supabase Auth's built-in, configurable limits [V].
- Business limits in RPCs and triggers:
  - ≤ 10 trips published per day;
  - ≤ 5 pending requests per passenger per day;
  - ≤ 30 messages per minute per conversation;
  - ≤ 3 phone reveals per day;
  - export once per 24 h.
- PostgREST `db_pre_request` can enforce per-user limits on writes. It does not cover Realtime or Storage, and it cannot insert on GET requests, which run read-only [V-s].

**7.4.6 Logging without PII:**
- Log the user UUID, never the email, name, coordinates, phone or message text.
- Supabase Free keeps API & database logs for **1 day** and Auth audit logs for **1 hour** [V] [corrected in verification] (Pro: 7 days), so security events go into our own append-only `private.audit_log`: auth events via hook, role changes, bans, report actions, phone/plate unmasking, exports, deletions, break-glass access.
- Encode values to prevent log injection (ASVS 16.4.1).
- For production, forward logs to STI's SIEM if they have one [U].

---

## 8. Fake data: realistic Lebanese fictitious data, zero real PII

### 8.1 Generator design
- `@faker-js/faker` with a custom instance: `new Faker({ locale: [fr, base] })`, with `ar` for Arabic-script strings. Locales `ar`, `fr` and `fr_BE` exist, and fallback chaining is supported [V]. Call `faker.seed(20270118)` for a deterministic dataset.
- Faker has no Lebanese locale [I]. Use **curated Lebanese lists**:
  - common first names (Elie, Georges, Charbel, Jad, Karim, Rami, Tarek, Hadi, Ali, Omar, Marc, Anthony, Ralph, Fadi, Ziad / Maya, Rita, Nour, Yara, Léa, Christelle, Joëlle, Rana, Zeina, Lara, Nadine, Sarah, Fatima, Hiba, Aya, Carla, Mira);
  - common surnames (Haddad, Khoury, Nassar, Karam, Salameh, Daher, Hayek, Maalouf, Rizk, Tannous, Chahine, Azar, Fares, Hamdan, Moussa, Mansour, Kassab, Zein, Awad, Bou Khalil, Abi Nader, Najjar, Saliba).
  - **Denylist** surnames of prominent political or public families and check full-name combinations against it, so no fake user resembles a public figure [I].
- **Campuses** (names and addresses [V] from the official page https://usj.edu.lb/fr/universite/campus, read 2026-09-25 [corrected in verification]; coordinates **approximate [I]**, to replace with OSM-verified values). The page says "5 campus à Beyrouth" but lists six entries:
  - Campus des sciences médicales (CSM), Rue de Damas;
  - Campus François Debbané des sciences sociales (CFDSS), Rue Huvelin;
  - Campus des sciences et technologies (CST), Mar Roukoz, Mkallès;
  - Campus des sciences humaines (CSH), Rue de Damas;
  - Campus de l'innovation et du sport (CIS), Rue de Damas;
  - Campus Charles Corm, Rue Habib Pasha Saad;
  - regional campuses: Campus du Liban Nord (CLN), Ras Maska, Koura (Tripoli); Campus du Liban Sud – R.P. André Masse s.j. (CLS), Bramieh, Saïda; Campus de Zahlé et de la Bekaa (CZB), Hazerta, Zahlé;
  - Saint Joseph University Dubai (scope [U]).
- **Zones** (approximate centroids [I]):
  - Beirut: Achrafieh, Hamra, Mar Mikhael, Badaro, Furn el Chebbak, Ain el Remmaneh, Hadath;
  - inner suburbs: Hazmieh, Baabda, Sin el Fil, Dekwaneh, Mkalles, Jdeideh, Antelias, Dbayeh;
  - north coast: Zouk Mosbeh, Kaslik, Jounieh, Jbeil;
  - mountain: Broummana, Beit Mery, Aley;
  - south: Choueifat, Khaldeh;
  - regions: Saïda, Zahlé, Tripoli.

  Meeting points are jittered deterministically within 300 m of the zone centroid.
- **Plates.** The real format is one Latin letter plus up to 6 digits (e.g., `B 123456`). Documented region letters: B Beirut, G Jounieh, Y Aley, O Ouzai, N Nabatieh, S Saïda, T Tripoli, K Baalbek, Z Zahlé [V]. A random real-format plate **could match a real car**, so fakes use the sentinel letter **`X`** (not among the documented region codes; whether it is actually never issued is [U]) plus a `DÉMO` badge in the UI, e.g. `X 90412`.
- **Phones.** Seed none (option A). If a demo needs one, use `+961 00 000 0xx`: `00` is not a Lebanese mobile prefix (mobile ranges are 3, 70, 71, 76, 78, 79, 81 [V-s]), so it is obviously fake.
- **Emails / identities.** Demo users use the reserved `.test` TLD (RFC 2606/6761) [I], e.g. `rita.haddad@demo.usj.test`. This domain is allowlisted only in local/staging config. A CI test asserts that production rejects it.
- **Messages.** A template bank in FR, EN, AR and Lebanese Arabizi ("Ana wselt, 3a bab el jem3a", « Je suis devant l'entrée principale », "مرحبا، أنا عند المدخل", "Running 5 min late, sorry!").
- **Photos.** Initials or illustrated avatars only. No AI-generated faces (they may resemble real people) and no stock photos.
- **Distribution.** 300 users (70% étudiants, 20% enseignants, 10% PSG), 30% of them drivers. 14 days of trips: morning peak 07:00–09:00 to campuses, returns 16:00–19:00, with realistic seat use. 5 reports and 3 blocks so moderation can be demoed. Every row carries `is_demo = true`.

### 8.2 Seed script skeleton
```ts
// scripts/seed/seed.ts — local/staging only
import { Faker, fr, base } from '@faker-js/faker';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? '';
const isLocal = /^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url);   // supabase start default [I]
if (!isLocal && process.env.SEED_TARGET !== 'staging-demo') throw new Error('Refusing to seed non-local DB');

const faker = new Faker({ locale: [fr, base] });
faker.seed(20270118);                                   // same dataset on every run

const FIRST_F = ['Maya','Rita','Nour','Yara','Léa','Christelle','Joëlle','Rana','Zeina','Lara'];
const FIRST_M = ['Elie','Georges','Charbel','Jad','Karim','Rami','Tarek','Hadi','Ali','Omar'];
const LAST    = ['Haddad','Khoury','Nassar','Karam','Salameh','Daher','Hayek','Maalouf','Rizk','Tannous'];
const ZONES   = [{ name: 'Achrafieh – Sassine', lat: 33.888, lng: 35.520 } /* … OSM-verified list */];
const plate   = () => `X ${faker.string.numeric({ length: 5, allowLeadingZeros: false })}`; // sentinel letter

// uses the SECRET key from local env only (never committed); creates users via auth.admin, then rows with is_demo=true
```

### 8.3 Zero-real-PII guarantees
- gitleaks custom rules (pre-commit + CI):
  - Lebanese mobile regex `(\+961|00961|0)?\s?(3|70|71|76|78|79|81)\s?\d{3}\s?\d{3}`;
  - `@(net\.)?usj\.edu\.lb`;
  - real-region plates `\b[BGYONSTKZ]\s?\d{3,6}\b` in `fixtures/` and `seed/`.

  Allowlist only the sentinel patterns.
- Screenshot and video policy: only the staging-demo project. A banner "Données fictives – démonstration" appears whenever `is_demo` data is shown.
- Production data never flows to dev or staging (documented in §15 runbooks).
- The demo needs real SSO test identities. **Ask STI for 4–6 test accounts** (student, teacher, PSG, moderator, admin) [U]. Locally, use the `.test` domain path described above.

---

## 9. Security & Privacy dossier: TOC, self-assessment, test plan

### 9.1 Proposed table of contents: *Dossier Sécurité et Protection des Données* (French primary, English summary; language [U])
0. **Fiche de synthèse** (1 page): scope, versions, compliance status of S-01…S-12, evidence index
1. **Périmètre & architecture de sécurité**: DFD, trust boundaries, hosting and data residency (Supabase EU regions: Frankfurt/Paris/…; no Middle East region [V]), third parties
2. **Référentiels & niveaux visés**: OWASP Top 10:2025, API Top 10 2023, ASVS 5.0 (L1 + targeted L2), MASVS 2.1 (MAS-L1 + partial L2), Mobile Top 10 2024; justified exclusions (MAS-R, pinning)
3. **Modèle de menaces**: STRIDE, abuse cases, risk register, residual risks
4. **Authentification (SSO Entra ID)**: flow, PKCE, tenant/guest gate, claims used, sessions, logout, leavers
5. **Autorisation & rôles**: roles, permission matrix, catalogue of RLS policies and RPCs, admin controls, test coverage
6. **Protection des données personnelles**: inventory, minimization, retention, location privacy, phone non-exposure, rights (export/delete), consent, Law 81 analysis, GDPR benchmark, AIPD summary
7. **Communications, stockage & secrets**: TLS, device storage, secrets, encryption at rest, backups
8. **Sécurité applicative**: validation, encoding, injection, business-logic limits, rate limiting, uploads, errors
9. **Sécurité mobile**: MASVS mapping, permissions, deep links, WebViews, signing, OTA policy, MobSF results. EAS Update code signing is **only available on the paid EAS Production or Enterprise plans** [V] [corrected in verification], so the $0 route is to disable OTA updates (expo-updates) in production builds, or to accept HTTPS-only unsigned updates and record that in the risk register
10. **Chaîne d'approvisionnement & SDLC**: pipeline, tools, gates, dependency policy, SBOM, branch protection
11. **Journalisation, audit & détection**
12. **Modération & sécurité des personnes**: reporting, blocking, report-scoped access, harassment escalation, women-only option
13. **Données fictives**
14. **Tests de sécurité & preuves**: test plan, results, RLS matrix, scan reports, known issues and remediation plan
15. **Exploitation & réponse à incident**: runbooks (key rotation, compromised account, breach, deletion requests), `SECURITY.md` / vulnerability disclosure, STI contacts
16. **Checklist de conformité**: ASVS/MASVS rows with Pass / N.A. / Planned + evidence links

Annexes:
- A. Politique de confidentialité (FR/EN/AR)
- B. Charte d'utilisation
- **C. Projet de déclaration Loi 81 (art. 96)**
- D. Configuration durcie Supabase / Entra (settings export)
- E. AIPD (DPIA-lite)
- F. Glossaire

### 9.2 Pre-submission self-assessment checklist
- [ ] Only the Azure provider is enabled; email, phone, anonymous and magic link are off; signup API test fails as expected
- [ ] Before-User-Created hook rejects foreign tenants, guests, non-USJ domains and unverified domains (tests green)
- [ ] Redirect URLs are an exact allowlist; PKCE in use; login in the system browser
- [ ] JWT expiry ≤ 1 h; refresh rotation on; "sign out everywhere" works
- [ ] RLS on 100% of exposed tables; advisors report 0 ERROR and 0 unexplained WARN
- [ ] RLS matrix suite green (every table × persona × operation)
- [ ] No client UPDATE on status / seat / owner columns; all transitions go through RPCs; `SECURITY DEFINER` functions have `search_path=''` and no anon EXECUTE
- [ ] Realtime public access off; private channels; channel RLS tests green
- [ ] Storage buckets private; signed URLs; EXIF stripped
- [ ] No exact coordinates in any response to non-accepted users (mitm evidence)
- [ ] Phone reveal RPC enforces acceptance, window and consent; audit rows are written
- [ ] Location: foreground only, approximate first, app usable when denied; no background permission in the manifest
- [ ] Generic push texts; tokens deleted on logout
- [ ] LargeSecureStore; Android backup exclusions; no secrets in the bundle (grep evidence)
- [ ] TLS scan grade A; HSTS and CSP headers on the console; ZAP baseline with 0 High/Medium
- [ ] Semgrep 0 High; gitleaks 0 (including history); osv/npm audit 0 High/Critical unresolved
- [ ] Actions pinned by SHA; minimal permissions; Dependabot with cooldown; SBOM generated
- [ ] MobSF report for the APK **and** the IPA reviewed; findings triaged in the known-issues register
- [ ] Data inventory matches the schema (CI check green); retention jobs tested
- [ ] Export and deletion work end-to-end (including Storage objects); deletion web link exists for Google Play
- [ ] Privacy notice in FR/EN/AR contains the Art. 88 items; consent records are versioned
- [ ] Draft Art. 96 declaration completed (Annex C)
- [ ] Seed is deterministic; PII scan green; screenshots and video use demo data only
- [ ] Audit log is append-only (UPDATE/DELETE denied test)
- [ ] `SECURITY.md` with a disclosure contact; runbooks written
- [ ] Known-issues register with severity and planned fix

### 9.3 Pentest-style test plan (own infrastructure only: local + staging)

| ID | Test | Method / tool | Expected | Evidence artifact |
|---|---|---|---|---|
| PT-AUTH-01 | Email sign-up bypass | `curl POST /auth/v1/signup` | 4xx | `evidence/auth/signup-bypass.txt` |
| PT-AUTH-02 | Anonymous sign-in | supabase-js | error | same |
| PT-AUTH-03 | Foreign tenant / guest / personal MSA | Test accounts (STI) + hook unit tests | rejected | pgTAP output + screenshots |
| PT-AUTH-04 | Redirect / scheme hijack | Malicious APK registering the scheme (emulator) | code unusable without the PKCE verifier | write-up |
| PT-SESS-01..03 | Refresh replay after logout; expired JWT; global sign-out | Scripted | 401 / revoked | script log |
| PT-BOLA-01..08 | Cross-persona CRUD on trips, bookings, conversations, messages, ratings, reports, vehicles, women-only trips | **Automated matrix** (Vitest + real JWTs of seeded personas against local Supabase; pgTAP for pure SQL) | Matches the expected matrix 100% | `evidence/rls/matrix-results.json` + HTML |
| PT-BOPLA-01..05 | Mass assignment (status, seats, driver, affiliation, rating target); `select=*` exposure | PATCH / GET via curl | denied / minimal fields | script log |
| PT-BFLA-01..03 | Role self-escalation; admin RPCs as a student; moderator reading a non-reported chat | Scripted | denied | script log |
| PT-RT-01..02 | Subscribe to another user's channel; after a block, stale connection | supabase-js script | refused / disconnected | log |
| PT-STO-01..03 | List bucket; fetch other photo; EXIF GPS retained? | curl + exiftool | denied / no GPS | log |
| PT-LOC-01..03 | Exact coordinates in any response for pending/unrelated users; zone determinism; blocked user sees trips | mitmproxy on emulator + API script | no coordinates / same zone / hidden | HAR (sanitized) |
| PT-PHONE-01..03 | Phone via RPC outside acceptance or window; via `profiles` | Scripted | denied | log |
| PT-BIZ-01..06 | 20 parallel accepts on 1 seat; overbooking; self-booking; booking past trips; rating without a completed trip or twice; request and message spam limits | k6 / Promise.all scripts | exactly 1 success / constraints hold | log |
| PT-INJ-01..04 | SQLi and filter injection in search params; RPC dynamic SQL; log injection | ZAP API scan + manual payloads | no effect | `zap-api-report.html` |
| PT-XSS-01..03 | Payloads in names, messages, report text rendered in the app and console; `javascript:` links | Manual + ZAP | inert | screenshots |
| PT-RATE-01..02 | Auth endpoint burst; data API scraping burst | k6 | 429 / limits | log |
| PT-EF-01 | Edge Function without or with a forged JWT; body user ID override | curl | 401 / ignored | log |
| PT-ERR-01 | Malformed payloads → generic errors, no stack traces | curl | generic | log |
| PT-MOB-01..06 | MobSF static (APK + IPA); secrets in bundle (unzip + grep `sb_secret_`, `service_role`, JWT patterns); cleartext; exported components; deep-link fuzzing (`adb shell am start -d …`); `adb logcat` free of tokens and PII; backup flag | MobSF, adb | no High unexplained | `mobsf-apk.pdf`, `mobsf-ipa.pdf`, grep log |
| PT-NET-01..02 | TLS config; MITM with a user-installed CA | testssl.sh; mitmproxy | grade A; TLS failure | `testssl.html` |
| PT-PRIV-01..05 | Export completeness; deletion completeness (DB + Storage + push token); retention job; consent withdrawal; lock-screen content | Scripted + screenshots | complete / clean | log + screenshots |
| PT-SC-01..03 | Dependency audit; git-history secret scan; SBOM | osv-scanner, npm audit, gitleaks | 0 High | reports |
| PT-CONF-01..04 | Advisors; provider settings; exposed schemas; redirect allowlist | `supabase db advisors`, config export | 0 ERROR | `advisors.json` |

Evidence-pack layout: `security/reports/<YYYY-MM-DD>/` containing:
- `semgrep.sarif`
- `gitleaks.json`
- `osv.json`
- `npm-audit.json`
- `sbom.cdx.json`
- `zap-baseline.html`
- `zap-api.html`
- `mobsf-apk.pdf`
- `mobsf-ipa.pdf`
- `testssl.html`
- `advisors.json`
- `pgtap.txt`
- `rls-matrix.html`
- `pii-scan.txt`
- `README.md` (the command used, commit SHA, date)

### 9.4 RLS matrix excerpt (expected results; the full table is generated from `rls-matrix.yaml`)

| Table.op | anon | U1 driver | U2 accepted | U3 pending | U4 unrelated | U5 blocked | M | A |
|---|---|---|---|---|---|---|---|---|
| trips.select (T1) | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| trip_private_details.select (T1) | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| bookings.select (U2's) | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ (audited) |
| bookings.update status (direct) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| rpc accept_booking (U3's) | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| messages.select (conv U1–U2) | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | 🔒 if reported | ❌ |
| messages.insert (conv U1–U2) | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| rpc get_counterparty_phone | ❌ | 🔒 | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ |
| user_roles.insert | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ via RPC |
| audit_log.update/delete | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

pgTAP pattern [V: `supabase test db` + pgTAP; the impersonation idiom is [I]]:
```sql
begin; select plan(2);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000u3","role":"authenticated"}';
select is_empty($$ select 1 from private.trip_private_details where trip_id = '…T1…' $$,
  'pending passenger cannot read exact pickup');
select throws_ok($$ update public.bookings set status='accepted' where id='…' $$, null,
  'passenger cannot self-accept');
select * from finish(); rollback;
```

### 9.5 Security work plan across the 16 weeks (to merge into the master plan)

| Weeks | Security deliverable |
|---|---|
| W1–2 (Sep 28–Oct 11) | Send the questions to Bitar; threat model v1; data inventory v1; hardened Supabase/Entra config; CI skeleton (Semgrep, gitleaks, osv, Dependabot, SHA pins) |
| W3–5 | Schema + RLS + RPCs **test-first** (pgTAP + persona matrix); Before-User-Created and Custom-Access-Token hooks |
| W6–8 | Chat (private Realtime), phone reveal, location zones, retention jobs, export/delete |
| W9–10 | Console (CSP, report-scoped moderation, audit log); rate limits |
| W11–12 | DAST (ZAP) on staging; MobSF on EAS APK/IPA; mitm tests; fix round |
| W13 | Privacy notice FR/EN/AR, charter, Annex C declaration, AIPD |
| W14 | Full pentest pass (§9.3); known-issues register |
| W15 | Dossier write-up + evidence pack; external review (a classmate or teacher red-team) |
| W16 (to Jan 18, 13:00) | Freeze; re-run `security:all` on the final commit; submission |

---

## 10. Questions for M. Ibrahim El Bitar (security and privacy)
1. Will **STI register the app in USJ's Microsoft Entra ID tenant** (single-tenant, redirect URIs, admin consent)? When? Or should we deliver setup instructions and a test configuration?
2. Can STI provide **4–6 test accounts** (étudiant, enseignant, PSG, modérateur, admin) for development and the demo? Or a separate test tenant?
3. How should the app distinguish **étudiant / enseignant / PSG**: Entra app roles or groups assigned by STI, or attributes such as employeeType or department? Is `@net.usj.edu.lb` exclusively students and `@usj.edu.lb` faculty plus staff?
4. Does the tenant contain **guest (B2B) accounts, alumni or retiree accounts**? Should they be excluded? How fast are accounts disabled when someone leaves USJ? Could STI grant `User.Read.All` for a nightly leaver check?
5. Are **MFA / Conditional Access** policies enforced on USJ accounts? This affects our account-takeover risk analysis.
6. **Production hosting:** USJ on-premises or USJ cloud (self-hosted Supabase in Docker) vs SaaS (Supabase Cloud, EU region; there is no Middle East region)? Any **data-residency** requirement?
7. Who will be the **data controller** (*responsable du traitement*), and does USJ have a DPO or legal counsel who will decide on the **Law 81/2018 declaration to the Ministry of Economy and Trade** or an Art. 94 exemption? Do you want us to provide the pre-filled Art. 96 declaration?
8. Does USJ have an existing **privacy policy, IT charter (*charte informatique*) or code of conduct** that the app should reference or align with? A records-retention policy?
9. What does the **STI security validation** consist of (checklist, pentest, code review, a standard such as OWASP ASVS level X)? Can we get the template in advance so our dossier follows its structure?
10. Documentation language(s): French only, or French + English? Is the in-app privacy notice required in **FR / EN / AR**?
11. Can students **under 18** be users? If so, what policy applies (no driving, guardian consent, exclusion)?
12. Is an optional **"trajet entre femmes" (women-only) preference** acceptable under USJ policy? Is collecting a self-declared gender for that purpose acceptable?
13. **Moderation:** which USJ unit would moderate reports, and what is the **escalation path for harassment** (USJ's anti-harassment procedure; Law 205/2020)? How long should reports be kept?
14. Should the app handle **any money or cost-sharing amounts**? We plan none, for legal reasons (unlicensed-taxi risk) and security reasons.
15. May the **repository be public / open source** during or after the competition? That makes CodeQL and GitHub secret scanning free. Or must it stay private? Which licence for the code handed to USJ?
16. Are third-party processors acceptable: **Expo push service → FCM/APNs**, OSM-based map tiles and geocoding, EAS cloud builds? Any banned vendors?
17. Will the app be published under **USJ's Apple and Google developer accounts**? This matters for the store privacy labels and the account-deletion web link.
18. Should the app **collect phone numbers at all**, or must all contact stay in-app?
19. Does STI require logs to be sent to a **SIEM**, or specific log-retention periods?
20. For the demo, may we run a **staging instance with fictitious data** and use the USJ logo and name? Any rules on recording the demo video?
21. Does USJ have a **vehicle or parking registry** (plates registered for campus access) we could use for driver verification later, or should vehicle data stay self-declared?
22. Is the **USJ Dubai** campus in scope? It would bring the UAE data law into play.
23. Would STI like a **`SECURITY.md` vulnerability-disclosure contact** pointing to STI after handover?
24. Are drivers expected to attest to a **valid licence and insurance**? Should the app record that attestation?
25. *(added in verification)* **When and how will the jury evaluate the demo** (live on a phone, recorded video, or a staging backend the jury uses itself), and for how long after 18 Jan 2027 must the staging backend stay online? Supabase Free projects pause after 1 week of inactivity.
26. *(added in verification)* Will USJ pay for any **paid tiers at deployment** (Supabase Pro for backups, time-boxed sessions and longer logs; EAS Production for signed OTA updates; the Apple Developer Program)? Or must production also run at $0?

---

## 11. References
All accessed 2026-09-25. Tags as in the legend at the top.

- R1 Brief (verbatim): `../00-brief-verbatim.md` ← https://usj.edu.lb/fr/a_venir/concours-etudiant-creation-dune-application-de-covoiturage-pour-la-communaute-de-lusj
- R2 [V] OWASP Top 10:2025 introduction: https://top10.owasp.org/2025/0x00_2025-Introduction/
- R3 [V] OWASP API Security Top 10 2023: https://api-security.owasp.org/editions/2023/en/0x11-t10
- R4 [V] OWASP MASVS: https://mas.owasp.org/MASVS/ · control files: https://github.com/OWASP/masvs/tree/master/controls · v2.1.0 / MASVS-PRIVACY: https://mas.owasp.org/news/2024/01/18/masvs-v210-release--masvs-privacy/
- R5 [V-s] MAS profiles / root detection: https://mas.owasp.org/MASTG/best-practices/MASTG-BEST-0030/ · https://www.vervali.com/blog/owasp-masvs-in-2026-current-version-the-8-categories-and-what-changed/
- R6 [V] OWASP ASVS 5.0 files: https://github.com/OWASP/ASVS/tree/master/5.0/en · levels: https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x03-What-is-the-ASVS.md · release May 2025 [V-s]: https://assuranceinaction.intertek.com/post/102kghm/owasp-release-version-5-0-of-the-application-security-verification-standard-asvs
- R7 [V-s] OWASP Mobile Top 10 2024: https://owasp.org/www-project-mobile-top-10/2023-risks/
- R8 [V] Law No. 81/2018 (English, SMEX, from the Official Gazette): https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf
- R9 [V] DLA Piper, Data protection laws, Lebanon: https://www.dlapiperdataprotection.com/?t=law&c=LB
- R10 [V] Clym summary (treated as unreliable on transfers and breach notification): https://www.clym.io/regulations/law-no-81-on-electronic-transactions-and-personal-data-lebanon
- R11 [V-s] Official rate 89,500 LBP/USD: https://en.wikipedia.org/wiki/Lebanese_pound
- R12 [V-s] Lebanon Law 205/2020 (sexual harassment): https://www.hrw.org/news/2021/03/05/lebanon-sexual-harassment-law-missing-key-protections · https://natlex.ilo.org/dyn/natlex2/r/natlex/fe/details?p3_isn=114675
- R13 [V] USJ Entra ID OIDC discovery (public metadata): https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration and `…/net.usj.edu.lb/…` → tenant `2ad96934-43e5-41c2-9761-f335fe214cc3`
- R14 [V] Supabase, Login with Azure: https://supabase.com/docs/guides/auth/social-login/auth-azure
- R15 [V] Supabase Custom Access Token hook: https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook
- R16 [V] Supabase RBAC with custom claims: https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac
- R17 [V] Supabase Auth hooks (plans): https://supabase.com/docs/guides/auth/auth-hooks
- R18 [V] Supabase database advisors: https://supabase.com/docs/guides/database/database-advisors
- R19 [V] Supabase testing (pgTAP): https://supabase.com/docs/guides/local-development/testing/overview
- R20 [V] Supabase Realtime authorization: https://supabase.com/docs/guides/realtime/authorization
- R21 [V] Supabase pricing (Free: pauses after 1 week of inactivity, no backups, 1-day API/DB log retention, 1-hour Auth audit logs, 2 active projects, 500 MB DB, 50,000 MAU; Pro $25/month with 7-day logs and 7 days of daily backups) [corrected in verification]: https://supabase.com/pricing
- R22 [V] Supabase regions: https://supabase.com/docs/guides/platform/regions
- R23 [V] Supabase API keys: https://supabase.com/docs/guides/api/api-keys
- R24 [V] Supabase Auth rate limits: https://supabase.com/docs/guides/auth/rate-limits
- R25 [V-s] Supabase securing your API (db_pre_request): https://supabase.com/docs/guides/api/securing-your-api
- R26 [V] Supabase + Expo tutorial (LargeSecureStore): https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native
- R27 [V] expo-secure-store: https://docs.expo.dev/versions/latest/sdk/securestore/
- R28 [V] Expo environment variables: https://docs.expo.dev/guides/environment-variables/
- R29 [V-s] Expo push FAQ (payload handling): https://docs.expo.dev/push-notifications/faq/
- R30 [V-s] react-native-ssl-public-key-pinning: https://github.com/frw/react-native-ssl-public-key-pinning
- R31 [V-s] GitHub Secret Protection / Code Security: https://github.blog/changelog/2025-03-04-introducing-github-secret-protection-and-github-code-security/
- R32 [V] CodeQL CLI licence: https://github.com/github/codeql-cli-binaries/blob/main/LICENSE.md
- R33 [V-s] Semgrep licensing: https://semgrep.dev/docs/licensing · https://semgrep.dev/products/community-edition/
- R34 [V-s] gitleaks-action licence: https://github.com/gitleaks/gitleaks-action
- R35 [V-s] ZAP API scan: https://www.zaproxy.org/docs/docker/api-scan/ · baseline action: https://github.com/zaproxy/action-baseline
- R36 [V] MobSF: https://github.com/MobSF/Mobile-Security-Framework-MobSF
- R37 [V-s] Trivy supply-chain compromise (CVE-2026-33634): https://github.com/advisories/GHSA-69fq-xp46-6x23
- R38 [V-s] CISA, npm supply-chain compromise (Shai-Hulud): https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem
- R39 [V-s] Dependabot options (cooldown): https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference
- R40 [V-s] pnpm supply-chain security / npm min-release-age: https://pnpm.io/supply-chain-security · https://www.brandonpugh.com/til/node/package-version-cooldown/
- R41 [V] CVE-2025-48757 (NVD / MITRE API): https://nvd.nist.gov/vuln/detail/CVE-2025-48757
- R42 [V] Apple App Review Guidelines (4.8, 5.1.1(v), 5.1.2, 5.1.5): https://developer.apple.com/app-store/review/guidelines/
- R43 [V-s] Google Play account-deletion requirements: https://support.google.com/googleplay/android-developer/answer/13327111
- R44 [V] Android location permissions: https://developer.android.com/develop/sensors-and-location/location/permissions
- R45 [V] Entra app roles: https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-app-roles-in-apps
- R46 [V] Entra optional claims (`acct`, `xms_edov`, email/UPN warnings): https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference
- R47 [V-s] BlaBlaCar, when phone numbers are displayed: https://support.blablacar.com/hc/en-gb/articles/360014547900-Where-and-when-is-my-phone-number-displayed-
- R48 [V] Twilio Proxy (labelled Public Beta, no SLA; "closed to new customers" not confirmed) [corrected in verification]: https://www.twilio.com/docs/proxy
- R49 [V-s] Uber Women Preferences: https://www.uber.com/us/en/newsroom/women-preferences-expands-nationwide/ · Saudi Arabia: https://skift.com/2025/07/15/uber-launches-women-drivers-option-in-saudi-arabia/
- R50 [V-s] Fitness-app privacy-zone inference: https://www.darkreading.com/application-security/popular-fitness-apps-leak-location-data-even-when-users-set-privacy-zones · https://news.ncsu.edu/2023/06/fitness-app-privacy-loophole/
- R51 [V-s] Location obfuscation / averaging: https://en.wikipedia.org/wiki/Location_obfuscation · Geo-indistinguishability: https://arxiv.org/pdf/1212.1984
- R52 [V-s] CNIL, processing requiring a DPIA: https://www.cnil.fr/fr/analyse-dimpact-relative-la-protection-des-donnees-publication-dune-liste-des-traitements-pour
- R53 [V] CNIL logging recommendation: https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation
- R54 [V] CNIL connected-vehicle location recommendation (2026): https://www.cnil.fr/fr/recommandation-vehicules-connectes-localisation
- R55 [V-s] EDPB Guidelines 3/2018 (territorial scope): https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-32018-territorial-scope-gdpr-article-3-version_en
- R56 [V] Faker localization: https://fakerjs.dev/guide/localization.html
- R57 [V] Lebanese vehicle plates: https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Lebanon
- R58 [V-s] Lebanese telephone numbering: https://en.wikipedia.org/wiki/Telephone_numbers_in_Lebanon
- R59 [V] USJ campuses: official list https://usj.edu.lb/fr/universite/campus (primary, used in verification) · https://en.wikipedia.org/wiki/Saint_Joseph_University_of_Beirut (secondary)
- R60 [V-s] USJ Office 365 domains (@usj.edu.lb, @net.usj.edu.lb): https://mail.usj.edu.lb/office365.pdf
- R61 [V-s] Lebanon ride-hailing regulated like taxis (red plates): https://theworld.org/stories/2017/11/02/city-has-authentic-ride-share-service-might-put-uberpool-shame
- R62 Standards referenced without re-reading this session [I]: RFC 8252 (OAuth for native apps) https://www.rfc-editor.org/rfc/rfc8252 · RFC 7636 (PKCE) https://www.rfc-editor.org/rfc/rfc7636 · RFC 2606 (reserved names) https://www.rfc-editor.org/rfc/rfc2606

---

## Verification (adversarial fact-check)

> Fact-check pass run on 2026-09-25 against primary sources (official docs, pricing pages, law text, usj.edu.lb, public metadata endpoints). Method: I picked the claims that drive decisions (limits, prices, plan gates, legal text, USJ facts, dates) plus anything that looked too convenient, and tried to refute each one. Only plain GET requests to public pages and public metadata endpoints were used; nothing was signed up for, submitted or logged into. Inline fixes in the body are marked **[corrected in verification]**.
>
> Verdicts: **confirmed** = primary source agrees · **wrong** = primary source contradicts, or the claim overstates it · **outdated** = was true, no longer is · **unverifiable** = no primary source reachable; keep the claim marked [V-s]/[I] and do not quote it to the jury as fact.

### V.1 Results table

| # | Claim (as written in this file) | Verdict | Correction / precision | Primary source |
|---|---|---|---|---|
| 1 | `usj.edu.lb` and `net.usj.edu.lb` resolve to one Entra tenant `2ad96934-43e5-41c2-9761-f335fe214cc3` | **confirmed** | Both OIDC discovery documents return issuer `https://login.microsoftonline.com/2ad96934-43e5-41c2-9761-f335fe214cc3/v2.0`. The public realm lookup also shows the domain is **Managed** (cloud identities, not federated to an on-prem ADFS), brand "University of Saint Joseph". This is useful: no ADFS quirks to plan for | https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration · https://login.microsoftonline.com/net.usj.edu.lb/v2.0/.well-known/openid-configuration · https://login.microsoftonline.com/getuserrealm.srf?login=<login>@usj.edu.lb&json=1 |
| 2 | "Supabase Free keeps logs for only 1 hour" (§1.1 A09, §7.4.6, R21) | **wrong** | Free plan: API & database logs **1 day**; **Auth audit logs 1 hour**. Pro: 7 days; Team: 28 days. The conclusion stands (own append-only `audit_log` needed) | https://supabase.com/pricing |
| 3 | Before User Created and Custom Access Token hooks are available on the Free plan | **confirmed** | Both are on Free and Pro. The MFA Verification Attempt and Password Verification Attempt hooks are Team/Enterprise only (not needed here) | https://supabase.com/docs/guides/auth/auth-hooks |
| 4 | Supabase Free: no backups, pauses after 1 week of inactivity | **confirmed** | Also: 2 active projects, 500 MB DB, 50,000 MAU, 5 GB egress. Pro is $25/month with 7 days of daily backups. **Planning impact:** a paused Free project during jury review would break the demo (see missing topics) | https://supabase.com/pricing |
| 5 | No Supabase region in the Middle East; EU regions available | **confirmed** | EU/Europe: Ireland `eu-west-1`, London `eu-west-2`, Paris `eu-west-3`, Frankfurt `eu-central-1`, Zurich `eu-central-2`, Stockholm `eu-north-1`. Closest-latency choice for Beirut is likely Frankfurt or Paris [I] | https://supabase.com/docs/guides/platform/regions |
| 6 | Legacy `anon` / `service_role` keys are deprecated by end of 2026; secret keys must never ship to clients | **confirmed** | Docs: "deprecating the anon and service_role keys by the end of 2026". New keys are `sb_publishable_…` / `sb_secret_…`, and a secret key used from a browser gets HTTP 401 (User-Agent check). **Decision:** start on the new key format from day 1 | https://supabase.com/docs/guides/api/api-keys |
| 7 | CodeQL CLI is free only for open-source code on GitHub; CI on private code is forbidden without a licence | **confirmed** | The licence allows automated analysis/CI/CD only on open-source codebases hosted on GitHub; "code in a private repo" is explicitly excluded | https://github.com/github/codeql-cli-binaries/blob/main/LICENSE.md |
| 8 | CVE-2025-48757 (Lovable RLS), CVSS 9.3, disputed by the vendor | **confirmed** | CVSS 3.1 **9.3** (`AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:L/A:N`), scored by the CNA (MITRE, "Secondary"); NVD status "Deferred"; tags `disputed`, `exclusively-hosted-service`; published 2025-05-30. Say "CVSS 9.3 (CNA score)" in the pitch, not "NVD score" | https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=CVE-2025-48757 |
| 9 | OWASP Top 10:2025 category list; SSRF rolled into A01; "8th installment" | **confirmed** | All 10 codes and names match §1.1. The page gives no finalization date and no RC label, so it is fine to cite as "OWASP Top 10:2025" | https://top10.owasp.org/2025/0x00_2025-Introduction/ |
| 10 | ASVS 5.0.0: May 2025, ~350 requirements, 17 chapters; L1 ≈ 20%, L2 ≈ 50%, L3 ≈ 30%; most apps should target L2 | **confirmed** | Release tag `v5.0.0_release` published **2025-05-30**. The "early-stage startup … may decide to focus on Level 1" sentence is in the text. Precision: L2 is "around 50% of the requirements", not "50% more" | https://github.com/OWASP/ASVS/releases · https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x03-What-is-the-ASVS.md |
| 11 | MASVS v2.1.0 (Jan 2024), 8 groups, 24 controls, MASVS-PRIVACY added | **confirmed** | Release v2.1.0 published **2024-01-18**; 8 groups incl. PRIVACY (4 controls); 2+2+3+2+3+4+4+4 = 24 controls | https://github.com/OWASP/masvs/releases · https://mas.owasp.org/MASVS/ |
| 12 | Law 81/2018 Part V: Art. 88 (6 information items, on the form), Art. 90 (retention = declared period), Art. 91 (health/genetic/sexual life), Art. 94(4)(5)(7) exemptions, Art. 95 declaration to MoET, Art. 96 (14 items), Art. 97 licences (2 months, silence = denial), Art. 99 copy + access timing, Art. 101 free correction within 10 days, Art. 106 (1–30 M LBP and/or 3 months–3 years), Art. 107 (1–15 M LBP; "ten (1) working days" typo), Art. 110 (3 months–2 years) | **confirmed** | All checked line by line in the SMEX English translation. Art. 110 also carries a 1–20 M LBP fine. The translation is unofficial; the Arabic Official Gazette text prevails [I] | https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf |
| 13 | Art. 86: "No decision assessing behaviour may rest solely on automated processing" | **wrong** (overstated) | The text covers only a "**judicial or administrative** decision requiring an assessment of human behavior". Fixed inline; keeping human review of auto-suspensions is still the right design | same as #12 |
| 14 | Official rate 89,500 LBP/USD (fines ≈ US$11–335) | **unverifiable** (primary) | Banque du Liban site returned HTTP 403. Wikipedia says the rate was set to 89,500 on 19 Dec 2023. Keep [V-s]; the argument ("money is trivial, prison and reputation matter") does not depend on the exact rate | https://en.wikipedia.org/wiki/Lebanese_pound (secondary) · https://www.bdl.gov.lb/ (403) |
| 15 | Dependabot 3-day default cooldown "applies from July 2026"; security updates not delayed | **confirmed** (date unverifiable) | Docs confirm a 3-day default cooldown for version updates even without `cooldown` config, and that it does not apply to security updates. The July 2026 start date was not confirmed. Fixed inline | https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference |
| 16 | npm ≥ 11.10 supports `min-release-age` | **confirmed** | Present in npm v11.10.0 config definitions, absent in v11.9.0; v11.10.0 published 2026-02-11. Units are **days**; `min-release-age-exclude` also exists. Current npm `latest` is 12.1.0 | https://docs.npmjs.com/cli/v11/using-npm/config · https://github.com/npm/cli (tags v11.9.0 / v11.10.0) · https://registry.npmjs.org/npm |
| 17 | Trivy March 2026 compromise: 76/77 `trivy-action` tags, v0.69.4–0.69.6 malicious, v0.69.3 + trivy-action v0.35.0 safe | **confirmed** (incomplete) | CVE-2026-33634, 21 Mar 2026. Also **all 7 `setup-trivy` tags** (safe: v0.2.6); v0.69.4 was the binary, v0.69.5/0.69.6 were Docker Hub images; v0.69.2 is also safe. Fixed inline | https://github.com/advisories/GHSA-69fq-xp46-6x23 |
| 18 | Supabase Auth default rate limit, e.g. 30 sign-ins / 5 min / IP | **confirmed** | Sign-ups + sign-ins: 30 per 5 min per IP (burst 30); token endpoint (incl. refresh, ID token, PKCE): 150 per 5 min per IP; anonymous sign-ins: 30/h per IP; all customizable | https://supabase.com/docs/guides/auth/rate-limits |
| 19 | "Supabase requires PKCE for mobile" | **unverifiable** | None of the Supabase pages read (PKCE flow, native deep linking, Expo social auth, Expo tutorial) states PKCE is *required* for mobile. PKCE is the RFC 8252/7636 best practice; set `flowType: 'pkce'` explicitly. Fixed inline | https://supabase.com/docs/guides/auth/sessions/pkce-flow · https://supabase.com/docs/guides/auth/native-mobile-deep-linking |
| 20 | Entra: `acct` = 1 means guest; `xms_edov`; never use `email`/`upn` for authorization; use `oid` | **confirmed** | `acct`: 0 = member, 1 = guest. `xms_edov` is only emitted **if the `email` claim is also present**, so request `email` too. The Microsoft warning on mutable `email`/`upn` is verbatim in the reference | https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference |
| 21 | Supabase Azure provider: tenant URL limits sign-in to one tenant; unverified-email-domain warning (`xms_edov`); client secret | **confirmed** | The guide recommends the tenant URL for "My organization only" apps and the `xms_edov` optional claim. It has you create a **client secret**, so the earlier "[I] if the provider needs one" is now [V]. Fixed inline | https://supabase.com/docs/guides/auth/social-login/auth-azure |
| 22 | Session time-boxing "possibly a paid-plan feature [U]"; default JWT 3600 s [I] | **confirmed** (upgraded from [U]/[I]) | Time-boxed sessions, inactivity timeout and single-session-per-user are **Pro plan and up**. Default JWT expiry is 1 h; refresh-token reuse interval 10 s. On Free, the 30-day forced re-login must be built app-side. Fixed inline | https://supabase.com/docs/guides/auth/sessions |
| 23 | Apple 4.8 exempts education/enterprise apps that use institutional accounts from offering another login; 5.1.1(v) in-app deletion; easy consent withdrawal; 5.1.5 location consent | **confirmed** | 4.8 exemption text: "an education, enterprise, or business app that requires the user to sign in with an existing education or enterprise account". Consent withdrawal is 5.1.1(ii). Apple's deletion page gives **no exemption** for organization-provisioned accounts, and deactivation-only is "insufficient", so build real deletion | https://developer.apple.com/app-store/review/guidelines/ · https://developer.apple.com/support/offering-account-deletion-in-your-app/ |
| 24 | Google Play requires an in-app deletion path plus a web deletion link, declared in Data safety | **confirmed** | Both are required for apps that allow account creation; declared under App content → Data safety. Exemptions are narrow (e.g., enterprise device-management apps), so assume it applies | https://support.google.com/googleplay/android-developer/answer/13327111 |
| 25 | Android approximate location ≈ 3 km², precise ≈ 50 m; background location restricted | **confirmed** | `ACCESS_BACKGROUND_LOCATION` is required on Android 10+ and Play policy restricts it to core features | https://developer.android.com/develop/sensors-and-location/location/permissions |
| 26 | SecureStore values over ~2 KB can be rejected → LargeSecureStore | **confirmed** | Expo now says "historically some iOS releases refused values above roughly 2048 bytes"; the Supabase Expo tutorial still uses LargeSecureStore for that reason. Android 12+ backup exclusion `<exclude domain="sharedpref" path="SecureStore"/>` is documented | https://docs.expo.dev/versions/latest/sdk/securestore/ · https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native |
| 27 | MobSF (GPL-3.0) does APK and IPA static analysis in Docker on Linux, so no Mac needed | **confirmed** | Image `opensecurity/mobile-security-framework-mobsf`. Caveat [I]: a signed **device IPA** from EAS needs an Apple Developer Program membership; a simulator build is a `.app`, not an IPA | https://github.com/MobSF/Mobile-Security-Framework-MobSF |
| 28 | Semgrep CE engine LGPL-2.1; AppSec Platform free up to 10 contributors | **confirmed** (with a catch) | Free Edition: "No charge for up to 10 contributors" (Code + Supply Chain; **Secrets is paid**). Semgrep-maintained rules are under the Semgrep Rules License v1.0, **internal business use only**: fine for our CI, but do not bundle them into code handed over as a product [I] | https://docs.semgrep.dev/licensing · https://semgrep.dev/pricing |
| 29 | GitHub Secret Protection $19 and Code Security $30 per active committer/month; secret scanning free on public repos | **confirmed** | Purchasable on the Team plan since 1 Apr 2025. Secret scanning "runs automatically for free" on public repos; private repos need Secret Protection | https://github.blog/changelog/2025-03-04-introducing-github-secret-protection-and-github-code-security/ · https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning |
| 30 | gitleaks *Action* needs a (free) licence key for organization-owned repos | **confirmed** | No key needed for personal-account repos. The Action is no longer MIT since v2.0.0; running the gitleaks CLI directly avoids the question | https://github.com/gitleaks/gitleaks-action |
| 31 | "Twilio Proxy is a closed beta for new customers" | **wrong** | The docs label Proxy a **Public Beta** with no SLA; no closed-to-new-customers notice was found. Verdict unchanged: rejected because it is paid. Fixed inline | https://www.twilio.com/docs/proxy |
| 32 | Expo push keeps payloads only in memory/queues | **confirmed** | "stored only in memory and in message queues, not in databases". Free, with a 600 notifications/s/project limit | https://docs.expo.dev/push-notifications/faq/ |
| 33 | Law 205/2020: "aggravated penalties in universities" | **unverifiable** | HRW: up to 1 year + fines up to 10× minimum wage; harsher "in certain contexts, including … subordination or a work relationship". Neither the HRW summary nor any other source reached names universities (ILO NATLEX returned 403). Fixed inline | https://www.hrw.org/news/2021/03/05/lebanon-sexual-harassment-law-missing-key-protections |
| 34 | CNIL logging recommendation: 6 months–1 year | **confirmed** | Published 18 Nov 2021; up to 3 years allowed where justified | https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation |
| 35 | CNIL June 2026 connected-vehicle location recommendation | **confirmed** | Published 30 Jun 2026 (deliberation of 16 Apr 2026); consent unless strictly necessary for a service the user requested; minimization; retention; remote disconnection | https://www.cnil.fr/fr/recommandation-vehicules-connectes-localisation |
| 36 | USJ campus list (§8.1): "Campus des sciences sociales 'Huvelin', Rue Monnot"; 5 Beirut campuses; regional centres | **wrong** | Official: **Campus François Debbané des sciences sociales (CFDSS), Rue Huvelin**; the list also includes **Campus Charles Corm (Rue Habib Pasha Saad)**, which was missing. Regional campuses are CLN (Ras Maska, Koura), CLS (Bramieh, Saïda), CZB (Hazerta, Zahlé), plus Saint Joseph University Dubai. Fixed inline. This matters for the multi-campus feature and the seed data | https://usj.edu.lb/fr/universite/campus |
| 37 | Uber Women Preferences "live in 40+ countries including Saudi Arabia and France" | **wrong** (imprecise) | 40+ countries **for drivers**; for **riders** only 7 countries (incl. U.S., Germany, France, Saudi Arabia). Fixed inline | https://www.uber.com/us/en/newsroom/women-preferences-expands-nationwide/ |
| 38 | Supabase advisor lints 0002, 0007, 0013, 0015, 0023, 0028, 0029 | **confirmed** | Names match (`auth_users_exposed`, `policy_exists_rls_disabled`, `rls_disabled_in_public`, `rls_references_user_metadata`, `sensitive_columns_exposed`, `anon_/authenticated_security_definer_function_executable`) | https://supabase.com/docs/guides/database/database-advisors |
| 39 | Realtime: private channels, disable "Allow public access", `realtime.topic()`, policies cached per connection, Postgres Changes respect RLS | **confirmed** | RLS is on by default for `realtime.messages`. "Client access policies are cached for the duration of the connection" is verbatim, so the block/ban reconnect control is justified | https://supabase.com/docs/guides/realtime/authorization |
| 40 | `db_pre_request` cannot rate-limit GET and does not cover Realtime/Storage | **confirmed** | Only POST/PUT/PATCH/DELETE; Data API only | https://supabase.com/docs/guides/api/securing-your-api |
| 41 | OTA policy: "disable OTA in production or sign updates [I]" (§9.1 item 9) | **wrong** (for a $0 budget) | EAS Update code signing is **only on the EAS Production or Enterprise (paid) plans**. $0 options: disable OTA updates in production, or accept unsigned HTTPS updates and log it as a residual risk. Fixed inline | https://docs.expo.dev/eas-update/code-signing/ |
| 42 | Lebanese mobile ranges 3, 70, 71, 76, 78, 79, 81 (used by the PII regex) | **confirmed** (secondary only) | Matches the Wikipedia numbering table (Alfa/Touch). No regulator page reached; the regex is fine for a PII *scanner* | https://en.wikipedia.org/wiki/Telephone_numbers_in_Lebanon |
| 43 | Lebanese emergency numbers 112 / 140 / 125 (§5, marked "to verify") | **unverifiable** | The Lebanese Red Cross homepage did not show a hotline number; the ISF page did not expose 112 in fetchable text. Keep "to verify" and ask Bitar/STI, or check the ISF and Red Cross apps before showing the numbers in-app | https://www.redcross.org.lb/ · https://www.isf.gov.lb/ |

**Score:** 43 claims checked → 31 confirmed (4 of them with a precision or an unverifiable sub-date), 7 wrong or overstated, 0 outdated, 5 unverifiable. No error changes the overall architecture. The ones that change **decisions** are #2 (log retention), #22 (session controls are paid), #36 (campus list), and #41 (OTA signing is paid).

### V.2 Decision impacts of the corrections

1. **Free plan and sessions (#4, #22).** Forced periodic re-login and inactivity timeouts are Pro-only features. On Free, build the 30-day re-check yourself, in a hook or an RPC that compares the last SSO sign-in time. The other option is to budget Supabase Pro ($25/month) for production and justify it in the "paid dependencies" section, as the brief allows ("clairement justifiées").
2. **Demo availability (#4).** Free projects pause after 1 week of inactivity. The jury may open the demo weeks after submission on 18 Jan 2027. Plan a staging project that stays active (legitimate scheduled use), or a Pro project for the judging window, and ask Bitar when judging happens.
3. **OTA (#41).** Default to **no OTA in production** (store builds only). Signed OTA goes into the "if USJ pays for EAS" roadmap item.
4. **Campus data (#36).** The seed data, the campus picker and "multi-campus" must use the official list: CSM, CFDSS, CST, CSH, CIS, Charles Corm, CLN, CLS, CZB, plus Dubai (scope [U]).
5. **Pitch wording (#8, #13, #33).** Say "CVSS 9.3 (CNA score, disputed by the vendor)". Quote Art. 86 with its "judicial or administrative" qualifier. Do not claim a university-specific aggravation under Law 205/2020 without the primary text.

### V.3 Important missing topics (not covered, or only thinly, in this file)

1. **Developing SSO before STI registers the app.** The student cannot create an app registration in the USJ tenant. The plan needs a dev path:
   - a personal/free Entra test tenant [I], or a mock OIDC provider used only in local/staging;
   - how the hook tests get realistic `tid` / `acct` / `xms_edov` payloads;
   - who performs admin consent in the USJ tenant.
2. **Entra client-secret lifecycle.** The Supabase Azure provider uses a client secret (#21), and Entra secrets expire. Cover rotation, the expiry date, and who owns it after handover [I].
3. **Push credentials as secrets.** FCM HTTP v1 needs a Google service-account key, and APNs needs a .p8 key uploaded to EAS. Cover their storage, rotation and ownership in the handover. This touches the brief's "free services" constraint: both are free but tied to accounts [I].
4. **Apple Developer Program cost and ownership.** A device IPA (for MobSF and for TestFlight) and the App Store listing need the $99/year membership [I]. Whose account is it, the student's or USJ's? This is question 17 of §10, but its cost impact on the "free" constraint is not analysed.
5. **Admin-console hosting and security headers.** HSTS, CSP and frame-ancestors need a host that lets you set response headers. GitHub Pages is believed not to [I]; Cloudflare Pages `_headers`, Netlify or USJ's own reverse proxy do. The choice is not analysed.
6. **Map tiles and geocoding: privacy and terms.** Every tile or geocode request leaks the user's IP and viewport to the provider. The OSM Foundation tile/Nominatim usage policies restrict heavy app use [I, to verify]. The self-hosting vs third-party decision and its privacy notice entry are only touched on.
7. **Keeping the Free project alive / judging window** (see V.2 #2).
8. **Supabase identity linking settings.** Keep manual identity linking off, and make sure no second provider can be linked to an Azure identity [I].
9. **Data residency and transfer disclosure.** Law 81 is silent on transfers, but Art. 96 item 12 still asks the declaration to state "transfer of personal data to another State". Hosting in Frankfurt/Paris must therefore be declared in Annex C. It is listed but not tied explicitly to Art. 96(12).
10. **Accessibility (WCAG / mobile a11y) as a trust and safety topic.** It is out of this track's scope, but the jury will look at it. Flag it for the UX track.
11. **Incident response for a real harassment or safety event during the pilot.** Beyond moderation SLAs: who at USJ is on call, and how to preserve evidence lawfully, given that reports could be "penal offence" data under Art. 97 [U].
12. **Primary-text check of Law 205/2020.** Get the Arabic Official Gazette text, or ask USJ legal, before citing specific aggravating circumstances (#33).
