# 04 — Maps, geocoding, routing, CO₂, realtime chat, push and location consent

**Track:** all the geo and realtime parts of the USJ covoiturage MVP, under the brief's constraint to prefer *"technologies, bibliothèques et services gratuits et/ou open source"* and to avoid paid commercial services or justify them.
**Researched:** 2026-09-25 (live web plus a few first-hand measurements, listed in §0.2).
**Source of truth for requirements:** `../00-brief-verbatim.md`.

**Evidence labels used throughout**

| Label | Meaning |
|---|---|
| **VERIFIED** | I read the cited page, file or API response myself. |
| **VERIFIED-S** | Seen only in a search-engine summary of the cited page. The page itself was not opened. Treat it as probable, and re-check before quoting it to the jury. |
| **MEASURED** | I ran the query or computation myself today. The method is in §0.2. |
| **INFERRED** | My reasoning or extrapolation. It is not stated by a source. |
| **UNKNOWN → Q#** | Not answerable from public sources. It becomes question Q# for M. Ibrahim El Bitar (§9). |

---

## 0. TL;DR — the decisions

### 0.1 Decision table

| Area | Recommended choice | Fallback | Cost | License | Key limits / policy numbers |
|---|---|---|---|---|---|
| **Map renderer (mobile)** | `@maplibre/maplibre-react-native` v11 (Expo dev build) | `react-native-maps` with Apple Maps on iOS only, or a WebView + MapLibre GL JS | $0 | MIT (RN wrapper), BSD-2 (MapLibre Native) | v11 supports only the **New Architecture**. Needs expo ≥ 54 and RN ≥ 0.80. **Not usable in Expo Go** (needs a dev build). No API key. |
| **Vector tiles: MVP/demo** | **OpenFreeMap** public instance (`tiles.openfreemap.org/styles/liberty`) | Self-hosted PMTiles (below) | $0 | MIT project, ODbL data, OpenMapTiles schema BSD-3 / CC-BY-4.0 | "No limits on map views or requests". No API key, no registration, commercial use OK. **No SLA.** Attribution required. |
| **Vector tiles: production at USJ** | **Protomaps PMTiles extract of Lebanon**, served as one static file with HTTP Range support (USJ server, nginx or object storage), read natively by MapLibre through `pmtiles://` | OpenFreeMap public | $0 plus hosting | BSD-3 (tools and styles), ODbL (data) | **MEASURED:** Lebanon bbox extract ≈ **81 MB at z0–15** or **39 MB at z0–14**. The planet file is 138 GB. |
| **Geocoding / autocomplete** | **Three layers:** (1) curated USJ pickup-point table in Postgres, (2) map-pin plus reverse lookup to the nearest OSM locality, stored in our own DB, (3) self-hosted **Photon** for free-text search | Public Photon (demo only, fair use); Nominatim public for search-on-submit only, never autocomplete | $0 | Photon Apache-2.0; Nominatim GPL-3.0 | Nominatim public: **max 1 req/s, autocomplete forbidden**. Photon public: "reasonable" use, heavy users throttled or banned. **Photon Lebanon dump = 3.8 MB** (weekly). |
| **Routing / distance / ETA** | **Self-hosted OSRM** (car profile, MLD) on the Lebanon extract, used for `/route` and `/table` | Valhalla (MIT) Docker; public OSRM/FOSSGIS demo for development only; haversine × road factor | $0 | OSRM BSD-2; Valhalla MIT; GraphHopper Apache-2.0 | OSRM demo: **≤ 1 req/s, non-commercial**. FOSSGIS Valhalla: **1 call/user/s, 100/s total**, `X-Client-Id` header. **Geofabrik Lebanon PBF = 50 MB.** |
| **CO₂ and savings** | Fuel-based factor: **2.35 kg CO₂ per litre of gasoline (TTW, EPA)**. Conservative Lebanese default **8 L/100 km ⇒ ≈ 188 g CO₂/vehicle-km**. Counts only **avoided vehicle-km** (passenger counterfactual minus detour). | ADEME/Impact CO₂ per-class factors (138–207 g/km for gasoline cars) | $0 | Open data | Fuel price **2,718,000 LBP per 20 L of 95-octane** (≈ $30.4, reported 2026-09-23). The price changed 17 times in 2026 and rose 102 % year to date. |
| **Realtime chat** | **Supabase Realtime** over Postgres: messages table with RLS, plus **Broadcast from DB** on **private channels** `ride:<id>` with RLS on `realtime.messages` | Postgres Changes (simpler, fine below ~3k subscribers); Socket.IO (MIT) on our own Node server | $0 on Free plan, $25/mo Pro, or self-hosted | Realtime server Apache-2.0 | Free: **200 concurrent connections, 2 M messages/month, 100 msg/s**. Pro: 500 connections, 5 M messages. Overage: $2.50 per M messages, $10 per 1,000 peak connections. |
| **Phone masking** | In-app chat only. Numbers never shown. Optional mutual, time-boxed number reveal inside an accepted ride. | Phase 2: WebRTC audio with self-hosted **coturn** (BSD-3) | $0 | — | **Twilio Proxy** is still **Public Beta with no SLA**. $1.15/mo per number plus **$0.3718/min** to Lebanese mobiles. **Avoid.** |
| **Push** | **expo-notifications + Expo Push Service** ("no cost", **600 notifications/s per project**, 100 per request, receipts kept 24 h) | Direct **FCM HTTP v1** ("No-cost") + **APNs** token auth via `getDevicePushTokenAsync` | $0 (+ Apple Developer Program **$99/yr** or **fee waiver** for an accredited educational institution) | expo-notifications MIT | Expo's docs say remote push is **unavailable in Expo Go on Android from SDK 53**. They give no iOS cutoff. A dev build is needed anyway for our own credentials and for MapLibre [corrected in verification]. Android 13+ needs the `POST_NOTIFICATIONS` runtime permission. |
| **In-app notification centre** | `notifications` table (source of truth) plus a realtime badge. Push is only the "doorbell". | — | $0 | — | — |
| **Email notifications** | USJ Microsoft 365 via **Graph `sendMail` / SMTP with OAuth** from a no-reply mailbox (needs STI) | None for the MVP (in-app plus push) | $0 | — | USJ MX = Exchange Online (**MEASURED**). **SMTP AUTH Basic is disabled by default at the end of December 2026.** Supabase's built-in SMTP allows only **2 emails/hour** and team addresses. |
| **Location** | App **fully usable with no location permission**. "Use my location" asks only for foreground When-In-Use, and approximate is accepted. Live sharing is **opt-in per trip, auto-expiring**, via an Android `location` foreground service started in the foreground. **No `ACCESS_BACKGROUND_LOCATION` / no iOS "Always".** | Foreground-only sharing while the screen is open | $0 | expo-location MIT | Android coarse ≈ 3 km², fine ≈ 50 m. Play background-location policy needs a declaration and video. Android 17 adds the **location button** (API 37). |

### 0.2 First-hand measurements made today (method, for reproducibility)

1. **OSM address and name coverage in Lebanon.** Two Overpass API count queries (public read-only endpoint, identified User-Agent). The OSM base was at 2026-09-25T14:57Z. **MEASURED**
   - Drivable road ways (motorway…unclassified): **112,092**. With `name`: **8,972 (8.0 %)**; `name:ar`: 7,619; `name:en`: 6,887.
   - Objects with `addr:housenumber` in the whole country: **1,477**. With `addr:street`: 2,367. In practice there is **no house-number addressing**.
   - Place nodes (city/town/village/suburb/neighbourhood/quarter): **1,855**. With `name:ar` 1,823 (98 %), `name:fr` 1,785 (96 %), `name:en` 1,778 (96 %). **Localities are excellent in all three languages.**
2. **Geocoder spot checks** (2 Nominatim + 5 Photon requests, within policy):
   - Nominatim, query "Université Saint-Joseph" in LB: **1 hit** (Huvelin/Yesouiyé).
   - "USJ" returns Arabic names, including a misspelling (`الجامعة الياسوعية`).
   - Photon "Saint Joseph University" returns Arabic-only names. The CST Mar Roukoz building is tagged generically "Université Saint-Joseph" on "طريق 6" (Road 6) in Dahr el-Hossein.
   - ⇒ **You cannot rely on free-text geocoding for campuses.**
3. **PMTiles Lebanon extract size.**
   - Method: a Python script read only the PMTiles v3 header and directories of `build.protomaps.com/20260924.pmtiles` with **8 HTTP Range requests**, no tile data downloaded. This is equivalent to `pmtiles extract --dry-run`.
   - BBOX 35.10,33.05 → 36.63,34.70: **34,409 tiles / 24,033 unique ⇒ 81.1 MB (z0–15)** and **8,747 tiles ⇒ 39.4 MB (z0–14)**.
   - Planet: 137.9 GB tile data, z0–15. Script: `research/tools/pmtiles_lebanon_size.py` (run `python pmtiles_lebanon_size.py <planet-url> 14`).
   - A polygon-clipped extract would be smaller, because the bbox includes sea and parts of Syria and Israel.
4. **Road factor (road km ÷ straight-line km).** One OSRM demo `/table` request, 5 origins × 2 USJ campuses. Results are in §3.3. The factor ranges from **1.24 to 2.64**, and it is **> 2.5 for short hops up to CST Mar Roukoz**.
5. **USJ mail/identity DNS.**
   - `usj.edu.lb` MX → `usj-edu-lb.mail.protection.outlook.com`. SPF includes `spf.protection.outlook.com`.
   - The Entra ID tenant OIDC metadata is public (issuer `sts.windows.net/2ad96934-…`). ⇒ USJ runs **Microsoft 365 / Entra ID**. **MEASURED** (relevant to the SSO track and the email notifications here).

---

## 1. Map rendering

### 1.1 Renderer options (React Native / Flutter), licensing and cost reality in 2026

| Option | How it works | License | Keys/billing | 2026 status | Verdict |
|---|---|---|---|---|---|
| **`@maplibre/maplibre-react-native`** | Wraps **MapLibre Native** (Android + iOS). It is a fork of rnmapbox that split off because the MapLibre and Mapbox SDKs diverged. | MIT (wrapper, **VERIFIED** GitHub API); MapLibre Native BSD-2 (**VERIFIED**) | **None.** Any tile source (OpenFreeMap, PMTiles, your own) | Latest **11.4.0**. Peer deps: `expo >= 54`, `react-native >= 0.80`, `react >= 19.1` (**VERIFIED** npm registry). v11 (2026-04-17) is the **first New-Architecture-only release** and renamed props to GL-JS style (`center`, `zoom`, single `<Layer type=…>`) (**VERIFIED-S** release notes). Expo config plugin required; **"can't be used with Expo Go"** → dev build (**VERIFIED** docs). | **Recommended.** Same map on both OSes, fully OSS, no billing account, custom styles, supports `pmtiles://` natively. |
| **`react-native-maps`** | Apple Maps (default) or Google on iOS; **Google Maps only on Android** | MIT (**VERIFIED**) | Android: Google Maps SDK needs an **API key and a billing account**. Google states: "you must enable billing on each of your projects". Mobile SDK map loads are **"unlimited"** at no charge (**VERIFIED** Google usage & billing page). iOS Apple Maps needs no key (**INFERRED**, native MapKit). | v1.29.8; New Arch from 1.26.1 (**VERIFIED**) | Works, but it depends on Google (a commercial service that needs a credit card) and gives two different map looks. Google Places Autocomplete and Routes are **only 10,000 free events/month per SKU**, then paid (**VERIFIED** pricing page). ⇒ Harder to justify under the brief. |
| **Flutter `maplibre_gl`** | Flutter plugin on MapLibre Native | BSD-style (**VERIFIED** LICENSE header) | None | 0.27.1 (2026-09-10) (**VERIFIED** pub.dev) | Fine *if* the stack track picks Flutter. Otherwise irrelevant. |
| WebView + MapLibre GL JS | HTML map inside a WebView | BSD-3 | None | — | Emergency fallback only (worse performance, gesture conflicts). |
| Google Maps "Demo Key" | No billing account, daily cap, for prototyping | — | — | **VERIFIED-S** (Google page in search results) | Not for production. Mention it only to show it was considered. |

**Consequence for a Windows-only student (INFERRED, but it follows directly from the facts above):**
- MapLibre, expo-notifications (remote push) and background location all need a **development build**, not Expo Go.
- On Windows: build the **Android dev client locally** (Android Studio/emulator) or on EAS, and do **iOS through EAS Build**.
- The EAS Free plan gives **15 Android + 15 iOS builds/month** in a low-priority queue that can wait "90+ minutes" (**VERIFIED** expo.dev/pricing).
- Installing on a real iPhone or TestFlight requires the Apple Developer Program (§6.6).

### 1.2 Free vector tile sources and their usage policies

