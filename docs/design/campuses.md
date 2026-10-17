# USJ campuses offered as destinations

| | |
|---|---|
| Status | Research output, Fri 2 Oct 2026. Machine-readable twin: `campuses.json` (same fields, same order) |
| Campus update, Fri 2 Oct 2026 | New file for decision S0-30 (version 1 covers every USJ campus). It lists the 9 teaching campuses and sites in Lebanon that the "Where to?" card offers, says what was left out and why, and lists what only USJ can answer |
| Rule it serves | S0-30: every trip is the member's area (a pin) ↔ one USJ campus, `to_campus` or `from_campus`. No campus ↔ campus trips, no free destinations. The `campuses` table (02 §6.2.1) holds this list; opening or closing a campus is configuration |
| Researched | Fri 2 Oct 2026, on usj.edu.lb (campus page in FR and EN, the 2025-26 catalogue's campus sheets 21.01 to 21.10, the ESIAM history page), USJ's own public "USJ Live map" (Google My Maps KML linked from usj.edu.lb), and OpenStreetMap (Nominatim lookups and reverse geocoding, OSM API reads of the campus outlines; User-Agent "CoUSJ-design-prototype/0.1 (student competition)", at most 1 request a second) |
| Map data | Coordinates marked "OSM" come from OpenStreetMap, © OpenStreetMap contributors, ODbL |

## 1. The list (9 destinations)

Order = the order of USJ's own campus page, with the Taanaïl site after Zahlé. "Ref point" is the single point the seed puts in `campuses.location`. **None of these points is a gate.** Only one campus (CLS) has a gate mapped in OSM; see §2. "Centroid" means the centroid Nominatim returns for that OSM object (re-checked with a Nominatim lookup on 2 Oct 2026); it can sit up to about 60 m from a plain vertex average of the outline.

| Code | Name (EN) | Name (FR) | Short name (≤ 22) | City / area | Ref point (lat, lon) | What the point is | Confidence |
|---|---|---|---|---|---|---|---|
| CSM | Medical Sciences Campus | Campus des sciences médicales | CSM Medical Sciences | Beirut, Achrafieh (Nasra), Rue de Damas | 33.8826257, 35.5120021 | OSM point named "USJ - Campus des sciences médicales" (node 6892863285). A labelled point, not a gate. USJ Live-map pin is 47 m away | High |
| CFDSS | François Debbané Social Sciences Campus | Campus François Debbané des sciences sociales | CFDSS Huvelin | Beirut, Mar Mikhael / Yesouiyeh, Rue Huvelin | 33.890227, 35.508482 | USJ Live-map pin (on Rue Huvelin). OSM has no outline for this campus | Medium |
| CST | Science and Technology Campus | Campus des sciences et technologies | CST Mar Roukoz | Mar Roukoz, Dekwaneh / Mkalles (Metn) | 33.8653638, 35.5635492 | Centroid of the OSM campus outline (way 286252334, named "Université Saint-Joseph"). USJ Live-map pin is 41 m away | High |
| CSH | Humanities Campus | Campus des sciences humaines | CSH Humanities | Beirut, Ras El Nabaa, Rue de Damas (Rue du Père Chanteur side) | 33.8809995, 35.5116344 | Centroid of the OSM outline "USJ Campus des Sciences Humaines" (way 1222228733). USJ Live-map pin is 5 m away | High |
| CIS | Innovation and Sports Campus | Campus de l'innovation et du sport | CIS Innovation & Sport | Beirut, Adliyeh (Hôtel-Dieu), Rue de Damas (Rue Charles Corm side) | 33.8801981, 35.5144745 | Centroid of OSM way 655199183. OSM **mis-names** it "USJ - Campus des sciences et technologies"; its place matches CIS (USJ Live-map pin 37 m away, Musée MIM inside) | Medium |
| CLN | North Lebanon Campus | Campus du Liban Nord | CLN Ras Maska | Ras Maska (Ras Masqa), Koura, near Tripoli | 34.401024, 35.830723 | USJ Live-map pin. The campus is not in OSM | Medium |
| CLS | South Lebanon Campus – Rev. Fr. André Masse, SJ | Campus du Liban Sud – R.P. André Masse s.j. | CLS Bramieh, Saida | Bramieh / Hlaliyeh (Tell el-Baida), Saida | 33.5707822, 35.3965499 | Centroid of the OSM campus outline (way 1444813408). USJ Live-map pin is 31 m away | High |
| CZB | Zahle and Beqaa Campus (Hazerta) | Campus de Zahlé et de la Békaa (Hazerta) | CZB Hazerta, Zahle | Hazerta, Zahlé | 33.8577297, 35.8838517 | Centroid of the OSM **building** "USJ zahle" (way 1168229682), not a campus outline. USJ's Live-map pin sits 2.1 km away in central Zahlé (by the Saraya) and looks stale | Medium |
| CZB-TAA | Zahle and Beqaa Campus – Taanayel site | Campus de Zahlé et de la Békaa – Campus de Taanaïl | CZB Taanayel | Taanaïl (Taanayel), Zahlé district | 33.7981015, 35.8703168 | **Proxy only:** the OSM point "مزرعة تعنايل" (Taanayel farm, node 4515343345). USJ says the school sits by the Jesuit Fathers' convent and farm at Taanaïl; the school itself is not in OSM | Low |

Short names follow one pattern: the USJ code, then the place, or the subject where several campuses share a street (CSM, CSH and CIS are all "Rue de Damas").

### 1.1 Addresses and who is hosted

Addresses are quoted from the 2025-26 catalogue campus sheets ("B.P." is a post-office box, not a place). "Hosted" lists the teaching units (faculties, schools, institutes) the same sheets place on each campus; research centres and services are left out. These lists are **informative**: faculty is never shown on cards (S0-20), and they are not used for matching.

| Code | Address (catalogue 2025-26) | Teaching units hosted (catalogue 2025-26) |
|---|---|---|
| CSM | Rue de Damas, B.P. 11-5076 - Riad El Solh, Beyrouth 1107 2180 | Faculté de médecine (FM), École de sages-femmes (ESF), Institut supérieur de santé publique (ISSP), Institut de physiothérapie (IPHY), Faculté de pharmacie (FP), École des techniciens de laboratoire d'analyses médicales (ETLAM), Faculté de médecine dentaire (FMD), Faculté des sciences infirmières (FSI) |
| CFDSS | Rue Huvelin, B.P. 17-5208 - Mar Mikhaël, Beyrouth 1104 2020 | Faculté de droit et des sciences politiques (FDSP), Institut des sciences politiques (ISP), Faculté de gestion et de management (FGM, USJ Business School), Institut de gestion des entreprises (IGE), Institut supérieur d'études bancaires (ISEB), ESMOD (fashion school), Centre professionnel de médiation (CPM) |
| CST | Mar Roukos – Dekwané, B.P. 11-0514 - Riad El Solh, Beyrouth 1107 2050 (campus page: "Mar Roukoz, Mkallès, Beyrouth") | Faculté d'ingénierie et d'architecture (FIA), École supérieure d'ingénieurs de Beyrouth (ESIB), Institut national des télécommunications et de l'informatique (INCI), École supérieure d'architecture de Beyrouth (ESAR), Faculté des sciences (FS) |
| CSH | Rue de Damas, B.P. 17-5208 - Mar Mikhaël, Beyrouth 1104 2020 | Faculté des lettres et des sciences humaines Ramez G. Chagoury (FLSH), Institut de lettres orientales (ILO), Institut d'études scéniques, audiovisuelles et cinématographiques (IESAV), École supérieure de travail social (ESTS), Faculté de langues et de traduction (FdLT), École de traducteurs et d'interprètes de Beyrouth (ETIB), Faculté des sciences de l'éducation (FSEDU), Institut libanais d'éducateurs (ILE), Faculté des sciences religieuses (FSR), Institut supérieur de sciences religieuses (ISSR), Institut d'études islamo-chrétiennes (IEIC), École doctorale sciences de l'homme et de la société; also CINIA, Institut Confucius, Centre des langues vivantes |
| CIS | Rue de Damas, B.P. 17-5208 Mar Mikhaël, Beyrouth 1104 2020 | Faculté de sciences économiques (FSE); the FM institutes Institut supérieur d'orthophonie (ISO), Institut de psychomotricité (IPM), Institut d'ergothérapie (IET); Pôle technologie santé labs; USJ sports centre |
| CLN | Ras Maska - Koura - B.P. 44, Tripoli | ESIB (engineering preparatory cycle), FS (Bachelor in Data Science, licence SVT-biochimie), FLSH (doctorate in psychology), ILO (master and doctorate), ILE (licence and teaching diploma) |
| CLS | Bramieh - B.P. 42, Saïda | ESIB (preparatory cycle), FS (Bachelor in Data Science, licence SVT-biochimie), FGM South Lebanon branch (licence), FSEDU (teaching diploma), ILE (Bachelor in Education) |
| CZB | Hazerta, Zahlé | ESIB (preparatory cycle), FGM (licence, double degree with Université Grenoble Alpes), FSI (licence in nursing), FS (Bachelor in Data Science), FLSH (first 4 semesters of psychology) |
| CZB-TAA | "Campus de Taanaïl" (no street address published) | École supérieure d'ingénieurs agroalimentaires (ESIA), École supérieure d'ingénieurs d'agronomie méditerranéenne (ESIAM) |

USJ's older Live map places some units elsewhere (for example IGE at CST, the rehabilitation institutes at CIS, ESMOD at the social-sciences campus). This file follows the 2025-26 catalogue, the newer source.

## 2. Gates: what is mapped and what is not

We never invent a gate. A gate is added later as a `places` row of kind `campus_gate` (02 §6.2.2), from USJ's answer.

| Code | Gate in OSM? | What there is |
|---|---|---|
| CSM | Not confirmed | An untagged `entrance=yes` node on Rue de Damas at the CSM block (node 357912221, 33.8818832, 35.5119651), joined to a footway and a parking aisle. It may be a car-park or pedestrian entrance; nothing says it is USJ's drop-off |
| CFDSS | Not mapped | No outline, no entrance |
| CST | Not mapped | The outline has no entrance or gate node. The earlier renders used the point "Faculté des Sciences USJ" (node 3258246242), a building label, not a gate |
| CSH | Not mapped | Outline only |
| CIS | Not mapped | Outline only (and mis-named, §1) |
| CLN | Not mapped | Campus not in OSM |
| CLS | **Mapped** | A `barrier=gate` node on the campus outline (node 13256943960, 33.5707111, 35.3961253), 40 m from the centroid. OSM does not say whether it is the main gate or whether cars may stop there |
| CZB | Not mapped | Building only |
| CZB-TAA | Not mapped | Site not in OSM |

## 3. Left out, and why

| Left out | Why |
|---|---|
| Saint Joseph University Dubai (CDB), Dubai International Academic City | Outside Lebanon |
| Campus Charles Corm (CCC), Rue Habib Pasha El Saad, Achrafieh (OSM "Maison Corm", node 6816054886, 33.8814146, 35.5149550) | On USJ's campus page, but its 2025-26 catalogue sheet lists only the alumni federation (FAA), the alumni office (BDA) and the Fondation Charles Corm: no teaching unit. Inaugurated 28 Apr 2025. It is 140 m from CIS. Its sheet repeats the CIS building plan, which looks like a layout copy (open question Q3) |
| Rectorat (Rue de Damas, Berytech building) | Administration, not a teaching campus |
| Hôtel-Dieu de France (HDF) | USJ's university hospital. Medical and nursing students train there, but it is not a campus (open question Q6) |
| Jesuit quarter (JES), Rue de l'Université Saint-Joseph: Église Saint-Joseph, Bibliothèque Orientale, Musée de préhistoire libanaise, Théâtre Monnot, Université pour tous (UPT) | Church, library, museum, theatre and open-to-all courses; not a degree-teaching campus. OSM way 478809769 ("Université Saint-Joseph", 112 m from the CFDSS pin) is this quarter, not CFDSS |
| Berytech (Mar Roukoz and Mathaf) | Technology park beside CST and CIS, not a USJ campus |
| International partners on the Live map | Not USJ sites |
| The Live-map pin of CZB in central Zahlé (33.846256, 35.901952) | Not a separate campus: the official address is Hazerta; the pin looks stale (open question Q7) |

## 4. Open questions for USJ (each with the default we design with)

| # | Question | Who can answer | Default until answered |
|---|---|---|---|
| Q1 | **The drop-off gate of each campus**, and the pick-up point for trips leaving it: which gate cars may stop at, no-stopping zones, car parks open to carpools | STI, campus administrators, security | No gate. The trip ends at the ref point of §1, and the driver's Navigate goes there. CLS's mapped gate is shown as a hint only |
| Q2 | **Should every campus be active at launch?** | Rectorat, M. El Bitar | All 9 rows active (S0-30). Closing one is a configuration change |
| Q3 | Is anything taught at Campus Charles Corm? (Its catalogue sheet repeats the CIS plan) | Rectorat | Left out. Adding it later is one row |
| Q4 | Where exactly is the Taanaïl site (ESIA and ESIAM), and should it be its own destination? | CZB, ESIA-M | Its own row `CZB-TAA` with the low-confidence proxy point; the point must be replaced before launch |
| Q5 | CSM, CSH and CIS lie within about 300 m on Rue de Damas. Three destinations, or one "Rue de Damas" destination with three drop-offs? | Design (the student), then USJ | Three rows, as USJ lists them. The "Where to?" list may group them under "Rue de Damas" |
| Q6 | Should HDF (the university hospital) be a destination for students on placement? | FM, FSI | No. S0-30 allows USJ campuses only |
| Q7 | Which point is right for Zahlé: the OSM building at Hazerta or the Live-map pin in town? | CZB | The Hazerta building (it matches the official address) |
| Q8 | The exact point of CLN (not in OSM) | CLN | USJ's Live-map pin |
| Q9 | Campus outlines for the X2 arrival geofence. OSM has an outline for CST, CSM, CSH, CIS and CLS; a building only for CZB; nothing for CFDSS, CLN and CZB-TAA | STI | The OSM outline + 50 m, or a 300 m circle around the ref point when there is none (04 §6.1, OQ4-5) |
| Q10 | Code for the social-sciences campus: USJ now writes CFDSS, but its web address and e-mail still say "css" | — | `CFDSS`, with `CSS` kept as an alias for search |
| Q11 | Which units sit where (the Live map and the catalogue disagree) | Rectorat | The 2025-26 catalogue |

## 5. Notes for the other sections

- 02 §6.2.1 describes `location` as "the reference point (main gate)". None of the points above is a gate. Until Q1 is answered, the seed puts the ref point of §1 in `location`, and gates go into `places` (`campus_gate`). The owner of 02 decides whether to reword the column note.
- 02 §6.2.1 has `geofence` as not null, while 04 plans a 300 m circle "if it is null". Three campuses have no outline (Q9). The owners of 02 and 04 need to agree on this.
- OSM data is weak here: CIS is mis-named as the science campus, CST is a 7-node outline named only "Université Saint-Joseph", and CFDSS, CLN and Taanaïl are missing. Correcting OSM is optional good citizenship and is not needed for version 1.

## 6. New names

These are fields of this research file and `campuses.json`. They are not columns of the data model.

| Name | Meaning |
|---|---|
| `CZB-TAA` | Our code for the Taanaïl site of the Zahlé campus. USJ has no abbreviation for it. It would become `campuses.code` if Q4 keeps it as its own row |
| `location_kind` | What the ref point is: `osm_campus_outline_centroid`, `osm_named_point`, `osm_building_centroid`, `usj_live_map_pin`, `osm_proxy_point` |
| `location_note` | One line saying exactly which OSM object or pin the ref point comes from |
| `aliases` | Other codes or spellings for search (for example `CSS` for CFDSS) |
| `usj_live_map_point` | USJ's own Live-map pin and its distance from the ref point, kept as a cross-check |
| `gate` | Whether a gate is mapped in OSM, with the node if so |
| `active_default` | Our default for `campuses.active` at launch (Q2) |

## 7. Sources

- USJ campus page: <https://usj.edu.lb/fr/universite/campus> and <https://usj.edu.lb/en/universite/campus>
- 2025-26 catalogue campus sheets, part 1, 21.01 to 21.10, under `https://www.usj.edu.lb/catalogues/25-26/fr/1/`: `Partie 1-21.01-CIS.pdf`, `Partie 1-21.02-CSH.pdf`, `Partie 1-21.03-CSM.pdf`, `Partie 1-21.04-CFDSS.pdf`, `Partie 1-21.05-CST.pdf`, `Partie 1-21.06-CLN.pdf`, `Partie 1-21.07-CLS.pdf`, `Partie 1-21.08-CZB.pdf`, `Partie 1-21.09-CDB.pdf`, `Partie 1-21.10-CCC.pdf`
- ESIAM history (Taanaïl site): <https://usj.edu.lb/en/esiam/historique>
- Charles Corm campus inauguration: <https://usj.edu.lb/news.php?id=16215>
- USJ Live map (Google My Maps): <https://www.google.com/maps/d/viewer?mid=1y7PR6p5pwJP-uuInoXapj6fl8SjRM1JY> (KML export with `&forcekml=1`)
- OpenStreetMap objects: way 286252334 (CST), node 6892863285 and way 1222228730 (CSM), way 1222228733 (CSH), way 655199183 (CIS), way 1444813408 and node 13256943960 (CLS), way 1168229682 (CZB), node 4515343345 (Taanayel farm), node 357912221 (Rue de Damas entrance), node 6816054886 (Maison Corm), way 478809769 (Jesuit quarter), all at `https://www.openstreetmap.org/<type>/<id>`
- Earlier project research that agrees with this list: `research/02-usj-context.md` §1, `research/04-geo-realtime-push.md` (campus rows), `research/05-security-privacy.md` verification #36
