# Map traffic feasibility for CoUSJ (Lebanon)

Date: 2026-10-16. Method: I only read public docs, pricing and terms pages. I did not sign up, create keys or call any API. Anything I could not confirm on a primary page is marked **UNVERIFIED**.

Context: React Native (Expo) app, MapLibre map with OpenFreeMap tiles, self-hosted OSRM, Supabase. One student, near-zero budget, deadline 18 Jan 2027. Load estimate: about 300 active users, 600 trips/month, about 4 traffic queries per trip, so **about 2,400 queries/month**.

---

## 1. Plain-language answer

- **Cost is not the problem. Licence terms and data coverage are.** At about 2,400 queries/month, the free tier covers us for Mapbox and Google. TomTom and HERE have **no live traffic for Lebanon** in their own coverage tables.
- **Mapbox** is the only provider that officially lists Lebanon for traffic-aware routing *and* would let us draw congestion colours on our own route line. But its terms say that inside a mobile app we must reach Mapbox only through **Mapbox's own Mobile SDKs**. A MapLibre app calling the Mapbox REST API directly breaks that rule. Its terms also forbid storing results (so no ETA saved into a ride record) and forbid queries on timers.
- **Google Routes API** probably gives the best Beirut ETA (**UNVERIFIED**: Google publishes no Lebanon traffic-coverage list). It fits the free tier. But Google forbids using Routes results "in conjunction with a non-Google map", and its general terms say "with or near a non-Google Map". Our map screens are MapLibre, so Google ETAs could only appear on screens with no map. Google also lets us cache only lat/lng values, not durations.
- **The Mapbox traffic map layer (`mapbox-traffic-v1`)** has no published price. Mapbox sells "Traffic Data" under a separate licence ("contact sales"). Without such an Order, the terms allow traffic data for "internal evaluation purposes" only. Showing it in MapLibre also runs into the Mobile-SDK rule. **I could not find any free and legal way to show live traffic on our MapLibre map in Lebanon.**
- **Recommendation: stay with the Google Maps / Waze hand-off for live navigation and traffic, and compute our own time-of-day ETAs from OSRM.** Those ETAs are calibrated from the app's own completed trips. Optional stretch goal: an ETA-only "live check" on a map-less screen through Google Routes. Only do this if the student accepts the terms grey zone described below.

---

## 2. Findings per option

### 2.1 Mapbox Directions API, `driving-traffic` profile

**Lebanon coverage: confirmed.**
Source: https://docs.mapbox.com/help/dive-deeper/directions.md
- "The `mapbox/driving-traffic` routing profile is available globally, but the availability of traffic varies by country."
- Under the "Traffic Coverage" heading: "For the following countries, the returned ETA is calculated using both real-time and typical traffic data". Where real-time data is unavailable, "typical traffic conditions will be used instead."
- **Lebanon** is listed. So are Jordan, Israel, the Syrian Arab Republic and the United Arab Emirates.
- Definitions:
  - "Real-time traffic shows speeds that have been directly observed in the last 15 minutes."
  - "Typical traffic is an estimate for traffic speeds at a specific location, at a specific time."
- In plain terms, "real-time + typical" means Mapbox uses live speeds on road segments where it has fresh probe data, and a historical time-of-day estimate everywhere else. **UNVERIFIED:** how dense Mapbox's live probe data is in Beirut. Mapbox's probes come from apps that embed Mapbox SDKs, and that base is probably thin in Lebanon, so many segments will likely fall back to "typical".

**Congestion annotations: yes, we can colour our own route line from them (technically).**
Source: https://docs.mapbox.com/api/navigation/directions/
- Driving-traffic profile: "This profile factors in current and historic traffic conditions to avoid slowdowns."
- `congestion`: "The level of congestion, described as `severe`, `heavy`, `moderate`, `low` or `unknown`". Also: "For any profile other than `mapbox/driving-traffic` a list of `unknown`s will be returned."
- `congestion_numeric`: "The level of congestion in numeric form, from 0-100." "A value of 0 indicates no congestion, a value of 100 indicates maximum congestion." "Entries may be `null` if congestion on that segment is not known."
- Both are per-segment arrays along the route geometry. Splitting the polyline into coloured segments in MapLibre is easy, about half a day of work. Whether doing so is *allowed* is a separate question (see the terms below).

**Pricing.**
Source: https://www.mapbox.com/pricing
- Directions API: free "Up to 100,000" requests per month, then $2.00 per 1,000 (100,001–500,000).
- At about 2,400 requests/month, our cost is **$0**.
- **UNVERIFIED:** whether account sign-up needs a credit card, and whether a Lebanese card is accepted.

