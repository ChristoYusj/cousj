# The 7 Oct instructions against our specs: gap check

| | |
|---|---|
| Date | Wed 7 Oct 2026 |
| Source | `00-brief-addendum-2026-10-07.md` (the four new instructions, verbatim) |
| Method | Four analysts, one per instruction, read the specs (APP-CONCEPT, design 00–09, BUILD-STEPS, the e-mails) and checked facts on the web; a fifth reviewer, playing USJ's STI, re-checked their claims, found what they missed and ranked the actions. Workflow `wf_80c528a4-342`. **Nothing in the specs has been changed yet**, except recording the addendum in the precedence rule |
| Status | For the student to decide: what to fix, when, and the follow-up e-mail (`email-el-bitar-2.md`) |

## 1. When each instruction applies (our working reading)

| Instruction | Applies to | So, for 18 Jan |
|---|---|---|
| Documentation | Every candidate ("les candidats devront fournir") | **Mandatory at submission** |
| Microsoft authentication | The "version finale"; local sign-in or a free Entra environment is allowed for design and pre-selection | Our demo sign-in is allowed; the switch to USJ's tenant must be ready by configuration |
| Security tests and WAF compatibility | "La solution retenue" (the winner, before going live; the brief's "validation de sécurité … avant toute mise en production") | Not tested by USJ yet, but we should bring evidence (a test plan, a pentest report, a WAF test) |
| Open source, PostgreSQL | Encouraged / recommended | Already met; it needs showing better |

This reading is the first question of the follow-up e-mail.

## 2. Coverage

| Instruction | Coverage | In one sentence |
|---|---|---|
| Authentication | Partly | The Microsoft design is strong (USJ's tenant pinned, PKCE, fail-closed hooks, a no-code switch from Keycloak), but a few details are wrong against GoTrue's source and Microsoft's docs, several files contradict each other, and STI's registration request misses about six settings |
| Technologies | Mostly | Everything self-hosted is open source and PostgreSQL holds all data; but licences are scattered, the proprietary services (Expo Push, FCM/APNs, EAS, Mapbox) are justified by price, not openness, and there is no PostgreSQL requirements section |
| Security and WAF | **Not covered for the WAF** | The word "WAF" appears in no spec. Research had already seen a WAF block page on usj.edu.lb (probably F5, inferred). Behind a WAF, several things would break or degrade: client IPs for rate limits, JavaScript challenges against a native app, WebSockets, photo uploads, the error-report format, HTML block pages, personal data in WAF logs. USJ's own data-protection policies (2022, 2023) are not mapped |
| Documentation | Partly | A detailed docs-as-code set is planned (technical documentation, installation and deployment guides, user guide, security dossier), but there is no functional specification of every feature, no standalone administration guide, several maintenance runbooks are never scheduled, and everything is English-only for French-speaking readers |

## 3. The eight actions, most important first

| # | Action | Effort | When |
|---|---|---|---|
| 1 | **Record the addendum** as a source next to the brief (done today in the precedence rule); add traceability rows (auth, tech, security, docs); mark the answered parts of e-mail items 1 and 5; start the free Entra test directory (AT-1 Branch B), with Keycloak-only as the compliant fallback | ≈ 1 h | Now |
| 2 | **Send one short follow-up e-mail** (6 questions, each with our default): the meaning and dates of "version finale" and "présélection"; the WAF and security tests; the data-protection rules and the DPO; the documentation language and template; STI's PostgreSQL; using the USJ letters in the app icon | ≈ 1 h | Before Fri 16 Oct |
| 3 | **Fix the client-IP chain** (needed with or without a WAF): rate-limit on the full client IP and mask only in logs; trusted proxies and `X-Forwarded-For` handling in Caddy, GoTrue and Envoy; the Tailscale Funnel case; a keyless `/healthz` | 4–6 h | Before build step B16 |
| 4 | **Design WAF compatibility**: a "behind a WAF" section and an STI integration sheet (hostnames, methods, content types: photos as multipart, the error-report envelope, tiles with Range; WebSocket rules; exclusions; no bot defence on the API host; a JSON block page; masked WAF logs; the full certificate chain). Evidence: the open-source Coraza WAF with the OWASP Core Rule Set on a separate staging hostname, the full test suite passing through it. The demo and security-scan hostnames stay outside the blocking WAF | 16–22 h | B50 onwards |
| 5 | **Settle sign-in details**: one Keycloak provider type with flat claims; drop `offline_access` and discard Microsoft's tokens; one rule each for the sign-in error, re-authentication and the first admin (by Entra id, never by e-mail); sign-out also ends the Microsoft session; "never change the production client ID"; a numbered STI registration checklist | 5–7 h | Before B07/B08 |
| 6 | **Complete the documentation set**: a bilingual documentation index mapping the seven required topics; a functional specification (one card per feature); an administration guide; an operations guide with the missing runbooks and a maintenance calendar; deployment split into first deployment, release and rollback; French summaries, a French quick-start and a glossary | 35–45 h | Drafts at B51–B52, final at B105–B114 |
| 7 | **Align with USJ's data-protection policies** (privacy by design 2022, retention 2023; DPO approval for processors such as Expo Push, FCM/APNs, Mapbox); add a WAF-log row; fix the small contradictions (IP masking, log retention, console CSP, photo format and path, ZAP cadence) | 6–9 h | With the security dossier |
| 8 | **Show the open-source choice**: one licence and openness register for every component and service, a PostgreSQL requirements section, the exact licence list (PostGIS GPL, ODbL map data, CC BY style), the platform-imposed services (push, iOS builds) with their exit paths; Keycloak on PostgreSQL | 8–10 h | Before the TD chapter 15 draft |

**Total ≈ 100–140 h** against about 13 working weeks at 20 h a week, so the actions must be folded into existing build steps (B16, B50–B52, B100, B105–B109) rather than added on top.

## 4. Things the reviewer corrected

- USJ's WAF being F5 is **inferred** from a block page and cookie names, not confirmed.
- The publishable `apikey` in the Realtime URL is meant to be public; the real WAF-log risk is tokens in headers and live positions in WebSocket frames.
- `GET /auth/v1/health` is listed as keyless in 01 §14.4 (unverified through Envoy); a dedicated `/healthz` settles it.
- The free Entra path (the default directory created when signing up for Azure for Students) is still supported by Microsoft's current page; the M365 developer sandbox and "additional tenant" limits do not affect it. AT-1 confirms it.
- Building a direct FCM/APNs push provider (1–2 days) is not needed: the instruction only encourages open source; documenting the exit path is enough.

## 5. Facts worth keeping

- USJ's tenant ID `2ad96934-43e5-41c2-9761-f335fe214cc3` was re-checked against USJ's live OpenID metadata.
- USJ's "Politique de protection des données dès la conception et par défaut" (18 Oct 2022) requires the **DPO's approval** before personal data go into any third-party or cloud solution; the "Politique de conservation des données" (22 Feb 2023) keeps backup tapes 5 years and intrusion-test reports permanently.
- The OWASP Core Rule Set blocks by default content types such as `application/x-sentry-envelope` (our error reports) and raw `image/*` bodies, and its PL2 rule 931130 fires on the console's cross-subdomain `redirect_to`.
- Supabase Realtime protocol 2.0.0 uses binary frames for broadcast; the client's protocol version must be pinned before any WAF WebSocket rule says "JSON text only".
