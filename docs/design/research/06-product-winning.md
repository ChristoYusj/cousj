# 06 — Product, UX and "How to Win" Strategy

**Track:** Product / UX / winning strategy for the USJ carpooling competition (*Concours étudiant – Création d'une application de covoiturage pour la communauté de l'USJ*).
**Source of truth for requirements:** `../00-brief-verbatim.md` (USJ page published 2026-09-23, captured 2026-09-25).
**Research date:** 2026-09-25. **Deadline:** Monday 2027-01-18, 13:00, submitted to M. Ibrahim El Bitar.
**Author context:** one student plus Claude Code, 20+ h/week, Windows PC, no Mac.

## Evidence legend

| Tag | Meaning |
|---|---|
| **[V]** | Verified: I read the source page or document myself. |
| **[V-s]** | Verified through a search-engine summary of the cited page only. I could not open the page (403, JS-only, or too big). Treat it as likely but re-check before quoting it in the pitch. |
| **[I]** | Inferred: my reasoning or design recommendation, not a sourced fact. |
| **[U]** | Unknown: turned into a question for M. El Bitar (see §9, question IDs **Q-xx**). |

Note: part of this session's web-search budget ran out near the end of research (it is shared with parallel research tracks). A few standard figures below, such as Apple's 44 pt touch target, are marked [I] for that reason.

---

## 0. TL;DR: the winning thesis in 12 bullets

1. **Win on trust, institutional fit and maintainability, not on feature count.** The brief's closing sentence is effectively the scoring rubric: USJ wants solutions that are *fiables, ergonomiques, innovantes, facilement maintenables et susceptibles d'être déployées à l'échelle de l'Université* [V brief]. Every slide and every feature should map to one of those five words.
2. **Lebanon already has several failed or dormant carpool apps.** Tulos (2015) became Carpolo (AUB pilot, about 7,000 users by 2019, now "deadpooled"; the AUB-pilot / 7,000-user / deadpooled details are **not** in the cited beirut.com article and rest only on a Tracxn search summary, so treat them as unverified [corrected in verification]). Bala Benzine appeared in 2022. LAU's "Go Green with Friends" won the MENA Google Solution Challenge in 2022 [V/V-s, §1.4]. Interest was never the problem: Tulos surveyed 400 students and 80% said they were interested [V]. **Sustained usage and trust were the problem.** The USJ app has three advantages none of them had:
   - verified identity through Microsoft Entra SSO;
   - a closed, dense network with shared destinations (9 Lebanese campuses);
   - institutional levers: parking, official communications, recognition.
   The design should exploit all three.
3. **Cold start is the #1 product risk.** Waze Carpool closed in 2022 because commute demand collapsed [V]. The Waze/MIT study shows that a tangible perk (HOV lanes) brought new users and eased the cold-start problem [V]. **On a campus, the equivalent of an HOV lane is a reserved carpool parking spot.** Put this in the pitch.
4. **Design for recurring commutes first and one-off trips second.** Faculty and PSG staff have predictable schedules and are the most reliable supply. Karos, Klaxit, Scoop and BlaBlaCar Daily all built commute products around habits, fixed matching deadlines or "lines and stops" [V-s].
5. **Use meeting points, not home addresses.** Curated pickup points (e.g. "Jal el Dib – bridge") give privacy by design (the brief treats addresses as sensitive), simpler matching and fewer disputes. This follows the BlaBlaCar Daily "lines and stops" model [V-s].
6. **Cost-sharing: show a suggested fuel contribution, capped at the real fuel share, settled off-app (cash) or waived. No in-app payments.** Lebanese Traffic Law 243/2012 defines a "public transport vehicle" as one carrying passengers "for hire or against a tariff", and reserves driving "for a fee" to public-category licences [V]. A strictly non-profit contribution is the defensible line, but it is a legal gray area in Lebanon [I]. Make it an admin-controlled switch and ask El Bitar (Q-12..Q-14).
7. **Safety is a real need in Lebanon, not decoration.** In a 2022 UN Women/KAFA survey of 540 women in Tripoli, 68% had experienced or witnessed sexual harassment in taxis, and 46% said fear of harassment had stopped them going somewhere [V]. Cheap, high-impact features: share trip with a contact, an emergency screen (112 / 140), report and block, and double-blind ratings. A women-only option goes behind a feature flag, pending USJ's view.
8. **Store compliance is part of the MVP.**
   - Apple 1.2: user-generated content requires filtering, reporting, blocking and published contact information [V].
   - Apple 5.1.1(v) and Google Play: in-app account deletion is required [V/V-s].
   - Apple 4.8 exempts education apps that sign in with an existing institutional account, so no "Sign in with Apple" is needed [V].
9. **Build the STI admin console.** It is the most underrated jury feature: reports queue, suspensions, campus and pickup-point management, fuel price and exchange rate settings, feature flags, KPI and CO₂ dashboards. It turns "déployable à l'échelle" into something the jury can see: **zero-code operations for STI**.
10. **Trilingual FR/EN/AR with RTL is a real differentiator.** It is also a fairness argument, because PSG staff may prefer Arabic. Switching the app to العربية live during the demo is a strong moment. The engineering cost is known: in React Native an RTL switch needs an app reload [V].
11. **Demo: two phones (Android passenger + iPhone driver) plus the admin console on a laptop, fictitious seeded data, a 5-minute scripted flow, a recorded backup video and a one-command demo reset.** One flow done perfectly beats five features done partially. That is the most consistent lesson from hackathon judges [V].
12. **Name.** Avoid names already used in the region: Wasselni, YallaGo, Mishwar, Rafeeq, SAWA, Darbak/Darb, Liane, Carpolo [V-s]. My front-runners:
    - **"Banian – Covoiturage USJ"**: the banyan tree is the USJ logo symbol [V]. Needs brand permission (Q-30).
    - **"Darbna" (دربنا, "our way")**: no conflicting app found [V-s].
    Keep the display name in configuration so USJ can rename the app at adoption.

---

## 0.1 What the jury will score, extracted from the brief

| Brief signal (verbatim FR) | What it really asks for | How we prove it (artifact) |
|---|---|---|
| *prototype fonctionnel et démontrable (MVP), architecture pensant déjà au passage à l'échelle* | Working end-to-end MVP plus a credible scale path | Live demo, architecture slide, load assumptions, multi-campus data model |
| 6 mandatory functions (institutional auth, publish/modify/cancel, search, requests, driver–passenger communication, notifications) | Complete core loop | Demo covers all 6. Feature checklist slide ticks them against the brief |
| Optional ideas: profiles/verification, ratings, reporting/moderation, data protection, CO₂ estimate, recurring trips, multi-campus | They will notice which ones you did | Build most of them (§3): these are "free points" USJ itself suggested |
| *au minimum Android et iOS* | Real iOS build, not only Android | Demo on a real iPhone. Mention the cloud build path (no Mac) |
| *technologies gratuites et/ou open source; dépendances payantes évitées ou justifiées* | Cost-of-ownership for USJ | Dependency and licence table, "USD 0/month at pilot scale" slide (stack track) |
| *code source complet fourni* + handover of 4–6 weeks | STI will maintain it | Docs, ADRs, tests, CI, one-command setup, handover plan |
| Security list (SSO, RBAC, TLS, minimisation, sensitive data protection, no raw phone numbers, geolocation consent, fictitious data, OWASP Top 10, security documentation) + *validation de sécurité par l'USJ* | STI will audit it | Security slide mapping each bullet to a control, plus the `SECURITY.md` document |
| Deliverables: code, technical documentation, installation/deployment guide, user guide, presentation + demo | Five tangible outputs | Treat each as a first-class deliverable with its own acceptance checklist |
| *fiables, ergonomiques, innovantes, facilement maintenables, déployables à l'échelle* | The real rubric | Close the pitch with a slide mapping those 5 words to evidence |

**Unknowns that change strategy:** jury composition, criteria weights, presentation format and length, whether a live demo is expected, and how many teams are competing → Q-01..Q-06.

---

## 1. Carpool product lessons

### 1.1 Case table

