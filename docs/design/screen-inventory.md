# Screen inventory and flows (Step 0, D2, fidelity F0)

| | |
|---|---|
| Status | D2 output, Thu 1 Oct 2026. Moves to `docs/design/screen-inventory.md` at B01 |
| Screen IDs | Section 05's `M01`–`M70` (+ `b` variants, `M02-D`) and section 06's `C00`–`C17`; nothing new is invented here |
| Done when (07 §12.1) | Every Core feature of APP-CONCEPT §5 Phase 2 maps to at least one screen, and no screen exists without a feature. Both hold (§1 and §2) |
| Canvas | The same flows drawn as screen chains: page **Flows** of the CoUSJ UI design canvas |

## 1. Core features → screens (APP-CONCEPT §5 Phase 2, plus the core loop of §3)

| # | Core feature | Screens | Console |
|---|---|---|---|
| 1 | Both pin types (driver departure pin; passenger request pin) | M16, M17, M24, M25, M28 | C07 (places) |
| 2 | Matching and search (detour, then time fit ±30 min) | M22, M23 | — |
| 3 | Requests and invites (note ≤ 200, parallel requests, auto-withdraw, expiry) | M13, M26, M27, M28, M29 | — |
| 4 | Stops with detour, ETA and the time-promise warning | M26 (stop list), M29 (detour, new ETA, warning), M30 | — |
| 5 | In-app map with route and stops, plus Navigate | M26, M36, M37 | — |
| 6 | Publish, edit and cancel, including repeating trips | M12, M16, M18–M21, M30–M34 | C08 (holidays skipped) |
| 7 | 1:1 chat (text + quick replies) | M14, M42 | C03 (scoped view under report) |
| 8 | Notifications and reminders (T−60, T−15; generic lock-screen text) | M07, M43, M11 (inbox entry: the bell in Home's header row, with its unread count in a red badge; Fri 9 Oct 2026, S0-62) | — |
| 9 | Profile basics (name, faculty, badge) | M05b, M15, M44, M35 | C05 |
| 10 | Report and block with moderation (warn → suspend → ban) | M62, M62b, M63, M63b, M09 | C03, C05, C11 |
| 11 | Location consent and the privacy centre | M17 (just-in-time location explanation), M58, M59, M60, M61 | — |
| 12 | Recording cancellations and no-shows (and contests within 24 h) | M31, M39, M40, M41 | C04 |
| — | Sign-in with the USJ account (brief: SSO) and first run (18+, charter) | M01, M02, M02-D, M03, M04, M05, M06 | C01 |
| — | Driving needs a licence + insurance attestation | M08 | — |

## 2. Core screens → feature (no orphan screen)

| Screen | Serves | Screen | Serves |
|---|---|---|---|
| M01 Boot gate | Sign-in | M27 Request a seat | 3 |
| M02 Welcome & sign-in | Sign-in | M28 Find passengers | 1, 3 |
| M02-D Demo identity page | Sign-in (fictitious accounts) | M29 Request / invite detail | 3, 4 |
| M03 Auth callback | Sign-in | M30 Edit trip | 4, 6 |
| M04 Sign-in refused | Sign-in (members only) | M31 Cancel | 6, 12 |
| M05 Confirm 18+ | First run | M32 Review the driver's changes | 6 |
| M05b Faculty and badge | 9 | M33 Repeating trip | 6 |
| M06 Charter + privacy notice | First run, 11 | M34 Weekly seat | 6 |
| M07 Notifications pre-prompt | 8 | M35 Person card | 9, 10 |
| M08 Driver attestation | Attestation | M36 Trip day | 5, 12 |
| M09 Suspended / banned | 10 | M37 Navigate chooser | 5 |
| M10 Update required / maintenance | Operation (STI can force updates and maintenance) | M39 Absent / driver didn't come | 12 |
| M11 Home | Hub of the core loop: 1, 2, 8 | M40 Arrival & wrap-up | 12 |
| M12 My trips | 6 | M41 Contest | 12 |
| M13 Requests & invites | 3 | M42 Chat | 7 |
| M14 Chats | 7 | M43 Notifications inbox | 8 |
| M15 Profile | 9 | M44 Edit profile | 9 |
| M16 Publish: direction and point | 1, 6 | M58–M61 Privacy centre | 11 |
| M17 Pin picker | 1, 11 | M62, M62b Report; my reports | 10 |
| M18 Publish: time promise and repeat | 6 | M63, M63b Block; blocked members | 10 |
| M19 Publish: seats | 6 | M64 Settings | Entry to 8, 11 and sign-out |
| M20 Publish: review | 6 | M66 Legal document viewer | First run (charter), 11 (privacy notice) |
| M21 Published | 6, 1 (find passengers now) | M66b About / Credits | Licences, OSM attribution, AI-use line (brief: open source, honesty) |
| M22 Find a ride | 2 | M67 Help & contact | Every error offers Help (WCAG 3.2.6) |
| M23 Search results | 2 | M68 Not found / unavailable | 3 (a trip that is gone, never revealing a block) |
| M24 Post a ride request | 1 | | |
| M25 My ride request | 1 | | |
| M26 Trip detail | 3, 4, 5 | | |

Console core pages: C00 shell, C01 sign-in and MFA (sign-in), C02 overview (operation), C03 reports (10), C04 contests (12), C05 users (9, 10), C06 staff and roles (moderator/admin roles), C07 campuses and places (1), C08 calendar (6), C09 rules and C10 app settings (12, operation), C11 audit log (10). None without a feature.

## 3. The core flows (F0; 05 §6 owns the behaviour)

`→` = next screen, `⇢` = the other member's side, `[ ]` = a condition.

| Flow | Path | 05 |
|---|---|---|
| **F-01 Sign-in and first run** | M01 → M02 → identity page (Microsoft; M02-D in the demo) → M03 → M05 → [faculty unknown] M05b → M06 → M07 → M11. Refused: → M04. Suspended: → M09 | §6.1 |
| **F-02 Publish a trip** | M11 "Offer a ride" → [not attested] M08 → M16 → M17 → M18 → M19 → M20 → M21 → M28 "Find passengers now", or "Add the return trip" → M16 prefilled From CST | §6.2 |
| **F-03 Find → request → accept** | M11 "Find a ride" → M22 (→ M17 pickup pin) → M23 → M26 → M27 → M13 Sent "Pending · expires 06:25" ⇢ driver: push → M43 or M13 → M29 → [promise broken] "Accept anyway?" → Accept ⇢ passenger: M26 confirmed, chat opens, other requests withdrawn | §6.4, §6.5 |
| **F-04 Request pin and invite** | M23 (empty: "Post a ride request") → M24 → M25 ⇢ driver: M21 or M26 → M28 → Invite ⇢ passenger: M13 To answer → M29 → Accept | §6.3, §6.5 |
| **F-05 Trip day** | push T−60 → M36 → M37 Navigate · chat quick replies · [pickup + 5 min] M39 "Absent" (driver) / "Driver didn't come" (passenger) → "Arrived" / "I've arrived" → M40 | §6.7, §6.8 |
| **F-06 Edit, cancel, contest** | Driver M26 → M30 → save ⇢ passengers: M32 "Keep my seat" / "Cancel for free". Cancel: M26 → M31 (passenger: the late notice before the confirm under 2 h; driver: the reason under 12 h). Contest: M40 or M43 → M41 (24 h) → console C04 → outcome in M43 | §6.6, §6.8 |
| **F-07 Chat** | Acceptance → M14 → M42 (text + quick replies) → read-only 24 h (a week since S0-126, as built in B35) after the trip | §6.9 |
| **F-08 Report and block** | M35, M42 or M26 → M62 → M62b status ⇢ console C03 → sanction → M09 for the member. Block: M35 or M42 → M63 → shared trips cancelled without penalty → M63b | §6.12 |
| **F-09 Privacy centre and deletion** | M15 → M58 → M59 consents · M60 export → push "export ready" · M61 delete: settle-first checklist → sign in again → deleted → M02 | §6.12, §6.13 |

Tap budget (07 P-2, checked at D5 on the wireframes): from Home, ≤ 3 taps to start each core action (offer a ride, find a ride, open the next trip, open a request, open a chat).
