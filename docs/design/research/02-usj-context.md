# 02 · USJ & Lebanon ground truth (research track 2)

Research date: **2026-09-25**. Researcher: Claude Code (read-only: public pages, public metadata endpoints, public DNS; no logins, sign-ups, forms or emails).
Source of truth for requirements: `../00-brief-verbatim.md` (competition page published 2026-09-23).

**Evidence labels used throughout**

| Label | Meaning |
|---|---|
| **VERIFIED** | I read it myself in a source during this session (URL given). |
| **INFERRED** | My reasoning from verified facts. Not stated anywhere. Treat it as a hypothesis. |
| **UNKNOWN** | Not found. It goes on the question list for M. Ibrahim El Bitar (§8) or on the unknowns list (§10). |

> **Method caveat.** Partway through this track the shared web-search budget for the session ran out. After that I did no general web searches. The later findings come from direct fetches of known URLs, official USJ PDFs, OpenStreetMap/OSRM, public DNS, Microsoft's public identity metadata, and the Apple and Google store APIs and pages. §6 (prior art at peer universities) is the weakest section as a result, and its gaps are listed in §10.

---

## 0. TL;DR: 15 facts that should shape the plan

1. **USJ runs one Microsoft Entra ID tenant: `2ad96934-43e5-41c2-9761-f335fe214cc3`.** Staff and teachers (`@usj.edu.lb`), students (`@net.usj.edu.lb`) and Hôtel-Dieu de France staff (`@hdf.usj.edu.lb`) all resolve to this same tenant. All three domains are **Managed**, meaning cloud authentication with no ADFS federation. VERIFIED (§3.1). The institutional SSO is therefore standard **OpenID Connect against Entra ID**.
2. **STI already runs at least one OIDC app against this tenant.** `moodle.usj.edu.lb` uses the Microsoft `auth_oidc` plugin and redirects to `login.microsoftonline.com/2ad96934…/oauth2/v2.0/authorize` with scopes `openid profile email offline_access`. VERIFIED. The same pattern is what we need, so asking STI for an app registration is a familiar request for them.
3. **`usj.edu` is a different university.** It is University of Saint Joseph in Connecticut, with its own Entra tenant `0ccbd4c2-…`, and it uses the same brand string "University of Saint Joseph". VERIFIED. Any access check based on email, domain or brand is an nOAuth-class bug. Pin **`tid`** and key users on **`tid`+`oid`**. Microsoft states explicitly that `email`, `preferred_username` and `upn` must not be used for authorization (VERIFIED, §3.5).
4. **Community size in 2024-25 was about 14,800 people:** 11,719 students, 2,456 teachers (548 tenured and 1,908 non-tenured) and 597 PSG. **62.6% of students are women.** VERIFIED from the rector's 2024-25 report. That scale is small for any modern stack, so "scalability" should be argued through clean architecture, not raw throughput.
5. **Campus geography.** Beirut has a walkable Rue de Damas cluster (CSM, CSH, CIS, Rectorat, all within about 300 m), with HDF about 0.7 km away and CSS Huvelin about 1.2 km away. The **CST at Mar Roukoz (Dekwaneh/Mkallès, Metn) is about 8–10 km east**. Three regional campuses are 35–80 km from Beirut, and there is one Dubai campus. Official coordinates come from USJ's own "Live map" KML (VERIFIED, §1).
6. **Deadline conflict.** The deadline, **Monday 2027-01-18 at 13:00, is the first day of semester 2**. Fall exams run **7–19 Dec 2026**. The university is closed from **24 Dec 2026 to 3 Jan 2027**, and 7–16 Jan 2027 has no classes. VERIFIED from the official 2026-27 calendar (CdU 224). In practice this gives about 10 build weeks, then 2 weak weeks, then about 4 weeks of polish time with a closed university (and probably no STI support) in the middle.
7. **Fuel prices nearly doubled in a year.** Gasoline was **LBP 141,700/L (about US$1.44–1.58/L) on 2026-09-21, up 90% year on year**, and diesel was up 104%. VERIFIED (aggregator). The brief's "frais de carburant" argument is stronger than when it was written. *[corrected in verification]* Use **≈US$1.58/L**. The market rate was still LBP 89,500/US$ on 2026-09-25, and the aggregator's US$1.44 comes from its own conversion. Prices are also **very volatile**: +14.7% in one month and +26.6% in three months. The aggregator ties this to "the Iran war". Treat every figure as a snapshot and keep it admin-configurable.
8. **Parking is scarce.** The legacy student-parking page lists about **1,000 official spaces** for about 14.8k people: CST 500, CSH 200, CSM 200, Tripoli 100. It also says the social-sciences campus has no parking, and the page contradicts itself about CSM. VERIFIED. Carpool-priority parking is a natural incentive for USJ to offer.
9. **Public transport is not an alternative.** Rail is defunct. A new public bus network started in August 2024 with 7 of 11 planned lines running. The World Bank's US$225.2M Greater Beirut Public Transport project (BRT) is **Closed** (approved 2018, closing date 2023-12-31). In Numbeo's Beirut survey, 81% of commuters use a car, with an average of 39 min for 18 km one way. VERIFIED, but Numbeo's sample is small.
10. **BlaBlaCar does not operate in Lebanon.** Its Wikipedia country list excludes Lebanon, and its App Store listing is Europe-focused. Ride-hailing is present: Uber, Bolt, inDrive, Allo Taxi, Taxi Beirut. The one Lebanese "service" ride-sharing app (SERVICE by STEER Sarl, 2024) shows almost no traction. A **women-only ride app (HEYA RIDE)** has real traction. VERIFIED via App Store API. I found **no Lebanese university carpool app** in either store (weak negative evidence).
11. **The official "USJ" mobile app is gone.** Both the Play Store (`com.usjapp`) and the App Store (`id828959889`) listings return 404. The only current USJ-branded app, "USJ FMD" (Faculty of Dental Medicine, released 2026-05), is **published under a vendor account (Tomorrow SARL / SeraphCare)**. VERIFIED. So it is unknown whether USJ has its own Apple and Google developer accounts. Ask.
12. **STI's visible stack.** It is Microsoft-centric: M365 (Exchange Online, Teams/Lync records, OneDrive), Entra ID, Power Apps (the "Annuaire USJ" directory is a Power App in the tenant) and Microsoft Forms. Alongside that are PHP portals with LDAP login (`etudiants.`, `enseignant.`), Moodle, a Drupal 10 website, a WordPress blog (CINIA), Jira Service Management for the helpdesk, and an F5 BIG-IP-style WAF in front of on-prem hosts in `185.185.176.0/24`. Mostly VERIFIED, with the WAF/F5 part INFERRED from cookie names. *[corrected in verification]* The WAF is now observed directly. Plain `curl` GETs to usj.edu.lb pages return a bot-challenge page ("Support ID …", the F5 ASM block-page format) that names the **STI security contact `sti-sec@usj.edu.lb`, tel. 01/421000 ext. 6666**.
13. **The organizer is technical.** M. Ibrahim El Bitar is listed as an **associate professor at INCI**, the national institute of telecoms and computer science located at CST. His research is in SOA, semantic web and AI (ResearchGate/DeepAI snippets). Expect him to judge architecture, APIs and security seriously. VERIFIED for the INCI listing; the research interests come from snippets only. *[corrected in verification]* OpenAlex metadata now corroborates this. One profile (Lebanese University / LIP6) covers SOA, web services and semantic web. A **USJ-affiliated** profile lists a 2025 IEEE paper, *"Contextual Embedding and Deep Neural Network Pipeline for Robust SQL Injection Detection and Categorization"* (doi:10.1109/etecom66111.2025.11319095), and a "Green LLMs" environmental-cost paper. So **injection defences and green metrics are his own research topics**. Name-based author matching can be imperfect.
14. **Sustainability is part of USJ's current narrative.** A new rector, Fr. François Boëdec SJ, took office on 2026-01-05. USJ received Laudato Si' Action Platform recognition and publishes an SDG report. That report (2021–2024) has **zero mentions of transport, commuting or carpooling**, so the app can give USJ its first measurable SDG 11/13 mobility indicator (INFERRED opportunity). *[corrected in verification]* The report covers SDGs 1, 3, 4, 5, 8, 10, 11, 16 and 17 and has **no SDG 13 section**. Frame the app first as a new indicator under **SDG 11**, which USJ already reports, and treat SDG 13 as an addition. The report's only CO₂ metric is the TotalEnergies solar project, "550 tons of CO2 emissions per year". That is a good model for a "CO₂ avoided per year" KPI. Note that the competition page itself is tagged SDG 4. USJ also has a **road-safety chair and Master (MANSER, ESIB)**, a natural ally for the safety features (VERIFIED).
15. **Security context.** The 2024-25 academic year was "marked by war" in the South, and USJ moved some teaching online or hybrid (VERIFIED, rector's report). Location privacy, trip sharing with trusted contacts and an SOS button matter here. Lebanese emergency numbers: 112 or 999 (police), 140 (Red Cross ambulance), 175 (fire), 125 (civil defense). VERIFIED (Wikipedia).

---

## 1. USJ campuses and sites (verified 2026-09-25)

### 1.1 Official list

The official campus page (Drupal site, 2026) lists **6 campuses in Beirut, 3 regional campuses and 1 in Dubai**. Its intro text still says "5 Campus à Beyrouth", but it lists 6. The 2024-25 rector's report confirms "6 Campus à Beyrouth", the sixth being Campus Charles Corm, inaugurated during the 150th anniversary. Sources: [usj.edu.lb/fr/universite/campus](https://usj.edu.lb/fr/universite/campus), [legacy campus.php](https://www.usj.edu.lb/universite/campus.php), [Rapport du Recteur 2024-25](https://usj.edu.lb/sites/usj/files/2026-06/24-25.pdf).

**Coordinates.** The primary source is USJ's own public Google My Maps, "USJ Live map", linked from the campus page ([viewer](https://www.google.com/maps/d/viewer?mid=1y7PR6p5pwJP-uuInoXapj6fl8SjRM1JY), [KML export](https://www.google.com/maps/d/kml?mid=1y7PR6p5pwJP-uuInoXapj6fl8SjRM1JY&forcekml=1)). Where noted I cross-checked with OpenStreetMap Nominatim ([nominatim.openstreetmap.org](https://nominatim.openstreetmap.org/)).

| Code | Campus | Official address | Lat, Lng (source) | Institutions (official page 2026; Live-map differences noted) | Official parking |
|---|---|---|---|---|---|
| **CSM** | Campus des sciences médicales | Rue de Damas, Beyrouth (Achrafieh/Nasra side) | **33.882245, 35.512211** (Live map). OSM: 33.8826, 35.5120 | Faculté de médecine, École de sages-femmes, Inst. physiothérapie, psychomotricité, orthophonie, ergothérapie, ISSP (santé publique), Faculté de pharmacie, ETLAM, Faculté de médecine dentaire, Faculté des sciences infirmières. *(Live map places physio, ortho, psychomotricity and ergotherapy at CIS instead.)* | "200 places", but the same page also says CSM has no parking (contradiction) |
| **CSH** | Campus des sciences humaines | Rue de Damas (Rue Père Chanteur) | **33.881037, 35.511663** (Live map; OSM 33.8810, 35.5116) | FLSH Ramez G. Chagoury, ILO, ESTS/ELFS, IESAV, ESMOD, FdLT, ETIB, Fsédu, ILE, FSR, ISSR, IEIC | 200 |
| **CIS** | Campus de l'innovation et du sport | Rue de Damas | **33.880428, 35.514767** (Live map) | CINIA (digital innovation and AI centre), Centre académique japonais, Centre professionnel de médiation, Institut Confucius, Université pour tous, Centre sportif USJ, Musée MIM, Pôle Technologie Santé. *(Live map also lists FSE, the four rehab institutes and **Chaire MANSER, road-safety management**.)* | not listed |
| **Rectorat** | Rectorat | Rue de Damas, B.P. 17-5208 Mar Mikhaël, Beyrouth 1104 2020 | **33.880651, 35.513433** (Live map) | Central administration (and probably STI, INFERRED) | not listed |
| **CFDSS / CSS** | Campus François Debbané des sciences sociales ("Huvelin") | Rue Huvelin (near Rue Monnot) | **33.890227, 35.508482** (Live map; OSM Rue Huvelin 33.8901, 35.5095) | Faculté de droit et des sciences politiques, ISP, FSE, Faculté de gestion et de management (USJ Business School), IGE, ISSA, ISEB. *(Live map puts IGE at CST and ESMOD, CAJAP and CPM here.)* | **None.** Paid private lots nearby |
| **JES** | Quartier jésuite (Église Saint-Joseph, Bibliothèque Orientale, Musée de préhistoire, UPT, Théâtre Monnot) | Rue de l'Université St-Joseph / Monnot | **33.891201, 35.508668** (Live map) | Culture and heritage sites next to CSS | n/a |
| **CCC** | Campus Charles Corm | Rue Habib Pacha Saad, Beyrouth | ≈ **33.8814, 35.5150** (OSM "Fondation Charles Corm"; not on Live map) | Fondation Charles Corm, Maison de l'Ancien, alumni federation (FAA), Bureau des anciens. The site is the former 1929 Ford Motor Co. Middle-East HQ with a 40,000 m² garden. **Mostly alumni and administrative, so a low commuter load** (INFERRED) | not listed |
| **HDF** | Hôtel-Dieu de France (university hospital) | Rue Alfred Naccache, Achrafieh | **33.881661, 35.519703** (Live map; OSM 33.8820, 35.5189) | USJ university medical centre. Medical students, residents and nurses rotate here. Separate staff. Its e-mail domain `hdf.usj.edu.lb` is in the USJ tenant (§3) | n/a |
| **CST** | Campus des sciences et technologies | Mar Roukoz, Mkallès/Dekwaneh (Metn), tel. +961 1 421 302 | **33.865221, 35.563135** (Live map; OSM Faculté des sciences 33.8649, 35.5644) | Faculté d'ingénierie et d'architecture, **ESIB**, ESAB (architecture), ESIAM (agronomy), **INCI** (the organizer's institute), Faculté des sciences | **500** (largest) |
| **CLN** | Campus du Liban Nord | Ras Maska, Koura (Tripoli area) | **34.401024, 35.830723** (Live map). Not tagged in OSM (neighbour: LIU Ras Maska 34.3967, 35.8427) | FGM, FLSH, ILE, FS (maths, SVT/biochem), Fsédu, languages centre, CPM | "CEU de Tripoli 100 places" |
| **CLS** | Campus du Liban Sud R.P. André Masse s.j. | Bramieh / Hlalieh (Tell el-Baida), Saïda | **33.570530, 35.396683** (Live map; OSM 33.5708, 35.3965) | FGM, FLSH (lettres françaises), FS (SVT/biochem), FdL | not listed |
| **CZB** | Campus de Zahlé et de la Békaa | Hazerta, Zahlé | OSM building "USJ zahle": **33.8577, 35.8839**. Live-map pin: 33.846256, 35.901952 (about 2 km away, possibly a stale pin; CHECK) | ESIAM, ESIA (agri-food), ESIB branch, FGM, FdL | not listed |
| **Dubai** | Saint Joseph University Dubai (CEU Dubaï) | Dubai International Academic City, Block 11, P.O. Box 345008 | **25.124802, 55.409637** (Live map) | FDSP (LLB, LLM), ETIB (MA translation), UPT Dubai | n/a |

Also listed but outside carpool scope: USJ-CI in Abidjan, Côte d'Ivoire (a separate institution with a separate Entra tenant, §3), and administrative offices in Paris and Houston (rector's report 2024-25, VERIFIED).

**Discrepancy flag.** The official campus page and the older Live map disagree about which campus some institutes sit on (rehabilitation institutes, FSE, IGE, ESMOD). **The app's seed data must come from STI or the rectorat, not from us.** This is on the question list.

### 1.2 Distances that matter (OSRM free-flow, no traffic)

These are computed with the public OSRM demo router ([router.project-osrm.org](https://router.project-osrm.org/)) between the coordinates above. **Peak-hour times in Beirut are typically 2–4× these (INFERRED).** Numbeo reports an average one-way commute of 39 min for 18 km.

**Inter-campus**

| From → To | km | min (free-flow) | Why it matters |
|---|---|---|---|
| CST Mar Roukoz → CSM Rue de Damas | 8.3 | 10 | The main intra-Beirut inter-campus axis. Teachers teach on both sites, and students take elective UEs across campuses (INFERRED) |
| CST → CSS Huvelin | 9.8 | 13 | |
| CST → HDF | 8.2 | 10 | |
| CSM → CSS Huvelin | 1.2 | 3 | Walkable, so carpooling is irrelevant for this hop |
| CSM → HDF | 0.7 | 1 | Walkable |
| CST → CZB Zahlé | 53.2 | 45 | Over the Dahr el-Baidar mountain road. **Beirut-based teachers commuting to regional campuses are the best recurring carpool use case** (INFERRED) |
| CSM → CLS Saïda | 43.4 | 35 | Southern coastal highway, a war-affected region in 2024-25 |
| CSM → CLN Ras Maska | 79.6 | 65 | Northern coastal highway (Jounieh, Jbeil, Batroun) |

**Typical home hubs → the two big Beirut poles**

| Hub | → CST (km / min) | → CSM (km / min) |
|---|---|---|
| Jounieh (Kesrouan) | 20.8 / 22 | 18.7 / 16 |
| Jbeil | 40.6 / 38 | 38.5 / 32 |
| Batroun | 56.9 / 50 | 54.8 / 44 |
| Antelias (coastal Metn) | 13.7 / 16 | 11.6 / 10 |
| Broummana (upper Metn) | 10.2 / 18 | 16.3 / 17 |
| Baabda | 10.5 / 15 | 7.5 / 8 |
| Hazmieh | 8.6 / 14 | 5.9 / 7 |
| Aley | 18.8 / 21 | 17.2 / 15 |
| Damour (south coast) | 25.9 / 24 | 20.2 / 16 |
| Achrafieh (Sassine) | 10.4 / 14 | 2.2 / 4 |
| Hamra | 14.5 / 18 | 4.1 / 6 |
| Zahlé city | 52.6 / 46 | 51.0 / 40 |
| Saïda city | 49.2 / 42 | 43.4 / 34 |
| Tripoli | 87.1 / 73 | 85.1 / 66 |

**Implications (INFERRED).**
- **Model the Beirut cluster as one destination group.** "Rue de Damas cluster" should be a single option with sub-drop-offs (CSM, CSH, CIS, Rectorat, HDF), and CSS should be a separate nearby stop. CST is the second pole.
- **Corridors to cover in fictitious demo data.** Kesrouan and coastal highway (Jounieh, Dora, Beirut); Metn (Broummana, Beit Mery, Mkallès, **CST sits on this axis**); Baabda/Hazmieh (Sayyad, Damascus Road); Aley (Damascus highway); the south (Damour, Khaldeh). Plus the three regional runs.
- **CST is uphill in Dekwaneh and ESIB/INCI is there.** It is the campus where the organizer works, so a demo scenario centred on CST will read as authentic.

---

## 2. Population (for scale planning)

Official "Chiffres clés" from the rector's annual reports (VERIFIED): [2024-25 report (published 2026-06)](https://usj.edu.lb/sites/usj/files/2026-06/24-25.pdf), p.18–21; [2023-24 report](https://www.usj.edu.lb/pdf/rapport-recteur/23-24.pdf), p.14–17.

| Population | 2024-25 | 2023-24 |
|---|---|---|
| Students, degree cycles (1er, 2e, 3e cycle) | **9,418** (5,646 W + 3,772 M) | 9,426 (5,645 W + 3,781 M) |
| Students, other programs (DU, continuing ed., certificates) | 2,301 (1,690 W + 611 M) | 2,732 (1,941 W + 791 M) |
| **Students, total** | **11,719** (62.6% women) | 12,158 (62.4% women) |
| Teachers, tenured ("cadrés") | 548 (288 W + 260 M) | 499 (267 W + 232 M) |
| Teachers, non-tenured ("non-cadrés", mostly part-time) | 1,908 (981 W + 927 M) | 1,898 (955 W + 943 M) |
| **Teachers, total** | **2,456** | 2,397 |
| **PSG (personnel des services généraux)** | **597** (394 W + 203 M) | 593 (387 W + 206 M) |
| **Community total (students + teachers + PSG)** | **≈ 14,772** | ≈ 15,148 |
| Structure | 13 faculties, 14 institutes, 9 schools, 13 chairs | 13 faculties, 10 institutes, 11 schools |

Other context. Wikipedia gives similar but undated figures: 11,550–12,650 students, about 2,000 academic staff and 598 support staff ([Wikipedia](https://en.wikipedia.org/wiki/Saint_Joseph_University_of_Beirut)). **The per-campus breakdown is UNKNOWN**, and so is the **HDF hospital staff headcount**. HDF staff are not included in PSG.

**Scale scenarios (INFERRED; for the architecture section of the docs)**

| Adoption of community | Registered users | Plausible daily active users (about 30%) | Morning-peak load (07:00–08:30) |
|---|---|---|---|
| 5% (pilot) | ~740 | ~220 | tens of searches per minute |
| 15% (good) | ~2,200 | ~660 | ~100 searches per minute |
| 30% (excellent) | ~4,400 | ~1,300 | a few hundred per minute, with bursts at class start times |

Conclusions:
- **Any Postgres-backed stack handles this comfortably.** The scaling story is about statelessness, horizontal API scaling, geospatial indexes (PostGIS), push fan-out and multi-campus configuration, not throughput.
- **Non-tenured teachers commute differently.** They are 78% of the teaching body and often teach at several universities (INFERRED), so their schedules are irregular and they favour one-off rides over recurring ones.
- **Women are 62.6% of students.** That makes gender-aware safety options first-class (§5.5).

---

## 3. Identity and IT: what USJ actually runs

### 3.1 Public identity metadata: what came back, verbatim where it matters

**OIDC discovery** (plain GET, no authentication):
`https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration`, and the same for `net.usj.edu.lb`. Both return the **same tenant**:

```
issuer                 : https://login.microsoftonline.com/2ad96934-43e5-41c2-9761-f335fe214cc3/v2.0
authorization_endpoint : https://login.microsoftonline.com/2ad96934-43e5-41c2-9761-f335fe214cc3/oauth2/v2.0/authorize
token_endpoint         : https://login.microsoftonline.com/2ad96934-43e5-41c2-9761-f335fe214cc3/oauth2/v2.0/token
jwks_uri               : https://login.microsoftonline.com/2ad96934-43e5-41c2-9761-f335fe214cc3/discovery/v2.0/keys
userinfo_endpoint      : https://graph.microsoft.com/oidc/userinfo
scopes_supported       : openid, profile, email, offline_access
id_token_signing_alg   : RS256
tenant_region_scope    : AS
cloud_instance_name    : microsoftonline.com
```

The v1 endpoint (`/usj.edu.lb/.well-known/openid-configuration`) returns issuer `https://sts.windows.net/2ad96934-43e5-41c2-9761-f335fe214cc3/`.

**Home-realm discovery** (`getuserrealm.srf?login=test@<domain>&xml=1`):

| Domain | NameSpaceType | IsFederatedNS | FederationBrandName | Tenant |
|---|---|---|---|---|
| `usj.edu.lb` | **Managed** | false | University of Saint Joseph | 2ad96934-43e5-41c2-9761-f335fe214cc3 |
| `net.usj.edu.lb` | **Managed** | false | University of Saint Joseph | 2ad96934-… (same) |
| `hdf.usj.edu.lb` | **Managed** | false *[corrected in verification]* | University of Saint Joseph | 2ad96934-… (same) |
| `usj.edu` | Managed | — | University of Saint Joseph | **0ccbd4c2-a9d7-4aac-b135-dbfde410e0e0, a different tenant** (University of Saint Joseph, Connecticut, USA; its MX is Barracuda) |
| `usj-ci.edu.ci` | Managed | — | ACADEMIE IVOIRIENNE DES SCIENCES (USJCI) | 0f7a4e97-… (separate) |

**Public DNS** (via Google DNS-over-HTTPS, `dns.google/resolve`):

| Record | Value | Meaning |
|---|---|---|
| MX usj.edu.lb | `0 usj-edu-lb.mail.protection.outlook.com.` | Exchange Online |
| MX net.usj.edu.lb | `0 net-usj-edu-lb.mail.protection.outlook.com.` | Exchange Online (students) |
| MX hdf.usj.edu.lb | Exchange Online + `webmail.hdf.usj.edu.lb` | Hospital mail, hybrid |
| TXT usj.edu.lb | `MS=ms31693612`, `v=spf1 ip4:185.185.176.42 include:spf.protection.outlook.com -all`, `d365mktkey=…`, Atlassian and Google site-verification, Cisco CI, HARICA | M365 tenant ownership, Dynamics 365 Marketing key (INFERRED: D365 used for comms), Atlassian cloud, a HARICA certificate authority |
| DKIM selector1 | `selector1-usj-edu-lb._domainkey.testusjedu.onmicrosoft.com.` | The tenant's initial domain is **`testusjedu.onmicrosoft.com`** |
| lyncdiscover / sip | `webdir.online.lync.com` / `sipdir.online.lync.com` | Skype for Business/Teams online |
| autodiscover | `autodiscover.outlook.com` | Exchange Online |
| _dmarc | `v=DMARC1; p=quarantine; rua=mailto:dmarc@usj.edu.lb` | E-mail sent "from @usj.edu.lb" by our app **must** go through USJ's M365 or it will be quarantined |
| NS | `ns1/ns2.usj.edu.lb`, `ns4.westeurope.cloudapp.azure.com` | Some Azure presence |

**Conclusion.** USJ is on **Microsoft 365 with Entra ID**, not Google Workspace. The Google TXT records are Search Console verification only. VERIFIED.

### 3.2 Existing USJ systems observed (public landing pages only)

| System | URL | Observed | Auth observed |
|---|---|---|---|
| Moodle (courses) | `moodle.usj.edu.lb` | Moodle, custom theme `usjmoodleboostchildtheme` | Button "Microsoft Office (USJ)" goes to `auth/oidc`, which **303-redirects to Entra tenant 2ad96934… with client_id `97a25c72-51d2-44cd-a46d-cc24b0674707`, scopes `openid profile email offline_access`, response_mode `form_post`**. VERIFIED |
| USJ Online (open learning) | `online.usj.edu.lb` | Moodle | OAuth2 buttons "Google Account" and "Microsoft Account" (a public-facing platform) |
| Student portal "Mon USJ" | `etudiants.usj.edu.lb` (also `etudiant.`, `student.`, `inscription.`) | PHP (PHPSESSID), "© 2023 … Service de Technologie de l'Information … sti@usj.edu.lb" | Own login form "Matricule étudiant / Email + Mot de passe". Links to `login.microsoftonline.com` and `myaccount.microsoft.com` |
| Password change | `services.usj.edu.lb/change_password.php` | PHP | The USJNET guide says students always change passwords via the student portal, so **passwords are mastered on-prem and synced to Entra** (INFERRED: AD with Entra Connect) |
| Teacher/employee portal | `enseignant.usj.edu.lb` (`employe.` redirects here) | PHP, "USJ 2024", STI footer | Form login "**LDAP/Email** + mot de passe", so an on-prem LDAP/AD exists. VERIFIED |
| Webmail | `mail.usj.edu.lb` | Meta-refresh to `https://outlook.office.com/usj.edu.lb` | M365 |
| Directory "Annuaire USJ" | `apps.powerapps.com/play/e/default-2ad96934-…/a/81ad940a-…` | **Power Apps** canvas app in the USJ tenant | Entra |
| Forms | `forms.office.com/…` | Microsoft Forms used on the website | Entra |
| Helpdesk | `helpdesk.usj.edu.lb` redirects to `helpdesk-usj.atlassian.net` | **Jira Service Management (Atlassian Cloud)** | Atlassian ID |
| Website | `usj.edu.lb` | **Drupal 10** | — |
| CINIA blog | `cinia.blogs.usj.edu.lb` | WordPress | — |
| Online admission | `admission-enligne.usj.edu.lb` | Custom | — |
| Wi-Fi | 802.1x WPA/WPA2 + **eduroam**, login `@usj.edu.lb` / `@net.usj.edu.lb` | — | Same credentials |
| Edge/WAF | Cookies `TS01xxxxxx` on usj.edu.lb, moodle, etudiants and others | F5 BIG-IP ASM/Advanced WAF signature (INFERRED). *[corrected in verification]* Scripted GETs now receive a bot-challenge page with a "Support ID" and the contact "STI au 01/421000 ext 6666 ou sti-sec@usj.edu.lb" (observed 2026-09-25). **Automated scraping of USJ pages for seed data will be blocked, so seed data must come from STI.** Moodle's CSP also names `frame-ancestors https://sis-dev.usj.edu.lb`, which may point to a student information system under development (INFERRED; ask) | — |

Sources: [student IT services page](https://usj.edu.lb/etudiants/wifi.php), [USJNET Office 365 guide (PDF)](https://mail.usj.edu.lb/office365.pdf) (VERIFIED: "le login <login>@net.usj.edu.lb", password change "toujours à travers le portail https://etudiant.usj.edu.lb", support `adm-mail@usj.edu.lb`), and the 2024-25 rector's report, which mentions "USJ en ligne, Moodle, Teams" as the platforms used during the war.

**E-mail formats.** Students use `…@net.usj.edu.lb` (VERIFIED, USJNET guide). Staff and teachers use `…@usj.edu.lb` (VERIFIED: the organizer is `<organiser>@usj.edu.lb`; `sti@usj.edu.lb`, `adm-mail@usj.edu.lb`). Hospital staff use `…@hdf.usj.edu.lb` (VERIFIED by MX and realm). The exact local-part format (for example `prenom.nom`) is UNKNOWN and irrelevant if we key on `oid`.

### 3.3 STI (Service des technologies de l'information)

- **Public signals.** The footer of the student and teacher portals reads "Service de Technologie de l'Information", contact `sti@usj.edu.lb` (VERIFIED). Mail administration is `adm-mail@usj.edu.lb` (VERIFIED). The ticketing system is Jira Service Management (VERIFIED). No public STI page, organisation chart or director name was found (UNKNOWN).
- **Likely stack STI maintains (INFERRED from the table above).**
  - Microsoft-first identity and collaboration: Entra ID, Exchange Online, Teams, Power Platform, Forms, possibly Dynamics 365 Marketing.
  - On-prem AD/LDAP synced to Entra (PHS or PTA; "Managed" means no ADFS).
  - PHP/LAMP in-house portals, Moodle (PHP), Drupal 10 (PHP), WordPress, and on-prem servers behind an F5 WAF with a HARICA certificate authority.
  - Some Azure presence (an Azure DNS name server).
- **What this implies for "maintenability" (INFERRED).**
  1. STI is fluent in OIDC/Entra app registrations, because Moodle already uses one. SSO is not an exotic ask.
  2. STI's own code is PHP. A TypeScript/Node or other mainstream open-source stack is acceptable, but the handover docs must be exceptional. **Ask STI which runtime and database they prefer** before locking the backend.
  3. They may prefer self-hosting on-prem (a Docker Compose deliverable) or in Azure. Design the backend to be portable: Postgres, containers, env-based config, no vendor lock-in.
- **Relevant internal units.** **CINIA** (Centre de l'innovation numérique et de l'IA, at CIS; it succeeded UNTE) is a likely ally or evaluator for "innovation" (VERIFIED existence). **INCI** (organizer's institute, CST) and **ESIB/MANSER** (road safety) are also relevant.

### 3.4 Existing USJ mobile apps

| App | Store IDs | Publisher | Status 2026-09-25 |
|---|---|---|---|
| "USJ" (official news, notifications, institutions) | Play `com.usjapp`; App Store `id828959889` | "Saint Joseph's University" / USJ | **404 on Play (gl=LB/US/FR) and on the App Store (lb/us/ae); iTunes lookup returns 0 results.** It still appears in search-engine snippets, so it has been **delisted recently** (INFERRED) |
| "USJ FMD" (Faculty of Dental Medicine clinical companion: schedules, QR check-in, patient records, approvals) | Play `com.seraphcare.usj` (1+ downloads, updated 2026-07-24); App Store id 6761489704 (released 2026-05-29, v1.0.1) | **Tomorrow SARL (SeraphCare)**, an external vendor account | Live |

Implications:
- USJ outsources some apps and publishes them under vendor accounts. We cannot assume USJ has an Apple Developer or Google Play Console account. **Ask** (§8, Q-D3).
- The retired official app leaves a gap. A well-built carpool app could become a flagship USJ app. This is a narrative point, INFERRED.

### 3.5 SSO design constraints that follow (feeds the architecture track)

- **Protocol.** Authorization Code + PKCE with Entra ID v2 endpoints for tenant `2ad96934-43e5-41c2-9761-f335fe214cc3`, from the mobile app via the system browser. This is the same OIDC Moodle uses (VERIFIED pattern).
- **Authorization keys.** Microsoft's guidance ([Secure applications by validating claims](https://learn.microsoft.com/en-us/entra/identity-platform/claims-validation), VERIFIED) says:
  - Always check that the **`tid`** matches the expected tenant.
  - Use **`tid`+`oid`** as the user key.
  - "Never use claims like `email`, `preferred_username` or `unique_name` to store or determine whether the user … should have access"; `upn` is also unreliable.
  - Authorize **via groups or app roles** rather than "anyone in the tenant", because a tenant-plus-`oid` check can also admit service principals.
- **Domain trap.** `usj.edu` (Connecticut) shares the brand name and has a different tenant. Hard-code `tid`; never do suffix matching on email.
- **Supabase Auth**, if chosen, supports a single-tenant "Azure Tenant URL" and recommends the optional **`xms_edov`** claim because "Microsoft Entra ID can send out unverified email domains in certain cases" ([Supabase docs](https://supabase.com/docs/guides/auth/social-login/auth-azure), VERIFIED).
  - *[corrected in verification]* **Scope of the risk.** The docs add that the unverified-domain case applies only when the app's `authenticationBehaviors` allows unverified domains, so "most OAuth apps are not susceptible". Supabase also **requires** Azure to return an email, so the `email` scope is mandatory.
  - **Issuer pinning.** In the Supabase Auth source ([azure.go](https://raw.githubusercontent.com/supabase/auth/master/internal/api/provider/azure.go)), setting a tenant-specific URL makes the server **reject ID tokens from any other issuer**. This enforces the `tid` pin at login.
  - **Identity key.** In [oidc.go](https://raw.githubusercontent.com/supabase/auth/master/internal/api/provider/oidc.go), Supabase keys the identity on `sub`, not `oid`. Other Azure claims such as `tid` and `oid` are copied into `custom_claims` inside **user_metadata**.
  - **Consequence.** The Supabase RLS docs warn that `user_metadata` "can be modified by authenticated end users" ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)). **Never authorize on `user_metadata.custom_claims.tid/oid`.** Copy `tid`, `oid` and the role into a server-owned table or `app_metadata` at sign-up (for example with a trigger or an Auth hook), and write RLS policies against that copy. (VERIFIED sources; the mitigation is INFERRED.)
- **Roles (student / teacher / PSG / moderator / admin).** Deriving roles from the UPN domain (`net.` means student) is acceptable for display or defaults only. For real RBAC, ask STI whether Entra **groups or app roles** exist, or whether attributes such as `employeeType`, `department` or `companyName` are populated. (Q-A3)
- **Scope of "USJ community".** The same tenant contains **HDF hospital staff**. Should they have access? And what about Dubai, alumni and graduating students? (Q-A5, A6)
- **Demo with fictitious data.** The brief requires fictitious data for dev, test and demo, but also real SSO. The winning approach is probably to make everything tenant-configurable: develop and demo against a **separate test Entra tenant** populated with fake users (or a local OIDC mock such as Keycloak), and switch to USJ's tenant ID in config at deployment. Confirm this with El Bitar (Q-A1). INFERRED.

---

## 4. Academic calendar 2026–2027 (official) and deadline conflicts

Source (VERIFIED): **[Calendrier de l'année universitaire 2026-2027 (PDF)](https://www.usj.edu.lb/pdf/calendrier27.pdf)**, "Approuvé par le CdU 224 en date du 18 juin 2025". It applies to all institutions except the Faculté de droit et des sciences politiques, which has its own provisions. Holiday list from **[usj.edu.lb/fr/universite/calendrier](https://usj.edu.lb/fr/universite/calendrier)**. I read the colour coding of the PDF cells programmatically: the legend distinguishes fêtes nationales, fêtes chrétiennes, fêtes musulmanes, congé, pas de cours, congé et/ou permanences, and jour ouvrable.

### 4.1 Key dates from today to 2027-02-28

| Date (weekday) | Event | Type |
|---|---|---|
| Mon 24 Aug 2026 | Rentrée administrative | — |
| Mon 31 Aug 2026 | **Semester 1 starts** (week 1 = 30 Aug) | — |
| **Fri 25 Sep 2026 (today)** | End of **week 4** of semester 1 | — |
| Sun 1 Nov 2026 | Toussaint (week 10) | Holiday on a Sunday |
| Sun 22 Nov 2026 | **Independence Day** (week 13) | National holiday on a Sunday |
| 29 Nov – 5 Dec 2026 | Week 14, **the last teaching week** | — |
| **Mon 7 – Sat 19 Dec 2026** | **Semester 1 exams** (Sat 12 Dec = language exams) | Exams |
| Mon 21 – Wed 23 Dec 2026 | Working days, no exams | Jour ouvrable |
| **Thu 24 Dec 2026 – Sun 3 Jan 2027** | **Christmas and New Year congé** (return Mon 4 Jan) | Congé, "sous réserve des permanences fixées par chaque institution" |
| Fri 25 Dec 2026 | Christmas | Holiday |
| Fri 1 Jan 2027 | New Year | Holiday |
| Mon 4 – Tue 5 Jan 2027 | Working days | — |
| Wed 6 Jan 2027 | **Armenian Orthodox Christmas** (also Epiphany) | Holiday |
| Thu 7 – Sat 16 Jan 2027 | **"Pas de cours"**: no classes, offices open (intersession) | — |
| Sun 17 Jan 2027 | Week 1 of semester 2 | — |
| **Mon 18 Jan 2027, 13:00** | **Semester 2 starts, and the competition DEADLINE** | — |
| Tue 9 Feb 2027 | Saint Maron | Holiday |
| Sun 14 Feb 2027 | Rafic Hariri memorial day (national commemoration; **not** on USJ's holiday list) | Observance ([Wikipedia](https://en.wikipedia.org/wiki/Public_holidays_in_Lebanon)) |
| ~8 Feb to ~8 Mar 2027 *[corrected in verification]* | **Ramadan 1448**. The Umm al-Qura table on [Wikipedia](https://en.wikipedia.org/wiki/Ramadan) gives 8 Feb – 8 Mar 2027; USJ's "Fitr* 10–11 mars" is starred as to be confirmed | Affects ride timing (iftar), probably during the handover period |
| 10–11 Mar 2027 | Eid al-Fitr (*date to be confirmed) | Holiday |

No USJ or national holiday falls on a weekday between 25 Sep and 22 Dec 2026 (VERIFIED from the cell colours). Mawlid (26 Aug 2026) has already passed.

### 4.2 Conflicts and planning consequences (INFERRED)

- **The deadline is the first morning of semester 2.** Submitting at 13:00 that day while classes restart is risky. **Target submission for Thu 14 or Fri 15 Jan 2027**, and ask whether early submission and later updates are allowed (Q-E3).
- **The student's own finals run 7–19 Dec.** Plan a **feature freeze by about Sat 5 Dec**, with only light work during exams.
- **The university is closed 24 Dec – 3 Jan.** STI and El Bitar are likely unreachable. Every dependency on STI (app registration, redirect URIs, test accounts, hosting decision) must be requested by early October and closed before about Fri 18 Dec. If we plan to demo real USJ SSO, the redirect-URI configuration has to be done before the congé.
- **The best polish window is 20 Dec – 16 Jan**, about 4 weeks without classes: docs, user guide, video demo, security write-up, load test.
- **The handover (4–6 weeks after results) probably falls in Feb–Mar 2027**, which overlaps Ramadan and semester-2 coursework. Ask for the results date (Q-E1).
- The **Law faculty (FDSP) runs its own calendar.** Users from FDSP will have different exam and holiday patterns, so recurring-trip templates should allow per-date exceptions.

---

## 5. Commute reality

### 5.1 Mode share and traffic

- **Numbeo, Beirut** ([numbeo.com/traffic/in/Beirut](https://www.numbeo.com/traffic/in/Beirut)), VERIFIED but based on only 70 contributors (last update 2025-03-24): car 81.4%, bus 7.1%, walking 5.7%, working from home 4.3%, motorcycle 1.4%, bicycle 0%, train 0%. Average one-way commute is **39.3 min for 18 km**, and car users average 41 min. Traffic index 188.6, inefficiency index 219.8.
- **Public transport** ([Wikipedia, Transport in Lebanon](https://en.wikipedia.org/wiki/Transport_in_Lebanon), VERIFIED):
  - The railway is not in use.
  - A new public bus system launched in **August 2024** with 11 planned lines, of which about 7 were running. Fares are LBP 70,000–100,000 (about $0.78–1.12).
    - *[corrected in verification]* The "7 of 11" figure is **as of December 2024**. Wikipedia's only source, the ACTC lines page (accessed 2024-12-24), now returns 404, so the network's **current (2026) status is UNKNOWN**. Do not quote "7 lines" in the pitch as current.
  - Informal **"service"** shared taxis and vans dominate. Uber and Careem operate.
- **World Bank Greater Beirut Public Transport Project** (P160224, the BRT plan): US$225.2M, approved 2018-03-15, **status Closed**, closing date 2023-12-31 ([World Bank API](https://search.worldbank.org/api/v2/projects?format=json&id=P160224)). VERIFIED. That the BRT was never delivered is INFERRED. *[corrected in verification]* Precisely, US$225.2M is the IBRD amount (`totalamt`). The API also lists a total commitment of US$295M and a project cost of US$345M.
- **Traffic corridors that matter to USJ** (INFERRED from the geography in §1.2):
  - Northern coastal highway: Jbeil, Jounieh, Dbayeh, Dora, Beirut.
  - Metn: Broummana, Beit Mery, Mkallès/Mansourieh, **Mar Roukoz (CST)**.
  - Baabda, Hazmieh, Sayyad, Damascus Road.
  - Aley and the Damascus highway.
  - The south via Khaldeh and the airport road.
  - Mountain crossings to Zahlé.

### 5.2 Fuel and money

- **Gasoline: LBP 141,700/L = US$1.44/L** as reported on 2026-09-21, against LBP 74,500 a year earlier (**+90.2%**). **Diesel: LBP 141,150/L**, against 69,050 a year earlier (+104%). Sources: [globalpetrolprices gasoline](https://www.globalpetrolprices.com/Lebanon/gasoline_prices/), [diesel](https://www.globalpetrolprices.com/Lebanon/diesel_prices/). VERIFIED (aggregator; cross-check against the Ministry of Energy and Water's weekly table).
- *[corrected in verification]* **Volatility.** The same aggregator shows gasoline at LBP 123,550 one month earlier (+14.7%) and 111,900 three months earlier (+26.6%). Diesel was 119,950 one month earlier (+17.7%). Its methodology notes point to "the Iran war". By January 2027 the price may be very different, so the pitch must cite a dated figure and the app must never hard-code it.
- **Exchange rate:** the parallel/Sayrafa rate has been stable at **LBP 89,500/US$ since December 2023** ([Wikipedia](https://en.wikipedia.org/wiki/Lebanese_pound), VERIFIED). *[corrected in verification]* It was still LBP 89,500 on 2026-09-25 according to the public FX feed [open.er-api.com](https://open.er-api.com/v6/latest/USD). At 89,500, gasoline is about **US$1.58/L**, and the usual 20-litre reference (the "tanaké" price) is about **LBP 2.83M, or US$31.7**. The difference from the aggregator's $1.44 comes from the rate it uses.
- **Worked commute example** (INFERRED, for the cost-sharing and CO₂ features): Jounieh to CST is about 21 km each way, so about 42 km a day. At 8 L/100 km that is 3.4 L/day, about LBP 476k or US$5.3 a day, and about **US$106 per month** over 20 days. Shared among 1 driver and 3 passengers, that becomes about US$26–27 per person per month.
  - CO₂: 3.4 L × 2.348 kg/L is about 7.9 kg CO₂ a day. The factor comes from the EPA figure of 8,887 g CO₂ per gallon of gasoline ([EPA](https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle), VERIFIED).
  - **Every added passenger avoids roughly one car trip's worth of CO₂** (the counterfactual assumption must be documented).
- **Implication.** Show costs in both **LBP and USD**, make the fuel price and consumption **admin-configurable**, and never hard-code prices. Keep the feature to a suggested cost-sharing contribution with no in-app payments. That avoids paid payment services and the risk of looking like an unlicensed taxi (§5.6).

### 5.3 Parking at USJ

Source: [usj.edu.lb/etudiants/parking.php](https://usj.edu.lb/etudiants/parking.php) (VERIFIED; a legacy page that contradicts itself):

- "Certains Campus de l'USJ disposent de stationnements ouverts aux étudiants, enseignants et employés. Les enseignants doivent retirer des vignettes auprès du secrétariat de l'institution."
- Listed capacities: CSH 200, CSM 200, **CST 500**, CEU de Tripoli 100.
- "Les Campus des sciences sociales et des sciences médicales n'ont pas de parkings. Mais des stationnements privés et payants sont offerts autour des campus."

That is about **1,000 official spaces for about 14.8k people**, roughly 1 per 15. **Prices and quotas are UNKNOWN.**

Implications (INFERRED):
- Carpool-priority parking is the incentive that makes carpool programmes work elsewhere.
- A carpool "badge", "vignette" or QR code on the driver's trip could be verified at the gate.
- Ask whether USJ would commit to it (Q-F2).

### 5.4 Informal carpooling culture

- **"Service" is a native Lebanese concept.** The SERVICE app's store description, from STEER Sarl, explains: "While a TAXI is a private ride, a SERVICE involves sharing a ride with others heading in the same direction. We've moved this daily offline practice online." ([App Store listing](https://apps.apple.com/lb/app/service-ride-sharing-lebanon/id6737224105), VERIFIED). Lebanese users already understand sharing a ride with strangers going the same way. Our app changes the parties to *verified USJ members* and the price model to *cost-sharing*.
- **WhatsApp carpool groups** per class, amicale or residence are very likely the current practice (INFERRED). Their extent at USJ is **UNKNOWN**. There was no survey data and no public sources were reachable. The app should beat WhatsApp on:
  - discovery (search by corridor and time),
  - trust (SSO-verified identity, ratings),
  - privacy (no phone numbers exposed, which the brief requires),
  - reliability (confirmed seats, notifications, cancellations).
  An "invite via WhatsApp" deep link (sharing a trip link, not phone numbers) is a pragmatic adoption hack.

### 5.5 Safety and cultural norms

- **Gender.** The strongest market signal is **HEYA RIDE, a women-only Beirut taxi app** (female drivers only; 104 ratings, 4.9★ in the Lebanese App Store; updated 2026-07-29). It is designed "for women who seek a secure alternative … who may feel uneasy or unsafe with male drivers" ([App Store](https://apps.apple.com/lb/app/lebanon-heya-ride-women-taxi/id6733225840), VERIFIED). With 62.6% of USJ students being women:
  - a **"same-gender rides only" preference**, available to everyone,
  - optional, self-declared, and treated as sensitive data,
  - is likely to be a decisive feature. INFERRED.
- **Families and parents.** Share live trip status or ETA with a trusted contact. Show verified faculty, campus and role badges. Prefer pickup points (campus gates, known landmarks) over home addresses. INFERRED.
- **Security context.** The 2024-25 year was "marquée par la guerre", and USJ used hybrid and online teaching (rector's report 2024-25, VERIFIED). South Lebanon (CLS Saïda corridor) is the sensitive region. The app needs:
  - geolocation only with explicit consent (the brief requires this),
  - **no background tracking by default**,
  - an SOS button that dials **112** and **140** (Lebanese Red Cross) ([Wikipedia](https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers), VERIFIED),
  - an admin "campus closed / online day" broadcast that cancels or suspends trips.
- **Road safety.** USJ's **MANSER** Master and chair in road-safety management (ESIB) held a graduation on 2024-11-13 for the World Day of Remembrance for Road Traffic Victims (rector's report, VERIFIED). A driver code of conduct or safety content co-signed by MANSER would be a strong, USJ-native touch. INFERRED.

### 5.6 Legal and commercial framing (mostly UNKNOWN; ask)

- In Lebanon, public passenger transport for hire uses **red-plate** licensed vehicles (general knowledge, INFERRED; not verified this session). Private cars charging per seat could be read as unlicensed transport. **Keep it strictly non-commercial**: a suggested contribution computed from fuel cost, no fixed per-seat price, no profit, no in-app payment. Confirm with USJ (Q-F3).
  - *[corrected in verification]* **The licensing point is now VERIFIED in the primary law text.** Traffic Law **No. 243/2012** is the source ([Arabic text, law-firm copy](https://alliedlegals.com/assets/files/media/law-drive-new.pdf)).
    - **Art. 2(62)** defines a "public transport vehicle" (مركبة النقل العام) as *any motor vehicle, private or public, prepared to carry passengers for a fare or against a tariff* (بالاجرة أو لقاء تعرفة).
    - **Art. 123** requires owners and drivers who practise public passenger transport to hold a **prior licence from the Ministry of Public Works and Transport**.
    - The plate *colour* ("red plate") does not appear in this text. It comes from secondary sources and plate regulations.
    - **Implication.** Even a "suggested contribution" could be argued to be a "tariff". Present it as an *estimated fuel cost, shown for information*, and never as a price. Ask USJ legal for a view (Q-F3).
- **Data protection.** Lebanon's Law No. 81/2018 on electronic transactions and personal data applies (background knowledge, INFERRED; not fetched). Ask USJ for its internal data-protection policy or DPO contact (Q-D5).
  - *[corrected in verification]* **VERIFIED.** The law is "Law No. 81 Relating to Electronic Transactions and Personal Data", signed in Baabda on **10 October 2018** ([SMEX English translation of the Official Gazette](https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf)). Provisions that matter here:
    - **Art. 91:** no processing of data revealing health, genetic identity or sexual life. Do not store accessibility or health notes.
    - **Art. 94:** exemptions from the permit, including **(4)** students processed by educational institutions for educational or administrative purposes, and **(7)** prior consent of the person.
    - **Art. 95–96:** otherwise, a **declaration to the Ministry of Economy and Trade** is required. It must state the purposes, data, retention period, recipients and security measures.
    - **Art. 106:** penalties of LBP 1–30M and/or 3 months to 3 years' imprisonment for processing without the permit or licence.
    - A carpool app covering teachers and PSG does not fit exemption (4) cleanly. **USJ, as data controller, must decide** whether to rely on consent (7) or file a declaration (add this to Q-C2).
- **Minors.** Some first-year students may be 17 (INFERRED). Ask whether minors are in scope and whether parental consent rules apply (Q-A7).

---

## 6. Prior art in Lebanon and at peer universities

### 6.1 What exists in Lebanon (App Store Lebanon storefront via the iTunes Search API, and Google Play gl=LB, 2026-09-25)

| App | Type | Signal | Lesson |
|---|---|---|---|
| **BlaBlaCar** (Comuto) | Long-distance carpool | Downloadable in LB but **24 ratings**. Store copy: "across Europe". Wikipedia lists 22 countries of operation, and **Lebanon is not among them** ([Wikipedia](https://en.wikipedia.org/wiki/BlaBlaCar)). VERIFIED | No incumbent carpool network in Lebanon |
| **Uber** | Ride-hailing | 16,294 ratings in LB | Ride-hailing is normalised. Users know ratings, driver profiles and live tracking |
| **inDrive** | Ride-hailing with bidding | 3,120 ratings | Price negotiation is culturally familiar |
| **Bolt** | Ride-hailing | 2,948 ratings | — |
| **Allo Taxi Lebanon** | Taxi booking (since 2014) | 807 ratings | Local incumbents survive on trust and brand |
| **HEYA RIDE** (Turbine Digital) | **Women-only** taxi, female drivers | 104 ratings, 4.9★, active 2026 | **Gender-safe rides are wanted** |
| **SERVICE – Ride Sharing Lebanon** (STEER Sarl, service-app.co) | Digitised "service" shared taxi | Released 2024-11-07, last update 2025-05-06, **2 ratings** | Generic public ride-sharing **without a closed, trusted community and without density struggles** (INFERRED) |
| Taxi Beirut (Tedmob), Charlie/Call/Elegance/Crown/ido Taxi (Digital Trans s.a.l.), Noqta – Taxi Saïda, Nehna Haddak (tuk-tuk), Whish Taxi, SwiftGo, TalabatLB | Local taxi and ride apps | Mostly low rating counts | The market is fragmented. Nobody owns *community carpooling* |

Sources: `https://itunes.apple.com/search?term=carpool&entity=software&country=lb` (and the queries "covoiturage", "ride sharing", "lebanon ride", "taxi lebanon"), `https://itunes.apple.com/lookup?bundleId=…&country=lb`, and `https://play.google.com/store/search?q=carpool%20lebanon&c=apps&gl=LB`.

### 6.2 Peer universities (AUB, LAU, NDU, USEK, UA, Balamand, LU)

- Store searches (country=lb) for AUB, LAU, NDU, USEK, Balamand, Lebanese University, Antonine and BAU returned **no carpool apps**. They returned: AUB Mobile (2017), myAUB (Collabco, 2024), AUB Alumni, AUB CHSC, and USEK Official (2025). VERIFIED (negative evidence only).
- **Unknown**, because the web-search budget ran out: whether AUB, LAU or NDU ran carpool initiatives on Facebook, WhatsApp or web platforms, or with vendors, and what happened to them. The same applies to any past **USJ** carpool attempt by the student council, amicales or Service de la vie étudiante. The USJ site search (`usjweb.usj.edu.lb/recherche`) timed out. USJ's SDG report 2021–2024 and its ODD page contain **no** transport or carpool mention (VERIFIED), which suggests **no prior official USJ carpool programme** (INFERRED).
- International campus analogues visible in the stores: CURO (Parul University carpool), College Carpool, UniPool, RideU, uniryd, Karos (French commuter carpooling), Covoit IDFM (Île-de-France public carpool incentive). Useful design references (another track covers competitor UX).

### 6.3 Lessons to design around (INFERRED)

1. **Liquidity kills carpool apps.** Seed density with:
   - recurring commutes (weekly templates),
   - corridor-based matching rather than exact addresses,
   - campus-by-campus and faculty-by-faculty launches,
   - shared **trip links** into existing WhatsApp groups.
2. **A closed community is USJ's unfair advantage** over SERVICE-style public apps. SSO means everyone is a verified colleague or classmate. Make this visible with faculty/role badges and "same faculty" or "same campus" filters.
3. **Safety and gender preferences are table stakes in Lebanon**, not extras.
4. **Keep money non-commercial.** Use a suggested fuel-cost contribution only.
5. **Institutional incentives drive adoption:** carpool parking, eco-impact dashboards for the SDG report, recognition from the Service de la vie étudiante.
6. **Offline and low data.** Lebanese mobile data is expensive and power cuts are common (INFERRED; not verified here). Keep the app light, cache aggressively, and support low-connectivity flows.

---

## 7. News about this specific competition

- **Page:** [Concours étudiant – Création d'une application de covoiturage…](https://usj.edu.lb/fr/a_venir/concours-etudiant-creation-dune-application-de-covoiturage-pour-la-communaute-de-lusj), published **2026-09-23** (VERIFIED). It is listed under "À venir" with the event date "Mercredi 23 septembre 2026" and tagged "**SDG OBJECTIF 4: Éducation de qualité**".
- **French only.** The same path under `/en/` and `/ar/` returns 404 (VERIFIED), so French is the working language of the organizers.
- **No other announcement found:** no info session, FAQ, rules PDF, jury list, evaluation grid or results date. USJ's social accounts (Facebook, Instagram, LinkedIn, X) require login and were not checked. **UNKNOWN.** Ask whether an info session or a shared FAQ is planned (Q-E6).
- **Organizer profile:**
  - "Ibrahim BITAR (EL), Associate professor" appears in the **INCI** teacher directory ([INCI enseignants](https://usj.edu.lb/inci/enseignant.php?lang=2)). VERIFIED.
  - Public research profiles (ResearchGate, Google Scholar, DeepAI; snippet only, since ResearchGate returned 403) describe a PhD in computer engineering with interests in SOA, semantic web, web-service discovery and composition, AI and ML. He also has a Lebanese University Faculty of Science affiliation (snippet). *[corrected in verification]* OpenAlex ([author search API](https://api.openalex.org/authors?search=Ibrahim%20El%20Bitar)) confirms Lebanese University and LIP6 affiliations with SOA and semantic-web topics. It also lists a USJ-affiliated 2025 paper on **deep-learning SQL-injection detection** and one on the environmental cost of LLMs. Expect OWASP injection controls and credible CO₂ maths to be scrutinised.
  - The "2" at the end of his e-mail's local part suggests a namesake exists at USJ.
  - What his role linking to STI is remains UNKNOWN.
- **Institutional context:**
  - New rector **Fr. François Boëdec SJ since 2026-01-05**, with a stated vision of "transformation numérique maîtrisée", AI integration and integral ecology.
  - The 150th-anniversary campaign.
  - Laudato Si' Action Platform recognition.
  (Rector's report 2024-25, VERIFIED.) A carpool app that produces **SDG 11/13 metrics for the university's SDG report** fits this narrative.

---

## 8. Questions for M. Ibrahim El Bitar (to send early October; grouped and prioritised)

Legend: **P1** blocks architecture or scope, so ask first. **P2** shapes features. **P3** is logistics.

### A. Identity, SSO and access
- **Q-A1 (P1).** How does USJ want SSO handled during development and the demo? Specifically:
  - (a) Will STI create an Entra ID app registration in the USJ tenant (`2ad96934-…`) for competitors, with our redirect URIs (Android, iOS and web; custom scheme or universal links)?
  - (b) Or should we demo with our own test tenant or a mock OIDC provider and **fictitious users** (the brief mandates fictitious data), switching to the USJ tenant only at deployment?
  - (c) Must the jury see a live login with a real USJ account?
- **Q-A2 (P1).** Does the tenant allow **user consent** for `openid profile email offline_access` (and `User.Read` on Graph), or will an admin need to consent? Are there **Conditional Access** policies (MFA, compliant device, location) that would affect a mobile app's sign-in?
- **Q-A3 (P1).** How should we distinguish **students, teachers and PSG**, and **campus, faculty and institute**? Are there Entra **groups or app roles**, or directory attributes such as `employeeType`, `department`, `companyName` or `officeLocation`, that STI can expose to the app? Is reading them via Microsoft Graph allowed? May we use the profile photo from Graph?
- **Q-A4 (P1).** Do **all PSG members** have an institutional M365 account, including security, maintenance and drivers? If not, what is the fallback?
- **Q-A5 (P2).** Who counts as "communauté USJ"?
  - **Hôtel-Dieu de France staff**, who are in the same tenant with `@hdf.usj.edu.lb`
  - residents and interns
  - the **Dubai** campus
  - alumni (`alumniusj.org` uses Google Workspace)
  - exchange and visiting students
  - students of continuing-education, DU or UPT programmes
- **Q-A6 (P2).** Account lifecycle: when a student graduates or an employee leaves, is the Entra account disabled promptly? May the app rely on that, or should it re-check periodically?
- **Q-A7 (P2).** Can users be **under 18**? If so, are there parental-consent or restriction rules?

### B. Architecture, hosting and maintainability
- **Q-B1 (P1).** Where would production run: USJ on-prem servers, USJ's Azure subscription, or another cloud? Which **runtimes, databases and orchestration** does STI prefer to maintain (PHP, .NET, Node/TypeScript, Python; PostgreSQL, SQL Server or MySQL; Docker or Kubernetes)?
- **Q-B2 (P1).** For the MVP, is it acceptable to use **free tiers of hosted services**? Examples: a managed Postgres or BaaS free tier, Expo EAS build free tier, and Firebase Cloud Messaging and APNs for push. Or must everything be self-hostable open source from day one? What counts as a "justified" paid dependency?
- **Q-B3 (P2).** Maps: is **OpenStreetMap**-based mapping preferred over Google Maps (which is paid above quota)? Does USJ have any GIS or tile server?
- **Q-B4 (P2).** Notifications: may the app send **e-mail through USJ's M365** (Graph Mail.Send or an SMTP relay from a service mailbox)? USJ's DMARC policy is `p=quarantine`, so e-mail from our own servers claiming `@usj.edu.lb` would be quarantined. Or should it be push-only?
- **Q-B5 (P2).** Is there any official source for **campus coordinates, gate and pickup points, class timetables or campus calendars** (via API or export) that we may use or mirror? Or should we build seed data ourselves? The official campus page and the older Live map disagree on which campus some institutes occupy.
- **Q-B6 (P3).** Code handover format: GitHub or GitLab (whose organisation?), or an archive? Which licence should the code carry? Are copyleft dependencies (GPL/AGPL) acceptable?

### C. Security and data protection
- **Q-C1 (P1).** What does USJ's **pre-production security validation** consist of (pentest, SAST/DAST, OWASP ASVS level, checklist)? Is there a template for the security documentation?
- **Q-C2 (P2).** Is there a USJ **personal-data policy or DPO** we must follow (Lebanese Law 81/2018)? Are there expected retention periods for chats, trips and location history? Are there rules on storing gender or photos?
- **Q-C3 (P2).** Is an in-app **SOS / emergency** feature desirable, and should it contact USJ security (is there a campus security number) in addition to 112/140?
- **Q-C4 (P3).** Can the jury or STI provide **test accounts** in a test tenant for the security review?

### D. Mobile distribution
- **Q-D1 (P1).** For the demo, is it enough to provide an **Android APK plus an iOS build** (TestFlight, ad-hoc, or an Expo development build), or must the app be **published in the stores**?
- **Q-D2 (P2).** iOS testing and push notifications require an **Apple Developer Program** account (US$99 per year). Is this an acceptable "justified" cost, and would USJ provide or reimburse it? The participant has no Mac and relies on cloud builds.
- **Q-D3 (P2).** Does USJ have its **own Apple and Google developer accounts** for official publication? The former "USJ" app is no longer listed, and "USJ FMD" is published under a vendor account.
- **Q-D4 (P3).** Which **languages** are required: French only, or FR/EN/AR (with Arabic RTL)?

### E. Competition logistics and evaluation
- **Q-E1 (P1).** What are the **evaluation criteria and weights** (fiabilité, ergonomie, innovation, maintenabilité, déployabilité, sécurité), and who is on the **jury** (STI, faculty, students)? What are the **dates** for the presentation, demo and results announcement?
- **Q-E2 (P2).** What is the **presentation format**: live or recorded, on which campus, duration, language?
- **Q-E3 (P1).** **Submission:** what exactly is to be e-mailed by 18 Jan 13:00 (links or attachments, size limits)? Is **early submission** allowed, with updates until the deadline? Will receipt be confirmed?
- **Q-E4 (P2).** **AI-assistance policy:** may participants use AI coding assistants, and must this be disclosed? What are the rules on third-party code and templates?
- **Q-E5 (P3).** How many participants or teams are registered? Is registration required before submission?
- **Q-E6 (P3).** Will there be an **info session** or a shared FAQ, so that all participants get the same answers?

### F. Product scope
- **Q-F1 (P2).** Priority campuses: all Beirut campuses plus the regional ones plus Dubai, or Beirut first? Are there existing **inter-campus shuttles** the app should know about?
- **Q-F2 (P2).** Would USJ consider **carpool incentives**, such as reserved carpool parking at CST, CSH or CSM, or recognition? Should the app support a verifiable "carpool pass" (QR code) at the gate?
- **Q-F3 (P1).** **Money:** may the app show a **suggested fuel-cost contribution**? Is any payment feature forbidden, and does USJ want to avoid anything resembling paid transport (the red-plate licensing issue)?
- **Q-F4 (P2).** Who at USJ would **moderate** reports and abuse (Service de la vie étudiante, security, STI)? Which admin roles and dashboards are expected?
- **Q-F5 (P2).** May we run a small **user survey** (for example with Microsoft Forms) or a **closed pilot** with real accounts before the deadline, or does the "données fictives" rule forbid any real usage before USJ's validation?
- **Q-F6 (P3).** May we use USJ **branding** (logo, colours) in the app and the demo?
- **Q-F7 (P3).** **Handover:** when will the 4–6-week handover start, how many hours per week are expected, and is it on-site?

---

## 9. Risks (from this track)

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | **SSO dependency on STI.** No app registration or admin consent before the demo | Medium | High | Build generic Entra OIDC with configurable `tenant_id`/`client_id`. Demo on our own test tenant with fake users. Ask Q-A1 and Q-A2 in the first e-mail |
| R2 | **Calendar squeeze.** Finals 7–19 Dec, STI closed 24 Dec–3 Jan, deadline on the first day of S2 | High | High | Feature freeze on 5 Dec. Close all STI requests by 18 Dec. Submit by 14–15 Jan |
| R3 | **Identity mistakes.** Using `email` or domain for authorization; confusing `usj.edu` (another university's tenant); `email` claims that may be unverified | Medium | Critical (a security-validation failure) | Pin `tid`, key on `tid`+`oid`, use groups or app roles, use `xms_edov`. Write this up explicitly in the security doc |
| R4 | **iOS without a Mac.** Push, TestFlight and device testing need an Apple Developer account (US$99/yr), which conflicts with the "free" preference | High | Medium | Use cloud builds (EAS). Justify the cost in the docs or ask USJ (Q-D2). Keep a web/PWA fallback for the demo. *[corrected in verification]* The risk is harder than stated. Current Expo docs say that even **Expo Go on a physical iPhone** needs "an active subscription to the Apple Developer Program": you build your own Expo Go with `eas go` and install it through TestFlight ([Expo docs](https://docs.expo.dev/get-started/set-up-your-environment/)). EAS ad-hoc builds also need the paid account and are capped at 100 iPhones per year ([Expo docs](https://docs.expo.dev/build/internal-distribution/)). So there is **no free path to an iPhone test**. Apple does offer a **fee waiver for accredited educational institutions** ([Apple](https://developer.apple.com/support/membership-fee-waiver/)), so USJ's own account could be free (add to Q-D2/D3) |
| R5 | **Scope ambiguity** about who is in the community (HDF, Dubai, alumni, minors, PSG without accounts) | Medium | Medium | Make role and scope policy configurable. Ask Q-A4, A5, A7 |
| R6 | **Cold start and adoption** (the SERVICE app shows that generic ride-sharing stalls) | High (for real deployment) | Medium (the jury judges deployability) | Recurring trips, corridors, campus and faculty filters, WhatsApp-shareable trip links, incentives (Q-F2) |
| R7 | **Legal and commercial:** paid rides could look like unlicensed transport | Low–Medium | High | Suggested contribution only, no payments. Ask Q-F3 |
| R8 | **Safety incidents and gender-based harassment**, damaging trust | Medium | High | Same-gender option, ratings, report and block, moderation queue, trusted-contact sharing, SOS (112/140), no phone or home-address exposure |
| R9 | **Security context and disruptions** (war-related closures, online days) | Medium | Medium | Admin broadcast and bulk-cancel of trips. The app must degrade gracefully |
| R10 | **Economic volatility:** fuel +90% YoY, LBP/USD | High | Low | Admin-configurable fuel price and consumption; dual currency |
| R11 | **Wrong seed data** (campus-to-faculty mapping inconsistent on USJ's own pages; Zahlé pin mismatch) | Medium | Low | Use the official campus page for names. Treat coordinates as editable admin data. Ask Q-B5 |
| R12 | **DMARC quarantine** if we send e-mail "from" usj.edu.lb outside M365 | High if attempted | Low–Medium | Push-first, or send through USJ M365 (Q-B4) |
| R13 | **Stack mismatch with STI** (a PHP/Microsoft shop) causing maintainability doubts | Medium | Medium | Ask Q-B1. Mainstream open-source stack, Docker, excellent docs, IaC, tests |

---

## 10. Unknowns (not resolvable from public sources in this session)

1. Per-campus headcounts (students, teachers, PSG); HDF staff headcount; Dubai headcount.
2. Actual USJ commute mode share, origin distribution, and the prevalence of WhatsApp carpool groups. No survey exists publicly; a Forms survey could answer it (Q-F5).
3. Parking prices, quotas and waiting lists; whether CSM has parking (the official page contradicts itself).
4. STI's organisation, head, preferred stack, hosting (on-prem or Azure), Entra configuration (user consent, Conditional Access, groups, attributes), and whether passwords sync via PHS or PTA.
5. Whether USJ has its own Apple and Google developer accounts; why the official "USJ" app was delisted.
6. Any **past USJ carpool attempt**, and carpool programmes at **AUB, LAU, NDU, UA or USEK** and what happened to them. This could not be searched after the web-search budget was exhausted; recommend a short follow-up search pass.
7. Lebanese legal framing for private-car cost-sharing (the red-plate rules) and USJ's data-protection policy.
8. Competition extras: info sessions, social posts, jury, criteria, number of entrants, results date.
9. Dr. El Bitar's exact role (INCI associate professor, confirmed; any link to STI, unknown).
10. The cross-check of fuel prices against the official Ministry of Energy and Water weekly table.

---

## 11. Recommendations for the winning plan (from this track)

1. **E-mail El Bitar in the first week of October** with the P1 questions only: A1–A4, B1, B2, C1, D1, E1, E3, F3. Keep it short and in French. Send P2 and P3 questions a few weeks later as a follow-up.
2. **Make SSO look native to USJ.**
   - Entra ID OIDC with PKCE, pinned tenant `2ad96934-…`, `tid`+`oid` keys, groups or app roles for RBAC, `xms_edov`.
   - A "Se connecter avec Microsoft Office (USJ)" button, mirroring Moodle's label.
   - Everything tenant-configurable, with a demo tenant full of fictitious users.
3. **Seed demo data from USJ's own Live-map coordinates** and model the "Rue de Damas cluster" and CST as the two Beirut poles, plus the three regional campuses. Build fictitious personas along the real corridors: Kesrouan, Metn, Baabda, Aley, the south coast, and teachers commuting Beirut to Zahlé.
4. **Lead the pitch with Lebanese realities:**
   - fuel +90% YoY (LBP 141,700/L),
   - about 1,000 parking spaces for 14.8k people,
   - no public-transport alternative,
   - 62.6% women, hence safety-first design,
   - the closed-community trust advantage over public apps.
5. **Differentiators to prioritise:**
   - same-gender preference,
   - pickup points instead of home addresses,
   - masked in-app chat with no phone numbers,
   - trusted-contact trip sharing and SOS (112/140),
   - recurring trips aligned to the USJ semester calendar (with holiday exceptions pre-loaded from the official calendar),
   - an SDG 11/13 impact dashboard for the rectorat (km shared, CO₂ avoided at 2.348 kg CO₂/L),
   - a carpool-parking-pass hook.
6. **Suggested timeline:**
   - core done by mid-November,
   - feature freeze on 5 December,
   - exams 7–19 December (light work),
   - polish, docs, security write-up and video from 20 December to 14 January,
   - **submit Thursday 14 or Friday 15 January 2027**.
7. **Design for STI maintainability:** Docker Compose deliverable, PostgreSQL/PostGIS, env config, OpenAPI docs, a runbook, and a French handover guide. Confirm STI's preferred runtime before locking the backend.
8. **Bring in USJ allies:**
   - MANSER (road-safety content),
   - CINIA (innovation and AI),
   - Service de la vie étudiante (moderation owner),
   - the student council and amicales (seeding).
   Mention them in the deployment plan as "proposed partners". Do not claim endorsement.

---

## 12. Source index (all fetched 2026-09-25)

- Competition page: https://usj.edu.lb/fr/a_venir/concours-etudiant-creation-dune-application-de-covoiturage-pour-la-communaute-de-lusj
- Campus pages: https://usj.edu.lb/fr/universite/campus · https://www.usj.edu.lb/universite/campus.php
- USJ Live map (Google My Maps KML): https://www.google.com/maps/d/kml?mid=1y7PR6p5pwJP-uuInoXapj6fl8SjRM1JY&forcekml=1
- Rector's report 2024-25: https://usj.edu.lb/sites/usj/files/2026-06/24-25.pdf · 2023-24: https://www.usj.edu.lb/pdf/rapport-recteur/23-24.pdf · index: https://usj.edu.lb/fr/recteur/rapport
- USJ SDG report 2021-2024: https://www.usj.edu.lb/universite/pdf/VRRI-SDG-Report-2024.pdf · ODD page: https://www.usj.edu.lb/universite/odd.php
- Calendar 2026-27 PDF: https://www.usj.edu.lb/pdf/calendrier27.pdf · holiday page: https://usj.edu.lb/fr/universite/calendrier
- Parking: https://usj.edu.lb/etudiants/parking.php · IT services: https://usj.edu.lb/etudiants/wifi.php · USJNET guide: https://mail.usj.edu.lb/office365.pdf
- Portals (landing pages only): https://etudiants.usj.edu.lb/ · https://enseignant.usj.edu.lb/ · https://moodle.usj.edu.lb/login/index.php · https://online.usj.edu.lb/login/index.php · https://helpdesk.usj.edu.lb/
- Entra metadata: https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration · https://login.microsoftonline.com/net.usj.edu.lb/v2.0/.well-known/openid-configuration · https://login.microsoftonline.com/getuserrealm.srf?login=<login>@usj.edu.lb&xml=1 (plus net., hdf., usj.edu, usj-ci.edu.ci)
- DNS: https://dns.google/resolve?name=usj.edu.lb&type=MX (and TXT, NS, subdomains)
- Microsoft claims validation: https://learn.microsoft.com/en-us/entra/identity-platform/claims-validation
- Supabase Azure provider: https://supabase.com/docs/guides/auth/social-login/auth-azure
- INCI teacher directory: https://usj.edu.lb/inci/enseignant.php?lang=2
- Fuel: https://www.globalpetrolprices.com/Lebanon/gasoline_prices/ · https://www.globalpetrolprices.com/Lebanon/diesel_prices/
- Exchange rate: https://en.wikipedia.org/wiki/Lebanese_pound
- Transport: https://en.wikipedia.org/wiki/Transport_in_Lebanon · https://www.numbeo.com/traffic/in/Beirut · https://search.worldbank.org/api/v2/projects?format=json&id=P160224
- Holidays: https://en.wikipedia.org/wiki/Public_holidays_in_Lebanon · Emergency numbers: https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers
- CO₂ factor: https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle
- BlaBlaCar: https://en.wikipedia.org/wiki/BlaBlaCar
- Stores: https://itunes.apple.com/search?term=carpool&entity=software&country=lb · https://apps.apple.com/lb/app/service-ride-sharing-lebanon/id6737224105 · https://apps.apple.com/lb/app/lebanon-heya-ride-women-taxi/id6733225840 · https://play.google.com/store/apps/details?id=com.seraphcare.usj · https://play.google.com/store/apps/details?id=com.usjapp (404)
- Geocoding and routing: https://nominatim.openstreetmap.org/ · https://router.project-osrm.org/

---

## Verification (adversarial fact-check)

**Run on 2026-09-25** by an adversarial fact-checker, read-only.

- **Method.** The session's WebSearch budget was already exhausted, so every check is a **direct GET** of the cited or primary source:
  - official USJ pages and PDFs;
  - Microsoft's public identity metadata and public DNS (Google DoH);
  - the World Bank, iTunes and OpenAlex public APIs;
  - Supabase's and Expo's docs and source on GitHub;
  - law texts.
- **Approach.** I tried to refute each claim first. A claim is marked **confirmed** only when a source was actually read.
- **What was not used.** No logins, forms, sign-ups or e-mails.
- **WAF note.** USJ's WAF served a bot-challenge page to scripted `curl` requests. I did not try to bypass it; those pages were re-read with the WebFetch tool, which was served normally.

### Verdict table

| # | Claim (as stated in this file) | Verdict | Correction / nuance | Source |
|---|---|---|---|---|
| 1 | `usj.edu.lb`, `net.usj.edu.lb` and `hdf.usj.edu.lb` all resolve to Entra tenant `2ad96934-43e5-41c2-9761-f335fe214cc3`, all **Managed**, not federated | **confirmed** | Re-fetched live: all three return issuer `…/2ad96934…/v2.0`, `tenant_region_scope: AS`, NameSpaceType Managed, IsFederatedNS false (the hdf row was "—", now fixed inline) | https://login.microsoftonline.com/usj.edu.lb/v2.0/.well-known/openid-configuration · https://login.microsoftonline.com/getuserrealm.srf?login=<login>@hdf.usj.edu.lb&xml=1 |
| 2 | Moodle uses OIDC against that tenant: client_id `97a25c72-…`, scopes `openid profile email offline_access`, `form_post` | **confirmed** | Live 303 `Location` header matches exactly, redirect_uri `https://moodle.usj.edu.lb/auth/oidc/`. Moodle's CSP also names `sis-dev.usj.edu.lb` (possible new SIS; ask) | https://moodle.usj.edu.lb/auth/oidc/ |
| 3 | `usj.edu` is a different university (Connecticut) with tenant `0ccbd4c2-…` and the same brand string | **confirmed** | Issuer `0ccbd4c2-a9d7-4aac-b135-dbfde410e0e0`, region **NA**, brand "University of Saint Joseph", MX Barracuda. The brand-collision trap is real | https://login.microsoftonline.com/usj.edu/v2.0/.well-known/openid-configuration · https://dns.google/resolve?name=usj.edu&type=MX |
| 4 | Microsoft says: check `tid`, key on `tid`+`oid`, never authorize on `email`/`preferred_username`/`unique_name`/`upn`; tenant+`oid` checks can admit service principals | **confirmed** | Quotes match the live page (ms.date 2025-03-21, updated 2026-06-15) | https://learn.microsoft.com/en-us/entra/identity-platform/claims-validation |
| 5 | Supabase supports a single-tenant "Azure Tenant URL" and recommends `xms_edov` | **confirmed, with nuance** | (a) The unverified-email risk applies only if `authenticationBehaviors` allows unverified domains; "most OAuth apps are not susceptible". (b) Supabase **requires** an email from Azure. (c) Source code enforces the tenant issuer when a tenant URL is set. (d) The identity key is `sub`; `tid`/`oid` land in **user_metadata**, which users can modify, so never use them in RLS. Fixed inline in §3.5 | https://supabase.com/docs/guides/auth/social-login/auth-azure · https://raw.githubusercontent.com/supabase/auth/master/internal/api/provider/azure.go · https://raw.githubusercontent.com/supabase/auth/master/internal/api/provider/oidc.go · https://supabase.com/docs/guides/database/postgres/row-level-security |
| 6 | 2024-25: 11,719 students (62.6% women; 9,418 degree + 2,301 other), 2,456 teachers (548 tenured + 1,908 non-tenured), 597 PSG | **confirmed** | Every figure matches the rector's report ("Chiffres clés", pp. 18–21). The English side labels PSG "administrative staff" | https://usj.edu.lb/sites/usj/files/2026-06/24-25.pdf |
| 7 | New rector Fr. François Boëdec SJ since 2026-01-05; Laudato Si' Action Platform recognition; "transformation numérique maîtrisée"; MANSER graduation 2024-11-13 | **confirmed** | He succeeded Fr. Salim Daccache SJ. Laudato Si' is listed under 2025 accreditations | same report (Preamble p. 3, p. 19, MANSER/ESIB section) |
| 8 | Calendar 2026-27 (CdU 224, 18 June 2025): S1 exams Mon 7 – Sat 19 Dec (languages Sat 12); congé Thu 24 Dec – 3 Jan; Wed 6 Jan Armenian Christmas; "pas de cours" Thu 7 – Sat 16 Jan; S2 starts Mon 18 Jan 2027 | **confirmed** | The deadline really is the first day of semester 2. The FDSP (law faculty) exception is also on the PDF | https://www.usj.edu.lb/pdf/calendrier27.pdf |
| 9 | Gasoline LBP 141,700/L on 2026-09-21, +90.2% YoY; diesel LBP 141,150, +104% | **confirmed (aggregator only)** | The numbers match the aggregator. **Correction:** at the still-valid 89,500 rate this is US$1.58/L; the aggregator's US$1.44 uses a different conversion. Prices are very volatile (+14.7% in 1 month, +26.6% in 3 months; the aggregator cites "the Iran war"). The primary Ministry of Energy and Water site returned HTTP 406, so there is no primary cross-check | https://www.globalpetrolprices.com/Lebanon/gasoline_prices/ · https://www.globalpetrolprices.com/Lebanon/diesel_prices/ |
| 10 | LBP 89,500/US$ stable since Dec 2023 | **confirmed** | Still 89,500 on 2026-09-25 (FX feed), ~89,732 on another feed | https://en.wikipedia.org/wiki/Lebanese_pound · https://open.er-api.com/v6/latest/USD |
| 11 | Parking: CSH 200, CSM 200, CST 500, Tripoli 100; the page also says the social-sciences and medical-sciences campuses have no parking | **confirmed** | The self-contradiction is real and verbatim. Teachers get "vignettes" from their institution's secretariat | https://usj.edu.lb/etudiants/parking.php |
| 12 | World Bank P160224 BRT: US$225.2M, approved 2018-03-15, Closed, closing 2023-12-31 | **confirmed, with nuance** | US$225.2M is `totalamt` (IBRD). Total commitment is US$295M and project cost US$345M (fixed inline) | https://search.worldbank.org/api/v2/projects?format=json&id=P160224 |
| 13 | New public bus network since Aug 2024, 7 of 11 lines running, fares LBP 70k–100k | **outdated** | This is Wikipedia's Dec-2024 snapshot. Its only source (the ACTC lines page) now returns 404, so the 2026 status is unknown (fixed inline) | https://en.wikipedia.org/wiki/Transport_in_Lebanon · https://www.actc-international.com/public-transport-lines (404) |
| 14 | Numbeo Beirut: car 81.4%, 39.3 min / 18 km, 70 contributors, updated 2025-03-24 | **confirmed** | The sample is small (70 people over 5 years), so use it only as colour | https://www.numbeo.com/traffic/in/Beirut |
| 15 | BlaBlaCar does not operate in Lebanon | **confirmed (secondary)** | Wikipedia `area_served` lists 22 countries, not Lebanon. BlaBlaCar has no official country list page to check against | https://en.wikipedia.org/wiki/BlaBlaCar |
| 16 | The official "USJ" app is gone; "USJ FMD" is published by Tomorrow SARL | **confirmed** | iTunes lookup id828959889 returns 0 results (lb, us); Play `com.usjapp` returns 404. USJ FMD: seller Tomorrow SARL, released 2026-05-29, v1.0.1 | https://itunes.apple.com/lookup?id=828959889&country=lb · https://itunes.apple.com/lookup?id=6761489704&country=lb |
| 17 | HEYA RIDE 104 ratings, 4.9★, updated 2026-07-29; SERVICE app has 2 ratings, last update 2025-05-06 | **confirmed** | HEYA's seller is TURBINE DIGITAL L.L.C-FZ (a UAE free-zone company); rating 4.875 | https://itunes.apple.com/lookup?id=6733225840&country=lb · https://itunes.apple.com/lookup?id=6737224105&country=lb |
| 18 | Emergency numbers: 112/999 police, 140 Red Cross, 175 fire, 125 civil defence | **confirmed (secondary)** | Wikipedia matches. The Lebanese Red Cross site renders by JavaScript only, so there is no primary text check. Confirm with USJ security (Q-C3) | https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers |
| 19 | Competition page: published 2026-09-23, tagged SDG 4, French only, no rules PDF, jury or grid | **confirmed** | `/en/` returns 404. No attachments or registration link | https://usj.edu.lb/fr/a_venir/concours-etudiant-creation-dune-application-de-covoiturage-pour-la-communaute-de-lusj |
| 20 | El Bitar is an associate professor at INCI; research in SOA, semantic web and AI | **confirmed, and upgraded** | INCI = "Institut national des télécommunications et de l'informatique". OpenAlex adds a **USJ-affiliated 2025 IEEE paper on SQL-injection detection** and one on green LLMs (fixed inline) | https://usj.edu.lb/inci/enseignant.php?lang=2 · https://usj.edu.lb/inci/ · https://api.openalex.org/works?filter=author.id:A5122864725 · https://doi.org/10.1109/etecom66111.2025.11319095 |
| 21 | USJ SDG report 2021-24 has zero transport, commuting or carpool mentions | **confirmed, with nuance** | Zero hits for transport/mobility/commut/carpool/parking/shuttle/vehicle. **But the report has no SDG 13 section at all.** Lead with SDG 11. Its only CO₂ metric is solar (550 t/yr) (fixed inline) | https://www.usj.edu.lb/universite/pdf/VRRI-SDG-Report-2024.pdf |
| 22 | Law No. 81/2018 applies (marked INFERRED, "not fetched") | **confirmed; the label was wrong** | Now VERIFIED: signed 10 Oct 2018. Art. 91 (no health or sexual-life data), Art. 94(4)/(7) exemptions, Art. 95–96 declaration to the Ministry of Economy and Trade, Art. 106 penalties (fixed inline §5.6) | https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf |
| 23 | Paid passenger transport needs red-plate licensing (marked INFERRED) | **confirmed in substance** | Law 243/2012 Art. 2(62): a public-transport vehicle is *any* private or public vehicle carrying passengers "for a fare or against a tariff". Art. 123 requires a prior Ministry of Public Works and Transport licence. The plate *colour* is not in this text (fixed inline) | https://alliedlegals.com/assets/files/media/law-drive-new.pdf |
| 24 | Apple Developer Program costs US$99/yr | **confirmed, plus a missing option** | There is a **fee waiver for accredited educational institutions** (not individuals). Organisation enrolment needs a D-U-N-S number and legal-signing authority | https://developer.apple.com/programs/enroll/ · https://developer.apple.com/support/membership-fee-waiver/ |
| 25 | R4: iOS testing and TestFlight need the paid account | **confirmed; harsher than stated** | Current Expo docs: even **Expo Go on a physical iPhone** needs the paid program (`eas go` + TestFlight). Ad-hoc builds are capped at 100 iPhones/yr. There is no free iPhone test path (fixed inline R4) | https://docs.expo.dev/get-started/set-up-your-environment/ · https://docs.expo.dev/build/internal-distribution/ |
| 26 | Ramadan ~8–9 Feb to ~9 Mar 2027 | **confirmed, minor fix** | The Umm al-Qura table gives 8 Feb – 8 Mar 2027. USJ's Fitr 10–11 Mar is starred "à confirmer" (fixed inline) | https://en.wikipedia.org/wiki/Ramadan · calendar PDF |
| 27 | DMARC `p=quarantine` on usj.edu.lb; DKIM on `testusjedu.onmicrosoft.com`; MX Exchange Online | **confirmed** | `net.usj.edu.lb` has no own DMARC record, so the organisational-domain policy applies | https://dns.google/resolve?name=_dmarc.usj.edu.lb&type=TXT |
| 28 | The campus page says "5 Campus à Beyrouth" but lists 6 (incl. Charles Corm) | **confirmed** | The rector's report says "6 Campus à Beyrouth" | https://usj.edu.lb/fr/universite/campus |
| 29 | Live-map coordinates (CST 33.865221, 35.563135, etc.) and the Zahlé pin at 33.846256, 35.901952 | **confirmed** | KML re-fetched: 380 placemarks, and the campus pins match exactly. The Zahlé pin still differs from the OSM building (about 2 km) | https://www.google.com/maps/d/kml?mid=1y7PR6p5pwJP-uuInoXapj6fl8SjRM1JY&forcekml=1 |
| 30 | OSRM distances (CST→CSM 8.3 km/10 min, CSM→CLN 79.6 km, CST→CZB 53.2 km) | **confirmed (±1 km drift)** | Re-run gives 8.4 km/11 min, 78.5 km/63 min and 53.4 km/46 min. The differences come from routing-data updates | https://router.project-osrm.org/ |

**Could not refute or confirm.** These stay open questions for M. El Bitar or USJ:
- whether the tenant allows **user consent** or uses **Conditional Access**;
- whether **groups or app roles** exist;
- whether all PSG have M365 accounts;
- **HDF** headcount;
- **per-campus** headcounts;
- **parking prices**;
- any past USJ, AUB, LAU or NDU carpool initiatives (web search was unavailable);
- Lebanese **mobile-data cost** and power-cut claims (§6.3.6, still INFERRED).

### Important missing topics (to add to the plan and question list)

1. **Apple fee waiver for USJ.**
   - USJ, as an accredited institution, can request a waiver of the US$99 fee. This fits the "free / justified" constraint, and the waiver is not available to the student personally.
   - Enrolment needs a D-U-N-S number and someone with authority to sign on USJ's behalf.
   - Add to Q-D2/Q-D3: "Can the app be published under a USJ organisation account (with the fee waiver)?"
2. **No free iPhone test path.**
   - Budget US$99 for the student's own account (as a justified cost), or borrow USJ's account.
   - Otherwise the iOS demo cannot be shown on a real device.
3. **Google Play.**
   - The Play Console fee is US$25, one time ([Google](https://support.google.com/googleplay/android-developer/answer/6112435)).
   - **Personal** developer accounts created after 13 Nov 2023 need a closed test with **≥ 12 testers opted in for 14 consecutive days** before production access ([Google](https://support.google.com/googleplay/android-developer/answer/14151465)).
   - If store publication is required (Q-D1), start that clock early, or publish under a USJ organisation account.
4. **Supabase `user_metadata` is user-writable.** If Supabase is chosen, `tid`/`oid`/role must be copied at sign-up into server-owned data (see the §3.5 fix). This belongs in the security write-up.
5. **The organizer's own research is SQL-injection detection.** The security doc should show injection defences concretely:
   - parameterised queries only;
   - RLS tests;
   - negative tests with injection payloads;
   - a SAST/DAST run.
   His "green LLM" work also suggests the CO₂ maths will be read critically, so document the counterfactual.
6. **STI security contact** `sti-sec@usj.edu.lb` (01/421000 ext 6666), seen on the WAF page. Ask El Bitar whether the pre-production security validation (Q-C1) goes through this team.
7. **USJ web WAF blocks scripted access.** Seed data (campuses, gates, institutes) cannot be scraped reliably. Request an export from STI (Q-B5).
8. **A possible new SIS (`sis-dev.usj.edu.lb`).** It may become the authoritative source for roles, faculty and campus. Ask whether an API is planned.
9. **Law 81 compliance decision.**
   - Who is the data controller?
   - Consent (Art. 94(7)) or a Ministry of Economy and Trade declaration (Art. 95–96)?
   - Retention periods have to be declared (Art. 90).
   - **No health/accessibility data** (Art. 91).
10. **Legal reading of "cost sharing".** Law 243 Art. 2(62) turns on "a fare or against a tariff". Get USJ legal's view on whether a displayed fuel-cost *estimate* is safe. Default to information-only, with no amounts exchanged in the app.
11. **Fuel-price volatility.** The price swings with the regional conflict. Pitch numbers must be re-checked the week of submission (January 2027).
12. **The current public-bus network.** Its 2026 status is unknown (the ACTC page is gone). Check whether any line serves Mar Roukoz (CST) or Rue de Damas before claiming "no alternative".
13. **Peer and past carpool initiatives.** AUB, LAU, NDU, USEK, and USJ student bodies. This remains unsearched because the web-search budget was exhausted; do a follow-up pass when search is available.