| Product | What it was | What worked / why it failed | Lesson for a closed USJ community | Evidence |
|---|---|---|---|---|
| **BlaBlaCar** (FR, long-distance, 90M+ members claimed) | Peer-to-peer intercity cost-sharing | Built trust with the **D.R.E.A.M.S.** framework: *Declared* identity, *Rated*, *Engaged* (pre-payment), *Activity* (response rate, last seen), *Moderated*, *Social*. Its "Entering the Trust Age" research found members with **full profiles** trusted almost like friends (88% high trust vs 92% for friends, vs 58% for colleagues). **[corrected in verification]** The cited PDF (`betrustman_report.pdf`) is actually the **2012 BlaBlaCar × Chronos "Trusted Online Communities"** survey (631 respondents, trust on a 0–5 scale). It supports the qualitative claim ("members with a complete online profile are trusted more than a neighbour, and almost as much as a friend") but does **not** contain the 88/92/58 figures. `blog.blablacar.com/trust` now redirects to `newsroom.blablacar.com/our-impact`. Do not quote 88/92/58 in the pitch unless the 2016 report itself is found | Full profiles (photo, role, ratings, activity) matter more than clever algorithms. Show "responds within X h" and reliability, not only stars | [V-s] https://blog.blablacar.com/trust ; [V, qualitative only] https://blog.blablacar.com/wp-content/uploads/2016/05/betrustman_report.pdf |
| BlaBlaCar **Ladies Only / Women Only** | Rides restricted to women drivers and passengers | Rarely used: **99.4% of rides are open to all**. Mostly used by first-time women members. A 2024 update made it easier to publish | A women-only option lowers the first-ride barrier. It is cheap, but it needs a gender attribute (sensitive data) → optional and behind a flag | [V-s] https://support.blablacar.com/hc/en-gb/articles/360015527240-What-is-Ladies-Only- ; https://mezha.media/en/2024/05/21/blablacar-service-has-announced-an-update-to-the-for-women-only-feature/ |
| BlaBlaCar booking modes | *Instant Booking* vs manual approval. Drivers have **6 h** to answer a request before it expires | Expiry rules prevent requests from hanging forever | Requests must **auto-expire** (e.g. at departure −60 min or after N hours) and notify the passenger | [V-s] https://support.blablacar.com/hc/en-gb/articles/5271754936093-Driver-response-time |
| **BlaBlaCar Daily / BlaBlaLines** (commute) | Short-distance commuting | Drivers declare a *regular* trip once. The app creates "**lines**" and assigns **stops** like a bus stop | **Pickup points instead of door-to-door**: simpler matching, privacy, punctuality | [V-s] https://techcrunch.com/2017/05/02/blablacar-unveils-blablalines-a-new-app-for-daily-commutes |
| BlaBlaCar matching (engineering blog) | Matching engine | Pre-filter with **PostGIS** (distance from passenger points to the driver's route line), keep candidates with an acceptable detour, then compute the real detour with a routing service | Our "smart matching" can use the same two-stage pattern at campus scale (§3, F5) | [V-s] https://medium.com/blablacar/improving-the-matching-performance-for-carpooling-4383a37a9c18 |
| **Waze Carpool** (2016–2022) | Commute carpool, cost-sharing | Closed Sept 2022: after COVID, errands and travel overtook commutes and hybrid work made coordination inconvenient. Price capped at the **IRS mileage rate** (USD 0.54/mile at the time; confirmed by VentureBeat, 10 Oct 2018) to stay "not for profit" (no commercial insurance or tax), and **max 2 rides/day** per person (**unverified [corrected in verification]**: neither VentureBeat, Ridester nor Wikipedia mentions a daily cap; keep "2/day" as our own design rule, not as a cited precedent). Matching used route proximity, ratings, mutual friends, and filters (gender, co-worker, classmate) | (a) A carpool app lives or dies with **in-person attendance patterns**: USJ is fine here, but exam weeks and holidays will dip. (b) **Cap contributions to real costs and cap frequency** to stay clearly non-commercial. (c) "Same organisation" filters are a real trust signal | [V] https://techcrunch.com/2022/08/26/googles-waze-shutting-down-its-carpool-service/ ; [V-s] https://www.ridester.com/waze-carpool/ ; https://venturebeat.com/business/waze-launches-its-carpool-service-across-the-u-s |
| **Waze × MIT/McGill HOV study** (Transportation Research Part A, 2022) | Natural experiment: 3 HOV lanes in Israel, 2019 | HOV lanes **brought new users and eased the cold-start problem**. Carpool offers rose "manifold". Adoption rose on 2 of 3 lanes. **Round-trip and 2-person rules worked better than one-way and 3-person rules** | **Tangible perks beat messaging.** For USJ, that means reserved carpool parking spots (2+ occupants), valid for the whole round trip | [V] https://maxccohen.github.io/Impact-HOV-Carpooling.pdf (doi:10.1016/j.tra.2022.08.021) |
| **Scoop** (US enterprise commute) | Employer-sponsored carpool SaaS | **Fixed matching deadlines**: morning trips booked by 21:00 the night before, afternoon trips by 14:00, match result about 15 min later. **Guaranteed ride home** (Lyft backup) if unmatched. Revenue collapsed in weeks during COVID, then the company pivoted | Batch matching at a known time makes reliability predictable. A "backup plan" message reduces the fear of being stranded. For us: a clear "if the driver cancels" flow and alternatives, not a paid backup | [V-s] https://support.scoopcommute.com/hc/en-us/articles/207092107-How-do-I-schedule-a-carpool ; https://www.inc.com/ali-donaldson/this-startup-laid-off-85-of-its-team-and-pivoted-hard-to-survive.html ; https://www.bart.gov/news/articles/2018/news20180529 |
| **Karos** (FR, commute) | Home–work carpool, employer-paid | Learns users' real habits and **predicts mobility needs 6 days ahead (J+6)**. Uses an employer-provided file to verify eligibility. About 200 employers since 2014 | Proactive suggestions ("your usual Monday 7:45 trip: 2 passengers are looking") beat passive search | [V-s] https://www.karos.fr/entreprises ; https://www.karos.fr/a-propos |
| **Klaxit** (FR, commute) → acquired by BlaBlaCar in 2023 | Commute carpool | Passengers **free**, drivers **compensated €2–4 per passenger**, **subsidised by local authorities** under the 2019 LOM law. More than 50 local authorities and 350 companies | Money incentives work when a **third party pays**. At USJ the third party could pay in *non-cash* perks (parking). Do not copy the payment model: no legal framework in Lebanon | [V-s] https://www.francemobilites.fr/solutions/klaxit-la-solution-covoiturage-domicile-travail ; https://newsroom.blablacar.com/news/blablacar-acquires-klaxit-to-strengthen-its-short-distance-carpooling-offer |
| **Zimride** (2007–2020) → Lyft | Closed-network carpool for universities and companies, Facebook-verified identity | Launched at Cornell and **reached 20% of the student body in 6 months**. 125+ campuses, universities paid about USD 10k/year (SaaS). Founders pivoted to Lyft (2012), sold Zimride to Enterprise (2013), which turned it into an internal corporate tool. Suspended 2020-12-31 | Closed institutional networks are where carpooling **starts fast**, because identity is pre-verified and destinations are shared. The durable business was **B2B to institutions**, which matches USJ owning the app | [V] https://en.wikipedia.org/wiki/Zimride ; [V-s] https://techcrunch.com/2013/07/12/lyft-zimride-enterprise/ |
| **RideAmigos / CommuteHub** (US universities and employers) | Commute-management platform | Ride matching, carpool/vanpool, **admin analytics dashboards, CSV/geoJSON export, surveys, gamification and rewards, streaks, trip verification, guaranteed ride home, HR/SSO integrations**. Princeton adopted it in 2025 | The *admin side* (dashboards, exports, programme management) is what institutions buy. Our STI console is the student-scale version of this | [V] https://commutehub.com/ ; [V-s] https://rideamigos.com/university-rideshare-programs ; https://inside.princeton.edu/community-news/2025/princeton-launches-commute-hub |
| Campus apps (**Hitch** student programme, **RideAlong**, **CampusPool**, **Cavi**) | Student-only rideshare | All gate on **verified school email**. Positioning: "split the real cost, no surge" | Institutional identity is the baseline, and SSO is stronger than email codes | [V-s] https://help.hitch.com/en/articles/5683918-student-program ; https://ridealongapp.com/ ; https://github.com/taniy8/campuspool |

### 1.2 Lebanese precedents (read these before pitching "first carpool app in Lebanon")

| Project | Facts | Takeaway |
|---|---|---|
| **Tulos** (2015) | BAU senior project by M. Nabaa, L. Nabaa, R. Khairallah, B. Jilani. Won the **USD 20k AUB Abillama Eco-Entrepreneurship Award**. iOS, **live GPS, identity validation, panic button, driver-gender filter** ("cultural preferences"), **points bought at USD 1 per 10**. **Surveyed 400 students: 80% interested**. Planned an AUB launch [V] https://www.wamda.com/2015/09/ride-sharing-app-wins-20k-in-aub-contest | Same safety and gender features we are considering. The points economy added friction |
| **Carpolo** (2015 →) | Same founders. **Piloted at AUB**, gamified points redeemable with sponsors (Touch, Zaatar w Zeit, Medco), CO₂ tracking, **about 7,000 users by 2019**, CSR deal with Byblos Bank, about USD 30k raised. Tracxn lists it as **deadpooled** [V] https://www.beirut.com/en/55890/have-you-heard-of-this-carpooling-app-in-lebanon/ ; [V-s] https://tracxn.com/d/companies/carpolo/__pebA2BOHRPdXd-ghC6E3DKEIUFrMpdRWtJ62vUWJzko. **[corrected in verification]** The beirut.com article (17 Jul 2018) only confirms the founders, rewards "from companies like Touch", CO₂ tracking and ratings. The AUB pilot, 7,000 users, Byblos Bank, USD 30k and "deadpooled" are **not** in it: downgrade those to [V-s] (Tracxn summary) until a primary source is found | **"The Carpolo trap": high stated interest, low sustained liquidity, no institutional owner.** USJ owning, promoting and incentivising the app is exactly what Carpolo lacked |
| **Bala Benzine** (Sept 2022) | Lebanese expats (FR/PT), built during the fuel crisis, **commission-free, split fuel costs directly** [V] https://www.the961.com/lebanese-expats-launched-a-new-carpooling-app-lebanon/ | The fuel-cost-sharing norm is culturally accepted. Nationwide, open-network apps struggle with trust |
| **"Go Green with Friends"** (LAU, 2022) | Won **1st place, Google Solution Challenge 2022 MENA** (G. El Khoury, N. Mikhael, K. Aoun, supervised by Dr W. Fawaz) [V] https://news.lau.edu.lb/2022/students-innovation-tops-google-solution-challenge.php | Student carpool projects *do* win competitions here. To stand out we need **deployability and STI-readiness**, not just the idea |
| "Service" app (hellotree) | App mimicking the Lebanese *servees* (shared taxi) [V-s] https://play.google.com/store/apps/details?id=com.hellotree.serviceridersapp | Users already know "shared ride along a corridor". Reuse that mental model, but never look like a taxi service (§2) |

### 1.3 Open-source reference implementations (study, do not copy)

| Project | Licence | Stack | Use |
|---|---|---|---|
| **Liane** (Oxymore.tech, FR rural commute) | **AGPL-3.0** | Node back end + **React Native/Expo** mobile + web [V] https://github.com/oxymore-tech/liane | Closest analogue to our likely stack. Good for UX patterns (meeting points, groups). **Do not paste code**: AGPL obligations would pass to USJ, which wants to *utiliser, adapter et faire évoluer* the app |
| **Mobicoop Platform** (FR cooperative) | **AGPL-3.0** (dual-licensed) [V-s] https://gitlab.com/mobicoop/mobicoop-platform-public | Symfony/PHP ecosystem | Reference for carpool domain concepts (solidarity transport, communities) |
| **Carpoolear** (Argentina) | **LGPL-3.0** per the GitHub licence file (the README says "GPL 3.0"); copyleft either way [V] https://api.github.com/repos/STS-Rosario/carpoolear [corrected in verification] | Vue/Cordova-Capacitor front end (this repo) + Laravel back end | Reference for trip, request and rating data models |

**Rule [I]:** read them for ideas and data-model sanity checks only. The USJ codebase should use a permissive licence or a USJ-assigned licence (see the stack/licensing track and Q-33), with a dependency licence report in the documentation.

### 1.4 Lessons distilled for a closed USJ community

**L1. Liquidity and cold start (the #1 risk)**
- Density beats breadth: launch **one campus, one corridor set, one time band** (morning arrivals) before going university-wide [I, consistent with the Zimride→Cornell pattern].
- Seed **supply from faculty and PSG staff**, whose schedules are fixed and whose cars are daily [I].
- Show **two-sided demand**. Passengers can post "I'm looking for a ride" requests that drivers can see ("5 people look for Jounieh → CST, Mon 8:00"). A passive "no results" screen kills retention [I].
- **Saved-search alerts** ("notify me when a trip appears that matches"). This turns every failed search into future liquidity [I].
- **Perks with real value** (reserved parking) work better than messaging, as the HOV study showed [V].
- Measure **time-to-first-match** and **fill rate**, not downloads (§5.5).

**L2. Trust through verified institutional identity**
- Entra SSO proves the person is a USJ member.
- Show **role badges** (Étudiant·e / Enseignant·e / Personnel), campus and faculty (if the user opts in), reliability, ratings count and account age. This is BlaBlaCar's DREAMS adapted: Declared = SSO identity; Rated; Activity = response rate; Moderated = STI console; Social = shared campus/faculty [I].

**L3. Recurring commutes are different from one-off trips**
- Recurring is the core use case: driver schedules repeat weekly.
- One-off trips cover exams, events, and weekend trips home to Zahlé/Saïda/Tripoli (the Zimride original use case).
- Both need the same data model. Recurrences generate **occurrences**, and passengers book an occurrence or subscribe to the series [I].

**L4. Matching by corridor and time window**
- Match on (a) the passenger's pickup point lying on or near the driver's corridor, and (b) time-window overlap (e.g. arrive at campus between 7:45 and 8:15).
- The detour tolerance is set by the driver (e.g. max +5 min) [I, pattern from BlaBlaCar's PostGIS approach, V-s].

**L5. Cancellation and no-shows (without money)**
- BlaBlaCar enforces commitment with pre-payment and fees. We cannot and should not.
- We use **reputation and soft rules instead**: public reliability score, late-cancel counter (< 2 h before departure), no-show reports that need confirmation, temporary booking limits after repeated no-shows (admin-tunable), and automatic notification and alternatives when a driver cancels [I].

**L6. Cost-sharing norms**
- Fuel-cost splitting is normal in Lebanon (Bala Benzine) and in every successful carpool (BlaBlaCar, Waze cap).
- The app should **suggest a fair amount, cap it at the real fuel share, allow "free", and never process money** (§2).

**L7. The institution is the business model**
- Zimride's durable revenue and RideAmigos' product are both sold to institutions.
- Here USJ is the owner, so the *admin console, analytics and operational configurability* are product features, not afterthoughts [I].

---

## 2. Cost-sharing: what the app should support

### 2.1 Legal and sensitivity context in Lebanon

**Lebanese Traffic Law No. 243 of 22/10/2012** (Official Gazette no. 45, 25/10/2012). I read the Arabic text [V] https://alliedlegals.com/assets/files/media/law-drive-new.pdf:
- **Art. 2(62)** defines *مركبة النقل العام* (public transport vehicle) as any private or public motor vehicle **intended to carry passengers "بالاجرة أو لقاء تعرفة"** (for hire or against a tariff).
- **Art. 203**: a *private-car* driving licence lets the holder drive a private tourist car **on condition that he is not hired by others for the task of driving**. Driving a private or public car **"لقاء أجر" (for a fee)** requires a *public-category* licence.
- I did **not** find an explicit carve-out for non-profit cost-sharing, unlike France. **So cost-sharing between colleagues is a gray area. It is safe only if it is clearly not "hire", not a "tariff", and not a driver income** [I].

**Red plates.**
- Licensed taxis and buses must be licensed by the Ministry of Public Works and Transport and carry **red plates**. Unlicensed white-plate taxis exist because red plates are expensive [V] (UN Women study, below).
- Red-plate numbers have been frozen since 1994 (≈32,825 licensed taxis) [V-s] https://www.executive-magazine.com/special-report/lebanons-informal-public-transport-system

**Taxi-syndicate sensitivity.**
- The General Syndicate of Lebanese Taxi Drivers sued Uber twice. Both cases were dismissed: one on jurisdiction, one because Uber is an *electronic intermediary*, not a transport company.
- Uber adapted by allowing **only licensed taxis** on its platform [V] https://daraj.media/en/all-is-not-well-with-uber-lebanon/ ; [V-s] https://today.lorientlejour.com/article/1350505/taxi-woes-licensed-and-unlicensed-drivers-compete-for-rides-amid-economic-crisis.html. **[corrected in verification]** The Daraj article (11 Nov 2022) confirms the two dismissed complaints (one on jurisdiction, one because Uber is an "electronic intermediary"). It does **not** say Uber allows only licensed taxis; the syndicate head claims the opposite (non-Lebanese drivers, forged plates). L'Orient returned 403. Treat "only licensed taxis" as **unverified**.
- **Also relevant (added in verification):** Law 243/2012 **Art. 123** requires owners and drivers of public vehicles and public passenger-transport companies to hold a **prior licence from the Ministry of Public Works and Transport** before practising public passenger transport. This is another reason the app must never look like paid transport [V, same PDF].
- **Lesson [I]:** anything that looks like "white-plate drivers earning money through an app" invites syndicate hostility and reputational risk for USJ.

**Comparative models.**
- **France:** *Code des transports* **Art. L3132-1** defines covoiturage as shared use of a vehicle "à titre non onéreux, excepté le partage des frais", on a trip the driver makes for their own account. Intermediation may be commercial [V] https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000039784386. The Cour de cassation (commercial chamber) accepted carpooling as lawful in 2013 when payments correspond to cost-sharing [V-s] https://actu.dalloz-etudiant.fr/a-la-une/article/covoiturage-et-concurrence-deloyale/h/89bbde5990da8ea87f6a22775f7ab73a.html
- **US / Waze:** price capped at the IRS mileage rate, 2 rides/day [V-s].
- **Our design borrows the French definition as an internal policy:** (1) the driver was making the trip anyway, (2) the contribution is at most the passenger's share of real costs, (3) no profit, (4) the app never touches money.

### 2.2 Options

| Option | Description | Pros | Cons / risk | Verdict |
|---|---|---|---|---|
| **A. Free only** | No money is ever mentioned | Zero legal ambiguity, simplest | Drivers bear all fuel costs. The brief itself stresses fuel costs weighing on budgets [V brief] | Available as the driver's choice ("Gratuit") |
| **B. Suggested contribution, settled off-app** | App computes a *participation aux frais* from distance × consumption × fuel price ÷ occupants, shown in **USD and LBP**, capped, rounded **down**. Payment in cash or not at all, outside the app | Fair, transparent, culturally normal, no fintech, no fees, no payment data (minimisation) | Gray area (§2.1). Needs careful wording (never "prix", "tarif", "course") | **Recommended default**, behind an admin feature flag |
| C. In-app payment (card / wallet / OMT / Whish etc.) | Money flows through the app | Enforces commitment, no cash | Payment licensing and fees (breaks the "free / justified" constraint), PCI/security burden, strongly resembles a paid transport service, Lebanese banking constraints | **Reject for MVP.** Mention as "out of scope by design" |
| D. Points / credits (Tulos/Carpolo) | Passengers buy or spend points, drivers earn | Gamified | Recreates a currency, friction, it failed to stick in Lebanon [V] | Reject |

### 2.3 Recommended safe default (spec) [I]

1. **Per-trip setting chosen by the driver:** `Gratuit` / `Participation suggérée` (default). No free-text price field. The driver cannot set an amount above the computed cap.
2. **Formula (all parameters admin-configurable in the STI console):**
   - `fuel_cost_trip = distance_km × consumption_L_per_100km / 100 × fuel_price_LBP_per_L`
   - `suggested_per_passenger = floor_to_step( fuel_cost_trip / (passengers + 1) )`. The driver pays their own share, so the driver never profits.
   - Display in LBP and in USD using the **admin-set rate**.
   - Defaults: consumption 8 L/100 km [I, typical compact petrol car; the driver can declare the vehicle's own figure within bounds]. Fuel price from the admin setting (weekly official price). Rounding step 5,000 LBP / USD 0.05, always **rounded down**.
3. **Worked example (fictitious 15 km trip; prices as of 21–22 Sep 2026):**
   - 95-octane petrol was **141,700 LBP/L**, i.e. **2,834,000 LBP per 20 L** [V] https://www.globalpetrolprices.com/Lebanon/ ; https://dailybeirut.com/en/lebanon-news/lebanese-government-raises-prices-of-gasoline-fuel-oil-and-gas/. Daily Beirut labels 2,834,000 as "per litre", but it is clearly the 20 L price.
   - Fuel: 15 km × 8/100 = 1.2 L → 170,040 LBP.
   - With 2 passengers + driver: 56,680 LBP each → **shown as 55,000 LBP ≈ USD 0.61** at 89,500 LBP/USD [V-s] https://en.wikipedia.org/wiki/Lebanese_pound. GlobalPetrolPrices implies about 98,500 LBP/USD, hence **the rate must be an admin setting**, not hard-coded.
   - **[corrected in verification]** Under this spec's own rounding rule (USD step 0.05, always rounded down) the USD display is **USD 0.60**, not 0.61 (55,000 ÷ 89,500 = 0.6145). The wireframes already show 0.60 $. Wikipedia confirms 89,500 LBP/USD as the BDL rate since 19 Dec 2023 (secondary source; bdl.gov.lb returned 403). GlobalPetrolPrices' own pair (141,700 LBP = USD 1.439) implies ≈ 98,470 LBP/USD.
   - The small amount is itself a pitch argument: *this is solidarity, not a taxi*.
4. **Wording (FR/EN/AR):**
   - Use "Participation suggérée aux frais de carburant" / "Suggested fuel contribution" / "مساهمة مقترحة في كلفة البنزين".
   - Never use "prix", "tarif", "course", "fare", "أجرة".
   - Footnote: "Le covoiturage USJ est sans but lucratif. Le conducteur effectue ce trajet pour son propre compte."
5. **Anti-commercial guard-rails:**
   - Max **2 driven trips per day** per driver in *Participation* mode (Waze precedent) [V-s]. **[corrected in verification]** The Waze "2 rides/day" cap could not be confirmed in any source checked, so present it as **our own anti-commercial rule [I]**, not as a Waze precedent.
   - Trips must be published **≥ 30 min in advance** (no on-demand hailing).
   - No "go anywhere" requests: passengers join the driver's route.
   - Admin can switch the whole contribution feature **off** in one click if USJ or legal counsel prefers.
6. **Charter acceptance** at onboarding includes the non-profit rule. Reported violations ("driver asked for more") go to moderation.

**Questions for El Bitar:** Q-12 (may the app display a suggested contribution at all?), Q-13 (should USJ legal counsel review?), Q-14 (currency and rate to display).

---

## 3. Feature strategy for winning

### 3.1 Time budget reality [I]

- About 16 weeks × 20+ h ≈ **320–360 h**, minus the student's own exams, the holiday period and buffer [U: USJ exam calendar, Q-35]. Plan for **about 300 productive hours**.
- Suggested allocation:

| Bucket | Hours | Notes |
|---|---:|---|
| Discovery, questions to El Bitar, UX design, design system setup | 30 | Weeks 1–2 |
| **MUST core loop** (the 6 brief functions + security baseline) | 130 | The non-negotiable part |
| **Tier-1 differentiators** (below) | 60 | Only the high impact-per-hour items |
| Quality: tests, CI, RLS/security tests, a11y and RTL QA, store readiness | 45 | Spread over the project, not left to the end |
| Deliverable documentation (technical doc, install/deploy guide, user guide, security doc) | 20 | Write as you build. Final polish in the last 2 weeks |
| Pitch, demo script, backup video, rehearsal | 15 | Final 2 weeks |
| **Total** | **300** | Tier-2 only if ahead of schedule at the week-10 checkpoint |

### 3.2 MUST features (from the brief), as product requirements

| # | Brief requirement | Product definition (MVP) | Notes |
|---|---|---|---|
| M1 | *authentification via compte institutionnel* / SSO | "Se connecter avec mon compte USJ" → Microsoft Entra ID. USJ runs Microsoft 365: MX → `usj-edu-lb.mail.protection.outlook.com`, a public Entra tenant exists, and `net.usj.edu.lb` (student domain) is a **Managed** Entra domain branded "University of Saint Joseph" [V] https://dns.google/resolve?name=usj.edu.lb&type=MX ; https://login.microsoftonline.com/usj.edu.lb/.well-known/openid-configuration ; https://www.usj.edu.lb/etudiants/wifi.php | Need an app registration, test accounts and role attributes from STI → Q-07..Q-11 |
| M2 | *publication, modification, annulation de trajets* | One-off and recurring trips. Edit time/seats/pickup points. Cancel one occurrence or the whole series. Passengers are notified of every material change | Material change (time > 10 min, pickup point) → passenger must re-confirm [I] |
| M3 | *recherche et consultation* | Campus-first search (destination campus + day + arrival window), origin = pickup point or zone. Results sorted by fit (time, detour, reliability) | §4.3 |
| M4 | *gestion des demandes de participation* | Request (with optional message) → accept / decline / expire. Driver-level "auto-accept for trusted members" (Tier 2). Seat counting | State machine §4.4 |
| M5 | *communication conducteurs/passagers* | In-app 1:1 chat per booking (plus a trip group thread when there are several passengers). **No phone numbers exposed** [V brief]. Quick replies. Report/block from the chat | Chat opens only once a request exists (limits spam) |
| M6 | *notifications* | Push + in-app inbox. Catalogue in §4.5 | Expo push is free, no per-message fee; FCM/APNs free [V-s] https://docs.expo.dev/push-notifications/sending-notifications/ |
| S1 | Access for the USJ community only + RBAC | Roles: `member` (subtypes student / faculty / staff), `campus_moderator`, `sti_admin` | Everything else is denied by default |
| S2 | Data minimisation, sensitive data protection | No home addresses stored (pickup points only). Optional photo. Plate shown only to confirmed co-riders. Message history protected, with a retention policy | Mentions Law 81/2018 principles [V-s] https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf |
| S3 | Geolocation only with explicit consent | Location permission asked **only** when the user taps "use my position". Default flow works with lists and maps without GPS | Satisfies the brief with zero background location |
| S4 | Fictitious data for dev, tests and demos | Seed script with fictional personas and campuses | Also needed for store review demo accounts |
| C1 | Store-mandated items | **Report + block + content filtering + support contact** (Apple 1.2) [V]; **in-app account deletion** (Apple 5.1.1(v)) [V] plus a **web deletion link** (Google Play) [V-s] https://support.google.com/googleplay/android-developer/answer/13327111 | Treat them as MUST: without them the app cannot be published |

### 3.3 Optional features: impact vs effort vs risk

Scales:
- **Jury impact** 1–5 (how strongly it hits *fiable / ergonomique / innovant / maintenable / déployable*, or a brief-suggested extra).
- **Effort** S ≤ 8 h, M 8–25 h, L 25–60 h, XL > 60 h.
- **Risk** L / M / H (technical, store, legal, privacy).

| ID | Feature | Jury impact | Effort | Risk | Verdict | Rationale / scope cut |
|---|---|:-:|:-:|:-:|---|---|
| F1 | **Recurring trips** (weekly pattern, exceptions, book one or all) | 5 | M–L | M | **Tier 1** | Explicitly suggested by USJ. Core of commuting. Materialise occurrences for the next N weeks |
| F2 | Weekly schedule entry ("Mes trajets habituels" grid) | 4 | S–M | L | **Tier 1** | Powers suggestions (Karos-style) and the commute census. Manual entry, no integration |
| F2b | *Import* from the class timetable (ICS/Moodle/portal) | 3 | L | H | Roadmap slide | Depends on STI data access and privacy review [U Q-19]. Pitch it as phase 2 |
| F3 | **Multi-campus hubs** (9 Lebanese campuses as entities, gates, parking, pickup points) | 5 | S–M | L | **Tier 1** | Explicitly suggested. It is data plus admin screens. Campuses [V] https://www.usj.edu.lb/universite/campus.php |
| F4 | Inter-campus rides (CST ↔ Rue de Damas, Beirut ↔ Zahlé/Saïda/Tripoli) | 4 | S | L | **Tier 1** (falls out of F3) | Staff meetings, shared courses, weekend trips home |
| F5a | **Matching by pickup points + time window** | 4 | M | L | **Tier 1** | Deterministic, explainable, privacy-friendly |
| F5b | Route-corridor matching + **detour estimate** (PostGIS + free routing) | 4 | L | M | Tier 2 | Great "innovant" point. Depends on a free routing service or OSRM (stack track) |
| F6 | **Share trip with a contact** (OS share sheet: driver first name, car model/colour, masked plate, pickup, ETA) | 4 | S | L | **Tier 1** | High safety value, no live tracking, no location storage |
| F7 | **Emergency screen** (tap to call 112 police / 140 Red Cross; optional one-shot location share with consent; alerts moderation) | 4 | S | M | **Tier 1** | Numbers [V-s] https://www.nna-leb.gov.lb/en/know-lebanon/223406/emergency-numbers. **[corrected in verification]** The NNA page returned no numbers when fetched. **112** is confirmed on the ISF site https://www.isf.gov.lb/en. **140** (Red Cross), **175** (fire) and **125** (civil defence) come from Wikipedia's list only (secondary). Add 175 and 125 to the screen, and make the numbers admin-configurable. Wording must not promise 24/7 monitoring (liability) |
| F8 | **Women-only trips** (published by a woman driver, visible to women who opted in) | 3 | S–M | **M–H** | Tier 2 behind a flag | Evidence of need [V UN Women]; low usage but eases first rides [V-s BlaBlaCar]. Requires a self-declared gender field (sensitive, optional). **Ask USJ first (Q-16)** |
| F9 | **Ratings with double-blind reveal** (hidden until both rate or 7 days; aggregate shown after ≥ 3 ratings; private comment to moderation) | 4 | M | L | **Tier 1** | Airbnb's simultaneous reveal reduced retaliation and increased review rates by about 7% [V-s] https://conference.nber.org/confer/2015/SI2015/PRIT/Fradkin_Grewal_Holtz_Pearson.pdf. **[corrected in verification]** The paper (July 2015 draft, marked "Preliminary – Do not cite without permission") reports **+7 percentage points** in **host** review rates, a smaller rise for guests, and a 1.6 pp drop in guests' five-star share. It calls the aggregate effect of strategic reviewing "relatively small". Airbnb then rolled simultaneous reveal out to all users. Say "Airbnb adopted simultaneous reveal after a field experiment raised review rates", and cite the published version, not the draft |
| F10 | **Report + block + STI moderation console** (queue, evidence, warn/suspend/ban, audit log) | 5 | L | L | **Tier 1** | Store-mandated anyway. It is the "STI will operate this" proof |
| F11 | **CO₂ and fuel-money dashboard** (user + campus + university) | 5 | M | L | **Tier 1** | Explicitly suggested. Feeds USJ sustainability communications. Transparent methodology (§3.5) |
| F12 | **STI admin analytics** (KPIs §5.5, per campus, CSV export) | 5 | M | L | **Tier 1** (inside F10 console) | "Déployable à l'échelle" made visible |
| F13 | **Saved-search alerts + "I'm looking for a ride" board** | 5 | S–M | L | **Tier 1** | The biggest cold-start lever for its cost |
| F14 | **Reliability score** (late cancels, no-shows, response rate) + soft limits | 4 | S | L | **Tier 1** | Replaces monetary commitment |
| F15 | **Trilingual FR/EN/AR + RTL** | 5 | M–L | M | **Tier 1** (FR+EN from day 1, AR by week 8) | USJ is francophone and Lebanese. PSG inclusivity. RTL needs a reload in RN [V] https://reactnative.dev/docs/i18nmanager ; https://docs.expo.dev/guides/localization/ |
| F16 | **Accessibility WCAG 2.2 AA** (targets, labels, contrast, dynamic type) | 4 | M (spread) | L | **Tier 1** | "Ergonomique" + institutional conformity. New 2.2 criteria [V] https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ |
| F17 | Dark mode | 2 | S (with tokens) | L | Tier 1 (cheap) | Free with Material 3 theming if tokens exist from day 1 |
| F18 | Offline tolerance (cached "trip day card", queued messages, graceful errors) | 3 | M | M | Tier 2 (read-only cache in Tier 1) | Lebanese connectivity. Cached upcoming trips is cheap |
| F19 | Event rides (exams, graduation, open days, conferences): admin creates an event, trips are tagged | 3 | S | L | Tier 2 | Nice pitch story. Cheap once campuses exist |
| F20 | Badges / gamification (milestones, campus leaderboards) | 2 | M | M | Tier 3 (roadmap) or tiny milestones | Carpolo relied on points and still died. Risk of fake trips to farm badges |
| F21 | **QR boarding check-in** (passenger scans the driver's rotating QR to confirm the trip) | 4 | S–M | L | Tier 2 | Privacy-preserving trip verification (no GPS) that feeds CO₂ stats and **parking-perk eligibility**. Anti-fraud |
| F22 | Driver licence / insurance verification workflow | 3 | M | M–H | Tier 3 / ask | Storing ID documents is sensitive. Who verifies? [U Q-17] |
| F23 | Add to calendar (.ics per trip) | 2 | S | L | Tier 2 | Cheap convenience |
| F24 | Live GPS tracking during the ride | 3 | XL | **H** | **Avoid (roadmap)** | Background location, battery, store scrutiny, privacy. F6 + F7 cover most of the value |
| F25 | In-app payments | 1 | XL | **H** | **Avoid** | §2 |
| F26 | "AI" matching / predictions | 2 | L | M | Pitch-only | Say "rule-based and explainable today, data-driven suggestions tomorrow" |
| F27 | Same-category preference (e.g. faculty riding only with faculty) | 3 | S | M | Tier 2 | Plausible social need in a hierarchical setting [I]. Ask Q-18 |

### 3.4 Recommended scope

- **Tier 0 (MUST): M1–M6, S1–S4, C1.**
- **Tier 1 (build):** F1, F2, F3, F4, F5a, F6, F7, F9, F10, F11, F12, F13, F14, F15, F16, F17, plus the read-only part of F18.
- **Tier 2 (only if ahead at the week-10 checkpoint):** F5b, F8 (if USJ says yes), F19, F21, F23, full F18, F27.
- **Tier 3 / roadmap slide:** F2b timetable import, F20 badges, F22 document verification, F24 live tracking, integration into the official USJ app. An official "USJ" app was indexed on both stores, but both listings returned 404 on 2026-09-25 [V], so its status is unknown (Q-28).

### 3.5 CO₂ and money methodology (transparent, defensible) [I, with sourced constants]

- **Km mutualisés (fact):** Σ passenger-km on completed shared trips (distance from pickup point to destination).
- **CO₂ évité (estimate):** `passenger_km × consumption_L/km × 2.348 kg CO₂/L`.
  - 2.348 kg/L comes from the EPA's **8,887 g CO₂ per US gallon** of gasoline [V] https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle.
  - With the default 8 L/100 km this gives **0.188 kg CO₂/km**. That sits between ADEME Impact CO₂'s 0.142 kg/km (French fleet) [V] https://impactco2.fr/outils/transport/voiturethermique and the EPA's ~0.249 kg/km (400 g/mile, US fleet) [V].
  - **[corrected in verification]** These three numbers measure different things, so the comparison needs care. Impact CO₂'s **142 g CO₂e/km** is a **life-cycle** figure for its default "Moyenne – Diesel" car: **31.7 g manufacturing (22%) + 111 g use (78%)**. Our 0.188 and the EPA's 0.249 are **tailpipe-only** (EPA: 8,887 g CO₂/gal and ~400 g/mile at 22.2 mpg, both confirmed). The 2.348 kg/L factor also excludes upstream fuel production [I]. Label the method on screen: "CO₂ à l'échappement uniquement (hors fabrication et raffinage)".
- **Counterfactual assumption, stated on screen:** "each passenger-km replaces one solo car-km". Offer a conservative toggle (×0.5) in the admin console for official USJ communications.
- **Argent économisé:** avoided fuel cost at the current admin-set price.
- Show the formula in an "ℹ️ Comment c'est calculé" sheet. STI juries reward honesty about estimates [I].

---

## 4. UX: flows, screens and design system

### 4.1 UX principles [I]

1. **Campus-first:** every trip goes to or from a USJ campus (or between campuses). This removes 80% of the search complexity.
2. **Privacy by default:**
   - pickup points instead of addresses;
   - first name plus initial until a booking is accepted;
   - plate shown only to confirmed co-riders;
   - no phone numbers;
   - location only on explicit tap.
3. **Recurring by default for drivers,** with one-off one tap away.
4. **Never a dead end:** every empty state offers an action (alert, request, invite).
5. **Three languages, one layout:** use logical `start`/`end` properties (never `left`/`right`), mirrored icons, and non-mirrored numerals, clocks and plates [I].
6. **Accessible from day 1:**
   - touch targets ≥ 48 dp on Android [V] https://developer.android.com/guide/topics/ui/accessibility/apps and ~44 pt on iOS [I, Apple HIG];
   - WCAG 2.5.8 minimum 24×24 CSS px [V] https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html;
   - contrast 4.5:1 for body text [V Android doc];
   - screen-reader labels; Dynamic Type.

### 4.2 Information architecture

**Mobile app: 5 tabs.**
1. **Accueil / Home**: next trip card, suggestions ("your usual Monday trip"), campus activity (aggregate counts only).
2. **Rechercher / Search.**
3. **Publier (+) / Offer a ride**: primary action, centred.
4. **Messages.**
5. **Profil**: my trips (driver and passenger), vehicle, usual trips, impact dashboard, settings (language, theme, notifications, privacy, delete account), help and charter.

**Web admin console (STI):**
- Dashboard (KPIs, CO₂)
- Reports queue
- Users (search, suspend)
- Campuses and pickup points
- Events
- Settings: fuel price, exchange rate, consumption default, contribution on/off, women-only on/off, limits
- Audit log
- CSV export

### 4.3 Key flows and screens

**F-A. Onboarding with SSO (target: under 60 s)**
1. **Welcome carousel** (3 cards, skippable): *Entre membres vérifiés de l'USJ* · *Partage les frais, pas les soucis* · *Chaque trajet compte pour la planète*. Language picker on the first card (FR default, EN, العربية).
2. **"Se connecter avec mon compte USJ"**: system browser / auth session to Microsoft Entra. Show the domain hint "@net.usj.edu.lb ou @usj.edu.lb" [V domains].
3. **Consent and charter:** a 5-line privacy summary (what we collect and why), a "Charte du covoiturage USJ" (respect, non-profit, punctuality, zero tolerance for harassment, with a reference to Lebanese Law 205/2020 on sexual harassment [V, cited in the UN Women study]). Checkbox, then continue.
4. **Role auto-detected:**
   - The badge is derived from the domain and token claims: `@net.usj.edu.lb` → student; `@usj.edu.lb` → faculty or staff [I].
   - Telling enseignant from PSG needs an Entra attribute or group [U Q-09].
   - The user can't edit the role (anti-spoofing). A "Not right? Contact support" link is offered.
5. **Main campus** (preselected if the faculty is known) + "Je suis surtout: Conducteur · Passager · Les deux".
6. **If driver: vehicle** (make/model, colour, seats, plate stored but masked, consumption optional).
7. **"Mes trajets habituels" (optional):** a weekly grid "Lun: arrivée CST 8:00, départ 16:30". This feeds suggestions and the commute census.
8. **Notification permission,** asked *after* explaining the value ("Sois prévenu·e dès qu'un conducteur accepte"), never at cold launch.

**F-B. Profile and vehicle**
- Photo optional (initials avatar otherwise). The brief lists photo verification as optional [V brief]. Show a "Profil complet" meter, since DREAMS showed full profiles build trust [V-s].
- **Public card:** first name + initial, role badge, campus/faculty (opt-in), member since, reliability %, rating (if ≥ 3), trips shared, languages spoken (nice for AR/FR/EN), verified-SSO tick.

**F-C. Publish a trip (4-step wizard; a recurring trip in under 45 s)**
1. **Direction:** "Vers le campus" / "Depuis le campus" / "Entre campus".
2. **Where:** campus + up to 3 pickup points picked from a curated list or a map (the location permission is only asked if the user taps "ma position").
3. **When:** one-off date/time, or recurring (days of the week chips + time + until date). Flexibility ±10 min.
4. **Seats, preferences, contribution:** seats (1–4), auto-accept (Tier 2), women-only (flag), contribution `Suggérée (0.60 $ / 55 000 LBP)` or `Gratuit`, notes ("petite voiture, pas de gros bagages").
→ **Preview** "how passengers will see it" → Publish → "Ton trajet est visible par X membres de ton campus" (aggregate).

**F-D. Search and results**
- **Inputs:** campus (default = mine), direction, day, window ("arriver entre 7:45 et 8:15"), my pickup zone or point.
- **Result card:** departure time → arrival estimate, pickup point + walking hint, driver card (name + initial, role badge, reliability, rating), seats left, contribution, "+4 min de détour" (F5b), recurring badge "Tous les lundis".
- **Sort:** best fit (time distance + pickup distance + reliability), then earliest.
- **Empty state (§4.6):** "Crée une alerte" + "Publie une demande".

**F-E. Request and accept**
- **Passenger:** "Demander une place" + optional message (templates) + "this occurrence only / every week". The status chip becomes `En attente`.
- **Driver:** push notification, then the request card (passenger profile, pickup point, message) → Accept / Decline (with an optional reason from a list, kept private).
- **Expiry:** the request expires at departure −60 min or after 12 h (admin-tunable) [I, inspired by BlaBlaCar's 6 h V-s]. The passenger is notified and offered alternatives.

**F-F. Chat**
- Unlocked once a request exists. It stays open until 24 h after the trip, then becomes read-only; retention is set by policy (Q-22).
- **Quick replies (trilingual):** "Je suis au point de rendez-vous", "J'ai 5 min de retard", "Je suis devant la voiture", "Merci !".
- Report / block available in the header. Link and phone-number patterns are soft-masked with a warning ("Pour ta sécurité, reste dans l'app") [I]. That supports the brief's rule on phone numbers.

**F-G. Notifications** (catalogue in §4.5).

**F-H. Trip day**
- **T−60 min:** reminder with the pickup point and car description.
- **T−15:** "Je suis en route" (driver, one tap) / "Je suis au point" (passenger).
- **Trip card (works offline):** pickup point, time, driver/car (colour + model + masked plate "••• 123"), co-riders, buttons *Partager mon trajet*, *Urgence*, *Message*.
- Optional **QR check-in** at boarding (F21).
- **After arrival:** "Trajet effectué ?" (both sides), then the rating prompt.

**F-I. Rating (double-blind)**
- 1–5 stars + tags ("Ponctuel", "Conduite prudente", "Sympa", "Propre"), plus an optional private comment to moderation.
- "Your rating stays hidden until both have rated or 7 days pass."

**F-J. Report**
- Entry points: profile, chat, trip, post-trip.
- **Categories:** harassment / inappropriate behaviour; dangerous driving; no-show; asked for money beyond the contribution; fake profile; other.
- Free text + optional screenshot. **Emergency banner at the top:** "Danger immédiat ? Appelle le 112" [V-s numbers].
- Report received → moderator queue → user informed of the outcome (without details on the other party).

**F-K. Account and data**
- Download my data (JSON) + **delete my account** (irreversible, explained) [V store policies].
- Privacy settings: show faculty yes/no, show photo yes/no.

### 4.4 Trip and booking state machines (reference for devs and docs)

```mermaid
stateDiagram-v2
  [*] --> Published
  Published --> Full: seats = 0
  Full --> Published: a passenger cancels
  Published --> Cancelled: driver cancels (notify all)
  Full --> Cancelled: driver cancels (notify all)
  Published --> Completed: departure + duration elapsed / confirmed
  Full --> Completed
  Completed --> [*]
  Cancelled --> [*]
```

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> Accepted: driver accepts
  Requested --> Declined: driver declines
  Requested --> Expired: timeout
  Requested --> Withdrawn: passenger withdraws
  Accepted --> CancelledByPassenger: late if < 2h before
  Accepted --> CancelledByDriver
  Accepted --> Completed: trip done (confirmed or no dispute)
  Accepted --> NoShow: reported + not disputed
```

### 4.5 Notification catalogue (push + in-app inbox) [I]

| Event | To | When | Example (FR) |
|---|---|---|---|
| New request | Driver | Immediately | « Maya demande une place pour lundi 7:45 » |
| Request accepted / declined / expired | Passenger | Immediately | « Karim a accepté ta demande 🎉 » |
| Trip modified (time/point) | Confirmed passengers | Immediately, re-confirm needed | « Horaire modifié : 7:55 au lieu de 7:45. Tu confirmes ? » |
| Trip or occurrence cancelled | Confirmed passengers | Immediately + alternatives | « Trajet annulé. 2 autres trajets correspondent. » |
| New message | Counterpart | Immediately (batched if the chat is active) | « Karim : je suis au pont » |
| Saved-search match | Searcher | Immediately (max 3/day) | « Nouveau trajet Jal el Dib → CST lundi 7:50 » |
| Reminder | All riders | T−60 and T−15 | « Départ dans 15 min – point : Jal el Dib (pont) » |
| Rate your trip | All riders | Arrival + 30 min, one nudge after 24 h | « Comment s'est passé ton trajet ? » |
| Report outcome | Reporter | On resolution | « Merci, ton signalement a été traité. » |
| Weekly impact | Opt-in | Sunday evening | « Cette semaine : 42 km partagés, 7,9 kg CO₂ évités » |

- Quiet hours 22:00–06:30, except trip-critical messages.
- Every category can be toggled off, except safety and account messages.

### 4.6 Cold-start empty states (every one ends in an action) [I]

| Screen | Empty-state copy (FR) | Action |
|---|---|---|
| Search, no results | « Pas encore de trajet ici. Tu seras le/la premier·e informé·e. » | **Créer une alerte** · **Publier une demande** · *Voir les trajets à ±30 min* |
| Home, new user | « 37 membres du CST ont déjà rejoint le covoiturage » (counts only if ≥ 5, k-anonymity) | **Ajouter mes trajets habituels** |
| Driver, no requests yet | « Ton trajet est visible par 120 membres. 3 personnes cherchent sur ton axe. » | **Partager le lien du trajet** (internal deep link, SSO required) |
| Requests board empty | « Aucune demande sur ton axe pour l'instant. » | **Activer les alertes conducteur** |
| Ratings | « Nouveau membre » badge instead of "0 ★" | — |
| Impact dashboard | « Ton premier trajet partagé débloquera ton compteur CO₂ » | **Trouver un trajet** |
| Admin dashboard | Pre-filled with the fictitious demo dataset in demo mode | Toggle "Données de démonstration" |

### 4.7 Minimal wireframe sketches (for the designer / Claude Code)

```
┌───────────────────────────────┐   ┌───────────────────────────────┐
│ ← Vers CST · Lun 13 janv.     │   │ Trajet · Lun 7:45 → CST 8:10  │
│ Arrivée 7:45–8:15 · Jal el Dib│   │ ● Jal el Dib (pont)   7:52    │
├───────────────────────────────┤   │ ● Antelias (église)   7:45    │
│ 7:50 Jal el Dib (pont) → 8:12 │   │ ○ CST Mar Roukoz      8:10    │
│ Karim H. · Enseignant ✓SSO    │   │ Karim H. · Enseignant · 98% ⏱ │
│ ★4.9 (12) · Fiabilité 98%     │   │ Toyota Yaris grise · ••• 123  │
│ 2 places · 0,60 $ / 55 000 LBP│   │ Participation suggérée 0,60 $ │
│ ↻ Tous les lundis · +4 min    │   │ [ Demander une place ]        │
├───────────────────────────────┤   │ ↻ Seulement ce lundi / Tous   │
│ 8:05 Dora → 8:25 ...          │   │ Partager · Signaler           │
└───────────────────────────────┘   └───────────────────────────────┘
```

### 4.8 Design system choice (conditional on the stack track's final decision)

| Option | Fit | Pros | Cons | Verdict [I] |
|---|---|---|---|---|
| **React Native Paper** (Material Design 3) | Expo/RN | Mature, MD3 theming with **light/dark from tokens**, accessible components, low custom-code volume, easy for STI to maintain | Material look (fine for a utility app). RTL on *web* is a known issue [V-s] https://github.com/callstack/react-native-paper/issues/4598, which is irrelevant on native | **Default if Expo/RN** for a solo developer |
| **gluestack-ui v3 + NativeWind** (Tailwind) | Expo/RN | Copy-paste, shadcn-like, Tailwind mental model the student already knows from Lovable, accessible, unstyled primitives [V-s] https://gluestack.io/blogs/gluestack-v3-release | More component code lives in the repo (more to maintain). Tailwind v4 / NativeWind version churn | Strong alternative if the student prefers Tailwind |
| Tamagui | Expo/RN | Performance, universal | Steeper learning curve, compiler complexity for maintainers | Not recommended for handover |
| **Flutter Material 3** | Flutter | RTL and M3 built in, excellent i18n tooling | New language (Dart) for the student and maybe for STI | Only if the stack track picks Flutter |

- **Admin console:** React + shadcn/ui web app (the student's comfort zone from Lovable), or Expo Web if a single codebase is chosen. FR/EN is enough there (LTR).
- **RTL engineering notes:**
  - `I18nManager.allowRTL/forceRTL` changes apply on the **next start**; forceRTL is documented as not for production [V].
  - Expo supports `supportsRTL` in config, and runtime language changes need `Updates.reloadAsync()` [V-s]. **[corrected in verification]** Per the current Expo localization guide, RTL support is **on by default in SDK 58+** (set `supportsRTL: false` on the `expo-localization` plugin to opt out; `forcesRTL` is for testing or RTL-only apps). A runtime switch still needs `I18nManager.forceRTL()` + `Updates.reloadAsync()`, and it **does not work in Expo Go**, so the live RTL demo moment requires a development or production build [V] https://docs.expo.dev/guides/localization/
  - UX: "Changer de langue redémarre l'application" dialog.

### 4.9 Brand alignment with USJ

- The **USJ logo** (2016) is the "USJ" acronym plus a square showing the **banyan tree** of the CSM botanical garden. The lianas symbolise pluralism [V] https://www.usj.edu.lb/universite/logo.php.
- An official **charte graphique** PDF exists at https://www.usj.edu.lb/pdf/charte-graphique.pdf. I could not read it: it is over 10 MB, and I did not download it under the read-only rules. Colours and typography are therefore **[U]**.
- **Recommendation [I]:**
  - Build with **design tokens** (primary, secondary, surface, success/eco).
  - Ship a neutral palette plus an "USJ" theme that fills in once the charte is obtained.
  - **Do not use the USJ logo as the app icon or on the splash screen without written permission** (Q-30, Q-31). Use an "endorsed brand" pattern: *[Name] — Covoiturage de la communauté USJ*.
  - Ask the Service de communication for the charte and the logo files.

---

## 5. Launch and adoption plan (pitch section: "déployable à l'échelle")

### 5.1 Facts to anchor the plan

- **Campuses:**
  - Beirut: CSM, CFDSS/CSS (Huvelin), **CST (Mar Roukoz, Mkallès)**, CSH, CIS, Charles Corm.
  - Regional: CLN (Tripoli/Ras Maska), CLS (Saïda/Bramieh), CZB (Zahlé/Hazerta).
  - Plus Dubai [V] https://www.usj.edu.lb/universite/campus.php.
- **Parking** (page date unknown) [V] https://www.usj.edu.lb/etudiants/parking.php:
  - CST 500 spaces (the most);
  - CSH 200, CSM 200;
  - Tripoli 100;
  - CSS and CSM listed as having no parking, with paid private parking around (the page contradicts itself on CSM).
- **Size:** about 12,000 students, 1,873 teachers, 500 staff (French Wikipedia, date unclear) [V-s] https://fr.wikipedia.org/wiki/Universit%C3%A9_Saint-Joseph_de_Beyrouth → need current numbers (Q-26). **[corrected in verification]** The live French Wikipedia infobox gives **"Étudiants : 11 000 (2011)"** and **"Effectif : 500"**. Neither "12,000" nor "1,873" appears in it. Use **no headcount** in the pitch until USJ supplies current official figures (Q-26).

### 5.2 Pilot choice

| Candidate | For | Against |
|---|---|---|
| **CST Mar Roukoz** (engineering, sciences) | Largest parking but car-dependent hillside location [I]; tech-savvy early adopters; a single campus gives density; staff and faculty with fixed hours | Parking is less scarce, so the parking perk may matter less |
| **Rue de Damas cluster** (CSM + CSH + CIS, walking distance) | Parking scarcity is higher [V parking]; several campuses make a "multi-hub" demo; inter-campus flows | More heterogeneous population. Traffic on Rue de Damas |

**Recommendation [I]:** pitch **CST as the pilot** (dense, measurable, early adopters) and the **Rue de Damas cluster as wave 2**, then the regional campuses (weekend and inter-city rides).

### 5.3 Phased rollout (post-competition; dates depend on the results date, Q-05)

| Phase | Duration | What | Exit criteria |
|---|---|---|---|
| 0. Handover and hardening | 4–6 weeks (per brief) | STI security validation, fixes, production tenant, publication under **USJ's organisation store accounts** (Google Play organisation accounts are exempt from the "12 testers × 14 days" rule that applies to new personal accounts [V-s] https://support.google.com/googleplay/android-developer/answer/14151465) | STI sign-off, stores approved (with a review demo account, Apple guideline [V]) |
| 1. Closed beta | 2 weeks | 30–50 ambassadors + staff drivers at CST | Crash-free > 99%, no P1 bugs, first 50 completed trips |
| 2. Pilot | 6–8 weeks | All of CST; parking perk active; weekly KPI review | Targets in §5.5 |
| 3. Scale | Next semester start | Rue de Damas cluster, then regional campuses; event rides | Fill rate and retention hold as the user base grows |

**Timing insight [I]:** habits change at **semester start**. Aim the public launch at the start of the spring 2027 semester, or better September 2027, and run the pilot before that.

### 5.4 Adoption levers

1. **Ambassador programme:**
   - 1–2 per faculty.
   - Perks: official recognition (the brief already mentions *attestation officielle* for the winner, so a similar certificate for ambassadors could be proposed), early access, a badge.
   - Tasks: onboarding sessions, seeding trips, collecting feedback.
2. **Staff-first seeding:** a message from the Rectorate/Vice-rectorate inviting faculty and PSG with fixed schedules to publish their *trajets habituels*. They are the most reliable supply [I].
3. **Commute census before launch:**
   - Users enter a coarse home zone (locality) and usual hours.
   - This produces an aggregate heatmap for STI and "X personnes près de chez toi vont au CST à 8:00" (shown only if ≥ 5).
   - This is the Karos insight [V-s], done with privacy.
4. **Parking perk (the campus "HOV lane"):**
   - Reserved spots near the entrance for cars with ≥ 2 USJ members until 9:30.
   - Verified by an in-app **rotating QR "carpool pass"** shown to the parking agent, tied to a check-in (F21).
   - Precedents: UT Austin reserved carpool spaces until 10 a.m. and USD 50 off per rider; USF carpool permits 51–96% cheaper; George Mason attended carpool lots [V-s] https://parking.utexas.edu/transportation/carpool ; https://transportation.gmu.edu/transportation-services/carpool-programs/.
   - Round-trip validity, following the HOV lesson [V].
   - Needs the USJ parking policy owner (Q-24, Q-25).
5. **USJ communications:**
   - newsletters, social media, the student portal (etudiant.usj.edu.lb), the official USJ app if active (Q-28);
   - orientation days;
   - posters with a QR code at parking gates;
   - faculty WhatsApp groups (the Lebanese reality);
   - a monthly "impact" post using the CO₂ dashboard.
6. **Event rides:** exams, graduation, *Journées portes ouvertes*, sports at CIS.
7. **Trust campaign:** publish the charter, the moderation process and the privacy summary. Hold a women's-safety Q&A with student associations [I].

### 5.5 KPIs (definitions for the admin dashboard and the pitch)

| KPI | Definition | Pilot target (hypothesis) [I] |
|---|---|---|
| Activation | % of SSO sign-ins that complete onboarding | ≥ 70% |
| Supply | Distinct drivers with ≥ 1 published trip per week | ≥ 60 at CST by pilot week 4 |
| Fill rate | Seats booked ÷ seats offered (completed trips) | ≥ 35% |
| Match rate | Searches that lead to a request within 24 h | ≥ 25% |
| Acceptance rate | Accepted ÷ requests | ≥ 70% |
| Time to first match | Median hours from signup to first accepted booking | ≤ 72 h |
| Reliability | Late cancels + no-shows ÷ accepted bookings | ≤ 8% |
| Retention | Users with ≥ 1 trip in weeks 3–4 among week-1 riders | ≥ 40% |
| Safety | Reports per 1,000 trips; median resolution time | Tracked; resolution ≤ 48 h |
| Impact | km mutualisés, CO₂ évité (§3.5), fuel money saved | Reported monthly |
| Satisfaction | Post-trip CSAT (thumbs) / quarterly NPS | CSAT ≥ 85% |

Benchmarks to cite carefully:
- Zimride reached 20% of Cornell students in 6 months (a 2007 Facebook-era outlier) [V].
- Carpolo reached about 7,000 users across Lebanon by 2019 and still died, so **usage matters more than signups** [V-s].

---

## 6. Presentation and demo

### 6.1 What winning pitches do (from judges' notes) [V]

- **Lead with the problem**, told as a real frustration.
- **Build one thing extremely well.** Show the working flow early (within ~90 s).
- **Pre-fill data and mock slow calls.** Rehearse aloud and time the run.
- Be **transparent** about what works and what doesn't.
- Too many features, an unclear problem, or a stalled demo are the classic losing patterns.
- Prepare **backup slides for expected questions**.

Sources: https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table/ [V]; https://hacktribe.co/blog/how-to-build-a-hackathon-pitch-deck-practical-5-minute-structure [V-s].

### 6.2 What an STI-type jury rewards vs flashy features [I, derived from the brief wording]

| Rewarded | Why | Show it as |
|---|---|---|
| Boring, documented, free/OSS stack | They maintain it after the 4–6 week handover | Architecture slide + licence table |
| Security by design mapped to *their* list | Mandatory USJ security validation before production [V brief] | One slide, 11 rows: brief bullet → control → evidence (test / screenshot) |
| Tests + CI | "Fiable" + "maintenable" | CI badge, coverage %, number of RLS/authorisation tests, E2E flows |
| Operability without developers | "Déployable à l'échelle" | Admin console: campuses, points, settings, flags, exports |
| Clear docs | Four doc deliverables are required | Show the docs tree + a README "first run in 15 min" |
| Honest scope | Credibility | "Built / not built / why" slide |
| Accessibility + trilingual | Inclusivity for students, faculty and PSG | Live RTL switch; screen-reader snippet in the video |

Flashy things (live GPS maps, AI, gamification) score less with this jury than failing security or docs would cost [I].

### 6.3 Pitch structure (default 10 min + Q&A; adapt once the format is known, Q-03)

| # | Slide | Time | Content |
|---|---|---|---|
| 1 | Hook | 0:30 | Quote the brief's fuel-cost and solidarity line. A photo of a full Rue de Damas street / CST parking |
| 2 | Problem in numbers | 0:45 | Fuel at ~2.83M LBP per 20 L (Sept 2026) [V]; limited parking per campus [V]; the safety reality (UN Women: 68%) [V]; failed precedents (Carpolo) [V] |
| 3 | Solution in one sentence | 0:20 | "Le covoiturage entre membres vérifiés de l'USJ – sûr, solidaire, prêt pour le STI." |
| 4–5 | **Live demo** | 5:00 | Script §6.4 |
| 6 | Security and privacy | 0:45 | Brief checklist → controls |
| 7 | Architecture and maintainability | 0:45 | Diagram, repo, CI, tests, docs, cost USD 0/month at pilot scale (stack track) |
| 8 | Impact | 0:30 | CO₂ methodology + projected pilot KPIs |
| 9 | Deployment and adoption | 0:45 | Pilot CST → Rue de Damas → regions; parking perk; ambassadors |
| 10 | Roadmap + handover | 0:30 | Tier 3 items; the 4–6 week handover plan |
| 11 | Closing: the 5 words | 0:20 | *Fiable · Ergonomique · Innovante · Maintenable · Déployable*, each with one piece of evidence |

### 6.4 Demo script (fictitious personas and seeded data only, as the brief requires)

**Setup:**
- **Android phone** = passenger *Maya* (fictitious student, lives in "Jal el Dib").
- **iPhone** = driver *Dr Karim* (fictitious teacher).
- **Laptop on the projector** = STI console.
- Both phones mirrored (scrcpy for Android; QuickTime needs a Mac, so use an AirPlay receiver app or a camera for the iPhone [I]).
- Personal hotspot as network backup.
- `demo:reset` script restores the seeded state in under 30 s.
- Accounts pre-authenticated. Show the SSO screen only in the video, because live Microsoft MFA is a stall risk [I].

| t | Action | Brief function shown | "Wow" point |
|---|---|---|---|
| 0:00 | Karim already has a **recurring** trip Mon–Fri 7:45 Antelias → CST with 2 pickup points | Publication, recurring | "Published once, works all semester" |
| 0:30 | Maya searches: CST, Monday, arrive 7:45–8:15, pickup zone Jal el Dib | Search | Result card: pickup point, +4 min, 55,000 LBP, reliability 98% |
| 1:00 | Maya taps request, template message, "every Monday" | Requests | — |
| 1:15 | **iPhone buzzes** (push). Karim sees Maya's card (Étudiante ✓SSO) and accepts | Notifications, request handling | Cross-platform real push |
| 1:40 | Maya's Android buzzes "Accepté" → chat quick reply "Je serai au pont à 7:52" | Communication | No phone numbers anywhere |
| 2:10 | Karim **modifies** next Monday's occurrence to 7:55 → Maya is notified and re-confirms | Modification | Only that occurrence changes |
| 2:40 | Maya opens the trip-day card → **Partager mon trajet** (share sheet) → shows the **Urgence** screen | Safety | Masked plate, no live tracking needed |
| 3:10 | Trip completed → **double-blind rating** → Maya's **impact card** "+2,8 kg CO₂ évités" | Ratings, CO₂ | Transparent "comment c'est calculé" |
| 3:40 | Karim switches the app to **العربية** → reload → full RTL | i18n / inclusivity | Live RTL |
| 4:10 | Laptop: STI console → seeded **report** "asked for more money" → warn user → audit log; dashboard: campus KPIs, CO₂, fill rate; settings: fuel price and USD rate | Moderation, operability | "STI runs this without developers" |
| 4:50 | Karim **cancels** a Friday occurrence → Maya gets "annulé + 2 alternatives" | Cancellation | Never a dead end |

**Backups:**
1. A 3–4 min **recorded video** of the same script (captions FR/EN), embedded in the deck.
2. Screenshots in the appendix.
3. The APK and a TestFlight/internal build installed on spare devices.
4. An offline-capable trip card.

**Hardware gap:** there is no Mac, so the **iPhone must be borrowed** and the build installed via a cloud build / TestFlight (stack track) → rehearse on that exact device at least twice [I].

### 6.5 Slides to prepare (content checklist)

- **Metrics slide:** pilot KPI targets (§5.5), CO₂ methodology, the dashboard screenshot.
- **Security slide:** the brief's 11 security bullets → control (SSO/Entra, RBAC/row-level security, TLS, minimisation, encrypted sensitive fields where relevant, masked plate/phone, consent prompts, seed data, OWASP mapping, tests) → evidence.
  - Ask which OWASP edition and whether OWASP MASVS applies (Q-20).
- **Maintainability slide:**
  - architecture diagram;
  - monorepo tree;
  - ADRs (Architecture Decision Records);
  - CI pipeline (lint, typecheck, unit, integration, authorisation tests, build);
  - coverage %;
  - dependency and licence report;
  - "first run in 15 min";
  - handover calendar (week 1 architecture walkthrough → week 2 deployment dry-run with STI → week 3 security fixes → week 4 ops training for moderators).
- **Roadmap slide:** timetable import, live tracking (opt-in), badges, integration into the official USJ app, document verification, analytics exports for sustainability reporting.
- **Appendix / Q&A backups:**
  - Why not in-app payment? (§2)
  - Is this legal? (§2.1, non-profit design, admin kill switch)
  - What if nobody uses it? (§5)
  - What does it cost USJ per month? (stack track)
  - How do you prevent harassment? (charter, reports, block, moderation, double-blind ratings)
  - What about PSG without smartphones or accounts? (Q-10)
  - How does it scale to 12k+ users? (stack track)
  - What happens to data after graduation? (Q-22)

### 6.6 Deliverables packaging (brief's list, as acceptance checklists) [I]

1. **Complete source code:** Git repo + zip, `README` (quick start), `LICENSE`/ownership note, `.env.example` (no secrets), seed script.
2. **Technical documentation:** architecture, data model/ERD, API/RLS policies, state machines (§4.4), ADRs, i18n guide, testing guide.
3. **Installation and deployment guide:** local setup, cloud setup, Entra app registration steps for STI, store build/publish steps, backups, monitoring, rotating keys.
4. **User guide** (FR, plus EN/AR if time): passenger, driver, moderator/admin. Screenshots. A short FAQ also shown in-app.
5. **Presentation + demo:** deck (PDF + source), recorded video, demo script, demo-reset instructions.
6. Plus **`SECURITY.md`** (the brief asks for a description of security measures) and a **privacy notice** draft.

---

## 7. Name and brand

### 7.1 Names to avoid: already used by ride or transport apps in the region [V-s unless noted]

| Name | Existing product | Evidence |
|---|---|---|
| Wasselni | Taxi/ride apps (Beirut Facebook page "Wasselni Taxi"; App Store listing) | https://www.facebook.com/WasselniT/ ; https://apps.apple.com/ae/app/wasselni/id1456424020 |
| YallaGo / Yalla Ride | Ride-hailing (Dubai-based YallaGo; a "Yalla Ride" driver app) | https://yallago.net/ ; https://play.google.com/store/apps/details?id=com.yallaride.driver |
| Mishwar (مشوار) | Ride and delivery app | https://play.google.com/store/apps/details?id=com.mishwar.rider.taxiapp |
| Rafeeq (≈ "Rafi2") | MENA long-distance carpooling | https://play.google.com/store/apps/details?id=com.mrapp.rafeeq |
| SAWA | Egyptian carpooling app; "Sawa Rides" ride-hailing | https://apps.apple.com/eg/app/sawa/id1645381223 |
| Darbak / Darb | Iraqi ride-hailing (Darbak); Riyadh transit (Darb); a women-only ride-hailing app (Darb) | https://www.darbakapp.com/ |
| Liane | French open-source carpool app | [V] https://liane.app/ ; https://github.com/oxymore-tech/liane |
| Carpolo, Tulos, Bala Benzine, Service | Lebanese carpool/ride precedents | §1.2 |

### 7.2 Candidates (web and app-store search found no obvious identical carpool/ride app; this is **not** a formal trademark search)

| Candidate | Meaning / story | FR / EN / AR friendliness | Risk | Verdict [I] |
|---|---|---|---|---|
| **Banian** (or "Banyan") – *Covoiturage USJ* | The **banyan tree in the USJ logo** [V]; aerial roots link into one network, as each ride links the community | FR "banian", EN "banyan", AR "بانيان" | Needs USJ brand permission (tying to the logo symbol); generic word | **Front-runner if USJ agrees** (Q-30) |
| **Darbna** (دربنا, "our way / our path") | "On the same road, together" | Easy in FR/EN, native AR | "Darb" is crowded in the Gulf (different markets); no "Darbna" app found | **Front-runner, brand-independent** |
| Tariqna (طريقنا, "our road") | Same idea | Arabizi "Tari2na" is awkward in FR/EN stores | No app found | Backup |
| Covoit'USJ / USJ Covoit | Descriptive, institution-owned | Perfect FR, weak AR | Zero conflict, but bland; needs USJ name permission | **Safe fallback** / subtitle |
| Sawa USJ | "Together" | Very Lebanese | SAWA exists (Egypt carpool) | Avoid as the main name |
| Yalla USJ | "Let's go" | Very Lebanese | "Yalla" is saturated (YallaGo, Yalla Ride, Yalla Group) | Avoid |
| Ma3na (معنا, "with us") | Warm | Arabizi "3" is awkward for FR/EN users | None found | Low |

**Implementation note [I]:**
- Put the display name, icon and colours in **configuration** (app config + i18n keys), and use a neutral bundle ID such as `lb.edu.usj.covoiturage` (pending STI naming rules, Q-29).
- USJ can then rename at adoption without code changes. That is itself a maintainability point for the pitch.
- A formal check before any public launch would cover the Lebanese Ministry of Economy and Trade IP register plus both stores [I] → USJ's legal department (Q-32).

---

## 8. Product timeline suggestion (feeds the master plan; product view only) [I]

| Weeks | Product milestones |
|---|---|
| W1 (Sep 25–Oct 1) | Send the question list to El Bitar (§9); lock the rubric mapping; low-fi flows (this document §4) |
| W2 | Design tokens + design system scaffold; clickable prototype of search/publish/request; 5-user hallway test with classmates (5 users find ~85% of usability problems; test iteratively [V] https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/) |
| W3–W6 | Tier 0 core loop end-to-end (SSO → publish → search → request → chat → notify) on Android + iOS builds |
| W7–W9 | Tier 1: recurring, hubs, reliability, ratings, report/block + admin console v1, CO₂ dashboard, alerts/request board |
| W8 | Arabic + RTL pass; accessibility pass #1 |
| **W10 checkpoint** | Go/no-go on Tier 2 (F5b detour, F21 QR, F19 events, F8 if approved) |
| W11–W13 | Tier 2 (if go) + hardening + security tests + second 5-user test |
| W14 | Feature freeze (≈ Dec 20–27); docs sprint; store-readiness items. **[corrected in verification]** Counting from W1 = Fri 25 Sep, **W13 = Dec 18–24 and W14 = Dec 25–31**, and W16 runs Jan 8–14, with Jan 15–18 left as extra buffer days. Pick the exact freeze date on that calendar |
| W15 | Pitch deck, demo script, record the backup video, 2 full rehearsals on the real iPhone |
| W16 (to Jan 18, 13:00) | Buffer, final QA, package the deliverables, submit **at least 24 h early** |

---

## 9. Questions for M. Ibrahim El Bitar (ibrahim.bitar2@usj.edu.lb)

*Priority P1 = ask in the first email (they block design or build); P2 = ask within the first month.*

**Competition rules and format**
- **Q-01 (P1)** Who sits on the jury (STI, sustainability office, faculty, students' representatives)? Are there **weighted evaluation criteria** beyond "fiables, ergonomiques, innovantes, maintenables, déployables à l'échelle"?
- **Q-02 (P1)** Must the MVP be **installable on real devices** (APK / TestFlight), or is a demo on simulators/emulators acceptable? Must it be published on the stores for the competition?
- **Q-03 (P1)** Presentation format: in person? Duration of the pitch + Q&A? Is a **live demo** expected? Date and place?
- **Q-04 (P2)** How should the **source code be delivered** (Git repository access for STI, zip, specific platform: GitHub / GitLab / Azure DevOps)?
- **Q-05 (P2)** When are results announced, and when would the 4–6 week handover start?
- **Q-06 (P2)** Can we ask for intermediate feedback (e.g. a mid-December check-in)?

**Identity, SSO and roles**
- **Q-07 (P1)** Can STI create an **Entra ID app registration** for the prototype, or should we use our own test tenant that mimics USJ and switch at handover?
- **Q-08 (P1)** Can STI provide **3–4 test accounts** (student / teacher / PSG / admin) for development, the demo and **Apple/Google store review** (reviewers need a working demo account [V])?
- **Q-09 (P1)** How do we distinguish **students, teachers and PSG** in the token: email domain (`@net.usj.edu.lb` vs `@usj.edu.lb`), Entra groups, or attributes (jobTitle / department / extension attributes)?
- **Q-10 (P1)** Do **all PSG staff have an institutional account and a smartphone**? If not, is there an alternative access route USJ wants (e.g. a sponsored account)?
- **Q-11 (P2)** Are there **minors** (students under 18) in the community, and is there any rule about them carpooling with adults?

**Cost-sharing and legal**
- **Q-12 (P1)** Is USJ comfortable with the app **displaying a suggested fuel-cost contribution** (non-profit, capped at the fuel share, paid in cash or waived, no in-app payment)? Or should rides be presented as **free only**?
- **Q-13 (P2)** Should USJ's legal department review the **non-profit carpool charter**, given Traffic Law 243/2012 (art. 2(62), 203) and taxi-sector sensitivities?
- **Q-14 (P2)** Which **currency/rate** should be displayed (USD and/or LBP), and who would update the fuel price and rate in production?
- **Q-15 (P2)** Does USJ want **liability disclaimers / insurance guidance** in the terms (e.g. the driver's own insurance covers passengers)?

**Safety, moderation, community**
- **Q-16 (P1)** Would USJ welcome an optional **"trajets entre femmes" (women-only)** feature? It requires an optional, self-declared gender field.
- **Q-17 (P2)** Should drivers be **verified** (licence / insurance) and by whom? Or is SSO identity + self-declaration enough for the MVP?
- **Q-18 (P2)** Any policy on **teacher–student** carpooling (allowed / discouraged / optional "same category" preference)?
- **Q-19 (P2)** Can the app ever access **class timetables** (Moodle / e-doors / portal / ICS export) for future schedule import, or must that stay manual?
- **Q-20 (P1)** For the security validation: which reference does STI use (**OWASP Top 10 edition, ASVS level, OWASP MASVS** for mobile)? Is there a **security checklist** we can follow now?
- **Q-21 (P2)** Who would **moderate reports** in production (STI, Vie étudiante, campus administration)? Is there an existing USJ procedure for harassment complaints that we should link to?
- **Q-22 (P2)** **Data retention:** how long should trip history and chat be kept? What happens when a student graduates or an employee leaves? Is there a USJ privacy officer / DPO to consult (Law 81/2018)?
- **Q-23 (P2)** Does the "use fictitious data" rule allow an **anonymous opinion survey** of students (e.g. Microsoft Forms: "would you carpool?") to support the pitch?

**Adoption, parking, communications**
- **Q-24 (P1)** Who manages **parking** on each campus? Would USJ consider **reserved carpool spots** or parking fee discounts for carpools (2+ occupants) during a pilot?
- **Q-25 (P2)** Are the parking capacities on the USJ student site still accurate (CST 500, CSH 200, CSM 200, Tripoli 100)? What are the current parking fees?
- **Q-26 (P2)** Current headcount **per campus** (students, teachers, PSG) to size the pilot and the load assumptions?
- **Q-27 (P2)** Which **communication channels** could promote the app (newsletter, social media, student portal, orientation days)? Is there a sustainability / green-campus office that would use the CO₂ dashboard?
- **Q-28 (P2)** Is there an **official USJ mobile app** still in service? Its store listings return 404 today. Should the carpool feature eventually live **inside** it or stay standalone?

**Brand, stores, IP**
- **Q-29 (P1)** Will the app be published under **USJ's Apple and Google developer accounts** (organisation accounts)? Any naming or bundle-ID conventions?
- **Q-30 (P1)** May we use the **USJ name, logo and charte graphique** (colours, fonts) in the prototype and the demo? Whom should we ask for the logo files (Service de communication)?
- **Q-31 (P2)** Does USJ have a preference for the **app name** (descriptive "Covoiturage USJ" vs a brand such as "Banian" or "Darbna")?
- **Q-32 (P2)** Should we avoid names that need a trademark check, or will USJ legal handle registration?
- **Q-33 (P2)** What **licence or IP arrangement** does USJ expect for the delivered code? This affects which open-source licences we can depend on (e.g. avoid AGPL in core).

**Scope and technology**
- **Q-34 (P2)** Are there **preferred or forbidden technologies or hosting** at STI (e.g. Azure because of Microsoft 365, on-premises only, specific databases)?
- **Q-35 (P2)** Anything about the student's own **exam period** or university closures in December–January that the jury is aware of (to plan the timeline)?

---

## 10. Risks (product, strategy)

| Risk | Likelihood | Impact | Mitigation |
|---|:-:|:-:|---|
| **Cold start in the pilot** (the "Carpolo trap") | High | High | Staff-first seeding, request board, alerts, parking perk, single-campus density, KPI dashboard (§5) |
| **Legal ambiguity of cost-sharing** in Lebanon | Medium | High | Non-profit cap, off-app settlement, wording, admin kill switch, ask USJ (Q-12/13) |
| **No SSO test accounts / app registration in time** | Medium | **Blocker** | Ask in email #1 (Q-07/08); fallback: own Entra test tenant with fictitious users, switch at handover |
| **iOS without a Mac** (build, device, demo) | Medium | High | Cloud builds; borrow an iPhone early; rehearse on that device (stack track) |
| **Scope creep** (too many "cool" features) | High | High | Tier discipline, week-10 checkpoint, "one flow perfect" rule |
| Demo failure (network, MFA, push delay) | Medium | High | Pre-authenticated accounts, hotspot, recorded video, demo-reset script |
| **RTL / Arabic bugs** found late | Medium | Medium | Logical styles from day 1, AR pass in week 8, screenshot tests |
| **Women-only feature sensitivity** (perceived discrimination, sensitive data) | Medium | Medium | Feature flag, optional self-declaration, ask USJ first (Q-16) |
| AGPL/GPL code contamination from reference projects | Low | High | Read-only study; licence report in CI |
| USJ brand misuse (logo without permission) | Medium | Medium | Neutral theme by default; ask (Q-30) |
| Store rejection (UGC rules, account deletion, demo account) | Medium | High | Tier 0 includes report/block/filter/contact/delete; review demo account (Q-08) |
| Moderation workload / liability for incidents | Medium | Medium | Clear charter, careful emergency-screen wording, named moderator role (Q-21) |
| Gamification or incentive fraud (fake trips) | Low–Medium | Medium | Two-sided confirmation, QR check-in, anomaly flags in the admin console |
| Student's own exams and holidays compress the final weeks | High | Medium | Feature freeze by ~Dec 20–27; submit 24 h early |
| Unknown rubric weights / competitor strength | Medium | Medium | Cover all 5 rubric words with evidence; ask Q-01 |
| Fuel price and exchange-rate volatility | High | Low | Admin-editable settings; never hard-code |
| Name collision discovered late | Low | Low | Name in config; formal check by USJ (Q-32) |

---

## 11. Unknowns (open items not answerable by desk research)

1. Jury composition, criteria weights, pitch format and length, whether a live demo is required, date (Q-01..Q-03).
2. Entra app registration and test-account availability; how roles are exposed in tokens; PSG account coverage (Q-07..Q-10).
3. USJ's stance on displaying cost-sharing amounts and on women-only trips (Q-12, Q-16).
4. The USJ charte graphique colours and typography, and permission to use the logo and name (Q-30). The PDF exists but was not read (> 10 MB).
5. Current headcounts per campus and the accuracy of the parking figures; who controls parking (Q-24..Q-26).
6. Status of the official USJ mobile app (store listings return 404) and whether integration is desired (Q-28).
7. Timetable data access for future import (Q-19).
8. The security reference STI uses (OWASP edition, ASVS/MASVS) and its checklist (Q-20).
9. The code licensing and IP arrangement expected by USJ (Q-33).
10. Whether Lebanese law has any specific carve-out or guidance for non-profit carpooling (no explicit text found in Law 243/2012; needs a legal opinion).
11. Exact current LBP/USD rate to display (89,500 official vs ~98,500 implied by GlobalPetrolPrices).
12. Student-side calendar (exam weeks) and competitor count.

---

## 12. Source index (main)

- USJ brief: https://usj.edu.lb/fr/a_venir/concours-etudiant-creation-dune-application-de-covoiturage-pour-la-communaute-de-lusj
- USJ campuses: https://www.usj.edu.lb/universite/campus.php · parking: https://www.usj.edu.lb/etudiants/parking.php · logo: https://www.usj.edu.lb/universite/logo.php · charte PDF (not read): https://www.usj.edu.lb/pdf/charte-graphique.pdf · wifi/credentials: https://www.usj.edu.lb/etudiants/wifi.php
- USJ Microsoft 365 / Entra evidence: https://dns.google/resolve?name=usj.edu.lb&type=MX · https://login.microsoftonline.com/usj.edu.lb/.well-known/openid-configuration · https://login.microsoftonline.com/common/userrealm/<login>@net.usj.edu.lb?api-version=2.1
- Waze Carpool shutdown: https://techcrunch.com/2022/08/26/googles-waze-shutting-down-its-carpool-service/ · pricing cap: https://www.ridester.com/waze-carpool/
- HOV/Waze study: https://maxccohen.github.io/Impact-HOV-Carpooling.pdf
- Zimride: https://en.wikipedia.org/wiki/Zimride
- BlaBlaCar trust: https://blog.blablacar.com/trust · Ladies Only: https://support.blablacar.com/hc/en-gb/articles/360015527240-What-is-Ladies-Only- · Daily/Lines: https://techcrunch.com/2017/05/02/blablacar-unveils-blablalines-a-new-app-for-daily-commutes · matching: https://medium.com/blablacar/improving-the-matching-performance-for-carpooling-4383a37a9c18 · Klaxit acquisition: https://newsroom.blablacar.com/news/blablacar-acquires-klaxit-to-strengthen-its-short-distance-carpooling-offer
- Klaxit: https://www.francemobilites.fr/solutions/klaxit-la-solution-covoiturage-domicile-travail · Karos: https://www.karos.fr/entreprises
- Scoop: https://support.scoopcommute.com/hc/en-us/articles/207092107-How-do-I-schedule-a-carpool
- CommuteHub/RideAmigos: https://commutehub.com/
- Lebanese precedents: https://www.wamda.com/2015/09/ride-sharing-app-wins-20k-in-aub-contest · https://www.beirut.com/en/55890/have-you-heard-of-this-carpooling-app-in-lebanon/ · https://www.the961.com/lebanese-expats-launched-a-new-carpooling-app-lebanon/ · https://news.lau.edu.lb/2022/students-innovation-tops-google-solution-challenge.php
- Open source: https://github.com/oxymore-tech/liane · https://gitlab.com/mobicoop/mobicoop-platform-public · https://github.com/STS-Rosario/carpoolear
- Lebanese Traffic Law 243/2012 (Arabic text): https://alliedlegals.com/assets/files/media/law-drive-new.pdf
- Uber in Lebanon: https://daraj.media/en/all-is-not-well-with-uber-lebanon/
- UN Women taxi harassment study (Tripoli, 2022): https://lebanon.unwomen.org/sites/default/files/2022-08/Taxi%20Harassment%20Study_Eng_August2022Reupload.pdf
- France covoiturage definition: https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000039784386
- Fuel prices: https://www.globalpetrolprices.com/Lebanon/ · https://dailybeirut.com/en/lebanon-news/lebanese-government-raises-prices-of-gasoline-fuel-oil-and-gas/
- CO₂: https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle · https://impactco2.fr/outils/transport/voiturethermique
- Reviews/double-blind: https://conference.nber.org/confer/2015/SI2015/PRIT/Fradkin_Grewal_Holtz_Pearson.pdf
- Accessibility: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ · https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html · https://developer.android.com/guide/topics/ui/accessibility/apps
- RTL: https://reactnative.dev/docs/i18nmanager · https://docs.expo.dev/guides/localization/
- Stores: https://developer.apple.com/app-store/review/guidelines/ · https://support.google.com/googleplay/android-developer/answer/13327111 · https://support.google.com/googleplay/android-developer/answer/14151465
- Pitching: https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table/ · https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/
- Parking incentive precedents: https://parking.utexas.edu/transportation/carpool · https://transportation.gmu.edu/transportation-services/carpool-programs/ · https://www.uh.edu/parking/transportation-options/carpool/

---

## Verification (adversarial fact-check)

**Run on:** 2026-09-25, by an adversarial fact-checker working read-only with live-web GETs only. The web-search budget was exhausted, so every check below is a **direct fetch of the cited or primary page**. Three PDFs (Law 243/2012, Law 81/2018 and the UN Women study) were downloaded by the fetch tool and text-extracted locally for reading.

**Verdicts:**
- **confirmed**: the claim matches what I read in the source.
- **wrong**: the claim contradicts the source, or misstates or mis-scopes it.
- **outdated**: the claim was true but the source has since changed.
- **unverifiable**: no primary source could be reached or found, or the cited source does not contain the claim.

Every statement fixed in the body is marked **[corrected in verification]**.

### Decision-critical claims

| # | Claim (as written above) | Verdict | Correction / nuance | Source read |
|---|---|---|---|---|
| 1 | Apple 4.8: an education app that signs in with an existing institutional account needs no "Sign in with Apple" | **confirmed** | Exact exemption text: *"an education, enterprise, or business app that requires the user to sign in with an existing education or enterprise account"*. Entra SSO qualifies | https://developer.apple.com/app-store/review/guidelines/ |
| 2 | Apple 1.2 (UGC) requires filtering, reporting, blocking and published contact info | **confirmed** | The reporting item says "report offensive content **and timely responses to concerns**". That implies a moderation SLA and a named moderator (Q-21) | same |
| 3 | Apple 5.1.1(v): in-app account deletion required | **confirmed** | Apple's FAQ says even **automatically generated accounts** must be deletable, so an app profile created on first SSO login is in scope. Deletion removes the *app* account and data, not the USJ Entra account | https://developer.apple.com/support/offering-account-deletion-in-your-app/ |
| 4 | Google Play requires in-app deletion + a web deletion link | **confirmed** | Web resource must name the app or developer and work without reinstalling. Data kept for security or fraud reasons must be disclosed | https://support.google.com/googleplay/android-developer/answer/13327111 |
| 5 | Organisation Play accounts are exempt from the "12 testers x 14 days" rule | **confirmed** | The rule applies to **personal** accounts created after 13 Nov 2023: 12 testers opted in continuously for at least 14 days. Organisation accounts are not in scope | https://support.google.com/googleplay/android-developer/answer/14151465 |
| 6 | Law 243/2012 Art. 2(62) (public transport vehicle = carries passengers "بالاجرة أو لقاء تعرفة") and Art. 203 (private licence OK only if the holder is not hired by others to drive; driving "لقاء أجر" needs a public licence) | **confirmed** | Law dated 22/10/2012, OG no. 45 of 25/10/2012 (text header). **Also found: Art. 123**, a *prior licence* from the Ministry of Public Works and Transport for anyone practising public passenger transport (added to §2.1). Caveat: this is a law-firm copy of the original 2012 text, and later amendments were not checked | https://alliedlegals.com/assets/files/media/law-drive-new.pdf |
| 7 | French Code des transports L3132-1 defines covoiturage as "à titre non onéreux, excepté le partage des frais", for the driver's own trip | **confirmed** | Version in force since 27 Dec 2019 | https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000039784386 |
| 8 | 95-octane at 141,700 LBP/L (21 Sep 2026) = 2,834,000 LBP per 20 L | **confirmed** | GPP: 141,700 LBP = USD 1.439/L, dated 21.09.2026. Daily Beirut (22 Sep 2026) gives 2,834,000 LBP with **no unit**; the 20 L reading is consistent (x20). Diesel 141,150 LBP/L | https://www.globalpetrolprices.com/Lebanon/ ; https://dailybeirut.com/en/lebanon-news/lebanese-government-raises-prices-of-gasoline-fuel-oil-and-gas/ |
| 9 | 89,500 LBP/USD; worked example "≈ USD 0.61" | **confirmed** (rate) / **wrong** (display) | The rate is from a secondary source: Wikipedia gives 89,500 since 19 Dec 2023, and bdl.gov.lb returned 403. Under the spec's own "round down to USD 0.05" rule, the display is **USD 0.60**. GPP implies about 98,470 LBP/USD, so keep the rate an admin setting | https://en.wikipedia.org/wiki/Lebanese_pound |
| 10 | EPA 8,887 g CO₂/gal → 2.348 kg/L; ~400 g/mile | **confirmed** | 8,887 / 3.785 = 2,348 g/L; 400 g/mi at 22.2 mpg. Both are tailpipe-only | https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle |
| 11 | ADEME Impact CO₂ gives 0.142 kg/km for the French fleet, "between" our 0.188 and the EPA's 0.249 | **wrong** (scope) | 142 g CO₂e/km is a **life-cycle** figure for the default "Moyenne – Diesel" car (31.7 g manufacturing + 111 g use). It is not comparable to tailpipe figures. Fixed in §3.5 | https://impactco2.fr/outils/transport/voiturethermique |
| 12 | Waze Carpool closed in Sept 2022 because errands and travel overtook commutes | **confirmed** | TechCrunch, 26 Aug 2022: shutting down "starting next month"; Waze quote on errands vs commutes | https://techcrunch.com/2022/08/26/googles-waze-shutting-down-its-carpool-service/ |
| 13 | Waze capped the price at the IRS rate (USD 0.54/mi) and filtered by gender, co-worker and classmate | **confirmed** | VentureBeat, 10 Oct 2018 | https://venturebeat.com/business/waze-launches-its-carpool-service-across-the-u-s |
| 14 | Waze limited people to **max 2 rides/day** (used as our guard-rail precedent) | **unverifiable** | Not in VentureBeat, Ridester (updated 2024) or Wikipedia. Keep 2/day as **our own rule [I]**. Fixed in §1.1 and §2.3 | as above ; https://www.ridester.com/waze-carpool/ ; https://en.wikipedia.org/wiki/Waze |
| 15 | Waze x MIT/McGill HOV study: brings new users, eases cold start, offers rose "manifold", 2 of 3 lanes worked, round-trip and 2-person rules better | **confirmed** | Cohen, Jacquillat, Ratzon, Sasson, *Transportation Research Part A* 165 (2022) 186–206. "Round-trip" means **lanes in both directions**; "valid for the round trip" for parking is our own analogy [I] | https://maxccohen.github.io/Impact-HOV-Carpooling.pdf |
| 16 | Zimride: 20% of Cornell students in 6 months; about USD 10k/yr per university; 125+ campuses; sold to Enterprise in 2013; suspended 31 Dec 2020 | **confirmed** | Secondary source (Wikipedia) | https://en.wikipedia.org/wiki/Zimride |
| 17 | Tulos: BAU team, USD 20k Abillama award, GPS, panic button, gender filter, 10 points = USD 1, 400 students surveyed with 80% interested | **confirmed** | Precisely: 80% "would like to carpool, but they presently do not" | https://www.wamda.com/2015/09/ride-sharing-app-wins-20k-in-aub-contest |
| 18 | Carpolo: AUB pilot, ~7,000 users by 2019, Byblos Bank, ~USD 30k, deadpooled, tagged [V] via beirut.com | **unverifiable** | The beirut.com article (17 Jul 2018) confirms only the founders, rewards "from companies like Touch", CO₂ tracking and ratings. The rest rests on a Tracxn search summary. Fixed in §0 and §1.2 | https://www.beirut.com/en/55890/have-you-heard-of-this-carpooling-app-in-lebanon/ |
| 19 | LAU "Go Green with Friends" won 1st place in the Google Solution Challenge 2022 MENA | **confirmed** | Carpooling platform. G. El Khoury, N. Mikhael, K. Aoun; supervised by Dr W. Fawaz | https://news.lau.edu.lb/2022/students-innovation-tops-google-solution-challenge.php |
| 20 | UN Women/KAFA Tripoli study: 540 women, 68% experienced or witnessed taxi harassment, 46% deterred from going somewhere; Law 205 (Dec 2020) | **confirmed** | Also useful for the safety slide: **71% of perpetrators were the taxi driver**, and only 16% of respondents knew Law 205 | https://lebanon.unwomen.org/sites/default/files/2022-08/Taxi%20Harassment%20Study_Eng_August2022Reupload.pdf |
| 21 | Airbnb simultaneous reveal "increased review rates by about 7%" | **wrong** | +**7 percentage points** for **hosts**, a smaller rise for guests, and five-star share −1.6 pp. The source is a July 2015 draft marked "do not cite without permission". Fixed in F9 | https://conference.nber.org/confer/2015/SI2015/PRIT/Fradkin_Grewal_Holtz_Pearson.pdf |
| 22 | BlaBlaCar "Entering the Trust Age": 88% / 92% / 58% | **unverifiable** | The cited PDF is the **2012 Chronos survey** (631 respondents, 0–5 scale). It supports only the qualitative point. Fixed in §1.1 | https://blog.blablacar.com/wp-content/uploads/2016/05/betrustman_report.pdf |
| 23 | Uber in Lebanon now allows "only licensed taxis" (tagged [V] via Daraj) | **unverifiable** | Daraj (11 Nov 2022) confirms the two dismissed complaints, but not the licensed-only policy; the syndicate alleges the opposite. Fixed in §2.1 | https://daraj.media/en/all-is-not-well-with-uber-lebanon/ |
| 24 | USJ has 9 Lebanese campuses plus Dubai | **confirmed** | 6 in Beirut (CSM, CFDSS, CST, CSH, CIS, Charles Corm) + CLN, CLS, CZB + USJ Dubai | https://www.usj.edu.lb/universite/campus.php |
| 25 | Parking: CST 500, CSH 200, CSM 200, Tripoli 100; CSS and CSM have none | **confirmed** | Page undated and self-contradictory on CSM. Teachers get permits from their institution's office. No fees listed | https://www.usj.edu.lb/etudiants/parking.php |
| 26 | USJ runs Entra; `net.usj.edu.lb` is a Managed domain | **confirmed + new fact** | **`usj.edu.lb` and `net.usj.edu.lb` are both "Managed" (not federated) and resolve to the same tenant `2ad96934-43e5-41c2-9761-f335fe214cc3`** (region scope AS). **One single-tenant app registration covers students and staff** | https://login.microsoftonline.com/common/userrealm/<login>@usj.edu.lb?api-version=2.1 ; https://login.microsoftonline.com/net.usj.edu.lb/v2.0/.well-known/openid-configuration |
| 27 | USJ size: ~12,000 students, 1,873 teachers, 500 staff (FR Wikipedia) | **wrong** | The FR Wikipedia infobox says "Étudiants : 11 000 (2011)" and "Effectif : 500"; 12,000 and 1,873 do not appear. Fixed in §5.1; ask Q-26 | https://fr.wikipedia.org/wiki/Universit%C3%A9_Saint-Joseph_de_Beyrouth |
| 28 | Expo push is free | **confirmed** | "There is no cost associated with sending notifications through Expo push notification service." Limits: 600 notifications/s per project and 100 per request. FCM and APNs credentials are still required | https://docs.expo.dev/push-notifications/faq/ ; https://docs.expo.dev/push-notifications/sending-notifications/ |
| 29 | RN RTL change needs a restart; forceRTL is not for production | **confirmed** | "Only meant for development and testing" | https://reactnative.dev/docs/i18nmanager |
| 30 | Expo `supportsRTL` config | **outdated** | RTL is **on by default in SDK 58+** (`supportsRTL: false` opts out). The runtime switch does **not work in Expo Go**. Fixed in §4.8 | https://docs.expo.dev/guides/localization/ |
| 31 | Liane is AGPL-3.0, React Native/Expo + Node | **confirmed** | TypeScript, not archived, last push 2026-04-03 | https://api.github.com/repos/oxymore-tech/liane |
| 32 | Carpoolear is GPL-3.0 | **wrong** (minor) | GitHub licence file says **LGPL-3.0**; the README says GPL 3.0. Still copyleft, so "study only" stands | https://api.github.com/repos/STS-Rosario/carpoolear |
| 33 | Emergency numbers 112 (police) and 140 (Red Cross) | **confirmed** (112) / secondary (140) | 112 is on the ISF site. 140, 175 (fire) and 125 (civil defence) come only from Wikipedia. The cited NNA page showed no numbers | https://www.isf.gov.lb/en ; https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers |
| 34 | Law 81/2018 (e-transactions and personal data) | **confirmed** | Signed 10 Oct 2018, in force 3 months after publication. See the missing-topics list for the declaration regime | https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf |
| 35 | UT Austin: reserved carpool spaces until 10 a.m. and USD 50 off per rider | **confirmed** | Also a Guaranteed Ride Home programme (2 Lyft rides per semester) | https://parking.utexas.edu/transportation/carpool |
| 36 | Klaxit: acquired by BlaBlaCar in 2023; 50+ local authorities and 350+ companies; drivers paid €2–4 per passenger | **confirmed** (acquisition, counts) / **unverifiable** (€2–4) | Announced 11 Apr 2023. The France Mobilités page gives only "from €0.10/km per passenger" as operating cost | https://newsroom.blablacar.com/news/blablacar-acquires-klaxit-to-strengthen-its-short-distance-carpooling-offer ; https://www.francemobilites.fr/solutions/klaxit-la-solution-covoiturage-domicile-travail |
| 37 | JetBrains "How to win a hackathon" (June 2026) advice | **confirmed** | By Katherine Druckman. Advice: problem first, working demo within ~90 s, pre-fill data, be transparent, cut scope | https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table/ |
| 38 | Timeline: W14 feature freeze "≈ Dec 20–27" | **wrong** (date arithmetic) | With W1 = Fri 25 Sep: W13 = Dec 18–24, **W14 = Dec 25–31**, W16 = Jan 8–14, then Jan 15–18 buffer. 18 Jan 2027 is indeed a Monday. Fixed in §8 | calendar computation |
| 39 | USJ logo (2016) = banyan tree of the CSM botanical garden; lianas = pluralism | **confirmed** | — | https://www.usj.edu.lb/universite/logo.php |

**Net effect on the strategy:** none of the core recommendations change. All of these still stand:
- Entra SSO without Sign in with Apple;
- report, block, filter, contact and delete as MUST features;
- no in-app payment;
- a non-profit cost-share with an admin kill switch;
- pickup points instead of addresses;
- the parking-perk pitch.

Four pitch-facing numbers must **not** be used as written: the Airbnb "7%", BlaBlaCar's 88/92/58, the USJ headcount and the Carpolo "7,000 users". Also correct two "precedent" framings: the Waze 2/day cap and Uber's licensed-only policy.

### Important missing topics (not covered above; each should become a research item or a question for El Bitar)

1. **Apple Developer Program cost versus the "free services" constraint.** Without a Mac, a real-iPhone demo needs TestFlight or ad-hoc builds, and those need a paid membership (USD 99/yr). **Accredited educational institutions can get a fee waiver**, but only for **free apps with no digital sales**. This argues for publishing under a **USJ organisation account with the waiver**. Add to Q-29 [V] https://developer.apple.com/support/membership-fee-waiver/
2. **Android developer verification (2026–2027).** Verification applies to installs from participating stores on certified devices: from **30 Sep 2026** in Brazil, Indonesia, Singapore and Thailand, and **globally in 2027**. "Limited distribution" accounts for students let an app reach **up to 20 devices** without ID or fee. This matters for how the demo APK and a post-adoption pilot are distributed [V] https://developer.android.com/developer-verification
3. **Law 81/2018 data-processing formalities.** Legal questions for Q-22:
   - **Art. 95** requires notifying the **Ministry of Economy and Trade** before processing personal data.
   - **Art. 94** exempts (4) processing of students by educational institutions for educational or administrative purposes and (7) processing with the person's prior consent.
   - **Art. 91** bars collecting data revealing health, genetic identity or sexual life, save listed exceptions.
   - **Art. 90** ties retention to the declared period.

   Which exemption covers a USJ-run carpool app? Is explicit consent at onboarding enough? [V, Law 81 PDF]
4. **The Apple review demo account versus USJ MFA.** Guideline 2.1 requires a working demo account. With Entra MFA, STI must provide a reviewer account that can pass MFA (or is excluded from it) on a *fictitious-data* tenant or environment. Add to Q-08 [I].
5. **Entra admin consent and claims.** Both domains share one tenant, so the app needs **one single-tenant registration** in USJ's tenant. STI may have to grant admin consent (tenant user-consent settings are unknown), and must configure **group or optional claims** for student / teacher / PSG. Add to Q-07/Q-09 [I, V for the tenant facts].
6. **Passenger insurance and liability in Lebanon.** Does the compulsory motor insurance cover passengers in a private car when costs are shared? Not researched; feeds Q-15.
7. **Law 243/2012 amendments** after 2012 were not checked. The fact-check read the original text only (law-firm copy), and a lawyer or USJ legal should confirm (Q-13).
8. **Minors.** Whether some USJ students are under 18 and any Lebanese rule on minors riding with unrelated adults. Not researched (Q-11).
9. **Apple HIG 44 pt target** and the NN/g "5 users" claim were not re-verified (low decision impact).
10. **USJ 2026–27 academic calendar** (January exam session, holidays): not verified, but it constrains W14–W16 (Q-35).
11. **Competitive field.** Whether other USJ teams, or a previous USJ carpool effort, exist. Also the status of the official USJ app: the cited store listings were not re-checked, because no URL was given (Q-28).