**Terms: blockers.**
Source: Mapbox Product Terms, version of July 21, 2026, linked from https://www.mapbox.com/legal/product-terms. PDF: https://cdn.prod.website-files.com/609ed46055e27a02ffc0749b/6a60463142f6478d57642594_Mapbox%20Product%20Terms%20(July%2021%2C%202026).pdf
- **Human interaction, no timers. §1.9 Default Restrictions:** Customer shall "(i) only query the Services in response to human user queries and human application interactions, (ii) not perform bulk or automated queries, ... (v) not export, download, cache or store Licensed Map Content or other results from the Service Offerings."
  - A query when the user taps "check traffic" is OK. Auto-refreshing ETAs on a timer, or nightly batch jobs, are not.
- **No storing. §2.10.1:** "Customer shall not export, download, cache or store results from any request to a Navigation API."
  - We could show the ETA but could not save it in Supabase, for example on the ride row.
- **Mobile apps must use Mapbox SDKs. §2.9.1:** "Customer shall use the Mobile SDKs as Customer's exclusive means of accessing the Service Offerings in mobile applications."
  - **This is the main blocker for our stack.** Calling the Directions REST API from a React Native + MapLibre app is not "via the Mobile SDKs".
  - **UNVERIFIED / legal grey zone:** routing the call through a Supabase Edge Function does not obviously fix this, because the Licensed Application is still a mobile app.
- **Non-Mapbox map.** I found **no clause** that explicitly bans showing Directions results on a non-Mapbox map. The Studio clause §2.11 only covers Studio styles ("only use that style within Studio or on a Mapbox Map and not any other map design tool or non-Mapbox Map"). In practice §2.9.1 decides the question for a mobile app.
- **Attribution. §1.4.1:** we must show "the Mapbox logo", "© Mapbox" and "© OpenStreetMap". So we would add a Mapbox logo next to the OpenFreeMap attribution.
- **Anti-circumvention, quoted from the PDF just before §1.4:** it prohibits splitting usage "to ... remain within a free monthly usage tier".

**Engineering effort, if the terms were fine:** 1–2 days, covering the request, colouring the route line and ETA display.
**To be compliant:** we would need to switch the map from MapLibre to `@rnmapbox/maps`, the Mapbox Maps SDK. That means a map rewrite, Mapbox MAU billing rules, and Mapbox styles instead of OpenFreeMap. That is several days to two weeks of work for a solo developer, and it throws away the current map stack. **Not worth it before 18 Jan.**

### 2.2 Mapbox Traffic v1 vector tileset (`mapbox.mapbox-traffic-v1`)

Sources:
- https://docs.mapbox.com/data/tilesets/reference/mapbox-traffic-v1/
- https://docs.mapbox.com/data/tilesets/reference/mapbox-traffic-v1.md
- https://docs.mapbox.com/ja/data/tilesets/reference/mapbox-traffic-v1/

**What the docs say:**
- The tileset gives "constantly updating congestion information".
- "Traffic speeds and densities, used to derive congestion, are updated approximately every 8 minutes."
- Congestion classes are `low`, `moderate`, `heavy` and `severe`.
- "Road geometries, based on OpenStreetMap, are periodically updated."
- "You must display proper attribution in styles or software that use Mapbox Traffic vector tiles."

**Maintenance status:**
- **UNVERIFIED.** The English page and the Japanese page as served on 2026-10-16 have **no** "no longer maintained" or deprecation notice. I grepped the raw HTML and .md of both.
- A search-engine summary attributed "no longer maintained by our traffic team" to the Mapbox docs, but I could not find that text on the live pages. It may have been removed or may be cached.
- Treat the tileset as "legacy v1, status unclear".

**Lebanon coverage:** **UNVERIFIED.** The tileset page lists no countries. The Directions coverage page does not say whether the tileset uses the same coverage.

**Billing:**
- No price appears on the tileset page.
- The pricing page says of traffic data: "Access is provided via a Mapbox Traffic Data license", with pricing through sales.
- **UNVERIFIED:** whether the tileset is billed as ordinary Vector Tiles API requests (free up to 200,000 tiles/month, then $0.25 per 1,000) or needs a Traffic Data licence.

**Terms:**
- §3.42: "Mapbox Traffic Data" means "Mapbox's dataset of estimated road speeds that Mapbox makes available to Customer as described in Mapbox documentation."
- §2.12.2: "Unless Customer has an active Order for Mapbox Traffic Data ..., Customer shall only use Mapbox Traffic Data ... for its internal evaluation purposes".
- If the traffic tileset counts as "Mapbox Traffic Data" (likely from that definition, but **UNVERIFIED**), we cannot show it to end users without a paid Order.
- In a mobile MapLibre app, §2.9.1 (Mobile SDKs only) also applies.