| Source | Policy / limits (exact) | Commercial? | Fit for us |
|---|---|---|---|
| **tile.openstreetmap.org** (OSMF raster) | Clear unique User-Agent required; generic library UAs are blocked. Attribution must be visible. Caching ≥ 7 days. **Bulk download and offline features ("save area for later") prohibited.** **"No SLA or guarantee"**, and they may block **"without notice"**. No numeric limit is published (**VERIFIED** operations.osmfoundation.org/policies/tiles). | Tolerated for light use | **No.** It is a volunteer-run server that raster-renders the map for the OSM community. An institutional app with thousands of users is exactly the "heavy use" the policy warns about. Raster tiles also can't switch label language (FR/AR/EN). |
| **OpenFreeMap** | **"No limits on the number of map views or requests"**. No registration, no API keys, no cookies. **Commercial use: "Yes"**. Attribution: *OpenFreeMap © OpenMapTiles Data from OpenStreetMap*. **No SLA** ("I don't offer SLA guarantees…"). Funded by donations. Weekly planet downloads let you self-host (**VERIFIED** openfreemap.org). Styles: `liberty`, `bright`, `positron`. **"For mobile apps, you can use the same styles with MapLibre Native."** (**VERIFIED** quick_start) | Yes | **Best for the MVP and demo** (zero ops). Its OpenMapTiles schema carries `name:ar`, `name:fr` and `name:en` (**VERIFIED** openmaptiles.yaml language list). The `liberty` style already prints `name:latin` + `name:nonlatin`, i.e. bilingual labels (**VERIFIED** by fetching the style JSON). |
| **Protomaps (self-hosted PMTiles)** | One static file served over HTTP Range requests. The planet is "roughly 120 GB" (docs); the 2026-09-24 build is **138.3 GB** (**MEASURED** HEAD). Daily builds, max zoom 15. Protomaps asks you to **copy the file to your own storage, not hotlink** ("URLs may change"). Data is ODbL and needs OSM attribution. Code is BSD-3 (**VERIFIED** docs + LICENSE). Extract a region with `pmtiles extract <planet> lb.pmtiles --bbox=…`, and use `--maxzoom` to shrink it (each zoom level ≈ doubles size) (**VERIFIED**). MapLibre Native supports `pmtiles://` (**VERIFIED** MapLibre Native Android/iOS CHANGELOG: "Add PMTiles support", later "ambient cache for PMTiles sources"). | Yes (it's your file) | **Best for production at USJ.** Lebanon ≈ **39 MB (z14) / 81 MB (z15)** (**MEASURED**). Hosting needs only nginx or any object store with Range support. Refresh monthly by re-running the extract (**INFERRED**). |
| **MapTiler Cloud Free** | 5,000 map sessions, 100,000 API requests, **1,000 geocoding sessions/month**. **"Suitable for testing, PoC, prototyping, personal, or non-commercial use."** When exceeded, service **pauses until next month**. Paid from **$30/month** (Flex) (**VERIFIED** maptiler.com/cloud/pricing). | Free tier non-commercial | No. The caps are too low for 15k users and the service pauses when they are hit. |
| **Stadia Maps Free** | 200,000 credits/month. **"Commercial use not allowed."** Starter plan $20/month for 1 M credits (**VERIFIED** stadiamaps.com/pricing). | Free tier non-commercial | No, except as a documented emergency fallback. Whether a free university-internal app counts as "commercial" is ambiguous; ask the vendor. |
| **Google Maps Platform** | Mobile SDK maps unlimited, but a **billing account is mandatory**. Places Autocomplete / Routes: 10k free/month per SKU (**VERIFIED**). | Yes (paid beyond caps) | No: commercial dependency, credit card, and vendor lock-in for USJ maintenance. |

### 1.3 Recommendation and architecture

**Phase A (now → demo):**
- MapLibre RN, pointed at a **style JSON we host in our repo** or backend. The style is derived from the OpenFreeMap `liberty` or `positron` style, with sources pointing to `https://tiles.openfreemap.org/planet`.
- Why host our own style copy? So we control:
  - label language: `["coalesce", ["get","name:fr"], ["get","name:latin"], ["get","name"]]` in FR/EN mode, and `name:ar` first in AR mode;
  - campus overlays (our own GeoJSON layer of USJ campuses and pickup points);
  - a **remote-config switch** of the tile URL (OpenFreeMap → self-hosted PMTiles) without an app update (**INFERRED** design).
- Attribution control stays **visible**. Text: "OpenFreeMap © OpenMapTiles, Data © OpenStreetMap contributors", linking to https://www.openstreetmap.org/copyright (**VERIFIED** OSM copyright page; ODbL share-alike applies if we *redistribute a modified database*, not to rendering maps).

**Phase B (production after adoption):**
- A `lebanon.pmtiles` extract hosted on USJ infrastructure (or a CDN in front of it), plus self-hosted **glyphs (fonts incl. Arabic Noto)** and **sprites**, so no third-party request leaks user IP or viewport.
- The Protomaps basemap styles (BSD-3) or the OpenMapTiles-schema styles need matching data. Pick one schema and keep it (**INFERRED**; Protomaps and OpenMapTiles schemas are different).
- **Privacy argument for the jury (INFERRED):** with public tile servers, every map pan reveals the user's IP and approximate area to a third party. Self-hosting removes that. This fits *"Protection des données personnelles"*.

**Spikes to run in week 1–2 (UNKNOWN until tested):**
1. MapLibre RN v11 in an Expo SDK 57 dev build on Android (local) and iOS (EAS).
2. **Arabic label shaping/RTL on device** with MapLibre Native. It has not been confirmed in any source I read, so test it early.
3. The `pmtiles://` source in the RN wrapper (the native support is verified; the wrapper pass-through is **UNKNOWN**).
4. Style language switching at runtime.

---

## 2. Geocoding / autocomplete

### 2.1 Public-instance policies (why we can't just call them from the app)

| Service | Exact policy | Implication |
|---|---|---|
| **Nominatim (OSMF public)** | **Max 1 request/second** (all users of your app combined). Valid UA/Referer required. Results must be cached. Attribution required. **Auto-complete search is forbidden.** Apps with a "moderate" number of users may send end-user-triggered requests if aggregate traffic stays within limits, ideally via a proxy with caching. Bulk use: 4 req/min, single thread, one machine. No systematic queries, POI scraping or reselling (**VERIFIED** operations.osmfoundation.org/policies/nominatim). | Usable **only** for a "Search" button (on submit), through our backend with a cache, for low volume. **Never type-ahead.** |
| **Photon (komoot public, photon.komoot.io)** | "Welcome to use the API … as long as the number of requests stay in a reasonable limit. Extensive usage will be throttled or completely banned." No availability guarantee (**VERIFIED** GitHub README). | OK for **development and the demo**. Not for production. |

### 2.2 Self-hosting with the Lebanon extract

| Engine | Lebanon data | Requirements | License | Notes |
|---|---|---|---|---|
| **Photon** (recommended) | GraphHopper publishes weekly dumps for **Lebanon: `photon-dump-lebanon-1.0-latest.jsonl.zst` = 3.8 MB** (2026-09-21) (**VERIFIED** download1.graphhopper.com/public/asia/lebanon/) | Java 21+. Embedded OpenSearch, or external OpenSearch 3.x. A planet needs 95 GB disk / 64 GB RAM (**VERIFIED** README). For Lebanon, a ~1 GB JVM heap is plenty (**INFERRED** from the 3.8 MB dump). | Apache-2.0 | Import: `zstd -d --stdout dump.jsonl.zst \| java -jar photon.jar import -import-file -`. Also available: `-country-codes lb` and **`-languages`** (default translations en,de,fr,it plus the local name; the user can request `lang=`) (**VERIFIED** docs/usage.md). Dumps include EN/DE/FR plus the local language (**VERIFIED**). Search-as-you-type, typo tolerance, location bias, bbox, reverse geocoding (**VERIFIED**). **Adding `ar` explicitly** needs our own import (from a Nominatim DB or a JSON dump with all names). This is **UNKNOWN** until tested, but in Lebanon the local `name` is already mostly Arabic (**MEASURED**, §0.2). |
| **Nominatim** | Import Geofabrik **Lebanon .osm.pbf = 50 MB** (data up to 2026-09-24) (**VERIFIED** download.geofabrik.de/asia/lebanon.html) | **Minimum 2 GB RAM**, PostgreSQL 13+ and PostGIS 3.2+ recommended, Python 3.9+. A planet needs 128 GB RAM / 1 TB (**VERIFIED** nominatim.org install docs). Community Docker `mediagis/nominatim` (CC0) is "not tested/supported" by upstream (**VERIFIED**). | GPL-3.0 (**VERIFIED**) | Heavier than Photon and **has no autocomplete**. Only worth it if we need structured address search, which Lebanon doesn't have (§2.3). |

### 2.3 Lebanese address reality in OSM (evidence) → design implication

- **Streets are mostly unnamed in OSM: only 8 % of drivable ways have a name**, and there are **~1.5k house numbers for the whole country** (**MEASURED**).
- The OSM Lebanon wiki lists naming (Arabic and Latin) and "research official governmental sources for street names" as open priorities. It also notes missing geometry on Beirut's outskirts (**VERIFIED** wiki.openstreetmap.org/wiki/Lebanon).
- **Localities and neighbourhoods are excellent: 1,855 place nodes, 96–98 % with FR, EN and AR names** (**MEASURED**).
- USJ campuses are **inconsistently tagged**: the CST campus appears as a generic "Université Saint-Joseph" on "Road 6", and Arabic names are misspelled (**MEASURED**).
- This matches how Lebanese people actually give directions: by **landmarks and areas** ("Sassine", "Dora roundabout", "near the Hôtel-Dieu"), not by street and number (**INFERRED**, common knowledge).

**⇒ Design: a three-layer pickup-point strategy (recommended)**

1. **Curated `places` table (primary).**
   - Content: official USJ campuses and their gates/parkings, plus common pickup hubs, each with **FR / EN / AR names and aliases** (including Arabizi such as "Mar Roukoz / Mkalles / مار روكز", "Achrafieh / Achrafiyeh / الأشرفية").
   - Search: **Postgres `pg_trgm` + `unaccent`**, plus a small **Arabic normalizer** (alef forms أإآ→ا, ة→ه, ى→ي, strip tashkeel) (**INFERRED** design).
   - Admins can edit it (role *admin*). It also fixes the multi-campus requirement.
2. **Map pin + "nearest locality" reverse lookup (secondary).**
   - Import the ~1.9k OSM place nodes (from the Geofabrik extract via `osm2pgsql`/`ogr2ogr`) into PostGIS once.
   - Label any dropped pin as `"<neighbourhood>, <town>"` with a **nearest-neighbour query**. **No external geocoder call and no leakage** (**INFERRED**).
   - The same data gives a **privacy-preserving public label**: search results show "Achrafieh" to strangers, and the exact pin only after the booking is accepted (§5.4).
3. **Free-text search (tertiary).**
   - Self-hosted Photon with `bbox` = Lebanon and `lat/lon` bias toward the user's chosen campus.
   - Demo fallback: public Photon through our backend proxy, with a cache and a UA.

**Seed list (to build, then validate with a 2-minute student survey):**

| Kind | Items | Status |
|---|---|---|
| **USJ campuses (official names and addresses)** | CSM – Campus des sciences médicales, rue de Damas · CFDSS – Campus François Debbané des sciences sociales, rue Huvelin · CST – Campus des sciences et technologies, Mar Roukoz, Mkallès · CSH – Campus des sciences humaines, rue de Damas · CIS – Campus de l'innovation et du sport, rue de Damas · Campus Charles Corm, rue Habib Pacha Saad · CLN – Campus du Liban Nord, Ras Maska, Koura · CLS – Campus du Liban Sud, Bramieh, Saïda · CZB – Campus de Zahlé et de la Békaa, Hazerta · (USJ Dubai: out of scope?) | **VERIFIED** usj.edu.lb/universite/campus.php |
| Coordinates already seen in OSM | Huvelin/Yesouiyé ≈ 33.8912, 35.5088 · CST ≈ 33.8654, 35.5636 (OSM way 286252334) · CLS Bramieh ≈ 33.5708, 35.3966 (way 1444813408) | **MEASURED** (Photon). **Confirm the gates and parkings with STI → Q7** |
| Candidate pickup hubs (Greater Beirut + corridors) | Dora roundabout, Sassine Square, Mar Mikhael/Charles Helou, Hazmieh–Mar Takla, Baabda, Hadath, Jal el Dib, Antelias, Zalka, Jounieh–Kaslik, Jbeil, Khaldé, Choueifat, Aley, Broummana… | **INFERRED** (local knowledge). Must be validated by survey, and STI/security should approve official meeting points → **Q8** |

**Privacy and security notes:**
- Geocoder queries typed by users can reveal home addresses, so **proxy them through our backend and never log the query text with the user id** (**INFERRED**; this matches the brief's data minimisation).
- **Encourage pickup at hubs, not at home.**
- If we contribute campus tagging fixes back to OSM, that is good citizenship and a nice jury talking point. It is optional (**INFERRED**).

---

## 3. Routing / ETA / distance (detour matching and CO₂ km)

### 3.1 Engines and public servers

| Engine | License | Docker | Strengths | Public server policy |
|---|---|---|---|---|
| **OSRM** | BSD-2-Clause (**VERIFIED**) | `ghcr.io/project-osrm/osrm-backend` (**VERIFIED**) | Very fast; `route`, `table` (distance matrix), `match`, `nearest`, `trip`, `tile`. Pipeline `osrm-extract` → `osrm-partition` → `osrm-customize` → `osrm-routed --algorithm mld` (**VERIFIED**). Node bindings `@project-osrm/osrm`. | router.project-osrm.org / routing.openstreetmap.de: **"Do not exceed 1 request per second"**, **"reasonable, non-commercial use"**, **no uptime guarantees** (**VERIFIED** OSRM wiki). FOSSGIS: "One request per second max", "No scraping, no heavy usage", attribution plus a "fix the map" link, data refreshed about every 2 days (**VERIFIED** routing.openstreetmap.de/about.html). |
| **Valhalla** | MIT (**VERIFIED** COPYING) | `ghcr.io/valhalla/valhalla-scripted` auto-builds tiles from a PBF URL via `-e tile_urls=…` (**VERIFIED** docker README). The old gis-ops/nilsnolde image repo is **archived** (**VERIFIED** GitHub API). | Dynamic runtime costing, isochrones, matrix, map-matching, multimodal (**VERIFIED**). | FOSSGIS valhalla1.openstreetmap.de: fair use, **1 call/user/s and 100 calls/s total** (**VERIFIED**, maintainer post of 2021-11-15 in discussion #3373). `X-Client-Id` is **not** a stated requirement. It is a convention some apps adopted. The maintainer asks for "a proper User-Agent header" and says the server "won't be usable for any production service for third parties" [corrected in verification]. |
| **GraphHopper** | Apache-2.0 (**VERIFIED**) | Java | Flexible profiles | Hosted API free plan: **500 credits/day, "non-commercial use only"**, no Matrix on free; paid from **€69/month** (**VERIFIED** graphhopper.com/pricing). |
| **openrouteservice (HeiGIT)** | Engine GPL/LGPL (**UNKNOWN**, not checked) | — | Directions, matrix, isochrones, Pelias geocoding | Directions default **2,000 requests/day** (**VERIFIED-S**). Other quotas not confirmed (the plans page renders client-side). Treat it as an emergency fallback only. |

### 3.2 Self-hosting a Lebanon-only graph (sizing)

- Input: **Geofabrik Lebanon PBF = 50 MB** (**VERIFIED**).
- OSRM rule of thumb: the routed server needs roughly **as much RAM as the size of the preprocessed files**. Example: planet 61 GiB PBF → car extract needs ~415 GiB disk and ~123 GiB RAM at runtime. Requirements scale roughly linearly with PBF size (**VERIFIED** OSRM wiki "Disk and Memory Requirements"). A single US state needs 1–3 GB RAM with MLD (**VERIFIED-S**, sumguy.com).
  ⇒ **Lebanon (INFERRED):** preprocessing well under 1–2 GB RAM and a few hundred MB of disk. `osrm-routed` stays below 0.5 GB RAM. **Budget 1 GB.**
- Valhalla / Photon / tiles for Lebanon are similarly tiny (**INFERRED**).
  ⇒ **One 2 vCPU / 4 GB RAM Linux VM runs tiles + Photon + OSRM (+ coturn later) for all of Lebanon** (**INFERRED**; ask whether STI can host it → **Q1**).
- Refresh the graph monthly with a cron job that downloads the PBF and re-runs extract/partition/customize (a few minutes for a 50 MB PBF, **INFERRED**).

### 3.3 Road factor reality around USJ (why straight-line × constant is dangerous)

One OSRM demo `/table` request on 2026-09-25. Origins are approximate town centres I chose; destinations are the OSM coordinates of CST and Huvelin (**MEASURED**):

| From → To | Straight line | Road (OSRM) | Factor | Free-flow time |
|---|---|---|---|---|
| Jounieh → CST Mar Roukoz | 13.7 km | 20.5 km | 1.50 | 22 min |
| Jounieh → CFDSS Huvelin | 14.0 km | 17.4 km | 1.24 | 15 min |
| Hamra → CST | 8.3 km | 14.4 km | 1.74 | 18 min |
| Hamra → Huvelin | 2.5 km | 3.5 km | 1.38 | 5 min |
| Baabda → CST | 3.9 km | 10.4 km | **2.64** | 15 min |
| Baabda → Huvelin | 7.1 km | 9.3 km | 1.30 | 11 min |
| Jbeil → CST | 29.5 km | 40.0 km | 1.36 | 37 min |
| Jbeil → Huvelin | 28.6 km | 36.9 km | 1.29 | 30 min |
| Dora → CST | 3.7 km | 9.4 km | **2.57** | 13 min |
| Dora → Huvelin | 3.8 km | 5.1 km | 1.36 | 5 min |

**Fallback formula (when OSRM is unreachable):**
- `road_km ≈ haversine_km × 1.4`, clamped to at least `haversine_km × 1.2`.
- Always flag the result `estimated=true`, and **recompute with OSRM asynchronously** (a job retries) before stats are finalised.
- For CO₂ stats, use the **lower** factor (1.3) so we under-claim (**INFERRED**, anti-greenwashing).
- CST is on a hill with few access roads, so short-distance factors can reach 2.6×.

**ETA caveat (INFERRED, important for UX honesty):**
- OSRM/Valhalla times are **free-flow** (no live traffic). Beirut peak-hour traffic can be several times slower.
- The app should show the driver's **declared departure time** and a "≈ distance, ≈ duration hors trafic" label. Don't promise arrival times.
- Real ETA comes only from the **opt-in live trip sharing** (§7).

### 3.4 Detour matching (how routing is used)

1. **At publish time:**
   - OSRM `/route` from the driver's origin to their destination, with `overview=full`.
   - Store `route_geom` (PostGIS `LineString`, SRID 4326), `route_km` and `route_min` on `rides`.
   - Recurring rides store it once per template.
2. **Candidate filter in SQL** (cheap, no external calls):
   - `ST_DWithin(route_geom::geography, pickup::geography, R)` and `ST_DWithin(route_geom::geography, dropoff::geography, R)`, with R = 1–2 km.
   - Direction check: `ST_LineLocatePoint(route, pickup) < ST_LineLocatePoint(route, dropoff)`.
   - Plus time window, seats left, campus, and the user's gender/verification preferences if those features exist.
3. **Exact detour** (only for the top N candidates):
   - OSRM `/route` origin → pickup → dropoff → destination.
   - `detour_km = new_km − route_km`.
   - Accept if `detour_km ≤ min(driver_max_detour_km (default 3), 0.25 × route_km)`. Show "+4 min détour" to the driver.
   - Batch with `/table` where possible.
4. The **distances saved per booking** feed CO₂ (§4). Store `passenger_direct_km` (OSRM pickup→dropoff), `detour_km`, and `on_board_km` (the distance along the route between pickup and dropoff).

---

## 4. CO₂ methodology ("km mutualisés" and "CO₂ évité"), honest version

### 4.1 Emission-factor sources

| Source | Value | Scope | Status |
|---|---|---|---|
| **US EPA** | **8,887 g CO₂ per gallon of gasoline** (⇒ **2.35 kg CO₂/L**). Typical passenger vehicle ≈ **400 g CO₂/mile (≈ 249 g/km)** at 22.2 mpg (≈ 10.6 L/100 km) and 11,500 mi/yr, about 4.6 t/yr | Tailpipe (tank-to-wheel, TTW), CO₂ only | **VERIFIED** epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle |
| **IPCC 2006 Guidelines, Vol. 2 Ch. 3 (Mobile Combustion)** | Motor gasoline default **69,300 kg CO₂/TJ** (range 67,500–73,000) | TTW, used for national inventories | **VERIFIED-S** (IPCC chapter PDF located, value from search summary) |
| **ADEME Base Empreinte / Impact CO₂** | Impact CO₂ public API (per vehicle, 10 km, occupancy 1): average thermal car **110.6 g/km**. Gasoline by class: petite **117**, moyenne **138**, berline **150**, SUV **207 g/km**. Diesel moyenne 111. Bus thermique **113.5 g per passenger-km**. "Covoiturage thermique" = the car value ÷ number of occupants (2 → 55 g, 3 → 37 g…). The web page shows **142 g/km incl. ~22 % construction** for the average car. | Usage (incl. upstream fuel) ± construction; French fleet | **VERIFIED** impactco2.fr/api/v1/transport and impactco2.fr/outils/transport/voiturethermique |
| ADEME fuel factor | ≈ **2.7 kg CO₂e per litre SP95** (well-to-wheel) | WTW | **VERIFIED-S** (secondary article citing Base Empreinte) |
| **EEA** | New EU cars 2024: **106.7 g CO₂/km** (WLTP) | New cars only; much cleaner than the Lebanese fleet | **VERIFIED-S** eea.europa.eu indicator |
| **Lebanon: IPTEC / MoE / UNDP / ESCWA, "Road Transport Sector and Air Pollution – Case of Lebanon 2016"** | **71 % of the fleet older than 10 years**. **60 % of cars have engines > 2.0 L** (only 8 % < 1.4 L). **88 % midsize/large**. **1.2 passengers per car** (occupancy). Passenger cars drive ~**12,000 km/yr**. **50 % of trips < 5 km**, average **9.6 km**. Stop-and-go driving (stops > 15 % of travel time). Passenger transport energy intensity **3.08 MJ/passenger-km**. Transport = **99.2 % gasoline** of the sector's oil use. | Lebanese fleet (2012–2015 data) | **VERIFIED** (read pp. 25–30 of the PDF at iptgroup.com.lb) |
| Lebanon fleet age (other sources) | Average LDV age **19 years (2015)**; 42 % of vehicles > 20 years | — | **VERIFIED-S** (UNDP/GEF documents in search results; the UNDP page returned 403) |

**Lebanon calibration (INFERRED, shown transparently in the methodology screen):**
- IPTEC's 3.08 MJ/pkm × 1.2 occupancy ≈ 3.7 MJ per vehicle-km. At ≈ 32–33 MJ per litre of gasoline, that is ≈ **11 L/100 km ⇒ ≈ 260 g CO₂/vkm TTW**. The EPA US fleet average (249 g/km) is similar. ADEME French cars are much lower (138–150 g/km).
- **Recommended defaults:**
  - **Conservative default for headline numbers: 8.0 L/100 km ⇒ 8 × 2.35 / 100 = 0.188 kg CO₂/vkm (TTW)**.
  - "Central" estimate: 10 L/100 km ⇒ 0.235 kg.
  - Optional WTW view: × 2.7/2.35 ≈ +15 %.
- Let drivers pick a vehicle class (small/medium/sedan/SUV/hybrid/EV) or enter their own L/100 km. **EV** uses Lebanon's grid factor, which I did **not** research; that is **UNKNOWN**, so exclude EVs from savings claims in the MVP or show "n/a".
- Put all factors in an admin-editable `emission_factors` table with `source_url` and `valid_from`, so USJ's sustainability office can swap in its own methodology (**Q14**).

### 4.2 Definitions and formulas (count avoided *vehicle*-km, not passenger-km)

For a **completed** ride *T*, with driver direct route `D0` (km), actual driven route `D1` (with detours), and accepted passengers *p*:

| Metric | Formula | Meaning |
|---|---|---|
| **Km mutualisés** (shared passenger-km) | `Σ_p on_board_km_p` | Seat-km filled that would otherwise be empty. Good for "solidarity" stats; **not a CO₂ number**. |
| **Detour penalty** | `max(0, D1 − D0)` | Extra km the driver drove because of passengers. |
| **Vehicle-km avoided** | `Σ_p s_p × direct_km_p − (D1 − D0)`, floored at 0 | `direct_km_p` = passenger's own OSRM route pickup→dropoff. `s_p` = **substitution factor from the passenger's declared counterfactual**. |
| **CO₂ avoided (kg)** | `vehicle_km_avoided × EF` (EF = 0.188 kg/vkm conservative) | The **driver's own trip is never counted**. |
| **Fuel saved (L)** | `vehicle_km_avoided × L_per_km` | — |
| **Money saved (LBP / $)** | `fuel_saved_L × price_per_L` (from the dated `fuel_prices` table) | Show per user as "≈ X LL économisés vs. conduire seul(e)". |

**Counterfactual `s_p`** (ask once at onboarding, editable: *"Sans covoiturage, comment feriez-vous ce trajet ?"*):

| Answer | `s_p` | Rationale |
|---|---|---|
| I'd drive alone | **1** | One car trip avoided. |
| Someone would drop me off (dépose) | 1 (conservative); true value up to 2 because of the empty return trip | Report the conservative figure; mention the upper bound in the methodology. |
| Service/taxi, van, bus | **0** (conservative) | These vehicles run anyway; claiming savings would be greenwashing. |
| Walk/bike, or I wouldn't travel | **0** | No car trip avoided (possible induced demand). |
| Unknown / not answered | **0.5** | Neutral default. Flagged in stats. |

**Anti-gaming and data quality (INFERRED):**
- A ride counts only when **both driver and passenger confirm completion**, or it is auto-confirmed 24 h after departure if nobody reports a no-show.
- Exclude anomalies (same pair more than 4 rides/day, rides < 1 km).
- Stats are computed server-side (a SQL view or nightly job), never on the client.

**Worked example (INFERRED from MEASURED distances):**
- Passenger who would drive alone, Jounieh → CST, direct 20.5 km, no detour ⇒ 20.5 vkm avoided.
- CO₂: 20.5 × 0.188 = **3.9 kg CO₂**.
- Fuel: 20.5 × 0.08 = **1.64 L**. At 135,900 LBP/L that is **≈ 223,000 LBP (≈ $2.5)** one way.
- Over a semester (4 days/week × 15 weeks × 2 legs = 120 legs): **≈ 460 kg CO₂, ≈ 197 L, ≈ $300**. Label this "illustrative estimate".

### 4.3 Fuel price data (Lebanon)

- **95-octane, 20 L: 2,718,000 LBP (≈ $30.37).**
  - It rose from 1,343,000 LBP at the start of 2026, **+102.4 %**, with **17 upward adjustments between 1 Jan and 15 Sep 2026**.
  - Fuel consumption reportedly fell 30–35 %.
  - Source: Ici Beyrouth, 2026-09-23 (**VERIFIED**).
- GlobalPetrolPrices: **141,700 LBP/L = $1.44/L** on 2026-09-21 (**VERIFIED**).
- Prices are set weekly by the Ministry of Energy and Water. The official machine-readable feed URL is **UNKNOWN**, so:
  - implement an admin-maintained `fuel_prices(price_lbp_per_20l, usd_rate, effective_date, source_url)` table;
  - always show the date and source next to any money figure.
- This volatility is also a **great pitch argument**: fuel doubled this year, which is exactly the brief's point that *"les frais de carburant pèsent lourdement"*.

### 4.4 How to display it without greenwashing (checklist)

- Always say **"estimation"** / "≈". Round (1 decimal for kg, integers for km). Show **ranges** in the methodology page (conservative vs. central).
- One tap opens **"Comment c'est calculé ?"**: the formulas above, the factor values with source links, and the counterfactual answer used.
- **Never** say "neutre en carbone", "zéro émission" or "éco-responsable" as a blanket claim. Use specific, measurable wording: "3,9 kg de CO₂ évités (estimation) sur ce trajet".
- For good practice, reference the EU "Empowering Consumers for the Green Transition" Directive 2024/825, which **applies from 27 Sep 2026**. It bans generic environmental claims without proof and offset-based "carbon neutral" claims (**VERIFIED-S**). It is not binding in Lebanon, but it is a credible benchmark to cite to the jury.
- Separate **"km mutualisés" (solidarity)** from **"CO₂ évité" (environment)**. Never convert passenger-km directly into CO₂.
- Show **community aggregates** (campus leaderboard by faculty, monthly totals) with the **same conservative method**, and include the count of rides with unknown counterfactual.
- Offer an **export of the methodology and aggregates** (CSV) for USJ's sustainability reporting (**Q14**).

---

## 5. Realtime chat (driver ↔ passengers)

### 5.1 Options

| Option | License / cost | Security model | Ops burden | Verdict |
|---|---|---|---|---|
| **Supabase Realtime: Broadcast from DB on private channels** | Server Apache-2.0 (**VERIFIED**). Free plan **200 concurrent connections, 2 M messages/month, 100 msg/s, 100 channel joins/s, 256 KB broadcast payload**. Pro **$25/month**: 500 connections, 5 M messages. Overage **$2.50 / M messages, $10 / 1,000 peak connections** (**VERIFIED** supabase docs realtime/limits + pricing). **Free projects pause after 1 week of inactivity** (**VERIFIED** supabase.com/pricing). | **RLS policies on `realtime.messages`** use `realtime.topic()` and `extension` ('broadcast'/'presence'). Client sets `private: true`, and public access is disabled in settings (**VERIFIED** docs realtime/authorization). DB triggers call `realtime.broadcast_changes()` / `realtime.send()`. DB-sent broadcasts are stored in `realtime.messages` for about 3 days. **Replay** (private channels, `since`, max 25) (**VERIFIED** docs realtime/broadcast). | Low (managed) or medium (self-host the Supabase stack) | **Recommended**, if the stack track picks Supabase. |
| Supabase **Postgres Changes** | Same | Respects table RLS for each subscriber, **except DELETE events** (not RLS-filtered). Processed on a **single thread**, one authorization check per subscriber. Docs suggest Broadcast above ~**3,000 concurrent subscribers** (**VERIFIED** docs realtime/postgres-changes). | Lowest | Fine for the MVP (simplest code). Switch to Broadcast when scaling. |
| **Socket.IO** on our own Node server | MIT (**VERIFIED**), $0 + server | We implement auth: verify the JWT at handshake, check ride membership on `join`, validate every message server-side. Redis adapter for multiple instances (**INFERRED**). | Medium–high (more custom security code) | Fallback if the backend is custom (NestJS/Fastify). |
| **Matrix / Synapse** | **AGPL-3.0** since Dec 2023 (Element relicensed it; the repo moved to `element-hq/synapse`) (**VERIFIED** element.io blog + GitHub API) | Federation, E2EE. E2EE makes moderation of reports harder (**INFERRED**). | High (homeserver, DB, media repo, identity mapping) | **Overkill** for ride-scoped two-to-five-person chats. AGPL also adds obligations for USJ modifications. |
| **Firebase (Firestore/RTDB)** | Commercial Google. Spark free tier: Firestore 50k reads/day; RTDB **100 simultaneous connections** (**VERIFIED** firebase.google.com/pricing) | Security Rules | Low | **Avoid**: commercial lock-in, weak source handover, and the brief asks to avoid it. |

### 5.2 Recommended design (Supabase), with a SQL sketch

These are sketches to adapt; test them with pgTAP before claiming them as secure.

```sql
-- Private schema so the helper isn't exposed as an RPC endpoint
create schema if not exists private;

create or replace function private.is_ride_member(p_ride uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rides r
                 where r.id = p_ride and r.driver_id = (select auth.uid()))
      or exists (select 1 from public.bookings b
                 where b.ride_id = p_ride and b.passenger_id = (select auth.uid())
                   and b.status = 'accepted');
$$;

create table public.messages (
  id bigint generated always as identity primary key,
  ride_id uuid not null references public.rides(id) on delete cascade,
  sender_id uuid not null default auth.uid(),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;

create policy msg_read on public.messages for select to authenticated
  using (private.is_ride_member(ride_id));
create policy msg_write on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid())
              and private.is_ride_member(ride_id)
              and private.chat_is_open(ride_id));   -- e.g. from acceptance until departure + 24 h
-- No UPDATE/DELETE policies: messages are immutable for users; moderators act via service role.

-- Realtime: only ride members may receive broadcasts on topic 'ride:<uuid>'
create policy ride_topic_read on realtime.messages for select to authenticated
  using ( realtime.messages.extension = 'broadcast'
          and (select realtime.topic()) ~ '^ride:[0-9a-f-]{36}$'
          and private.is_ride_member(substr((select realtime.topic()), 6)::uuid) );
-- Clients never send broadcasts directly (no INSERT policy on realtime.messages);
-- an AFTER INSERT trigger on public.messages calls realtime.broadcast_changes('ride:'||NEW.ride_id, ...).
```

**Scale check at USJ size:**
- Population ≈ **14.8k** potential users. The rector's 2024-25 report gives 11,719 students, 2,456 teachers (548 tenured + 1,908 non-tenured) and 597 PSG staff (**VERIFIED**, "Chiffres clés", https://usj.edu.lb/sites/usj/files/2026-06/24-25.pdf). Wikipedia is internally inconsistent: its infobox says 11,550 / 2,000 / 598, and its text says 12,650 / 2,000 / 540. Don't cite it [corrected in verification].
- If the app opens a realtime socket **only on the chat and live-trip screens**, and relies on push otherwise, peak concurrency should stay below the Free plan's 200 during the pilot. Budget Pro ($25/month, 500 connections) or self-hosting for campus-wide rollout (**INFERRED**, **Q2**).
- Push volume (for example 15k × 5/day) is trivial next to Expo's 600/s (**INFERRED**).
- **Risk:** the Free plan pauses after 7 days of inactivity. That could break the jury demo between submission (18 Jan) and judging, so plan Pro or USJ hosting for that window (**VERIFIED** fact, **INFERRED** risk).

### 5.3 Security checklist (maps to the brief's OWASP requirement)

| Threat (OWASP 2021) | Control |
|---|---|
| A01 Broken access control | RLS on `messages`, `bookings`, `rides` and `realtime.messages`. **Automated pgTAP tests** prove that a non-member gets 0 rows and a rejected passenger loses access. Private channels only. Security-definer helpers live in a non-exposed schema with an empty `search_path`. |
| A03 Injection / XSS | Parameterised SDK calls only. Chat is rendered as **plain text** (no HTML/markdown). Links are shown as text with an "open?" confirmation. Length limit 1,000 characters. |
| A04 Insecure design / abuse | Chat opens **only after the booking is accepted**, and turns **read-only 24 h after departure**. Rate limit (e.g. 20 messages/min/user via trigger or edge function). No attachments in the MVP (if images come later: server-side EXIF/GPS strip plus size cap). |
| A02 / TLS | All traffic over HTTPS/WSS (Supabase default). Tokens are kept in secure storage (`expo-secure-store`). |
| Data exposure | Push notifications carry **no message body by default** ("Nouveau message de Rami – trajet Jounieh→CST"). Previews are opt-in, because payloads transit Expo, Google or Apple servers (§6.2). |
| Logging | Moderation audit log (who viewed which reported conversation, when). |

### 5.4 Retention, moderation and privacy (proposal → confirm with USJ, Q9/Q10)

- **Retention (proposal):**
  - chat messages auto-deleted **30 days after the ride** (pg_cron);
  - trip records kept **12 months**, then anonymised for CO₂ aggregates;
  - live-location points **never persisted** (Broadcast only), or kept at most 24 h;
  - reported content copied into a `report_evidence` snapshot, kept until the case is closed plus 6 months.
  - Lebanon's **Law 81/2018** (English text: https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf) [corrected in verification]:
    - **Art. 87:** data must be collected "for legitimate, specific and explicit purposes" and must not "go beyond the stated objectives".
    - **Art. 90:** retention is legitimate only "during the period specified in the declaration of processing". So the retention periods must be written down.
    - **Art. 95–96:** processing needs a declaration to the Ministry of Economy and Trade, and that declaration must state the retention period.
    - **Art. 94 exemptions are narrower than "educational institutions".** Art. 94(4) covers only processing of "pupils and students by educational institutions for educational or administrative purposes". A carpooling service that also covers teachers and PSG may not fit that exemption. Art. 94(5) (members of an institution, for its lawful activities) and **Art. 94(7) (the person's prior agreement)** are the safer routes. That is one more reason to record explicit consent at onboarding.
    - The law defines no DPO and has no breach-notification duty. There is no data protection authority (DLA Piper summary, last updated 2022-12-21).
    - Final retention periods and the declaration route are USJ's call → **Q9**.
- **Moderation hooks** (Apple App Store Guideline 1.2 requires, for UGC apps: filtering objectionable material, reporting with timely response, blocking abusive users, and published contact info; **VERIFIED**):
  - "Signaler" on every message, profile and ride;
  - **"Bloquer"** (hides both users from each other's search and matching, and closes the chat);
  - keyword **flagging** in FR/EN/AR/Arabizi that raises a report but doesn't silently block;
  - admin queue with statuses; sanctions (warning, suspension); email to the reported user; appeal path;
  - link to campus security for emergencies (**Q10/Q11**).
- **Location in chat:** pickup exact pin visible only to accepted members. Search results show only the locality label (§2.3).

### 5.5 Masking phone numbers, and calls

- The brief says personal phone numbers must not be exposed *"lorsqu'une alternative sécurisée est possible"*. **In-app chat is that alternative.**
  - Never display or store numbers in chat.
  - Add **quick replies** ("Je suis au point de rendez-vous", "5 min de retard", "Je ne te trouve pas") so users don't need to call. They are also safer while driving (**INFERRED**).
- **Optional mutual number reveal:** both parties tap "Partager mon numéro". It is visible only inside that accepted ride, **auto-hidden after the ride**, and logged (**INFERRED** design, **Q12**).
- **Masked call relay (Twilio Proxy): avoid.** It is still **"Public Beta"** and **"not covered by a Twilio SLA"** (**VERIFIED** twilio.com/docs/proxy). Numbers start at **$1.15/month** and outbound calls to **Lebanese mobiles cost $0.3718/min** (**VERIFIED** twilio.com voice pricing LB). That is a recurring paid commercial dependency, which the brief asks to avoid.
- **In-app voice (phase 2, only if USJ wants it):**
  - WebRTC audio, signalling over Supabase Broadcast, NAT traversal via a **self-hosted coturn** (BSD-3-Clause, **VERIFIED** LICENSE) on the same VM.
  - Proper incoming-call UX needs CallKit/PushKit on iOS and a ConnectionService/full-screen intent on Android, which is significant work.
  - ⇒ **Not in the MVP.** Present it as roadmap (**INFERRED**).

---

## 6. Push notifications

### 6.1 Options

| Option | Cost / terms | Platforms | Notes | Verdict |
|---|---|---|---|---|
| **Expo Push Service** (with `expo-notifications`) | **"No cost associated with sending notifications"**. **600 notifications/s per project**, up to **100 messages per request**, receipts available **24 h**. Enable "enhanced push security" (Bearer access token) (**VERIFIED** docs.expo.dev FAQ + sending-notifications). Expo keeps content only in memory/queues until delivered, but staff "may see notification contents" while debugging (**VERIFIED**). | Android (via FCM) + iOS (via APNs) | Still needs **FCM credentials** (Firebase project) for Android production and an **APNs key** for iOS. **Remote push does not work in Expo Go (SDK 53+)**, so use a dev build (**VERIFIED**). Handle `DeviceNotRegistered` receipts by deleting the token (**VERIFIED**). | **Recommended for the MVP.** It is a *free* third-party service, and we can justify it: no lock-in, because `getDevicePushTokenAsync` gives native tokens for direct FCM/APNs (**VERIFIED**). |
| **Direct FCM HTTP v1 + APNs** | FCM **"No-cost"** on Spark and Blaze (**VERIFIED** firebase pricing). APNs is free but needs the **Apple Developer Program** (**VERIFIED** Apple compare-memberships) | Android + iOS | Server needs a Google service account (OAuth2) for FCM and a `.p8` key for APNs. More code. | **Fallback / production hardening.** Remove Expo from the push path if USJ prefers. |
| **UnifiedPush / ntfy** | OSS (ntfy Apache-2.0, **VERIFIED**) | **Android (and Linux) only**; no iOS mentioned (**VERIFIED** unifiedpush.org) | Needs a distributor app on the phone. iOS delivery through self-hosted ntfy relies on the **ntfy.sh upstream → APNs**, and without it "delivery can take hours" (**VERIFIED** docs.ntfy.sh). It also needs the separate ntfy app. | **Not suitable** for a mainstream USJ app. Mention it as considered and rejected. |
| **In-app notification centre** | $0 | All | `notifications(user_id, type, payload, read_at, created_at)` with RLS, a realtime badge, and "tout marquer comme lu". | **Always**: the source of truth. Push is best-effort. |
| **Email via USJ M365** | $0 | All | See §6.5. | For critical, low-volume events only. |
| SMS | Paid per message | — | — | **Avoid** (commercial and costly) unless USJ provides an SMS gateway (**Q21**). |

**Is Expo a "commercial dependency to justify"? (INFERRED, suggested wording for the doc):**
> Push notifications on Android and iOS necessarily go through Google FCM and Apple APNs (free, imposed by the platforms). Expo Push Service is a free relay (no fee, no quota below 600/s) that simplifies the code. It is replaceable without changing the app (native tokens available): the migration path to direct FCM/APNs is documented.

### 6.2 Architecture

1. The app registers its push token after the user opts in, and stores it in `push_tokens(user_id, token, platform, locale, created_at, last_seen)` with RLS on the owner.
2. Domain events (a booking is requested, accepted, and so on) insert rows into a **`notification_outbox`** in the **same transaction** (**INFERRED** outbox pattern).
3. A worker (Supabase Edge Function on a pg_cron schedule, or a DB webhook) reads the outbox, **renders the text in the recipient's language (FR/EN/AR)**, inserts into `notifications`, and sends via Expo in batches of ≤ 100. After ~15 min it checks receipts and prunes dead tokens (**VERIFIED** Expo recommendations).
4. **Payload minimisation:** title and short body without addresses, phone numbers or message text. `data: { type, ride_id }` for deep links only.
5. **Android notification channels** let the user mute per type: "Demandes et réservations", "Messages", "Rappels", "Changements/annulations", "Annonces USJ". **iOS** uses `threadId`/collapse by ride (**INFERRED**).
6. **Android 13+:** `POST_NOTIFICATIONS` is a runtime permission and **off by default for new installs**. Ask **in context**, for example right after the first booking request (**VERIFIED** developer.android.com).

### 6.3 Notification catalogue

| # | Event | Recipient | Channel | Timing | Deep link |
|---|---|---|---|---|---|
| 1 | New participation request | Driver | Push + in-app | Immediate | `ride/{id}/requests` |
| 2 | Request accepted / declined | Passenger | Push + in-app | Immediate | `ride/{id}` |
| 3 | Request expired (no answer by departure − 2 h) | Passenger (+ driver) | Push + in-app | Scheduled | `search?from=…` |
| 4 | Ride modified (time, route, seats) | Accepted passengers | Push + in-app. Material change ⇒ passenger must re-confirm | Immediate | `ride/{id}` |
| 5 | Ride cancelled by driver | Passengers | Push + in-app, **+ email if < 12 h before** | Immediate | `ride/{id}` + suggestions |
| 6 | Passenger cancelled | Driver | Push + in-app | Immediate | `ride/{id}` |
| 7 | New chat message | Ride members | Push (collapsed per ride, throttled) | Immediate | `ride/{id}/chat` |
| 8 | Reminders | Driver + passengers | Push | **T − 60 min and T − 15 min**, server-scheduled | `ride/{id}` |
| 9 | "Driver is at the meeting point" / trip started | Passengers | Push | Driver action | `ride/{id}/live` |
| 10 | Rate your co-traveller | All | Push + in-app | T + 30 min after arrival | `ride/{id}/rate` |
| 11 | New ride matching a saved/recurring search | Passenger | Push (daily cap) | On publish | `ride/{id}` |
| 12 | Weekly confirmation of recurring rides | Driver + regulars | Push + in-app | e.g. Sunday 18:00 | `recurring/{id}` |
| 13 | Report received / action taken / account warning | Reporter / reported | In-app + email | Immediate | `support/{case}` |
| 14 | New-device sign-in, account security | User | Email | Immediate | — |
| 15 | Admin announcement (campus closure, strike, security) | Segment (campus/role) | Push + in-app; role-restricted | Manual | `announcements/{id}` |

### 6.4 Scheduling reminders

- **Server-side scheduling** (pg_cron every minute, selecting due reminders) is reliable across devices and survives reinstalls (**INFERRED**).
- **Avoid exact alarms on the device.** From Android 14, `SCHEDULE_EXACT_ALARM` is **not pre-granted** to most new installs targeting 13+, and `USE_EXACT_ALARM` is reserved for alarm/calendar apps (**VERIFIED**).
- Local notifications (`expo-notifications`) can be a **backup** for the T − 15 reminder. iOS keeps at most **64 scheduled local notifications** (**VERIFIED**), which is fine for per-ride reminders.
- Respect **quiet hours** (22:00–07:00) except for rides departing inside that window (**INFERRED**).

### 6.5 Email via USJ SMTP / Microsoft 365

- USJ mail is **Exchange Online** (**MEASURED**, MX/SPF).
- Microsoft's current timeline: SMTP AUTH **Basic** works **until end of December 2026**, then it is **disabled by default** for existing tenants (admins can re-enable). **New tenants from January 2027 must use OAuth**, and final removal will be announced in H2 2027 (**VERIFIED** office365itpros.com 2026-01-29, citing Microsoft's updated timeline).
- ⇒ Do **not** design around a username/password SMTP relay. Use **OAuth**: Microsoft Graph `sendMail` from a **no-reply mailbox**, or SMTP AUTH with XOAUTH2 (**INFERRED**). This needs STI → **Q5**.
  - Scope the app to that one mailbox with **Exchange Online "RBAC for Applications"** (a resource-scoped `Application Mail.Send` role). Microsoft Learn says this feature "replaces Application Access Policies", so don't propose the older policies [corrected in verification]. Source: https://learn.microsoft.com/en-us/exchange/permissions-exo/application-rbac
  - Microsoft Learn also notes that SMTP AUTH was already **disabled in tenants where it wasn't being used**, so it may already be off at USJ.
  - **Student mailboxes are on `@net.usj.edu.lb`** (MX `net-usj-edu-lb.mail.protection.outlook.com`). Staff use `@usj.edu.lb`. Both resolve to the **same Entra tenant `2ad96934-…`** (region scope "AS") (**MEASURED** 2026-09-25). Email templates and any domain allow-list must accept both domains.
- Supabase's built-in email is **2 messages/hour** and only to team addresses. With custom SMTP it starts at 30/hour and can be adjusted (**VERIFIED** supabase docs auth-smtp). So configure USJ SMTP for auth emails if magic links or OTP are used (the SSO track decides).

### 6.6 Apple account and build constraints (Windows-only student)

- APNs push, TestFlight, App Store distribution, **Associated Domains** (universal links) and Sign in with Apple all require the **paid Apple Developer Program**. **VERIFIED**, but the correct source for the capabilities is https://developer.apple.com/help/account/reference/supported-capabilities-ios. Its "Apple Developer" (free) column has no tick for Push notifications, Associated domains or Sign in with Apple. Background modes *are* available free. The compare-memberships page lists only TestFlight and App Store Connect, not these capabilities [corrected in verification]. ⇒ **iOS push cannot be tested at all** before a paid or waived membership exists.
- A free Personal Team allows only 3 devices and 7-day profiles, and needs Xcode (a Mac).
- The fee is **99 USD/year**. **Fee waiver** is available to **nonprofits, accredited educational institutions and government entities** (not individuals) with free apps (**VERIFIED** developer.apple.com/support/membership-fee-waiver).
- ⇒ The ideal is for **USJ (the institution) to enroll with the waiver** and add the student to its team → **Q3**.
- Google Play target API: from **2026-08-31**, new apps and updates must target **Android 16 (API 36)**, with an extension possible to 2026-11-01 (**VERIFIED** developer.android.com/google/play/requirements/target-sdk). Expo SDK 57 is current (npm `expo@57.0.25`, **VERIFIED**).
  - **SDK 57 targets API 36: VERIFIED.** The Expo docs version table lists SDK 57 with React Native 0.86, compileSdk 36, targetSdk 36, minimum Android 7, minimum iOS 16.4 and Xcode 26.4 (https://docs.expo.dev/versions/latest/) [corrected in verification].
  - **SDK 58 is already in preview** (`expo@next` = `58.0.0-preview.7` on npm, 2026-09-25). It will probably ship before the deadline, so decide in week 1 whether to pin 57 or plan one upgrade.
- **Google Play account:** $25 one-time registration fee (**VERIFIED**, support.google.com/googleplay/android-developer/answer/6112435).
  - **Personal accounts created after 2023-11-13** need a **closed test with ≥ 12 testers opted in for 14 consecutive days** before they can publish to production (**VERIFIED**, answer/14151465).
  - This matters for the timeline if the student publishes from a personal account. Start the closed test at least 3 weeks before any public-release goal, or use a USJ organisation account (**Q4**) [corrected in verification].
- **Deep links:**
  - MVP uses a custom scheme `usjcovoit://ride/{id}` with Expo Router (**VERIFIED** that expo-notifications docs show deep linking on tap with Expo Router / React Navigation).
  - Production uses universal/app links on a USJ subdomain, which needs `/.well-known/apple-app-site-association` and `assetlinks.json` hosted there → **Q6**.

---

## 7. Location consent (explicit, minimal, time-boxed)

### 7.1 Platform models (what the OS gives us)

**Android:**

| Version | Change | Status |
|---|---|---|
| All | `ACCESS_COARSE_LOCATION` ≈ **3 km²**; `ACCESS_FINE_LOCATION` ≈ **50 m**. Always declare coarse; add fine only if needed. | **VERIFIED** developer.android.com/…/location/permissions |
| 10 (API 29) | Background access needs separate `ACCESS_BACKGROUND_LOCATION`. Foreground includes a running **foreground service** of type `location`. | **VERIFIED** |
| 11 | "Allow all the time" only via Settings (incremental request) | **INFERRED** (well-known; the Android 11 location page was listed but not opened) |
| 12 | The user may grant **approximate only**, whatever the app requests, and the app must still work | **VERIFIED** |
| 13 | `POST_NOTIFICATIONS` runtime permission | **VERIFIED** |
| 14 | Foreground-service types enforced. `location` type needs `FOREGROUND_SERVICE_LOCATION`, needs location granted, and **cannot be started while the app is in the background** unless background permission is held. Exact alarms are not pre-granted. | **VERIFIED** (FGS types page; exact-alarm page) |
| 16 | Play policy restricts background location to core functionality; JobScheduler quotas also apply to jobs started from FGS. An approximate-location privacy fix landed (Nov 2025 patch). | **VERIFIED-S** |
| 17 (API 37) | **Location button**: a system UI element for **session-scoped precise location** with no dialog, via a Jetpack library with a fallback for ≤ 16. **Google Play policy will require it** for apps targeting API 37+ that *only* need session-based location. Approximate location now uses a **population-density-based** grid. Precise/Approximate dialog redesigned. The location indicator is tappable. | **VERIFIED** developer.android.com location-button page, Android Developers Blog 2026-03, Help Net Security 2026-03-30 |

- **Google Play background-location policy:** allowed only for core functionality. It requires a **prominent in-app disclosure** before the runtime prompt, a **Play Console declaration** and a **~30 s video**. The policy's example of what foreground location can handle is "Delivery/service tracking (for things like food, packages, or a ride) **for users (not drivers)**" (**VERIFIED** support.google.com/googleplay/android-developer/answer/9799150).
  - So the *driver's* side of live sharing is not covered by that example. It stays compliant only under the foreground-service rule: the FGS "must be initiated as a continuation of an in-app, user-initiated action" and "terminated immediately after the application completes the intended use case".
  - If our FGS use is judged "equivalent to `ACCESS_BACKGROUND_LOCATION`", the background rules apply. Keep the hard auto-stop (§7.3) and document it for Play review [corrected in verification].
- ⇒ **Do not request background location.**

**iOS:**
- **When In Use** (preferred for privacy and battery), **Always** (only if necessary), **provisional Always**, **Allow Once**, and **Precise on/off** (reduced accuracy). A temporary full-accuracy request uses `NSLocationTemporaryUsageDescriptionDictionary` (**VERIFIED** Apple "Requesting authorization…").
- Background updates **can work with When In Use** if the session starts **in the foreground**:
  - create a `CLBackgroundActivitySession` while in the foreground, and enable the "Location updates" background mode;
  - Core Location sets When-In-Use implicitly for these APIs (**VERIFIED** Apple "Handling location updates in the background").
- App Store Guideline **5.1.5**: use location only when directly relevant, and get consent before collecting it. **5.1.1**: in-app **account deletion** is mandatory if accounts exist. **4.8**: no Sign in with Apple needed for apps that require an existing **education** account (**VERIFIED** App Review Guidelines). The 4.8 point is useful for the SSO track.

**Expo (`expo-location`):**
- `requestForegroundPermissionsAsync` maps to When In Use; `requestBackgroundPermissionsAsync` maps to Always.
- Config plugin options: `isAndroidBackgroundLocationEnabled`, `isAndroidForegroundServiceEnabled`, `locationAlwaysAndWhenInUsePermission`.
- `startLocationUpdatesAsync(task, { foregroundService: {…} })`. **Background location is not supported in Expo Go** (**VERIFIED** docs.expo.dev/versions/latest/sdk/location).

### 7.2 Design: the app works fully without location

- Onboarding: **no location prompt.** Home campus and usual pickup hub are chosen from the curated list (§2.3).
- Publish and search work with **POI search or a map pin**. A "Use my position" button requests **foreground When-In-Use only at that moment** (just-in-time).
  - A pre-prompt screen explains why, what is sent, and that it isn't stored. This screen doubles as the "prominent disclosure" (**INFERRED**).
  - **Approximate is accepted**: we snap to the nearest hub or locality anyway.
- **Denial path:** a clear "Choisir sur la carte / dans la liste" and **no nagging** (at most one re-ask, from Settings) (**INFERRED**).
- **Consent record:** `consents(user_id, purpose, granted, version, at)` for the audit trail. This answers *"consentement explicite"* in the security documentation (**INFERRED**).

### 7.3 Live trip sharing: opt-in and time-boxed

- **Off by default.** Before each ride, the driver (and optionally the passenger) taps **"Partager ma position pendant ce trajet"**.
- Sharing **starts only after the "Démarrer le trajet" tap** and **auto-stops** at arrival (a geofence near the destination), at `departure + estimated duration + 30 min`, or at a **hard cap of 3 h**, whichever comes first. A stop button is always visible (**INFERRED** design).
- **Android:** `location` foreground service with the ongoing notification "Position partagée avec 2 passagers – Arrêter". Started while the app is visible, **no `ACCESS_BACKGROUND_LOCATION`**, and `isAndroidBackgroundLocationEnabled: false` (**VERIFIED** constraints; **INFERRED** config).
- **iOS:** When In Use, plus a background activity session started in the foreground (blue indicator). **No "Always".** Minimum fallback: share only while the screen is open.
- **Transport:**
  - positions are sent via **Realtime Broadcast** on the private `ride:<id>` channel to accepted members only;
  - throttle to every 10–15 s or 50 m, rounded to 5 decimals;
  - **not persisted**, or kept in a table with a 24 h TTL for safety investigations (**Q9/Q18**).
- **Safety extra (optional, Q11):** "Partager mon trajet" with a trusted contact via an expiring link, or a direct button to call campus security.
  - **Apple caveat:** App Review Guideline 5.1.5 says "Location-based APIs shouldn't be used to provide emergency services" (**VERIFIED**, App Review Guidelines). Present the button as "call campus security / share my trip", i.e. a phone dial plus an optional link. Don't present it as a location-based emergency or SOS dispatch service [corrected in verification].
- **Android 17 readiness:** when targeting API 37, use the **location button** for the "use my position" action (session-scoped precise location).

---

## 8. Cost summary (target: $0, with justified exceptions)

| Item | MVP / demo | Production (USJ adoption) | Justification |
|---|---|---|---|
| Map SDK (MapLibre) | $0 | $0 | OSS |
| Tiles | $0 (OpenFreeMap) | $0 + USJ hosting (static file, ~40–80 MB) | OSS, self-hosted |
| Geocoding (Photon) | $0 (public for dev / self-host) | $0 on the USJ VM | OSS |
| Routing (OSRM) | $0 (demo server for dev / self-host) | $0 on the USJ VM | OSS |
| Backend + realtime (Supabase) | $0 Free (beware the 7-day pause) | $25/month Pro **or** self-host (Apache-2.0) on USJ infra | Stack track decides; **Q2** |
| Push (Expo + FCM + APNs) | $0 | $0 | Free platform services |
| Apple Developer Program | $99/yr **or $0 via USJ fee waiver** | Same | Mandatory for iOS distribution and push; **Q3** |
| Google Play developer account | **$25 one-time** (**VERIFIED**). Personal accounts must pass the 12-tester / 14-day closed test first [corrected in verification] | Same (USJ organisation account ideally) | **Q4** |
| EAS Build | $0 (15+15 builds/month) | $0 or local builds on a USJ Mac | Windows constraint |
| Email | $0 (USJ M365) | $0 | **Q5** |
| Calls / SMS | Not built | Avoided (Twilio ≈ $1.15/mo per number + $0.37/min) | Brief: avoid paid services |
| VM for geo stack | Student laptop (Docker) for demos | 2 vCPU / 4 GB Linux VM (**INFERRED** sizing) | **Q1** |

---

## 9. Questions for M. Ibrahim El Bitar (this track)

**Hosting and third parties**
1. **Q1 – Infrastructure.** For the MVP and a future rollout, can STI host self-hosted services: a small Linux VM (≈ 2 vCPU / 4 GB) with Docker for map tiles, geocoder, routing and later a TURN server? Or should the prototype rely only on free public or managed services?
2. **Q2 – Managed backend / data residency.** Is a managed backend such as Supabase Cloud (servers outside Lebanon) acceptable for the MVP, and for production after adoption? Or must personal data stay on USJ infrastructure (self-hosted)? Which cloud providers are already approved by STI?
3. **Q3 – Apple account.** Will USJ enroll (or does it already have) an **Apple Developer Program account as an institution**, possibly with the **fee waiver** for accredited educational institutions, so the student can be added to its team for TestFlight and push? Or should the student enroll personally ($99) for the contest?
4. **Q4 – Google Play.** Same question for the **Google Play Console** account: whose account publishes the app?
5. **Q5 – Email.** Can STI provide a **no-reply Microsoft 365 mailbox** plus an **Entra ID app registration** (Graph Mail.Send with OAuth) for notification emails? Note that Basic SMTP AUTH will be disabled by default at the end of December 2026. Or is email out of scope (push + in-app only)?
6. **Q6 – Domain.** Can we get a USJ subdomain (e.g. `covoiturage.usj.edu.lb`) for the API, the universal-link files (`.well-known`) and the geo services?

**Campus and field data**
7. **Q7 – Campuses.** Can you confirm the list of campuses in scope for multi-campus (the 6 in Beirut + Zahlé, Saïda, Nord-Koura; Dubai excluded?)? Could STI or the logistics service provide the exact coordinates of **entrances, parking lots and drop-off zones**?
8. **Q8 – Meeting points.** Can USJ designate **official meeting points** (gates, car parks) for pickups? Are there security constraints around the campuses (no-stopping zones, entry control)?
9. **Q9 – Retention.** What are USJ's retention rules for **chat messages, trip history, reports and location data**? Is there a data protection officer or policy (Law 81/2018) that we should follow?
10. **Q10 – Moderation.** In production, **who moderates** reports (Vie étudiante, STI, Sécurité)? What is the escalation procedure?
11. **Q11 – Safety.** Do you want an **SOS / share my trip** feature, and with whom (a trusted contact, campus security)? Is there a security number to integrate?
12. **Q12 – Phone numbers.** Is **in-app chat alone** enough as the secure alternative to phone numbers? Or do you expect **in-app calls**? Is a mutually consented, time-limited number reveal acceptable?
13. **Q13 – Cost sharing.** Can drivers request a **fuel contribution**? Should the app display or calculate one? Any in-app payment? (We plan none, to avoid the "unlicensed taxi" risk.)

**Environmental impact and demo**
14. **Q14 – CO₂ method.** Does USJ (sustainability office, carbon footprint) have an **official methodology or emission factors** we should use? Should the data feed a campus dashboard or export?
15. **Q15 – Fictitious data.** The brief requires fictitious data. Can we use **real maps of Lebanon** (OpenStreetMap) with fictitious users and trips?
16. **Q16 – Demo.** Will the jury **install the app** (Android APK / TestFlight)? Is a live demo plus video enough, or is store publication required?
17. **Q17 – Languages.** Which languages are required: **FR, EN, AR (RTL)**?
18. **Q18 – Live sharing.** Is **live location sharing during the trip** wanted (opt-in, time-limited)? Or should it be excluded for privacy?
19. **Q19 – Free commercial services.** Are **Google FCM / Apple APNs / Expo Push** acceptable if justified (free, imposed by the platforms, replaceable)?
20. **Q20 – Offline.** Is **offline** use (map/cache) a requirement?
21. **Q21 – SMS.** Is **SMS** expected for certain notifications? If so, does USJ have an SMS gateway?

---

## 10. Risks and mitigations

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | OpenFreeMap / Photon / OSRM **public servers have no SLA**; an outage or block during the jury demo | Med / High | Remote-config switch to a self-hosted PMTiles/Photon/OSRM on a laptop VM. Cache the style and tiles (MapLibre ambient cache). Record a backup video. |
| R2 | **Supabase Free pauses after 7 days of inactivity**; 200-connection cap | Med / High for judging | Pro plan or USJ-hosted during the judging window. Connect to realtime only on chat/live screens. |
| R3 | **No Mac:** iOS only via EAS; push, MapLibre and background location all need a dev build and a physical iPhone; EAS free queue can take 90+ min | High / Med | Plan iOS builds weekly. Get the Apple account early (Q3). Borrow an iPhone for tests; use Maestro on Android locally. |
| R4 | MapLibre RN v11 is **New-Arch-only**: library incompatibilities, and Arabic label rendering unknown | Med / Med | Week-1 spike. Fallbacks: `react-native-maps` with Apple Maps on iOS, or a WebView with MapLibre GL JS. |
| R5 | **OSM data quality**: 8 % named streets, mis-tagged campuses → bad search results | High / Med | Curated places table plus pin-drop. Contribute campus fixes to OSM. |
| R6 | **ETA underestimation** (free-flow only) in Beirut traffic | High / Low–Med | Never promise ETA; show "hors trafic". Live sharing gives real ETA. |
| R7 | **Greenwashing accusation** or inflated CO₂ | Med / Med | Conservative factor (188 g/vkm), counterfactual `s_p`, detour subtraction, public methodology, "estimation" wording. |
| R8 | **Fuel price volatility** (17 changes in 2026) makes money-saved stale | High / Low | Dated admin table, visible "prix du …". |
| R9 | **Broken access control** in RLS / realtime policies leaks chats or addresses | Med / **Critical** | pgTAP tests in CI. Private channels only. Security-definer helpers in a private schema. Add a pentest checklist to the security doc. |
| R10 | Push payloads leak data via Expo/Google/Apple | Med / Med | No message content or addresses in payloads by default. |
| R11 | Play Store rejection if background location is requested | Med / High | Never declare `ACCESS_BACKGROUND_LOCATION`; use a foreground service started in the foreground. |
| R12 | Apple UGC rejection (Guideline 1.2) without report/block/filter/contact | Med / High | Implement §5.4 hooks in the MVP. |
| R13 | Email relay breaks when **M365 disables Basic SMTP AUTH (end Dec 2026)**, right before the deadline | Med / Med | OAuth/Graph from the start, or skip email in the MVP. |
| R14 | Harassment or safety incident between strangers | Low–Med / High | Chat only after acceptance, block/report, verified USJ-only accounts, optional share-trip/SOS, moderation SLA. |
| R15 | Road-factor fallback error up to ~2.6× near CST | Med / Low | OSRM recompute job; conservative 1.3 factor for stats. |
| R16 | Future Play policy: Android 17 location-button requirement when targeting API 37 | Low now / Med later | Put it in the maintainability roadmap in the handover doc. |
| R17 | Expo Push terms or availability change | Low / Med | Documented direct FCM/APNs path; tokens stored per platform. |
| R18 | Legal: cost-sharing could look like an unlicensed taxi; Law 81/2018 declaration duties | Low–Med / Med | No payments in the MVP (Q13). Data-protection section in the docs; USJ is the controller (Q9). |

---

## 11. Unknowns (to resolve by spike or by asking)

1. Exact size of a **polygon-clipped** Lebanon PMTiles file. Only the bbox size was measured (39–81 MB). Resolve with `pmtiles extract --region=lebanon.geojson`.
2. Real **RAM/disk of OSRM/Valhalla/Photon** for Lebanon on our VM. Inferred ≤ 1 GB each; measure in the Docker spike.
3. **Arabic RTL label shaping** and `pmtiles://` pass-through in MapLibre RN v11 on real devices.
4. ~~Whether **Expo SDK 57 targets API 36** by default.~~ **Resolved: yes**, targetSdk 36 per the Expo docs version table [corrected in verification].
5. **openrouteservice** free-plan quotas beyond directions (the page renders client-side).
6. **Twilio Lebanese number availability** in practice (the price page shows "international numbers from $1.15"). Irrelevant if we avoid Twilio.
7. **Official MoEW fuel-price feed** URL or format (for automating the price table).
8. A **current** Lebanese fleet-average L/100 km. The best found is 2012–2015 era data (IPTEC 2016). Hence the conservative default.
9. **USJ commuting modal split and counterfactual distribution.** Needs a short student/staff survey; it also gives the pitch strong local data.
10. Lebanon **grid emission factor** for EV rides (excluded from claims for now).
11. iOS **reduced-accuracy radius**. Apple's pages I read don't state a number; design treats it as neighbourhood-to-city scale.
12. All USJ-side answers Q1–Q21 (hosting, accounts, retention, moderation owners, campus coordinates).

---

## 12. Suggested spike order (feeds the 16-week plan)

1. **Week 1:** Expo SDK 57 dev build (Android local plus iOS on EAS) with MapLibre RN v11 and the OpenFreeMap style; FR/AR labels; attribution.
2. **Week 1–2:** Docker compose on the laptop running OSRM (Lebanon PBF), Photon (Lebanon dump) and nginx serving `lebanon.pmtiles`. Measure RAM. Switch the app to self-hosted by config.
3. **Week 2:** Supabase schema for `rides`, `bookings`, `messages`, `places`, `notifications`, `push_tokens`. RLS plus pgTAP tests; private realtime channel `ride:<id>`; chat MVP.
4. **Week 2–3:** Expo push end-to-end on a physical Android device (FCM credentials), then iOS once the Apple account exists. Outbox worker, receipts, channels, deep links.
5. **Week 3:** Detour matching SQL + OSRM; CO₂/fuel calculator with the methodology screen; seed the curated places table (campuses first); launch the counterfactual survey.
6. **Later:** opt-in live trip sharing (foreground service), moderation console, email via M365 OAuth (after Q5).

---

## Sources (all accessed 2026-09-25)

**Maps and tiles**
- OSM tile usage policy: https://operations.osmfoundation.org/policies/tiles/
- OSM copyright / attribution: https://www.openstreetmap.org/copyright
- OpenFreeMap: https://openfreemap.org/ · quick start: https://openfreemap.org/quick_start/ · style JSON: https://tiles.openfreemap.org/styles/liberty · license: https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md
- OpenMapTiles languages (openmaptiles.yaml): https://github.com/openmaptiles/openmaptiles/blob/master/openmaptiles.yaml
- Protomaps getting started: https://docs.protomaps.com/guide/getting-started · downloads: https://docs.protomaps.com/basemaps/downloads · build file (HEAD, size): https://build.protomaps.com/20260924.pmtiles · builds list: https://build-metadata.protomaps.dev/builds.json · Simon Willison TIL: https://til.simonwillison.net/gis/pmtiles
- MapLibre React Native: https://github.com/maplibre/maplibre-react-native · Expo setup: https://maplibre.org/maplibre-react-native/docs/setup/expo/ · v11 release: https://github.com/maplibre/maplibre-react-native/releases/tag/v11.0.0 · npm metadata: https://registry.npmjs.org/@maplibre/maplibre-react-native/latest
- MapLibre Native changelogs (PMTiles): https://github.com/maplibre/maplibre-native/blob/main/platform/android/CHANGELOG.md · https://github.com/maplibre/maplibre-native/blob/main/platform/ios/CHANGELOG.md
- react-native-maps: https://github.com/react-native-maps/react-native-maps
- Flutter maplibre_gl: https://pub.dev/packages/maplibre_gl · https://github.com/maplibre/flutter-maplibre-gl
- Google Maps pricing: https://developers.google.com/maps/billing-and-pricing/pricing · Android SDK usage & billing: https://developers.google.com/maps/documentation/android-sdk/usage-and-billing · Demo key: https://mapsplatform.google.com/maps-demo-key/
- MapTiler pricing: https://www.maptiler.com/cloud/pricing/ · Stadia pricing: https://stadiamaps.com/pricing

**Geocoding**
- Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/ · install requirements: https://nominatim.org/release-docs/latest/admin/Installation/
- Photon: https://github.com/komoot/photon · usage docs: https://github.com/komoot/photon/blob/master/docs/usage.md · dumps: https://download1.graphhopper.com/public/ · Lebanon dump: https://download1.graphhopper.com/public/asia/lebanon/index.html
- Geofabrik Lebanon: https://download.geofabrik.de/asia/lebanon.html
- OSM Lebanon wiki: https://wiki.openstreetmap.org/wiki/Lebanon
- Overpass API (measurements): https://overpass-api.de/api/interpreter · Nominatim/Photon spot checks: https://nominatim.openstreetmap.org/ · https://photon.komoot.io/

**Routing**
- OSRM: https://github.com/Project-OSRM/osrm-backend · demo server policy: https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server · disk & memory: https://github.com/Project-OSRM/osrm-backend/wiki/Disk-and-Memory-Requirements · FOSSGIS routing: https://routing.openstreetmap.de/about.html
- Valhalla: https://github.com/valhalla/valhalla · Docker README: https://github.com/valhalla/valhalla/blob/master/docker/README.md · public server discussion: https://github.com/valhalla/valhalla/discussions/3373
- GraphHopper pricing: https://www.graphhopper.com/pricing/ · openrouteservice plans: https://account.heigit.org/info/plans · OSRM sizing blog: https://sumguy.com/self-hosted-osrm-docker/

**CO₂ and fuel**
- EPA typical vehicle: https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle
- IPCC 2006 Vol.2 Ch.3: https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_3_Ch3_Mobile_Combustion.pdf
- Impact CO₂ (ADEME): https://impactco2.fr/outils/transport/voiturethermique · API: https://impactco2.fr/api/v1/transport?km=10&displayAll=1&ignoreRadiativeForcing=1&occupencyRate=1 · Base Empreinte: https://base-empreinte.ademe.fr/
- EEA new cars: https://www.eea.europa.eu/en/analysis/indicators/co2-performance-of-new-passenger
- IPTEC/MoE/UNDP "Road Transport Sector and Air Pollution – Case of Lebanon 2016": https://www.iptgroup.com.lb/Library/Assets/Road%20Transport%20Sector%20and%20Air%20Pollution-%20Case%20of%20Lebanon%202016-011954.pdf
- Fuel prices: https://icibeyrouth.com/articles/1342695/essence-la-grogne-monte-chez-les-salaries-du-public-et-du-prive · https://www.globalpetrolprices.com/Lebanon/gasoline_prices/
- EU Directive 2024/825 (ECGT): https://commission.europa.eu/topics/consumers/consumer-rights-and-complaints/sustainable-consumption_en · https://products.cooley.com/2026/03/16/empowering-consumers-for-the-green-transition-directive-check-your-sustainability-claims-and-warranty-information-for-compliance-with-new-eu-regime/

**Realtime and chat**
- Supabase Realtime limits: https://supabase.com/docs/guides/realtime/limits · authorization: https://supabase.com/docs/guides/realtime/authorization · Postgres Changes: https://supabase.com/docs/guides/realtime/postgres-changes · Broadcast: https://supabase.com/docs/guides/realtime/broadcast · pricing: https://supabase.com/docs/guides/realtime/pricing · https://supabase.com/pricing · realtime repo: https://github.com/supabase/realtime
- Synapse AGPL: https://element.io/blog/element-to-adopt-agplv3/ · https://github.com/element-hq/synapse
- Socket.IO: https://github.com/socketio/socket.io · coturn: https://github.com/coturn/coturn
- Firebase pricing: https://firebase.google.com/pricing
- Twilio Proxy: https://www.twilio.com/docs/proxy · Twilio voice pricing Lebanon: https://www.twilio.com/en-us/voice/pricing/lb
- Lebanon Law 81/2018 summary: https://www.dlapiperdataprotection.com/index.html?t=law&c=LB
- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/

**Push and email**
- Expo push FAQ: https://docs.expo.dev/push-notifications/faq/ · sending: https://docs.expo.dev/push-notifications/sending-notifications/ · overview: https://docs.expo.dev/push-notifications/overview/ · expo-notifications: https://docs.expo.dev/versions/latest/sdk/notifications/ · pricing: https://expo.dev/pricing
- UnifiedPush: https://unifiedpush.org/ · ntfy config (iOS upstream): https://docs.ntfy.sh/config/
- Apple memberships: https://developer.apple.com/support/compare-memberships/ · fee waiver: https://developer.apple.com/support/membership-fee-waiver/
- Android notification permission: https://developer.android.com/develop/ui/views/notifications/notification-permission · exact alarms (Android 14): https://developer.android.com/about/versions/14/changes/schedule-exact-alarms
- Supabase SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- Exchange Online SMTP AUTH timeline: https://office365itpros.com/2026/01/29/smtp-auth-basic-retirement/ · https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835

**Location**
- Android location permissions: https://developer.android.com/develop/sensors-and-location/location/permissions · FGS types: https://developer.android.com/develop/background-work/services/fgs/service-types · location button: https://developer.android.com/guide/topics/permissions/private-alternatives/location-button · Android 17 location privacy: https://android-developers.googleblog.com/2026/03/location-privacy.html · https://www.helpnetsecurity.com/2026/03/30/android-location-privacy-features-control/ · Android 16 behavior changes: https://developer.android.com/about/versions/16/behavior-changes-16 · Play target SDK: https://developer.android.com/google/play/requirements/target-sdk
- Play background location policy: https://support.google.com/googleplay/android-developer/answer/9799150
- Apple location authorization: https://developer.apple.com/documentation/corelocation/requesting-authorization-to-use-location-services · background updates: https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background
- expo-location: https://docs.expo.dev/versions/latest/sdk/location/

**USJ context**
- USJ campuses: https://www.usj.edu.lb/universite/campus.php · Rector's 2024-25 report (key figures, replaces Wikipedia): https://usj.edu.lb/sites/usj/files/2026-06/24-25.pdf · Wikipedia (inconsistent, do not cite): https://en.wikipedia.org/wiki/Saint_Joseph_University_of_Beirut
- USJ MX/SPF (DNS) and Entra OIDC metadata: https://login.microsoftonline.com/usj.edu.lb/.well-known/openid-configuration


---

## Verification (adversarial fact-check)

**Done:** 2026-09-25, by a separate fact-checking pass.
**Method:** each claim below was re-checked against a primary source (official docs, pricing pages, the law text, the npm registry, USJ's own report) or re-measured.
- **Re-measured today:** the PMTiles z14 size (re-ran `tools/pmtiles_lebanon_size.py`, 7 Range requests), one OSRM demo `/table` request, DNS MX and Entra OIDC lookups, and the Impact CO₂ public API.
- **Web search was not available in this pass** (quota exhausted). Every check used direct GETs of the pages cited.
- **Verdicts:** `confirmed` (the primary source matches), `wrong` (the primary source contradicts it, now fixed inline), `outdated` (it was true but has been superseded), `unverifiable` (no primary source reachable).
- Inline fixes are tagged **[corrected in verification]**.

### Verdict table

| # | Claim (as written above) | Verdict | Correction / nuance | Primary source |
|---|---|---|---|---|
| V1 | Supabase Realtime Free: 200 concurrent connections, 2 M messages/month, 100 msg/s, 100 joins/s, 256 KB broadcast. Pro: 500 connections, 5 M messages. Overage $2.50/M messages, $10 per 1,000 peak connections | confirmed | Also: Pro (no spend cap) and Team allow 10,000 connections and 2,500 msg/s. Broadcast payload on Pro is 3,000 KB. | https://supabase.com/docs/guides/realtime/limits · https://supabase.com/docs/guides/realtime/pricing |
| V2 | Supabase Free projects pause after 1 week of inactivity; Pro from $25/month | confirmed | Free also means **2 active projects, a 500 MB database and 5 GB egress**. So don't serve PMTiles or map assets from Supabase Storage on Free. | https://supabase.com/pricing |
| V3 | Postgres Changes: DELETE isn't RLS-filtered, processing is single-threaded with one auth check per subscriber, and Broadcast is recommended above ~3,000 subscribers | confirmed | Exact wording: "RLS policies are not applied to DELETE statements". Bigger compute "doesn't meaningfully increase" throughput. | https://supabase.com/docs/guides/realtime/postgres-changes |
| V4 | DB-sent broadcasts are stored in `realtime.messages` ~3 days; Replay works on private channels only, with `since` and max 25 | confirmed | Replay needs supabase-js ≥ 2.74.0. Kotlin is unsupported. | https://supabase.com/docs/guides/realtime/broadcast |
| V5 | Supabase built-in SMTP: 2 emails/hour, team addresses only; custom SMTP starts at 30/hour | confirmed | — | https://supabase.com/docs/guides/auth/auth-smtp |
| V6 | Expo Push: "no cost", 600 notifications/s per project, ≤ 100 per request, receipts cleared after 24 h, check receipts at ~15 min | confirmed | Expo keeps contents "only in memory and in message queues". Staff may see them only while actively debugging. | https://docs.expo.dev/push-notifications/faq/ · https://docs.expo.dev/push-notifications/sending-notifications/ |
| V7 | "Remote push does not work in Expo Go (SDK 53+)" | confirmed (narrowed) | The docs state this **for Android** from SDK 53 and give no iOS cutoff. The conclusion (use a dev build) is unchanged. Fixed inline. | https://docs.expo.dev/versions/latest/sdk/notifications/ |
| V8 | EAS Free: 15 Android + 15 iOS builds/month, low-priority queue, "90+ minutes" at peak | confirmed | Also: **45-min build timeout** and **1 concurrent build** on Free. Starter is $19/month. | https://expo.dev/pricing |
| V9 | `@maplibre/maplibre-react-native` latest 11.4.0; peers expo ≥ 54, RN ≥ 0.80, react ≥ 19.1; v11.0.0 released 2026-04-17; can't be used with Expo Go | confirmed | 11.4.0 was published 2026-09-19. The `expo` peer is **optional**, so bare RN works too. License MIT. | https://registry.npmjs.org/@maplibre/maplibre-react-native · https://maplibre.org/maplibre-react-native/docs/setup/expo/ |
| V10 | Expo SDK 57 is current (57.0.25); target API 36 "INFERRED likely" | confirmed / **unknown resolved** | The Expo docs table gives SDK 57: RN 0.86, compileSdk **36**, targetSdk **36**, min Android 7, min iOS 16.4, Xcode 26.4. SDK 58 is in preview (`58.0.0-preview.7`). Fixed inline (§6.6, §11). | https://docs.expo.dev/versions/latest/ · https://registry.npmjs.org/expo |
| V11 | Play: from 2026-08-31, new apps and updates must target API 36; extension to 2026-11-01 | confirmed | "Permanently private apps restricted to a specific organization" are exempt. | https://developer.android.com/google/play/requirements/target-sdk |
| V12 | Apple Developer Program $99/yr; fee waiver for nonprofits, accredited educational institutions and government, not individuals | confirmed | Also excluded: organisations that sell paid apps, IAP or digital goods. The app must stay free for USJ to qualify. | https://developer.apple.com/support/membership-fee-waiver/ |
| V13 | APNs, Associated Domains and Sign in with Apple need the paid program (source cited: compare-memberships) | confirmed, **source corrected** | compare-memberships does not list these rows. The supported-capabilities table does: no tick in the free "Apple Developer" column for Push, Associated domains or Sign in with Apple. The free Personal Team limit (3 devices, 7-day profiles) is confirmed on compare-memberships. | https://developer.apple.com/help/account/reference/supported-capabilities-ios · https://developer.apple.com/support/compare-memberships/ |
| V14 | App Review 1.2 (filter/report/block/contact), 4.8 education-account exemption, 5.1.1(v) account deletion, 5.1.5 location consent | confirmed | **New finding:** 5.1.5 also says "Location-based APIs shouldn't be used to provide emergency services". Frame SOS as "call campus security" (fixed inline in §7.3). | https://developer.apple.com/app-store/review/guidelines/ |
| V15 | Android 17 (API 37) location button; Play policy requires it for apps targeting 37+ that only need session-based location; approximate location becomes population-density based | confirmed | It is an **experimental** Jetpack library (`core-locationbutton` 1.0.0-alpha01) and needs the `USE_LOCATION_BUTTON` permission. The old static grid was 2 km. | https://developer.android.com/guide/topics/permissions/private-alternatives/location-button · https://android-developers.googleblog.com/2026/03/location-privacy.html |
| V16 | Play background-location policy: disclosure + declaration + ≤ 30 s video; ride tracking "for users" can use foreground location | confirmed (nuance added) | The example says "for users **(not drivers)**". Driver-side sharing relies on the FGS rule ("continuation of an in-app, user-initiated action", "terminated immediately…"). Fixed inline (§7.1). | https://support.google.com/googleplay/android-developer/answer/9799150 |
| V17 | OpenFreeMap: no limits on views/requests, no keys, commercial use yes, no SLA, attribution required | confirmed | Funded by donations. A "Pro plan" may come later. | https://openfreemap.org/ |
| V18 | Nominatim public: max 1 req/s, autocomplete forbidden, must cache, identifying UA/Referer | confirmed | — | https://operations.osmfoundation.org/policies/nominatim/ |
| V19 | OSRM demo: ≤ 1 req/s, non-commercial, no uptime guarantees; FOSSGIS: 1 req/s, no heavy use, UA, data refreshed ~2 days | confirmed | — | https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server · https://routing.openstreetmap.de/about.html |
| V20 | FOSSGIS Valhalla: 1 call/user/s, 100/s total; "apps must … send `X-Client-Id`" | **wrong** (partly) | The rate limits are confirmed. `X-Client-Id` is a community convention, not a requirement. The maintainer asks for a proper User-Agent and says the server isn't for production third-party services. Fixed inline (§3.1). | https://github.com/valhalla/valhalla/discussions/3373 |
| V21 | OSM raster tile policy: unique UA, cache ≥ 7 days, bulk/offline download prohibited, no SLA, blocking without notice | confirmed | — | https://operations.osmfoundation.org/policies/tiles/ |
| V22 | Photon public "reasonable limit … throttled or banned"; Java 21+; planet 95 GB / 64 GB RAM; Lebanon dump 3.8 MB | confirmed | The directory listing shows `photon-dump-lebanon-1.0-latest.jsonl.zst` at 3.8 MB, plus weekly `master-26xxxx` dumps. | https://github.com/komoot/photon · https://download1.graphhopper.com/public/asia/lebanon/ |
| V23 | Geofabrik Lebanon PBF = 50 MB; Protomaps planet 138.3 GB; Lebanon bbox z0–14 = 39.4 MB | confirmed (re-measured) | HEAD: `lebanon-260924.osm.pbf` = 52,500,220 bytes (≈ 50 MiB). `20260924.pmtiles` = 138,268,241,681 bytes. Script re-run: 8,747 tiles, 6,403 unique, **39.4 MB**. The z15 figure (81 MB) was not re-run. | https://download.geofabrik.de/asia/lebanon.html · https://build.protomaps.com/20260924.pmtiles |
| V24 | OSRM road factors 2.57–2.64 for short hops to CST | confirmed (re-measured) | Independent re-run with my own origin points: Baabda→CST 2.56, Dora→CST 2.67, Baabda→Huvelin 1.30, Dora→Huvelin 1.32. | https://router.project-osrm.org/ (one `/table` call) |
| V25 | MapTiler Free 5k sessions / 100k requests / 1k geocoding, non-commercial, pauses; Flex $30. Stadia Free 200k credits, no commercial use; Starter $20. GraphHopper Free 500/day, non-commercial, no Matrix; Basic €69 | confirmed | — | https://www.maptiler.com/cloud/pricing/ · https://stadiamaps.com/pricing · https://www.graphhopper.com/pricing/ |
| V26 | Google Maps: billing mandatory; mobile SDK map loads unlimited; Places Autocomplete and Routes 10k free/month | confirmed | "Maps SDK" SKU = "Unlimited" on the pricing page. Autocomplete *Requests* get 10k free, while Autocomplete *Session Usage* is "Unlimited". | https://developers.google.com/maps/billing-and-pricing/pricing · https://developers.google.com/maps/documentation/android-sdk/usage-and-billing |
| V27 | Twilio Proxy "Public Beta", no SLA; numbers from $1.15/mo; $0.3718/min to Lebanese mobiles | confirmed | Landline $0.1643/min. Whether Lebanese numbers can be bought is still **unverifiable** on the page. | https://www.twilio.com/docs/proxy · https://www.twilio.com/en-us/voice/pricing/lb |
| V28 | EPA: 8,887 g CO₂/gal, ~400 g/mile, 22.2 mpg, 11,500 mi/yr, 4.6 t/yr | confirmed | — | https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle |
| V29 | ADEME Impact CO₂: average thermal car 110.6 g/km, bus 113.5 g/pkm, carpool = car ÷ occupants | confirmed (live API) | API: "Voiture thermique" 1.1056 kg/10 km, "Bus thermique" 1.135, "Covoiturage thermique (2 personnes)" 0.553. | https://impactco2.fr/api/v1/transport?km=10&displayAll=1&ignoreRadiativeForcing=1&occupencyRate=1 |
| V30 | Fuel: 2,718,000 LBP per 20 L of 95-octane (≈ $30.37), +102.4 % since 1,343,000, 17 increases 1 Jan–15 Sep, consumption −30–35 %; GlobalPetrolPrices 141,700 LBP/L = $1.44 on 2026-09-21 | confirmed | These look "too convenient" for the pitch but match the article exactly (Ici Beyrouth, 2026-09-23). The two per-litre figures differ (135,900 vs 141,700). Always show the source and date. | https://icibeyrouth.com/articles/1342695/essence-la-grogne-monte-chez-les-salaries-du-public-et-du-prive · https://www.globalpetrolprices.com/Lebanon/gasoline_prices/ |
| V31 | EU Directive 2024/825 applies from 27 Sep 2026 | confirmed | Transposition deadline 27 Mar 2026. The specific bans (generic claims, offset-based "carbon neutral") are still only **VERIFIED-S**: the Commission page doesn't list them, and EUR-Lex didn't render. | https://commission.europa.eu/topics/consumers/consumer-rights-and-complaints/sustainable-consumption_en |
| V32 | Law 81/2018: purpose limitation, "kept no longer than needed", declaration to MoET "with exemptions including educational institutions", no DPA, no breach notification | **wrong** (over-broad) | Art. 94(4) exempts only processing of "pupils and students … for educational or administrative purposes", so it doesn't clearly cover teachers, PSG or carpooling. Art. 94(7) (prior agreement) is the robust route. Retention (Art. 90) is tied to "the period specified in the declaration". Fixed inline (§5.4). | https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf · https://www.dlapiperdataprotection.com/index.html?t=law&c=LB |
| V33 | M365 SMTP AUTH Basic: works until end of Dec 2026, then disabled by default (admins can re-enable); new tenants OAuth-only; final date announced H2 2027 | confirmed (primary) | Exchange Team blog, 2026-01-27 (v3.0 updated 2026-01-29). Microsoft Learn adds that SMTP AUTH was already disabled in tenants that weren't using it. | https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835 · https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/deprecation-of-basic-authentication-exchange-online |
| V34 | Graph `sendMail` app "restricted by an application access policy" | **outdated** | Microsoft Learn: "RBAC for Applications replaces Application Access Policies" (page updated 2026-08-21). Use a resource-scoped `Application Mail.Send` role on the no-reply mailbox. Fixed inline (§6.5). | https://learn.microsoft.com/en-us/exchange/permissions-exo/application-rbac |
| V35 | USJ population ≈ 12,650 + 2,000 + 540 ≈ 15k (Wikipedia) | **outdated** | Rector's 2024-25 report: **11,719 students, 2,456 teachers, 597 PSG ≈ 14.8k**. Wikipedia contradicts itself (infobox 11,550/2,000/598). The 2023-24 report had 12,158 students. The capacity conclusions don't change. Fixed inline (§5.2). | https://usj.edu.lb/sites/usj/files/2026-06/24-25.pdf · https://www.usj.edu.lb/pdf/rapport-recteur/23-24.pdf |
| V36 | USJ campus list (6 Beirut + CLN, CLS, CZB + Dubai) | confirmed | The CLN address reads "Ras Maska, Koura, Tripoli". CLS is "Campus du Liban Sud – R.P. André Masse s.j.". | https://www.usj.edu.lb/universite/campus.php |
| V37 | USJ mail on Exchange Online, Entra tenant `2ad96934-…` | confirmed (re-measured) + **new** | **Students use `@net.usj.edu.lb`**, whose MX is `net-usj-edu-lb.mail.protection.outlook.com`. It is the **same tenant** as `usj.edu.lb` (region scope AS). Added inline (§6.5). | DNS MX lookups · https://login.microsoftonline.com/net.usj.edu.lb/.well-known/openid-configuration |
| V38 | Google Play developer account: "one-time fee (amount not verified)" | **resolved** | **$25 one-time.** Personal accounts created after 2023-11-13 need ≥ 12 testers opted in for 14 consecutive days in a closed test before production. Fixed inline (§6.6, §8). | https://support.google.com/googleplay/android-developer/answer/6112435 · https://support.google.com/googleplay/android-developer/answer/14151465 |
| V39 | Firebase RTDB Spark 100 simultaneous connections; ntfy self-hosted iOS needs `upstream-base-url` or delivery "can take hours" | confirmed | — | https://firebase.google.com/pricing · https://docs.ntfy.sh/config/ |

**Score:** 39 claims checked.
- 30 confirmed as written.
- 4 confirmed but narrowed, re-sourced or with a nuance added (V7, V13, V14, V16).
- 2 wrong (V20, V32).
- 2 outdated (V34, V35).
- 1 unknown resolved (V10).
- 1 fee resolved (V38).
- No claim was fully refuted in a way that changes the architecture.

**Not re-verified in this pass (still carry their original labels):**
- Arabic RTL shaping in MapLibre Native, and `pmtiles://` pass-through in the RN wrapper.
- The IPCC 69,300 kg/TJ value (not re-opened).
- The EEA 106.7 g/km figure.
- IPTEC fleet statistics.
- The OSM Overpass counts (8 % named roads, etc.).
- The z15 PMTiles size.
- The iOS 64-local-notification cap.
- The Android 14 FGS/exact-alarm details.
- The Synapse AGPL date.

### Important topics missing from this track

1. **Android developer verification (new, 2026–2027).**
   - Apps on certified Android devices, **including sideloaded APKs**, will have to come from identity-verified developers.
   - The regional deadline is 2026-09-30 (Brazil, Indonesia, Singapore, Thailand). **Global rollout is "2027 and beyond"**, which may land during the USJ rollout or handover.
   - "Limited distribution accounts" for **students and hobbyists** allow sharing with **up to 20 devices** with no ID and no fee. That fits the jury APK demo.
   - Source: https://developer.android.com/developer-verification. → Add to the plan and to Q4/Q16.
2. **Play closed-testing gate for personal accounts** (12 testers × 14 days). It is on the critical path if any Play release is wanted before 2027-01-18. It is avoided with a USJ organisation account. An organisation account likely needs a D-U-N-S number, which was **not verified** here → Q4.
3. **Store privacy declarations.** Apple's App Privacy "nutrition label" and Google Play's **Data safety** form must list location, messages, identifiers and so on. They should match the security doc and the minimisation claims. Not researched here.
4. **Expo SDK 58 timing.** It is in preview now and will likely be stable before January. Decide whether to pin SDK 57 for the contest and document the upgrade path for STI. Check MapLibre RN v11 compatibility with SDK 58 when it ships.
5. **iOS testing is blocked on the Apple account.** Free accounts cannot enable Push, Associated Domains or Sign in with Apple. Until Q3 is answered, iOS work is limited to UI and maps on EAS builds. **Escalate Q3 first.**
6. **Two student and staff email domains** (`net.usj.edu.lb` vs `usj.edu.lb`, one tenant). This matters for the email templates, any allow-list, and the SSO track's domain and tenant checks.
7. **Supabase data residency and region.** Which Supabase regions exist near Lebanon, and whether STI accepts them (Q2), was not verified. Law 81 is "silent on cross-border data transfers" (DLA Piper), but USJ policy may not be.
8. **Supabase Free egress (5 GB) and the 2-project cap** as a demo-hosting constraint. Keep tiles on OpenFreeMap or a separate static host, and use one Free project for dev and one for the demo.
9. **Offline map caching policy on OpenFreeMap.** This pass did not check whether OpenFreeMap allows bulk or offline prefetch. The OSM raster policy explicitly forbids it. Ask the maintainer or self-host before promising "offline maps" (Q20).
10. **Law 81 Art. 91/97 sensitive categories.** Location isn't listed, but a "gender preference" or health-related accessibility field would touch sensitive data (Art. 91 covers health). Avoid collecting health data. This needs cross-checking with the security and privacy track.