**Verdict:** **Not usable** for us in MapLibre without a sales contract. Do not build it.

### 2.3 TomTom (Traffic Flow, Routing)

**Coverage:**
- Traffic API market coverage, https://docs.tomtom.com/traffic-api/documentation/product-information/market-coverage (redirected from developer.tomtom.com): "If a market is missing in the following tables, it is not currently supported." **Lebanon is not listed.** UAE, Saudi Arabia and Egypt are listed.
- Routing API market coverage, https://docs.tomtom.com/routing-api/documentation/product-information/market-coverage: the row reads "Lebanon | LB/LBN | Calculate Route ✔ | Real-time Traffic (blank)". So TomTom offers routing but **no real-time traffic** in Lebanon.

**Pricing** (from search results summarising https://developer.tomtom.com/pricing and https://docs.tomtom.com/pricing/price-announcement; **UNVERIFIED** on the primary page):
- Free tier of 2,500 non-tile requests/day.
- Routing at $0.75 per 1,000.
- A new monthly-free-tier pricing scheme announced from 1 July 2026.

**Verdict:** **No value for Lebanese traffic.** Its Lebanon routing adds nothing over our own OSRM.

### 2.4 HERE (Traffic API v7, Routing)

**Coverage:**
- Traffic API v7 coverage table, https://docs.here.com/traffic-api/docs/here-traffic-api-v7-coverage-information. I read it from the raw page source. It goes "Kuwait | F2130 | ✅* | ✅", then "Latvia", then "Lithuania". **There is no Lebanon row.** Jordan has Flow only. Israel has Flow and Incidents.
- An old 2016 HERE release note says *traffic pattern* (historical) tiles were extended to Lebanon: https://intersolute.de/services/files/here/here-platform-news/2016/release-notification-2016-06-d69/Traffic%20API%20v6.0.54.3%20Release%20Notes.pdf. That is historical patterns, not live traffic, and it is about 10 years old. **UNVERIFIED** whether this still applies.

**Pricing:**
- The official pricing page, https://www.here.com/get-started/pricing, showed no figures when fetched.
- Third-party and archived figures show Traffic free for 0–5,000 per month, then about $2.50 per 1,000 (2022 archive): https://webcf.waybackmachine.org/web/20221021143046/https://www.here.com/pricing and https://local-eyes.nl/?p=105002. **UNVERIFIED** for current prices.

**Verdict:** **No live traffic in Lebanon.** Not useful.

### 2.5 Google Routes API (traffic-aware)

**Traffic-aware routing:**
- Source: https://developers.google.com/maps/documentation/routes/usage-and-billing
- The Pro SKU is "Billed for requests that use an advanced feature, such as the `TRAFFIC_AWARE` or `TRAFFIC_AWARE_OPTIMAL`" route modifiers.

**Pricing:**
- Source: https://developers.google.com/maps/billing-and-pricing/pricing
- The pricing row reads "Routes: Compute Routes Pro ... 5,000 $10.00 ...". That is 5,000 free requests per month, then $10 per 1,000.
- At about 2,400/month our cost is **$0**, with headroom up to about 1,250 trips/month at 4 queries each.
- **UNVERIFIED:** whether `speedReadingIntervals`, the per-segment traffic along the polyline, triggers a higher SKU. The billing page does not mention it.
- A billing account (card) is required to use Google Maps Platform. **UNVERIFIED** whether a Lebanese card is accepted.

**Lebanon traffic quality: UNVERIFIED.** Google publishes no live-traffic coverage list that I could find. Anecdotally, Google Maps shows traffic in Beirut, and Google has the largest Android probe base, so it is probably the best ETA source available. Check on a phone: Layers, then Traffic, in Beirut at rush hour.

**Terms: blockers.**
- Service Specific Terms, https://cloud.google.com/maps-platform/terms/maps-service-terms, section 19 Routes API:
  - "19.1 Use without a Google Map. Customer may use Google Maps Content from the Routes API in Customer Applications without a corresponding Google Map."
  - "19.2 No use with a non-Google map. Customer must not use Google Maps Content from the Routes API in conjunction with a non-Google map."
  - "19.3 Caching. Customer may temporarily cache latitude (lat) and longitude (lng) values from the Routes API for up to 30 consecutive calendar days, after which Customer must delete the cached latitude and longitude values."
- Google Maps Platform Terms of Service, https://cloud.google.com/maps-platform/terms, section "(e) No Use With Non-Google Maps": "To avoid quality issues and/or brand confusion, Customer will not use the Google Maps Core Services with or near a non-Google Map in a Customer Application."

**What this means for us:**
- We **cannot** draw a Google route or traffic on our MapLibre map.
- We **cannot** show a Google ETA on a screen that has the MapLibre map, and arguably not "near" it either.
- We **may** show a Google ETA as plain text on a map-less screen, for example the ride details card or the list.
- We **may not** store that duration in Supabase. Only lat/lng caching is allowed.
- **Grey zone (UNVERIFIED):** whether "near a non-Google Map" covers another screen in the same app. A cautious reading says keep Google content on screens with no map at all.

**Effort:** about 1 day, using a Supabase Edge Function so the API key stays off the device, plus a map-less ETA UI.

### 2.6 Open and free sources

- **OpenStreetMap / OpenFreeMap / OSRM:** no traffic data. OSRM can, however, ingest custom segment speeds (`--segment-speed-file`) or time-of-day multipliers, and we already self-host it. **Effort:** 1–3 days for time-of-day ETA multipliers (rush-hour factors for Beirut corridors such as Charles Helou, Dora and the Mkalles–USJ approaches). These can be calibrated from completed CoUSJ trips, because pickup and drop-off timestamps give real door-to-door durations.
- **Waze / Google Maps hand-off:** deep links are free, need no key, have no terms conflict and give full live traffic. We already do this.
- **Waze for Cities (Waze's data-sharing programme):** aimed at public-sector partners. **UNVERIFIED** whether a student project is eligible. Not pursued, since it would need an application and data sharing.
- **Mapbox's own docs** say that without real-time data, it falls back to "typical traffic", which is a time-of-day estimate. So in thin-data areas, even Mapbox's ETA is conceptually close to our own time-of-day model.

---

## 3. Comparison table

Load assumed: about 2,400 traffic queries/month (600 trips × 4).

| Option | Live traffic in Lebanon? | Works with RN + MapLibre? | Solo effort | Monthly cost at our load | Licence/terms blockers | Expected Beirut quality |
|---|---|---|---|---|---|---|
| **Mapbox Directions `driving-traffic` + congestion colours** | Yes, listed ("real-time and typical") | Technically yes. **Contractually no:** §2.9.1 requires Mapbox Mobile SDKs in mobile apps | 1–2 days (REST); 1–2 weeks to comply (switch to `@rnmapbox/maps`) | $0 (100k free) | §2.9.1 SDK-only; §1.9 human-triggered only, no storing; §2.10.1 no caching of results; Mapbox logo required | Medium. Probably mostly "typical" (UNVERIFIED probe density) |
| **Mapbox Traffic v1 tileset (map layer)** | UNVERIFIED (no country list) | Contractually no (§2.9.1; §2.12.2 evaluation-only without Traffic Data Order) | 1 day technically | Unknown. "Traffic Data license", contact sales | Needs paid Order; legacy v1, status unclear | Unknown |
| **TomTom Traffic / Routing** | **No.** Lebanon absent from Traffic table; routing has no real-time traffic | Yes (REST) | 1 day | ~$0 | None relevant | No traffic, so no better than our OSRM |
| **HERE Traffic / Routing** | **No.** No Lebanon row in Traffic v7 table | Yes (REST) | 1 day | ~$0 (UNVERIFIED tiers) | None relevant | No live traffic |
| **Google Routes API (TRAFFIC_AWARE)** | Probably yes (UNVERIFIED; no published list) | **Only on screens without our map** (§19.2, ToS "with or near a non-Google Map") | ~1 day (Edge Function + text ETA) | $0 (Pro: 5,000 free, then $10/1k) | No use with or near a non-Google map; cache lat/lng only, so no saved ETAs; billing account needed | Probably the best available (UNVERIFIED) |
| **Own time-of-day ETAs on OSRM** | No (historical/learned) | Yes, native | 1–3 days | $0 | None | Fair. Improves as trips accumulate |
| **Hand-off to Google Maps / Waze** | Yes (in their apps) | Yes (deep link) | Already done | $0 | None | Best (it is Google/Waze itself) |

---

## 4. Recommendation

**Stay with the Google Maps / Waze hand-off for live traffic and navigation, and use our own time-of-day ETAs on OSRM inside the app.** Do not build a traffic layer.

Why:
1. **No provider offers live Lebanese traffic that we may legally put on a MapLibre map for free.** TomTom and HERE do not cover Lebanon. Mapbox requires its own SDK in mobile apps and a separate Traffic Data licence for the traffic layer. Google forbids use with or near a non-Google map.
2. **The free tiers are not the constraint.** At about 2,400 queries/month we would pay $0 at Mapbox (100k free) or Google (5k free). So nothing is gained by optimising cost. The question is purely terms and quality.
3. **Even Mapbox's "real-time" falls back to "typical" (time-of-day) speeds** wherever it lacks fresh probes. In Lebanon that is probably most roads (UNVERIFIED), which is roughly what our own rush-hour model gives.
4. **Every option that is compliant would mean replacing the map stack** (switching to the Mapbox SDK, or to a Google map). That is too much risk for a solo developer before 18 Jan 2027.

What to build instead (cheap, 1–3 days):
- OSRM ETA × a time-of-day factor table (for example weekday 07:00–09:00 and 16:00–19:00 on Beirut corridors). Show it as "~25–35 min at this hour" rather than a false-precise number.
- Log actual trip durations in Supabase, and refit the factors weekly. This is our own data, so there are no terms issues.
- Keep the one-tap "Open in Google Maps / Waze" button for live traffic.

Optional stretch, only if the student explicitly accepts the grey zone: a Google Routes `TRAFFIC_AWARE` "live ETA" shown as text on a **map-less** screen. It would be fetched on tap through a Supabase Edge Function, never stored, and stay within 5,000 free requests/month. Keep it out of any screen that shows the MapLibre map.

---

## 5. Sources

- Mapbox Directions traffic coverage: https://docs.mapbox.com/help/dive-deeper/directions.md
- Mapbox Directions API reference (congestion annotations): https://docs.mapbox.com/api/navigation/directions/
- Mapbox pricing: https://www.mapbox.com/pricing
- Mapbox Product Terms index: https://www.mapbox.com/legal/product-terms
- Mapbox Product Terms PDF (July 21, 2026): https://cdn.prod.website-files.com/609ed46055e27a02ffc0749b/6a60463142f6478d57642594_Mapbox%20Product%20Terms%20(July%2021%2C%202026).pdf
- Mapbox Traffic v1 tileset (EN): https://docs.mapbox.com/data/tilesets/reference/mapbox-traffic-v1/
- Mapbox Traffic v1 tileset (EN .md): https://docs.mapbox.com/data/tilesets/reference/mapbox-traffic-v1.md
- Mapbox Traffic v1 tileset (JA): https://docs.mapbox.com/ja/data/tilesets/reference/mapbox-traffic-v1/
- TomTom Traffic API market coverage: https://docs.tomtom.com/traffic-api/documentation/product-information/market-coverage
- TomTom Routing API market coverage: https://docs.tomtom.com/routing-api/documentation/product-information/market-coverage
- TomTom pricing (via search, not fetched directly): https://developer.tomtom.com/pricing, https://docs.tomtom.com/pricing/price-announcement
- HERE Traffic API v7 coverage: https://docs.here.com/traffic-api/docs/here-traffic-api-v7-coverage-information
- HERE 2016 Traffic API release note (Lebanon traffic patterns): https://intersolute.de/services/files/here/here-platform-news/2016/release-notification-2016-06-d69/Traffic%20API%20v6.0.54.3%20Release%20Notes.pdf
- HERE pricing (no figures rendered): https://www.here.com/get-started/pricing
- HERE pricing, third-party/archived: https://webcf.waybackmachine.org/web/20221021143046/https://www.here.com/pricing, https://local-eyes.nl/?p=105002
- Google Maps Platform pricing: https://developers.google.com/maps/billing-and-pricing/pricing
- Google Routes API usage and billing: https://developers.google.com/maps/documentation/routes/usage-and-billing
- Google Maps Platform Terms of Service: https://cloud.google.com/maps-platform/terms
- Google Maps Platform Service Specific Terms: https://cloud.google.com/maps-platform/terms/maps-service-terms

## 6. Open items (UNVERIFIED)

- Mapbox probe density, and therefore real-time share, in Beirut.
- Whether Mapbox's "no longer maintained" note for traffic-v1 exists anywhere current.
- Traffic-v1 Lebanon coverage, and whether it is billed as Vector Tiles or needs a Traffic Data licence.
- Google live-traffic coverage for Lebanon (check on a phone). Whether `speedReadingIntervals` changes the SKU.
- Whether a Lebanese card works for Mapbox or Google billing sign-up.
- Current TomTom and HERE free tiers (not needed, because neither covers Lebanese traffic).
- Waze for Cities eligibility for a student project.
- This is not legal advice. The terms readings above are plain-language interpretations.
