# 11: Pricing data (live Lebanese fuel prices and per-car consumption)

| | |
|---|---|
| Prepared | Sat 2026-09-26, pricing-data track, after the student's 26 Sep decisions in `../APP-CONCEPT.md` (wallet only, price = live fuel price × the car's own consumption, $1.00 minimum) |
| Binding inputs | `../APP-CONCEPT.md` (**wins over everything**), `../00-brief-verbatim.md`, `08-payments.md` (price formula, dynamic share, rounding), `09-live-location-safety.md` (arrival detection), `04-geo-realtime-push.md` (CO₂ method, OSRM), `02-usj-context.md` (earlier fuel figures) |
| Legend | **[V]** verified on a primary or official source read this session (URL given) · **[V-s]** verified only on a secondary source · **[I]** inferred or computed by me · **[U]** unknown, so it becomes a question or a spike |
| Method | Read-only. WebSearch/WebFetch, plus `curl` GETs of public pages and public data files into the scratchpad for parsing. The Ministry's price table loads through the page's own AJAX call. I replayed exactly the request the page sends when it opens (default dates, page 1 and 2), and nothing else. The EPA `vehicles.csv.zip` (2.2 MB, public domain), the ADEME Car Labelling CSV (1.1 MB, Licence Ouverte 2.0), the BDL daily FX spreadsheet and the EC real-world CO₂ report were downloaded and analysed locally. Three road distances came from the public OSRM demo router. Nothing was signed up for, logged into, submitted or sent. |

---

## TL;DR

1. **The official price is the Ministry of Energy and Water's "جدول تركيب الأسعار"** (price-structure table), set by a numbered ministerial decision. It gives **LBP per 20 L, delivered to the consumer**, for **95 octane, 98 octane and diesel** (plus a 10 kg gas cylinder). It comes out **about twice a week, usually on Tuesday and Friday**. **Current table (Fri 25 Sep 2026): 95 = 2,845,000 · 98 = 2,863,000 · diesel = 2,771,000 · gas = 1,249,000 LBP** [V, IPT mirror and news]. For 95 octane that is **142,250 LBP/L ≈ US$1.59/L**.
2. **The Ministry's own website is a poor feed.**
   - Its table is HTML, but it is **six weeks behind**: the latest row is 11 Aug 2026 (decision 195).
   - It has **gaps** (nothing between 2 Jan and 26 May 2026) and **typos**: "143,300" instead of 1,433,000; 98 octane priced below 95 on 2 Jan 2026 [V].
   - The Directorate General of Oil site (`dgo.gov.lb`) stopped at **10 May 2024** [V].
   - **The most reliable machine-readable mirror is IPT's "Weekly Fuel Prices" page**: a clean HTML table with a date label, already showing 25/09/2026 [V].
   - News sites (NNA, LBCI, Daily Beirut…) are the confirmation source.
3. **FX: BDL publishes a daily Excel file.** It is downloadable without the Cloudflare wall and **still shows 89,500 LBP/US$ on 25 Sep 2026** [V].
   - Never take USD figures from aggregators. GlobalPetrolPrices shows LBP 141,700/L as "US$1.44", which is not the BDL rate, and `02` repeated that figure.
4. **Pipeline:** an hourly job fetches IPT (primary) and the Ministry AJAX (confirmation), parses and normalises the figures (integer LBP per 20 L), then runs sanity checks:
   - **auto-apply** only if the change is **≤ ±5 %** against the last approved value **and** two sources agree;
   - otherwise the new value goes to **pending admin approval**;
   - every step lands in an **append-only audit**;
   - a **staleness alarm** fires after 7 days without a new table.
   - *[corrected in verification]* While the Ministry feed runs about 6 weeks late, IPT's new row will almost never have a Ministry row with the same date. In practice **every table goes to PENDING**, which means about 2 admin approvals a week. That is safe, but plan for it. The alternative is to add a text news adapter as the second source [I].

   A ±5 % band would have stopped the **+25 % one-day jump of 17 Feb 2026** (cabinet decision) for a human check [V-s], which is the point of the band.
5. **Consumption data:**
   - **US EPA `fueleconomy.gov` is the backbone.** It is **public domain**, covers 1984–2027 in 50,409 rows, updated 18 Sep 2026, and has city, highway and combined MPG, CO₂ g/mile and EV kWh [V]. It covers the **US-origin used imports** that fill Lebanese roads (Elantra, Sonata, Corolla, Camry, Altima, RAV4, Tucson, C-Class, 3 Series, Grand Cherokee, Tahoe, Land Cruiser…) [V, computed].
   - It **misses** much of the Lebanese **new-car** top 10 (Picanto, i10, Hilux, Prado, Raize, Jetour, Jimny, L200) [V, computed].
   - Fill the gaps with **ADEME Car Labelling** (France, WLTP, Licence Ouverte; it has Picanto and i10), an **alias table** mapping Lebanese names to US twins (Sunny→Versa, Patrol→Armada, Cerato→Forte, Prado→4Runner 4.0, Hilux 2.7→Tacoma 2.7), and **7 size categories**.
6. **Real-world normalisation:**
   - EPA label ×1.00 (since 2008 it already folds in high-speed, air-conditioning and cold tests [V]);
   - **WLTP ×1.20** (EU on-board meter data: real-world petrol consumption is **+20.4 % km-weighted, +23.7 % average** above WLTP [V]);
   - **NEDC ×1.40** (the gap was "around 40 %" by 2017 [V]);
   - plus an **urban-peak factor of ×1.14**, the median EPA city ÷ combined ratio across 15,394 petrol variants [V, computed]. It applies to peak-hour Beirut trips.
7. **Examples at today's price:**
   - Kaslik→CST (20.3 km, peak): a **Picanto costs US$2.53** for the whole car, **a Land Cruiser US$5.77**;
   - Beirut→Zahlé (52.7 km): **US$5.76 / US$13.13**;
   - Beirut→Tripoli (81.2 km): **US$8.88 / US$20.24**.
   - Per seat with the driver + 3 passengers: **free (<$1) / $1.40** for Kaslik→CST · **$1.40 / $3.25** for Zahlé · **$2.20 / $5.05** for Tripoli (§3.4).
8. **A design trap in the $1.00 minimum.** Applied per seat, it makes a car that fills up pay the driver **less**: a Picanto on Kaslik→CST earns $1.25 with one passenger and **$0 with two**, because both shares fall under $1. **Recommendation:** test the $1.00 once per trip, on the one-passenger share. A paid trip then stays paid as it fills. The wallet has no per-payment fee, so sub-$1 shares cost nothing to process (§3.3, decision S-11a).
9. **CO₂:** use one source of truth, `litres × 2.348 kg/L` (petrol) or `× 2.689` (diesel) [V, EPA], computed from the same per-car litres as the price. The avoided CO₂ uses the **passenger's own car** as the counterfactual when they have one registered (§4). EVs show "n/a" until a Lebanese grid factor is sourced [U].
10. **Effort and size:**
    - **≈ 24 h lean / ≈ 44 h full**; about 5 h of it overlaps work already budgeted in 08/04, so the net new work is ≈ 19–20 h lean.
    - EPA trims from **21.8 MB → 14,341 rows, 678 kB CSV / 90 kB gzip** (MY ≥ 2005, petrol, hybrid and EV, variant level). The make→model picker menu is **11 kB** [V, computed] (§5).

---

## 1. Fuel price source

### 1.1 Who publishes what

| Source | What it is | Format / access | Freshness on 26 Sep 2026 | Use it as |
|---|---|---|---|---|
| **Ministry of Energy and Water**, `energyandwater.gov.lb/ar/prices?type=1` | Official. Title: « أسعار مبيع المحروقات السائلة - ل.ل./ 20 ليتر - تسليم المستهلك » (liquid fuel sale prices, LBP per 20 L, delivered to the consumer). Columns: date · **decision no.** · 95 · 98 · kerosene · mazout · diesel oil (motor vehicles) · download [V] | The HTML shell loads the table through `POST /ajax/pricesCtrl.php` (`action=RenderPrices, priceTypeId=1, page, fromDate, toDate`). It returns JSON `{html, url}` with a BOM-prefixed body. `robots.txt` disallows only `/liquid/*` [V]. Footer: « جميع الحقوق محفوظة » (all rights reserved) [V] | **Stale:** the latest row is **Tue 11 Aug 2026, decision 195** (95 = 2,455,000). Only 24 rows cover Sep 2025 → Sep 2026, with gaps of Jan–May and Jun–Jul 2026 [V] | **A confirmation and history source**, never the only one. Keep `decision_no` for receipts |
| Same site, `?type=2` | **Generator tariff** (monthly): 5 A / 10 A fixed parts, **LBP per kWh** [V] | Same AJAX; the last column is the per-kWh price (41,973 LBP/kWh for June 2026) [V; per-kWh meaning confirmed by news, V-s] | Last row 30 Jun 2026. *[corrected in verification]* This table is **stale too**: the August 2026 tariff (48,241 LBP/kWh) is in the news but not on the site [V-s]. Also, the last column's header literally reads « عدد ساعات القطع شهريا » ("monthly outage hours"), so it is mislabelled on the site [V] | EV case (§2.6) |
| **Directorate General of Oil**, `www.dgo.gov.lb/prices` (AR) · `en.dgo.gov.lb/prices` (EN) | The Ministry directorate that actually issues the table [V-s, news] | Counters with `data-count="1739000"` attributes plus one PDF per table. *[corrected in verification]* It returns **406 only to some user-agents** (for example `python-requests`); curl, Wget, an empty UA and a custom identified-bot UA all got 200 on 26 Sep [V, re-tested] | **Frozen at 10/5/2024** [V] | Nothing (dead) |
| **IPT**, `iptgroup.com.lb/ipt/en/our-stations/fuel-prices` | A private fuel distributor that republishes the official table as "Weekly Fuel Prices" [V] | Static HTML: `<h5>Weekly Fuel Prices <span>25 / 09 / 2026</span>` plus a table (UNL 95, UNL 98, Diesel, Gas (LPG)). `robots.txt` allows `/ipt/` [V]. "© 2026 IPT. All rights reserved" [V]. It also offers a weekly subscription. *[corrected in verification]* Its page (an IPT news post of 15 Mar 2021) says prices are sent **"each Wednesday" by SMS or e-mail**, and it never says the service is free [V]. So the subscription runs behind the Tue/Fri tables | **Current: 25/09/2026**, 95 = 2,845,000 · 98 = 2,863,000 · diesel = 2,771,000 · LPG = 1,249,000 L.L. [V]. *[added in verification, round 2]* Despite the "Weekly" label, the page **follows the Tuesday tables too**. Wayback captures show 21/04/2026 on Wed 22 Apr 2026, 05/08/2025 on Thu 7 Aug 2025 and 16/09/2025 on Thu 18 Sep 2025, all Tuesday tables [V] | **Primary automated mirror** (low frequency, attributed). Ask IPT for written OK before go-live [I] |
| **NNA**, `nna-leb.gov.lb` (the state news agency) | Publishes each new table as a news item [V-s] | The page is JS-rendered ("loading…" to a plain fetch); `robots.txt` disallows `/api/` [V] | Current | **Manual confirmation** only (don't scrape its API) |
| Mainstream news (LBCI infographics, MTV, Daily Beirut, Janoubia, Al Jadeed, Beirut24…) | Same table, same day [V-s] | Text or **image** (the LBCI infographic is an image [V-s]). Some sites return 403 to bots [V] | Current (25 Sep: 95 +11,000, 98 +11,000, diesel −52,000, gas unchanged) [V-s, Daily Beirut] | Second-source agreement check (text only) |
| GlobalPetrolPrices | Aggregator, weekly | Licensed **CC BY-NC-ND 3.0** (stated on its own page); paid API [V, upgraded in verification] | "21-Sep-2026: LBP 141,700/L = **US$1.44**" [V]. Its USD figure is **not** at the BDL rate (141,700 ÷ 89,500 = $1.58) | **Don't use.** NC/ND licence, lag, wrong FX |
| TotalEnergies Lebanon price page | Says it shows "this week's prices and next week's forecast" | The table did not render in a plain fetch [V] | [U] | Not needed |

**Frequency.**
- The Ministry rows are mostly dated **Tuesday or Friday**, sometimes Mon/Wed/Thu. Nov–Dec 2025 had 15 tables in about 8 weeks [V, from the table].
- September 2026 news shows tables on **11, 18, 22 and 25 Sep** [V-s]. *[corrected in verification, round 2]* The list is incomplete. News also shows tables on **Tue 1, Tue 8 and ~Tue 15 Sep** [V-s], and the price chain implies one on Fri 4 Sep [I]. So September ran exactly **Tuesday + Friday every week**.
- So the rhythm is "usually twice a week", which is also the job's expectation. APP-CONCEPT's "several times a week" should read **"about twice a week"**.

**Recent values (95 octane, LBP per 20 L):**
- 26 Sep 2025: 1,490,000
- 30 Dec 2025: 1,343,000
- **17 Feb 2026: 1,785,000** (+361,000 in one day after a cabinet decision) [V-s, MTV]
- 26 May 2026: 2,582,000
- 11 Aug 2026: 2,455,000 [V, Ministry]
- 18 Sep 2026: 2,810,000; 22 Sep 2026: 2,834,000; **25 Sep 2026: 2,845,000** [V-s news, V IPT]

→ roughly **+91 % in a year**, with single moves from −4 % to +25 %.

**Corrections to earlier tracks:**
1. `02`'s "US$1.44/L" is GlobalPetrolPrices' own conversion. At BDL 89,500 it is **US$1.58–1.59/L**.
2. `04`'s "2,718,000 LBP per 20 L on 23 Sep" does not match the tables either side of it (2,810,000 on 18 Sep, 2,834,000 on 22 Sep), so treat it as wrong [I]. *[corrected in verification, round 2]* The **figure is real but misdated**. 2,718,000 (+39,000) was the **~15 Sep** table: a 16 Sep article quotes it, and the 18 Sep table is exactly +92,000 above it (2,810,000 − 92,000 = 2,718,000) [V-s]. Fix `04`'s date, not its number.
3. `08`'s verification figure of 142,250 LBP/L on 25 Sep is **confirmed** (2,845,000 ÷ 20) [V].

### 1.2 Grades and units the app needs

| Grade (Ministry column) | Used for | Unit handling |
|---|---|---|
| **بنزين 95 أوكتان** (95 octane) | Default for all petrol and hybrid cars | `price_lbp_per_l = price_lbp_per_20l / 20`, as an exact integer (2,845,000 / 20 = 142,250) |
| **بنزين 98 أوكتان** (98 octane) | Cars whose data record says premium is required or recommended (EPA `fuelType1 = Premium Gasoline`) | 98 costs only about **+0.6 %** more (2,863,000 vs 2,845,000). Offer "95 by default" plus a per-vehicle 98 toggle, since most Lebanese drivers buy 95 [I] |
| **ديزل أويل للمركبات الآلية** (diesel oil for motor vehicles) | Rare, because private diesel cars are banned (§2.6) | Kept in the schema for exempt vehicles |
| Gas cylinder (10 kg, LPG) | Not a car fuel here | Not used for pricing |
| Kerosene / mazout | Heating | Not used |

### 1.3 Data-quality problems found in the official table (why sanity checks are mandatory)

Seen in the Ministry's own HTML on 26 Sep 2026 [V]:

| Row | Problem | The check that catches it |
|---|---|---|
| Mon 15 Dec 2025, decision 375 | 95 = **143,300**, 98 = 147,300 (a digit missing; diesel 1,324,000 is correct) | Magnitude band (a 7-digit LBP per 20 L) plus ±5 % against the last value |
| Fri 7 Nov 2025 | Diesel = **136,800** (same missing digit) | Same |
| Fri 2 Jan 2026 | **98 (1,320,000) < 95 (1,359,000)**, inverted | `ron98 ≥ ron95` |
| Several rows | Empty decision number | Warn, don't block |
| Whole feed | 6-week lag, multi-month gaps | Staleness alarm; never rely on one source |

### 1.4 Can we fetch it automatically, and may we?

- **Technical:**
  - **IPT:** a static page with a stable heading and date span. One GET per hour, a parser keyed on the "UNL 95 / UNL 98 / Diesel" labels, and a fixture test [V].
  - **Ministry:** the AJAX JSON behind the price page, parsed from its HTML table. Arabic dates look like « الجمعة, 25 أيلول 2026 », so the parser needs the Levantine month names (كانون الثاني, شباط, آذار, نيسان, أيار, حزيران, تموز, آب, أيلول, تشرين الأول/الثاني, كانون الأول) [V].
  - **DGO:** dead since 10 May 2024, and it blocks some client user-agents (`python-requests` gets 406; curl and Wget do not) [V] *[corrected in verification]*.
- **robots.txt:** IPT disallows only admin paths; the Ministry disallows `/liquid/*`; NNA disallows `/api/` [V].
- **Terms of use:** none of the three publishes reuse terms beyond "all rights reserved" [V]. Prices are public, government-set facts. Reading them once an hour with attribution is low-risk, but **not a licence** [I].
- **Before go-live** (USJ/STI):
  - ask the Ministry/DGO for an official feed or e-mail list;
  - ask IPT for a written OK (or use its subscription e-mail as an admin input; *[corrected in verification]* it only arrives on Wednesdays, so it can back up the pipeline but not replace it);
  - keep the manual path.

  → Question **Q-PD1** (§6).
- **Load:** fetch every hour from 07:00 to 22:00 Beirut time. That is about 16 requests a day per source, trivial [I].
- **Identify the bot** in the User-Agent with a contact e-mail. Don't impersonate a browser in production. DGO's 406 is a reason to skip DGO, not to spoof [I].

### 1.5 Exchange rate and USD display

- **Source:** BDL's daily file `https://www.bdl.gov.lb/CB%20Com/Statistics%20And%20Research/Daily/BDL_DailyExchangeRates.xls`. It has one sheet per year (2024, 2025, 2026) with rows `Period | Currency | Bid | Ask | Mid`. **USD Mid = 89,500 on all 170 USD rows of 2026 (2 Jan → 25 Sep)**. The file's HTTP `Last-Modified` is 25 Sep 2026 09:57:55 GMT (12:57 Beirut time) [V; timestamp corrected in verification].
  - BDL's HTML pages sit behind a Cloudflare challenge; the XLS does not [V].
  - Free feeds agree: open.er-api.com gives 89,500 on 26 Sep 2026 [V].
- **Rule:**
  - `fx_rates` is **admin-set**, with the date and source;
  - a monthly job imports the BDL file and raises a **pending** row only if Mid ≠ current value. *[corrected in verification]* BDL's own file shows the rate flat at **89,500 since 28 Mar 2024**; it read 15,000 up to 27 Mar 2024, not "flat since Dec 2023" [V, 2024 sheet of the XLS];
  - never convert with a rate taken from a price aggregator.
- **Display:**
  - compute in **LBP** (integers), convert once, **charge in USD** (the wallet currency) rounded **down** to $0.05;
  - show « ≈ 1,25 $ (113 000 LBP) · carburant 95 au 25/09/2026, 142 250 LBP/L · taux BDL 89 500 ».

  This follows 08 §5.1, updated for the wallet.

### 1.6 Recommended pipeline

```
 pg_cron (hourly 07-22h Beirut) ─► Edge Fn fuel-price-fetch
   ├─ adapter ipt        GET iptgroup …/fuel-prices   → {date, ron95, ron98, diesel, lpg}
   ├─ adapter ministry   POST /ajax/pricesCtrl.php    → newest row {date, decision_no, ron95, ron98, diesel}
   └─ (manual)           console form / IPT e-mail    → same shape, source='admin'
        │ normalise: integers, LBP per 20 L, effective_date (Asia/Beirut), raw snapshot hash
        ▼
   sanity checks ──fail hard──► REJECTED (kept, visible in console)
        │ pass
        ├─ |Δ| ≤ 5 % vs last APPROVED for every grade  AND  (2 sources agree to ±0.5 %  OR  source = admin)
        │        └──► AUTO-APPROVED (auto_applied = true)
        └─ otherwise ──► PENDING  → push + e-mail to the fuel admin (FR/AR) → APPROVED | REJECTED (reason required)
        ▼
   fuel_prices (append-only) ── audit_log (actor, before/after, reason) ── staleness monitor (> 7 d → banner + e-mail)
```

**Hard checks** (reject):
- every grade is an integer between **500,000 and 10,000,000 LBP per 20 L** (25,000–500,000 per litre);
- the date is not in the future and is newer than the last approved one;
- `ron98 ≥ ron95`;
- `diesel` is within ±50 % of `ron95`;
- the payload hash differs from the last one.

**Soft checks** (send to pending):
- |Δ| > 5 % for any grade;
- `diesel` more than ±25 % away from `ron95`. On 17 Feb 2026 it was already −23 % [V-s, MTV], so this must not be a hard reject;
- only one source. *[corrected in verification]* While the Ministry lags, this check fires on almost every table (see TL;DR 4);
- the date is earlier than the last approved one (a backfill);
- no decision number.

**Which price applies:**
- a price row is effective from `effective_date 00:00 Asia/Beirut`;
- each **booking stores `fuel_price_id` and `fx_rate_id` at the moment the driver accepts**. The hold, the release and the receipt ("Justificatif", 08 §2.4) then use the same numbers. A price change mid-week never re-prices accepted seats;
- trips published but not yet accepted show the **current** price.

**Tables** (sketch; amounts are bigint, never floats):

```sql
create table fuel_prices (
  id bigserial primary key,
  grade text not null check (grade in ('ron95','ron98','diesel')),
  price_lbp_per_20l bigint not null check (price_lbp_per_20l between 500000 and 10000000),
  effective_date date not null,
  decision_no text,                       -- Ministry decision (e.g. '195'), for receipts
  source text not null check (source in ('ipt','ministry','news','admin')),
  source_url text not null,
  raw_sha256 text not null,
  status text not null check (status in ('pending','approved','rejected','superseded')),
  auto_applied boolean not null default false,
  confirmed_by_source text,               -- the second source that agreed
  decided_by uuid, decided_at timestamptz, reason text,
  fetched_at timestamptz not null default now(),
  unique (grade, effective_date, source)
);                                        -- UPDATE/DELETE revoked; status changes = new rows or an audited RPC
create table fx_rates (id bigserial primary key, pair text not null default 'USD/LBP',
  rate_lbp numeric(12,2) not null check (rate_lbp between 1000 and 1000000),
  effective_date date not null, source_url text not null, status text not null, decided_by uuid, reason text);
```

**Console "Carburant & taux" page:**
- the pending queue (source, diff against the last value, both sources side by side);
- approve or reject with a mandatory reason;
- a manual entry form;
- a history chart;
- the staleness banner;
- a "freeze pricing" switch (keep the last approved price during a crisis).

---

## 2. Vehicle consumption data

### 2.1 Open datasets

| Dataset | Licence | Size / coverage | Useful fields | Verdict |
|---|---|---|---|---|
| **US EPA / DOE `fueleconomy.gov`**, `vehicles.csv(.zip)` | **Public domain**: EPA data are "by default in the public domain", 17 U.S.C. §105; data.gov lists the EPA Data License [V] | **50,409 rows, MY 1984–2027, 84 columns; 21.8 MB CSV / 2.2 MB zip; updated Fri 18 Sep 2026** [V]. US-market vehicles only. Also a free REST service (`/ws/rest/vehicle/menu/year|make|model|options`, `/vehicle/{id}`, JSON/XML) [V] | `id, year, make, model, baseModel, displ, cylinders, trany, drive, VClass, fuelType1 (Regular/Premium), atvType (Hybrid/EV/Plug-in Hybrid/Diesel/FFV…), city08, highway08, comb08 (MPG), co2TailpipeGpm (g/mile), combE (kWh/100 mi)` [V] | **Backbone** (US-origin used imports, most sedans and SUVs) |
| **ADEME Car Labelling** (France), data.gouv.fr | **Licence Ouverte / Open Licence 2.0** [V] | **3,604 versions** on sale in France, CSV 1.1 MB, updated 14–21 Sep 2026 [V]. **A current snapshot only** (no history) | `Marque, Libellé modèle, Description Commerciale, Energie, Cylindrée, Type de boite`, WLTP consumption **per phase** (basse / moyenne / haute / très haute / mixte, min–max) and the matching CO₂ [V] | **Gap filler** for EU/Asian-market small cars (Picanto, i10, Rio, Yaris, Clio, Sandero) |
| **UK VCA** car fuel data, `carfueldata.vehicle-certification-agency.gov.uk` | "© Crown copyright"; the licence is not stated on the download page [V] (likely OGL [I]) | Downloads "for new and used cars" [V]; file list and fields not read [U] | Manufacturer, model, description, L/100 km and mpg, CO₂ g/km [V-s] | **Tier 2** gap filler (older UK/EU models, NEDC-era) once the licence is confirmed |
| **EEA** "Monitoring of CO₂ emissions from passenger cars – Reg. (EU) 2019/631" | *[corrected in verification, round 2]* **CC BY 4.0**, copyright holder DG CLIMA, per the dataset's own use-limitation metadata [V]. Latest: "2025 – Provisional version", published 25 Jun 2026 [V] | Every new EU registration 2010–2025: **> 37 M rows, > 8 GB** [V-s] | `Mk, Cn, Ft, ec (cm³), ep (kW), Ewltp (g/km)`, mass [V-s] | Tier 2 only: huge, and the per-car rows need aggregation. Useful for Chinese brands newly sold in the EU |
| **NHTSA vPIC** VIN decoder | Free, no key, JSON/XML/CSV, rate-controlled [V] | US-market VINs | Make, model, year, engine | **Optional Tier 2**: a VIN on the carte grise auto-selects the EPA variant (anti-gaming). Decode, then discard the VIN (privacy) [I] |
| Lebanese official data (Traffic/Vehicle Management Authority registry, customs) | — | No open per-model dataset found [U] | — | Ask USJ/STI (Q-PD4) |

### 2.2 What Lebanon drives, and how well each source covers it

- **New-car sales 2025: 20,710 units (−15.3 %)** [V-s, bestsellingcarsblog].
  - Brands: Toyota 37.8 %, then Nissan, Mitsubishi, Kia, Lexus, Jetour.
  - Top models: Hilux (10.4 %), Land Cruiser, Prado, L200 petrol, Sunny, Patrol, Jetour T2, Picanto, Raize.
  - *[corrected in verification, round 2]* **The total and its trend are contested.** The blog cites no source. BLOMINVEST Bank's reading of the importers' registration data gives **13,379 new passenger cars in 2025, +62.6 % year on year**, and 9,885 for Jan–Aug 2026 (+23.3 %) [V-s]. So cite no market total in the pitch. Use the model list only as a **coverage checklist** [V-s].
  - **Chinese brands were 25 % of December 2025 registrations** (Japanese 43 %, European 15 %, Korean 14 %, American 4 %) [V-s, BLOMINVEST]. EPA has **no** Jetour, Chery, Changan or Geely row, and ADEME's 37 makes include only **M.G.** (6 rows) from China [V, computed from both files]. So the **category fallback will be busier than §2.2 assumes**. EEA (Tier 2) or hand-made aliases from maker data become worth doing earlier [I].
- **Most cars on the road are used imports.**
  - The Ministry of Finance found "Lebanon has always imported more used cars than brand new ones": **59 % used vs 41 % new** on average over 1997–2010. By make country, **Germany, Japan and the US together were more than three-quarters of imports**, and Korea was 4–8 % [V, MoF report].
  - The US Country Commercial Guide (page dated 23 Feb 2026, not 2024 *[corrected in verification]*) says Lebanese buyers "continue to favor more affordable used cars" and that American brands dominate large SUVs and trucks [V].
- **The fleet is old and thirsty** [V, IPTEC/MoE 2016 via 04]:
  - 71 % of cars are over 10 years old;
  - 60 % have engines above 2.0 L (that figure describes the **2007** fleet: MoE/URC/GEF 2012, as cited in IPTEC 2016 [V] *[corrected in verification]*);
  - average light-vehicle age was 19 years in 2015 [V-s].

  → **The picker must reach back to about MY 2000.**
- **Private diesel cars are banned.** Law 341/2001 (amended by Laws 380/2001 and 453/2002) banned diesel in private passenger cars and minivans from 1 Jul 2002 [V-s, several summaries; primary text not read]. *[corrected in verification]* IPTEC/MoE (2016) states the ban more broadly: diesel is banned for **every vehicle under 3,500 kg** gross weight (Law 341 plus Decree 341/2002). That covers light pick-ups too, which is why the Hilux and L200 sold here are petrol [V-s]. *[corrected in verification, round 2]* **The start date is uncertain.** IPTEC's policy table ties the use ban to Decree 8442/2002: private and public diesel cars from **15 Jun 2002**, diesel autobuses from 15 Jul 2002, 16–24-seat buses from 31 Oct 2002. Other summaries say 1 Jul 2002. The primary texts are still unread, so the app should not quote a date [V-s, conflicting].

**Coverage check against the EPA file** (count of EPA rows; median real-world combined L/100 km for petrol MY 2012+) [V, computed from `vehicles.csv`]:

| In EPA (use directly) | Not in EPA → how to fill |
|---|---|
| Kia Rio 7.6 · Forte 8.4 · Optima/K5 8.7/8.3 · Soul 8.7 · Sportage 10.2 · Sorento 10.2 | **Kia Picanto / Morning → ADEME** (1.2 AT: WLTP 5.38–5.73 L/100 km) |
| Hyundai Accent 7.6 · Elantra 8.1 · Sonata 8.4 · Tucson 9.4 · Santa Fe 10.7 · Kona 8.4 | **Hyundai i10 → ADEME** (1.0 AT: WLTP 5.24–5.94) · **Creta → category** |
| Toyota Yaris 7.1 · Corolla 7.1 · Camry 8.4 · RAV4 8.4 · Highlander 10.2 · 4Runner 13.1 · **Land Cruiser 15.7** (5.7 V8; 2024+ 2.4 hybrid 10.2). *[corrected in verification]* **Naming trap:** the US 2024+ "Land Cruiser" is the J250, sold elsewhere as the Prado / Land Cruiser 250. A Lebanese **LC300 (2022+)** must be aliased to the **Lexus LX 600** (EPA 19 mpg = 12.4 L/100 km), not to the 10.2 hybrid [V EPA values; I mapping] | **Hilux 2.7 petrol → alias Tacoma 2.7** (11.2–12.4; same 2TR engine [I]) · **Prado 4.0 → alias 4Runner 4.0** (12.4–13.8; same 1GR engine [I]) · **Raize, Fortuner → category**. *[corrected in verification, round 2]* The Prado alias holds only for the **J150 (≤ MY 2023)**. The 4Runner 4.0 ends at MY 2024 in EPA. A **Prado J250 (2024+) with the 2.4 turbo petrol** is closest to the EPA **4Runner 2025+ 2.4 turbo non-hybrid** (21–22 mpg = 10.7–11.2 L/100 km) [V EPA values; I mapping] |
| Nissan Versa 7.8 · Sentra 7.4 · Altima 7.8 · Rogue 8.1 · Armada 15.7 · Kicks 7.1 | **Sunny → alias Versa** · **Patrol (Y62 5.6) → alias Armada** · **X-Trail → alias Rogue** [I]. *[corrected in verification, round 2]* **Year-bound the Patrol alias.** EPA's Armada is the 5.6 V8 only for **MY 2017–2024** (15–16 mpg = 14.7–15.7 L/100 km). From **MY 2025** it is the new Y63 with a 3.5 twin-turbo V6 (16–18 mpg = 13.1–14.7) [V, `vehicles.csv`]. The Y63 Patrol sold in the Middle East since 2025 uses that engine or a 3.8 V6 [V-s]. So Patrol 2025+ → Armada 2025+. A Y62 Patrol with the 4.0 V6 has no US twin → category [I] |
| Mercedes C 9.4 · E 10.7 · GLC 9.8 · BMW 3 Series 9.4 · 5 Series 10.2 · X5 13.5 | Lebanon-spec European versions → EPA twin by engine, or EEA (Tier 2) |
| Chevrolet Spark 7.1 · Cruze 7.7 · Malibu 9.0 · Tahoe 13.8 · Captiva 12.4 · Jeep Grand Cherokee 11.2 · Wrangler 12.4 · Honda Civic 7.1 · Accord 8.7 · CR-V 8.1 · Mazda 3 7.8 · CX-5 9.0 · Mitsubishi Lancer 9.4 · Outlander 9.0 · Lexus GX 13.8 · LX 15.7 · RX 10.7 | **Mitsubishi L200, Pajero (post-2006), Suzuki Jimny, Renault Clio, Peugeot 208, MG ZS, Chery Tiggo, Jetour** → ADEME where present (Clio, Sandero), otherwise **category** |

→ EPA alone covers roughly the US-origin half of the used fleet [I]. **EPA + ADEME + about 40 aliases + categories covers every car.** Log every category fallback so the alias table grows from real sign-ups [I].

### 2.3 From lab figures to Beirut roads

| Source figure | Factor → "real-world combined" | Evidence |
|---|---|---|
| **EPA label** (`comb08`, MY 2008+) | **× 1.00** | "Beginning with 2008 models, three additional tests are used to adjust the city and highway estimates to account for higher speeds, air conditioning use, and colder temperatures" [V]. Combined = 55 % city + 45 % highway [V] |
| EPA pre-2008 rows | × 1.00. The file's `city08/comb08` are **re-rated** to the 2008 method: "the MPG estimates for all 1984–2007 model year vehicles and some 2011–2016 model year vehicles have been revised" [V, fueleconomy.gov web-services field notes; *[corrected in verification]*, was U] | — |
| **WLTP** (ADEME, VCA, EEA) | **× 1.20** | EU on-board meter data, 2021 cars: petrol real-world 7.89 vs WLTP 6.38 L/100 km, a gap of **+23.7 % (average) / +20.4 % (km-weighted)**. Diesel +18.1 % / +16.7 % [V, EC COM(2024) 122, Table 3] |
| **NEDC** (older EU/UK data) | **× 1.40** | "By 2017, the gap … under the NEDC … had grown to around 40 %" [V, same report]; ICCT: 39 % in 2017 [V-s] |
| **Lebanon urban-peak factor** `k_route` | **× 1.14** when the trip departs in an admin-set peak window (default Mon–Fri 06:30–09:30 and 15:30–19:00) **and** the route is inside Greater Beirut and Metn/Kesrouan; otherwise × 1.00 | 1.14 is the **median EPA city ÷ combined consumption ratio** (p25 1.11, p75 1.17, n = 15,394 petrol variants, MY 2012+) [V, computed]. So a peak Beirut commute is priced as EPA "city" driving (23 stops, 18 % idling, 34 km/h average [V, EPA test schedules]). That is conservative: EPA says aggressive stop-and-go driving costs **10–40 %** [V], and air conditioning **"more than 25 %, particularly on short trips"** in very hot weather [V] |

- **Not modelled:** climbs. Beirut→Zahlé rises to about 1,500 m at Dahr el Baidar, which costs more going up than coming down. OSRM gives no elevation [V, 04], so this is a Tier-2 idea (elevation gain from a DEM) [U].
- All four factors live in `pricing_settings` (versioned and audited). The receipt shows them: « 6,88 L/100 km (ADEME WLTP 5,73 × 1,20) × 1,14 (heure de pointe) ».

### 2.4 Vehicle picker UX (driver, once per car)

1. **Marque** with type-ahead (87 makes in the EPA table; aliases in FR/EN/AR, e.g. « كيا », « Mercedes » → Mercedes-Benz).
2. **Modèle**: 1,023 EPA make/model pairs [V, computed] plus ADEME plus the alias rows ("Sunny", "Patrol", "Morning"…).

   *[corrected in verification]* Both counts assume **MY ≥ 2000** (87 makes with diesel included; 1,023 make/baseModel pairs without diesel). The lean seed (MY ≥ 2005, no diesel, 14,341 variants) gives **80 makes and ~907 base models** [V, recomputed].
3. **Année**: model year from 2000 up.
4. **Moteur / boîte**: engine litres, cylinders, automatic/manual, hybrid/EV badge. Show at most about 6 options and **pre-select the thirstiest one only if the driver skips** (see anti-gaming).
5. **Confirmation card:** « Kia Picanto 1.2 BVA (2021): 6,9 L/100 km réels estimés · source ADEME (WLTP ×1,20) · 162 g CO₂/km ». Then a photo of the car with the plate visible (moderation; 07/05 already plan vehicle info).
6. **"Je ne trouve pas mon modèle"** → pick one of the 7 categories (§2.5), with example models, and the value goes to the review queue.

- **Technical:**
  - a `search_vehicle_variants(q, year)` RPC with `pg_trgm`. The phone never downloads the table; an 11 kB (5 kB gzip) make→model JSON can be cached for offline type-ahead [V, computed];
  - Arabic search goes through the alias column, and the RTL layout follows the app standard.

### 2.5 Fallback categories (real-world combined L/100 km)

These are medians of the Lebanon-relevant models listed, on EPA MY 2012+ petrol, cross-checked with ADEME [V, computed]. They are deliberately **not** the EPA class medians: those are inflated by US performance trims (compact cars 9.0, midsize and large 10.2).

| Category (FR label) | Default L/100 km | Built from | CO₂ g/km (× 23.48) |
|---|---|---|---|
| Petite citadine (Picanto, i10, Spark, Morning) | **7.0** | Picanto 1.2 AT 6.9 (ADEME ×1.2) · i10 1.0 AT 7.1 (ADEME ×1.2) · Spark 7.1 (EPA) | 164 |
| Citadine / compacte (Yaris, Rio, Accent, Sunny, Corolla, Elantra, Cerato, Civic) | **7.7** | EPA medians 7.1–8.4 | 181 |
| Berline familiale (Camry, Sonata, K5, Altima, Accord, C-Class, 3 Series) | **8.7** | EPA 7.8–10.7 | 204 |
| SUV compact (Tucson, Sportage, RAV4, X-Trail, CR-V, CX-5, Outlander) | **9.0** | EPA 8.1–10.2 | 211 |
| Pick-up (Hilux, L200, Tacoma, Ranger) | **11.8** | EPA 10.7–12.4 | 277 |
| Grand SUV / 4×4 (Land Cruiser, Patrol, Prado, Tahoe, Grand Cherokee, X5) | **13.1** | EPA 10.2–15.7 | 308 |
| Hybride (Prius, Corolla/Camry/RAV4 Hybrid, Niro, Ioniq) | **5.0** | EPA hybrid medians 4.2–5.9 | 117 |
| Électrique | **22.5 kWh/100 km** | EPA EV median (MY 2015+, 36.2 kWh/100 mi, n = 1,546) | see §2.6 |

For comparison: ADEME's Impact CO₂ classes (petite 117, moyenne 138, berline 150, SUV 207 g/km) are **French-fleet** values that include upstream fuel [V, 04]. They are too low for Lebanese used cars. The old 8 L/100 km default in 04/08 sits between "compacte" and "berline".

### 2.6 Special powertrains

| Case | Decision (proposed) |
|---|---|
| **Full hybrid** (HEV) | A normal petrol car with the EPA or WLTP figure; nothing special (it just gets a lower ceiling) |
| **Plug-in hybrid** | Use the **charge-sustaining petrol figure** (EPA `comb08`, gasoline mode) as the ceiling [I]. The WLTP PHEV figure is useless: real-world is **+250 %** above WLTP [V, EC Table 3] |
| **EV** | Its own formula: `kWh/100 km (EPA combE or WLTP) × electricity price`.<br>Lebanese electricity is two-tier:<br>• EDL at **10 ¢/kWh for the first 100 kWh, 27 ¢ above**, but only a few hours a day [V-s, L'Orient Today]. *[upgraded in verification, round 2]* The rates are [V] on EDL's own notice (in force from the Nov 2022 meter reading, billed from Feb 2023), and still unrevised as of 22 Apr 2026 [V-s, Arab Reform Initiative];<br>• the Ministry's **generator tariff, 41,973 LBP/kWh ≈ US$0.47 (June 2026)**, 46,170 above 700 m altitude [V Ministry table / V-s news].<br>*[corrected in verification]* That figure is out of date. The **August 2026** tariff, published 31 Aug, is **48,241 LBP/kWh ≈ US$0.54** for cities or below 700 m, and 53,065 for villages or above 700 m [V-s, news]. The Ministry's own table stops at June.<br>At 22.5 kWh/100 km, an EV costs **US$12.13/100 km on generator power** (Aug tariff; it was US$10.55 at June's), which is **~11 % more than a Picanto** (US$10.93), not "about the same". At EDL's 27 ¢ it costs **US$6.08**.<br>**Proposal:** support EVs with an admin-set "electricity price" defaulting to the **generator tariff** (the marginal kWh for most households) [I]. CO₂ shows "n/a" (grid factor [U]). If USJ wants simplicity, EVs are free-only in the MVP |
| **Diesel** | Private diesel cars are banned (Law 341/2001) [V-s]. Keep `grade='diesel'` for the rare exempt vehicle; admin review required |
| **LPG / CNG** | Not supported. There is no retail autogas price in the Ministry table (only the 10 kg cylinder), and whether LPG conversions are legal is [U] |
| **Motorcycles** | Out of scope (seats = 1, and helmet/insurance questions) |

### 2.7 Anti-gaming

1. **No free-text consumption, ever.** The value comes only from a dataset row, an alias or a category. The driver may declare a **lower** value, never a higher one (08 §4.4).
2. **Plausibility rules** on vehicle creation (these send the car to the review queue, they don't block):
   - the category is "Grand SUV / 4×4" or "Pick-up", or L/100 > 12;
   - the chosen category disagrees with the make/model typed (e.g. "Kia Picanto" + "Grand SUV");
   - the engine chosen is the thirstiest variant of its model **and** the photo is missing;
   - a change of vehicle less than 30 days after the last one;
   - the same plate photo on two accounts (perceptual hash).
3. **Admin review queue** in the console: photo, chosen variant, source row, approve / downgrade to a smaller category / reject (audited). Until approval, the ceiling uses **the lower of the variant value and the "citadine/compacte" default (7.7)**. A dispute costs the driver at most the difference [I].
4. **Server-side only:** the ceiling is computed in a SECURITY DEFINER function from `vehicle_variants` + `fuel_prices` + the OSRM km. The client never sends a price (08 §4.4 threat "driver inflates the price").
5. **Statistics:** a monthly report of drivers whose average L/100 is above the p95 of their category, and of heavy-car drivers who earn more than a threshold (e.g. $60/month, 08's cap).
6. **Optional (Tier 2):** VIN → vPIC decode → locks make, model, year and engine for US-origin cars [V]. Discard the VIN after decoding [I].

---

## 3. Formula and worked examples

### 3.1 Definitions (one reading of APP-CONCEPT, reconciled with 08)

APP-CONCEPT: *seat ceiling = passenger's km × car L/100 km ÷ 100 × fuel price ÷ people in the car.* 08 §5.1 defines **occupants = the driver + booked passengers**, a **dynamic** share (later bookings lower earlier shares; final ≤ held).

- **Legs.** The driver's route is cut at every pickup and drop-off into legs *j* of length `d_j` (OSRM km), with `n_j` people aboard (the driver + accepted passengers aboard on that leg; confirmed no-shows still count, since they pay 100 %).
- **Effective consumption.** `L_eff = l100_real(vehicle) × k_route` (§2.3).
- **Leg cost.** `c_j = d_j × L_eff / 100 × P_LBP_per_L(grade, price snapshot)`.
- **Passenger ceiling.** `share_p = Σ_{j ∈ legs of p} c_j / n_j`. Most commutes end at the campus, so this equals `on-board km × L_eff/100 × P ÷ n` whenever the car composition doesn't change. The leg split just makes a 5-km passenger stop subsidising a 40-km one.
- **Occupants = driver + booked passengers, not seats offered.** "Seats offered" (08's S9 alternative) under-pays the driver when the car isn't full, and doesn't match "people in the car".
- **Detours are not billed to passengers** (the driver chose to pick them up; it also keeps the ceiling simple to explain). Option: bill `detour_km` to the passenger who caused it (decision S-11c).
- **Driver-set price:** `charged_p = min(driver_price_p, share_p)`; free is always possible (APP-CONCEPT).

**Wallet timing** (APP-CONCEPT §2 rows 3–4, 08 §5.1):
- **Hold at acceptance:** `share_p` computed with the occupants known at that moment.
- **Each later acceptance lowers every earlier hold** at once. A wallet hold can be reduced to the cent, unlike a card hold, so 08's partial-release caveats about issuers no longer apply [I].
- **Cancellations never raise the others' share above their hold:** `final_p = min(hold_p, share_p(final roster))`.
- **Release on arrival** (the driver taps "Arrivé", or live location detects arrival, 09) after the contest window.
- **Late cancel:** 50 % of the canceller's current share. **No-show:** 100 %.

### 3.2 Rounding, currency, grade

- **Integer maths in LBP:** store `l100_real` as ×1000 integers, km as metres, and the price per 20 L as an integer. Compute `cost_lbp` as numeric, then `floor`.
- **Per-seat LBP:** `floor(cost_lbp / n)`. Display it rounded **down** to 1,000 LBP.
- **USD** (the charge): `floor(share_lbp / fx / 0.05) × 0.05`, stored as integer cents. Always rounded **down**, so the charge never exceeds the ceiling (08 §5.1).
- **Grade:** 95 by default; 98 if the vehicle record says premium and the driver kept the 98 toggle.
- **Price display at search time:** « ≤ 1,25 $ · baisse si d'autres passagers réservent ». This is the share if *you* join, with today's roster.

### 3.3 The $1.00 minimum: a trap and a fix

APP-CONCEPT: *"Minimum $1.00 for a paid seat; below that the seat is free."* Read per seat, this rule **punishes drivers for filling the car**. Example: a Picanto on Kaslik→CST at peak (whole-car cost US$2.53):

| Passengers booked | Per-seat share | **Literal rule R1** (per seat: < $1 → free) | **Recommended R2** (trip test on the one-passenger share) |
|---|---|---|---|
| 1 | $1.25 | $1.25 → driver gets **$1.25** | $1.25 → **$1.25** |
| 2 | $0.80 | **free** → driver gets **$0** (passenger 1's hold is released) | $0.80 each → **$1.60** |
| 3 | $0.60 | free → **$0** | $0.60 each → **$1.80** |
| 4 | $0.50 | free → **$0** | $0.50 each → **$2.00** |

- **R2 (recommended):** at publication, test the trip on `cost ÷ 2` (the driver plus one passenger). Below $1.00, the trip is "Gratuit" for everyone. Otherwise it is paid, and every seat pays the dynamic share, rounded down to $0.05, even when that falls below $1. The driver's total then never falls as the car fills. *[corrected in verification, round 2]* **Almost never.** Rounding each seat down to $0.05 can take up to $0.05 off the total when one more passenger joins. Example: a whole-car cost of $2.20–2.24 gives 3 × $0.55 = $1.65, but 4 × $0.40 = $1.60. Across costs of $2–50, this happens 5 times with up to 4 passengers and 150 times with up to 6 (7-seaters, costs up to $8.74). **Rounding each seat down to the cent** (still stored as integer cents) removes every case [V, computed by brute force]. The wallet has no card-fee reason to keep $0.05 steps, so charge to the cent and *display* to $0.05 if wanted.
- **Why R2 is safe to change:** the minimum was introduced in 08 because of **card** fees. The wallet decision removed per-payment fees (APP-CONCEPT: "a $1 seat paid from a balance costs no card fee each time").
- **R3 (alternative):** a seat floor of $1 as long as `Σ payments ≤ whole-car cost`. It is fair but hard to explain.
- → **Decision S-11a** for the student.

### 3.4 Worked examples (fuel 95 at 142,250 LBP/L on 25 Sep 2026; BDL 89,500)

**Inputs:**
- **Distances:** OSRM demo routes, measured today. Kaslik exit → CST gate 20.3 km (20 min free-flow); USJ Huvelin → Zahlé centre 52.7 km (40 min); USJ Huvelin → Tripoli centre 81.2 km (64 min). The OSRM figures are [V, measured]; the end points I picked are [I].
- **Cars:**
  - **Kia Picanto 1.2 AT**: ADEME WLTP mixte max 5.733 × 1.20 = **6.88 L/100 km**, US$0.109 per vehicle-km;
  - **Toyota Land Cruiser 5.7 V8** (2016–2019): EPA combined 15 mpg = **15.68 L/100 km**, US$0.249/km. *[corrected in verification]* The claim was "2016–2021", but MY 2020–2021 are rated **14 mpg = 16.80 L/100 km**. A variant row that groups 2016–2021 under "max" would therefore price about 7 % higher than shown here [V, `vehicles.csv`].
- **Route factors:** Kaslik→CST is a peak commute (× 1.14); the intercity trips use × 1.00.
- **Seat columns:** occupants = the driver + passengers. "Free" follows the literal R1; under R2 the Kaslik→CST Picanto seats would cost $0.80 / $0.60 / $0.50.

| Trip | Car | Litres | Whole-car cost | Driver + 1 | + 2 | + 3 | + 4 | CO₂ (whole car) |
|---|---|---|---|---|---|---|---|---|
| Kaslik → CST (20.3 km, peak) | Picanto | 1.59 | 226,473 LBP = **$2.53** | $1.25 | free (0.80) | free (0.60) | free (0.50) | 3.7 kg |
| | Land Cruiser | 3.63 | 516,211 LBP = **$5.77** | $2.85 | $1.90 | **$1.40** | $1.15 | 8.5 kg |
| Beirut → Zahlé (52.7 km) | Picanto | 3.63 | 515,734 LBP = **$5.76** | $2.85 | $1.90 | **$1.40** | $1.15 | 8.5 kg |
| | Land Cruiser | 8.26 | 1,175,538 LBP = **$13.13** | $6.55 | $4.35 | **$3.25** | $2.60 | 19.4 kg |
| Beirut → Tripoli (81.2 km) | Picanto | 5.59 | 794,642 LBP = **$8.88** | $4.40 | $2.95 | **$2.20** | $1.75 | 13.1 kg |
| | Land Cruiser | 12.73 | 1,811,265 LBP = **$20.24** | $10.10 | $6.70 | **$5.05** | $4.00 | 29.9 kg |

**Comparison with 08** (flat 8 L/100 km, 4 in car). At today's price and these distances, the old rule gives Kaslik→CST $0.70 (with the peak factor), Zahlé $1.65 and Tripoli $2.55.
- The per-car data **cuts a Picanto seat by about 14 %** and **raises a Land Cruiser seat by about 100 %**.
- A Land Cruiser seat still costs about 2.3× a Picanto seat on the same trip.

That is the student's intent ("a small car uses less than a big one"), and it is the headline for the pitch: *« Votre Picanto : 1,40 $ jusqu'à Zahlé. »*

---

## 4. CO₂ per car

- **One source of truth.** CO₂ comes from the same litres as the price:
  - petrol: `kg = litres × 2.348` (EPA 8,887 g CO₂/gal) [V];
  - diesel: `× 2.689` (10,180 g/gal) [V].
  - The EPA file agrees: the median `co2TailpipeGpm × comb08` is 8,880 g/gal [V, computed], so per-car g/km = `L/100 × 23.48`. The Picanto gives 162 g/km real-world, against ADEME's lab figure of 130 × 1.2 = 156. The Land Cruiser gives 368 g/km, against EPA's own 370 [V, computed].
- **Tank-to-wheel (TTW), CO₂ only**, as in 04. Offer an optional well-to-wheel (WTW) view at × 1.15 (04 §4.1).
- **Per-trip display:** « Ce trajet : 3,7 kg CO₂ pour la voiture, 1,9 kg chacun à deux ».
- **Avoided CO₂** (refining 04 §4.2):

  `CO₂_avoided = Σ_p s_p × direct_km_p × EF_cf(p) × k_route − detour_km × EF_driver × k_route`

  - `EF_cf(p)` is **the passenger's own registered car's g/km** when they have one (a USJ member who also drives). This is the counterfactual car that stays parked, not the driver's.
  - Otherwise it is 04's conservative fleet default of **188 g/km**.
  - `EF_driver` is the driver's car (from its dataset row).
  - Keep `s_p` from 04 (1 = would drive alone, 0.5 = unknown, 0 = bus/taxi/walk).
  - Examples: Kaslik→CST, a passenger who would otherwise drive their own Picanto avoids **3.7 kg**; a Land Cruiser owner avoids **8.5 kg**; the default gives **4.4 kg** (188 g/km × 20.3 km × 1.14). *[corrected in verification]* The earlier 3.8 kg left out the `k_route` factor that the formula and the other two examples apply [I, computed].
- **Money saved** uses the same counterfactual: `direct_km × L_eff(own car)/100 × P − share paid`. Take it from the ledger (08 §7.6).
- **EVs:** CO₂ is "n/a" until USJ's sustainability office or a sourced Lebanese grid/generator factor is chosen [U] (Q-C13 already asks for USJ's method).
- **Stored per trip:** `vehicle_variant_id, l100_real, k_route, fuel_price_id, litres, co2_kg`, frozen at completion, so the dashboard never shifts when the datasets refresh.

---

## 5. Effort and data size

### 5.1 Data size

| Item | Size | Note |
|---|---|---|
| EPA `vehicles.csv` (all) | 50,409 rows × 84 cols · **21.8 MB** (2.2 MB zip) [V] | Last-Modified 18 Sep 2026 |
| EPA trimmed, all rows MY ≥ 2000, 16 columns | 32,341 rows · 4.5 MB · **482 kB gz** [V, computed] | Not needed |
| **EPA variant level** (year, make, base model, displ, cyl, A/M, grade, powertrain → max L/100 comb, max city, kWh, CO₂), MY ≥ 2005, no diesel | **14,341 rows · 678 kB CSV · 90 kB gz** [V, computed] | **What we seed.** "Max" within a variant keeps the ceiling honest, not generous |
| Same from MY 2000 incl. diesel (with EPA id lists) | 17,700 rows · 1.0 MB · 215 kB gz [V, computed] | If STI wants older cars |
| ADEME Car Labelling | 3,604 rows · 1.1 MB (keep about 10 columns → ~250 kB [I]) | Refresh quarterly |
| Alias table + 7 categories | ~50 rows | Hand-curated, with a `source_note` per row |
| Make→model menu JSON for the app | 1,023 models · **11 kB (5 kB gz)** [V, computed]. For the MY ≥ 2000 basis; the MY ≥ 2005 lean seed has ~907 models, about 10 kB / 4 kB gz *[corrected in verification]* | Offline type-ahead |
| Postgres footprint | < 10 MB including a trigram index [I] | Trivial on Supabase Free |

- **Refresh:** a yearly or quarterly script (`tools/build_vehicle_variants.py`) rebuilds the seed from the source files. `dataset_version` is stored on each row. Vehicles already approved keep their variant id (rows are never deleted, only superseded).

### 5.2 Hours (solo with Claude Code) [I]

| Work item | Lean | Full |
|---|---|---|
| `fuel_prices`, `fx_rates`, `pricing_settings` tables + RLS + audit triggers | 1.5 | 2 |
| Fetcher: IPT adapter (lean); plus the Ministry AJAX adapter with Arabic date parsing (full); fixtures | 2 | 4 |
| Sanity rules, auto-apply vs pending, staleness monitor, admin push/e-mail | 1.5 | 2.5 |
| Console "Carburant & taux" (pending queue, manual entry, reasons, history chart, freeze switch) | 2 | 3.5 |
| FX: admin value (lean) · monthly BDL XLS import (full) | 0.5 | 1.5 |
| Vehicle ETL: EPA (lean) + ADEME (full) + ~40 aliases + categories → seed SQL | 3.5 | 6 |
| `search_vehicle_variants` RPC (pg_trgm, FR/EN/AR aliases) | 1 | 2 |
| Mobile picker (make → model → year → engine), category fallback, confirmation card, RTL | 4 | 6 |
| Review queue + plausibility rules (+ perceptual hash in full) | 1.5 | 3 |
| Pricing function v2 (per-car L/100, k_route, legs, rounding, trip-level $1 test, hold re-computation on roster change) + pgTAP | 3.5 | 5 |
| CO₂ per car + counterfactual car + methodology text | 1 | 2 |
| EV formula + electricity tariff setting | — | 2 |
| Tests: parser fixtures using the real typo rows (§1.3), bounds, pricing golden values from §3.4 | 1.5 | 2.5 |
| Docs: data sources, licences, factor table, "Comment c'est calculé" page | 1 | 2 |
| **Total** | **≈ 24 h** | **≈ 44 h** |

- **Overlap:** about 5 h of the lean total is already inside 08's backend estimate (the pricing function and `fuel_prices`) and 04's week-3 CO₂ calculator. So the **net new work is ≈ 19–20 h lean**.
- PLAN.md's slack is already exhausted by payments and live location (APP-CONCEPT §5), so this must be scheduled explicitly.
- **Cut order if time runs short:**
  1. the Ministry adapter (keep IPT + manual);
  2. ADEME (keep aliases + categories);
  3. the EV formula;
  4. the perceptual hash.

---

## 6. Risks and questions

### 6.1 Risks

| # | Risk | L / I | Mitigation |
|---|---|---|---|
| PD1 | IPT changes or blocks its page; the Ministry site stays stale | M / M | Two adapters plus manual entry; staleness alarm; the price freezes at the last approved value, which is never wrong by more than about 2 tables |
| PD2 | A sudden official jump (e.g. +25 % on 17 Feb 2026) auto-applies wrongly, or a typo (143,300) gets through | M / H | ±5 % band plus two-source agreement → pending; hard magnitude checks; receipts store `fuel_price_id` |
| PD3 | Jury or USJ challenges "EPA numbers for Lebanese cars" | M / M | Show the source and factor on every receipt; cite the EC +20 % gap and the EPA 5-cycle method; admin can edit factors |
| PD4 | Drivers game the category or engine choice | M / L | §2.7; the ceiling is at most a few dollars per trip; review queue |
| PD5 | The literal $1 rule discourages filling cars | H / M | Adopt R2 (§3.3) |
| PD6 | Scraping ToS or permission is questioned before go-live | L / M | Ask the Ministry/DGO and IPT (Q-PD1); low rate, attribution, identified bot |
| PD7 | FX re-pegged or multiple rates return | L / H | `fx_rates` pending on any change; show the rate date |

### 6.2 Questions for USJ (append to `../questions-for-el-bitar.md`)

- **Q-PD1:** Can STI obtain an **official feed** of the fuel price table from the Ministry of Energy and Water / DGO (or its mailing list)? If not, may the app read IPT's public page, subject to IPT's written agreement?
- **Q-PD2:** Which **electricity price** should an EV driver's ceiling use: EDL tariff, generator tariff, or no paid EV rides?
- **Q-PD3:** Should paid rides use the **95** price for everyone, or 98 for cars that require it?
- **Q-PD4:** Does USJ (or the Traffic/Vehicle Management Authority) have any **per-model registration data** for staff and students' cars (for calibrating categories)?

### 6.3 Decisions for the student

- **S-11a:** The $1.00 minimum. **R2, a trip-level test** (recommended), or R1, literal per seat?
- **S-11b:** The urban-peak factor of **× 1.14** (recommended, cited), or no route factor?
- **S-11c:** Bill detour km to the passenger who caused it, or never (recommended: never)?
- **S-11d:** How far back should the picker reach: MY 2005 (lean) or MY 2000 (full)?

---

## Sources (all read 2026-09-26)

**Fuel prices and FX**
- Ministry of Energy and Water, fuel price page and AJAX table: https://www.energyandwater.gov.lb/ar/prices?type=1 · https://www.energyandwater.gov.lb/js/pricesCtrl.js · generator tariff: https://www.energyandwater.gov.lb/ar/prices?type=2 · robots: https://www.energyandwater.gov.lb/robots.txt
- Directorate General of Oil (stale): https://www.dgo.gov.lb/prices · https://en.dgo.gov.lb/prices
- IPT Weekly Fuel Prices: https://www.iptgroup.com.lb/ipt/en/our-stations/fuel-prices · subscription: https://www.iptgroup.com.lb/ipt/en/news/subscribe-to-the-weekly-fuel-prices · robots: https://www.iptgroup.com.lb/robots.txt
- News (secondary): Daily Beirut, 25 Sep 2026: https://dailybeirut.com/en/lebanon-news/new-fuel-price-schedule-gasoline-rises-diesel-falls/ · MTV, 17 Feb 2026 cabinet increase: https://www.mtv.com.lb/en/news/1653926 · LBCI infographic (image): https://www.lbcgroup.tv/infographics/lebanon-business/930815/ · NNA: https://www.nna-leb.gov.lb/ · NNA robots: https://www.nna-leb.gov.lb/robots.txt · Janoubia 25 Sep (403 to bots): https://janoubia.com/2026/09/25/
- Generator tariff (secondary, per-kWh meaning): https://www.elnashra.com/news/show/1788166/
- EDL tariffs (secondary): https://today.lorientlejour.com/article/1542596/electricite-du-liban-must-raise-its-rates.html · *(round 2)* EDL's own notice: http://www.edl.gov.lb/news.php?nid=290 · still unrevised in Apr 2026: https://www.arab-reform.net/publication/navigating-the-energy-shock-electricity-and-social-equity-in-lebanon/
- *(round 2)* September 2026 tables (secondary): Tue 1 Sep https://www.albahaasite.com/2026/09/4.html · Tue 8 Sep https://www.albahaasite.com/2026/09/2_01488544213.html · the 2,718,000 table (article of 16 Sep): https://www.arabwindow.net/economy/130373/ · Fri 18 Sep https://www.albahaasite.com/2026/09/3_01741092130.html · Tue 22 Sep https://www.albahaasite.com/2026/09/2_0469677620.html
- *(round 2)* IPT page history (Wayback): https://web.archive.org/web/20260422105322/https://www.iptgroup.com.lb/ipt/en/our-stations/fuel-prices · CDX list: https://web.archive.org/cdx/search/cdx?url=iptgroup.com.lb/ipt/en/our-stations/fuel-prices&from=2025
- GlobalPetrolPrices (not recommended): https://www.globalpetrolprices.com/Lebanon/gasoline_prices/
- BDL daily exchange rates (XLS): https://www.bdl.gov.lb/CB%20Com/Statistics%20And%20Research/Daily/BDL_DailyExchangeRates.xls · cross-check: https://open.er-api.com/v6/latest/USD

**Vehicle data**
- EPA/DOE downloads: https://www.fueleconomy.gov/feg/download.shtml · file: https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip · web services and fields: https://www.fueleconomy.gov/feg/ws/index.shtml · licence: https://catalog.data.gov/dataset/www-fueleconomy-gov → https://edg.epa.gov/EPA_Data_License.htm
- EPA test schedules and the 2008 method: https://www.fueleconomy.gov/feg/fe_test_schedules.shtml · label weighting: https://www.fueleconomy.gov/feg/label/learn-more-gasoline-label.shtml · driving habits: https://www.fueleconomy.gov/feg/driveHabits.jsp · hot weather / AC: https://www.fueleconomy.gov/feg/hotweather.shtml
- ADEME Car Labelling: https://www.data.gouv.fr/datasets/ademe-car-labelling · CSV: https://data.ademe.fr/data-fair/api/v1/datasets/ademe-car-labelling/raw
- UK VCA downloads: https://carfueldata.vehicle-certification-agency.gov.uk/downloads/default.aspx
- EEA CO₂ cars dataset: https://www.eea.europa.eu/en/datahub/datahubitem-view/fa8b1229-3db6-495d-b18e-9c9b3267c02b · size (secondary): https://github.com/gpinvestigativ/EEA-CO2-emissions-passenger-cars
- NHTSA vPIC: https://vpic.nhtsa.dot.gov/api/
- Real-world gap: European Commission COM(2024) 122 (OBFCM, 2021 cars): https://climate.ec.europa.eu/document/download/b644dafe-1385-4b56-98d9-21e7e9f3601b_en?filename=report.pdf · ICCT Lab-to-Road 2018: https://theicct.org/publication/from-laboratory-to-road-a-2018-update/
- EPA CO₂ per gallon: https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle

**Lebanese market and fleet**
- New-car sales 2025 (secondary): https://bestsellingcarsblog.com/2026/02/lebanon-full-year-2025-sales-off-15-3-toyota-hilux-snaps-first-win/ · *(round 2, contradicting it)* BLOMINVEST, 2025 total and origin shares: https://blog.blominvestbank.com/cumulative-lebanese-cars-market-expanded-by-62-64-yoy-by-december-2025/ · Jan–Aug 2026: https://blog.blominvestbank.com/cumulative-lebanese-cars-market-increased-by-23-32-yoy-by-august-2026-to-9885/
- *(round 2)* Patrol Y63 engines (secondary): https://www.carsguide.com.au/car-news/2025-nissan-patrol-y63-engine-detailed-twin-turbo-v6-confirmed-for-next-gen-4wd-via-new
- Ministry of Finance, *Car Imports & Related Government Revenues (1997–2010)*: https://www.finance.gov.lb/en-us/Finance/Rep-Pub/DRI-MOF/Thematic%20Reports//Car%20imports.pdf
- US Country Commercial Guide, automotive: https://www.trade.gov/country-commercial-guides/lebanon-automotive
- Law 341/2001 diesel ban (secondary summaries): https://www.thegef.org/sites/default/files/web-documents/10358_CC_PIF.pdf · https://www.aub.edu.lb/ifi/Documents/publications/policy_briefs/2014-2015/2.Harnessing_Motorists_Potential_Demand_Hybrid_Electric_Vehicles_in_Lebanon.pdf
- Fleet age and engine mix: IPTEC/MoE/UNDP 2016 (via `04-geo-realtime-push.md` §4.1)
- Road distances: OSRM demo router (three `/route` calls): https://router.project-osrm.org/

**Not reachable or not read:** `dgo.gov.lb` for any post-May-2024 data (frozen) · BDL HTML pages (Cloudflare 403) · NNA article bodies (JS-rendered) · Janoubia (403) · the UK VCA file list and licence text (*round 2:* its downloads page now redirects to the home page for a plain client) · ~~the EEA licence text~~ (*[corrected in verification, round 2]*: CC BY 4.0, read from the dataset metadata) · the primary text of Law 341/2001 and Decree 8442/2002 · the fueleconomy.gov `Readme.txt`. *[corrected in verification]* The re-rating of pre-2008 figures is now [V] from the web-services field notes: https://www.fueleconomy.gov/feg/ws/index.shtml.

---

## Verification (adversarial fact-check)

| | |
|---|---|
| Date | Sat 2026-09-26, same day as the track, by an independent re-fetch (not the author's scratch files) |
| Method | Read-only. I re-downloaded the IPT page, the Ministry page, and the Ministry AJAX (the exact request the page sends when it opens, for `type=1` and `type=2`), plus DGO, the BDL XLS, EPA `vehicles.csv.zip`, the ADEME CSV and metadata, the EC COM(2024) 122 PDF, the MoF and IPTEC PDFs. I recomputed every figure I could from those files. Nothing was signed up for, submitted or sent. |
| Scope | 23 claims chosen as the ones that matter most: price sources and freshness, FX, data licences, dataset facts, lab-to-road factors, CO₂ factors, legal ban, per-car figures, worked examples, design and effort |
| **Verdict** | **Sound. It can be used after the corrections below.** Every price, FX, dataset, licence and EC/EPA figure that the formula depends on survived the check. The worked examples (§3.3–3.4) are arithmetically exact. **8 claims were wrong or out of date**, and none of them changes the headline pricing: the DGO 406 behaviour, the IPT subscription, the date since when FX has been flat, the Land Cruiser years and naming, the generator tariff (so the EV comparison), the default avoided-CO₂ example, the picker counts, and the date of the Commercial Guide. **One design flaw** was found: two-source auto-apply is effectively dead while the Ministry lags. |

| # | Claim (as written) | Verdict | Correction / note | Primary source |
|---|---|---|---|---|
| 1 | Current table 25 Sep 2026: 95 = 2,845,000 · 98 = 2,863,000 · diesel = 2,771,000 · gas = 1,249,000 LBP/20 L; 142,250 LBP/L | **Confirmed** [V] | IPT's page shows exactly these figures, dated « 25 / 09 / 2026 ». Daily Beirut gives the same numbers and changes (+11,000 / +11,000 / −52,000 / 0) | https://www.iptgroup.com.lb/ipt/en/our-stations/fuel-prices · https://dailybeirut.com/en/lebanon-news/new-fuel-price-schedule-gasoline-rises-diesel-falls/ |
| 2 | The Ministry table is stale: last row 11 Aug 2026, decision 195, 95 = 2,455,000; 24 rows Sep 2025 → Sep 2026; gaps Jan–May and Jun–Jul | **Confirmed** [V] | Replaying the page-load AJAX returns 20 + 4 rows, the newest being « الثلاثاء, 11 آب 2026 · 195 · 2,455,000 » | https://www.energyandwater.gov.lb/ar/prices?type=1 (AJAX `/ajax/pricesCtrl.php`) |
| 3 | Typos in the Ministry table: 15 Dec 2025 (decision 375) 95 = 143,300 / 98 = 147,300; 7 Nov 2025 diesel = 136,800; 2 Jan 2026 98 < 95 | **Confirmed** [V] | All three rows are present exactly as described. The fixture test for §1.3 is justified | Same |
| 4 | 17 Feb 2026 jump: 95 = 1,785,000 (+361,000, ≈ +25 %) after a cabinet decision; diesel ≈ −23 % vs 95 | **Confirmed** [V-s] | MTV: 95 1,785,000 (+361,000), diesel 1,376,000, "a day after the Cabinet approved a decision to raise gasoline prices". 1,376/1,785 = −22.9 % | https://www.mtv.com.lb/en/news/1653926 |
| 5 | DGO frozen at 10/5/2024; "Mod_Security returns 406 to non-browser user-agents" | **Frozen: confirmed. 406: partly wrong** | The latest date on `/prices` is 10/5/2024. A 406 came back only for `python-requests`; curl, Wget, an empty UA and a custom identified-bot UA all got 200. Fixed in §1.1 and §1.4. DGO is still dead, so the conclusion stands | https://www.dgo.gov.lb/prices |
| 6 | IPT offers "a free weekly e-mail/SMS subscription" | **Partly wrong** | The page says prices are sent "each Wednesday by SMS message, or by e-mail" (post of 15 Mar 2021) and never says it is free. A Wednesday feed runs behind the Tue/Fri tables, so it is a backup input only. Fixed in §1.1 and §1.4 | https://www.iptgroup.com.lb/ipt/en/news/subscribe-to-the-weekly-fuel-prices |
| 7 | BDL XLS: USD Mid = 89,500 on all 170 rows of 2026; downloadable without the Cloudflare wall | **Confirmed** [V] | I counted 170 USD rows, all at 89,500. The XLS came back 200 (`cf-cache-status: HIT`), while the BDL home page returned 403. `Last-Modified` is 09:57 GMT, not 10:57 (fixed). open.er-api.com also gives 89,500 | https://www.bdl.gov.lb/CB%20Com/Statistics%20And%20Research/Daily/BDL_DailyExchangeRates.xls · https://open.er-api.com/v6/latest/USD |
| 8 | "The rate has been flat since Dec 2023" | **Wrong** | BDL's own 2024 sheet reads **15,000 up to 27 Mar 2024 and 89,500 from 28 Mar 2024**. Fixed in §1.5. There is no design impact | BDL XLS (sheet "Daily Exchange Rates 2024") |
| 9 | GlobalPetrolPrices: CC BY-NC-ND 3.0; "21-Sep-2026: LBP 141,700/L = US$1.44" | **Confirmed**, upgraded [V-s → V] | Both the licence statement and the figure are on its own page. 141,700 = 2,834,000 / 20 (the 22 Sep table), and at BDL's rate that is US$1.58, so the aggregator's USD figure is indeed wrong | https://www.globalpetrolprices.com/Lebanon/gasoline_prices/ |
| 10 | EPA `vehicles.csv`: public domain; 50,409 rows; 84 columns; MY 1984–2027; 21.8 MB / 2.2 MB zip; updated 18 Sep 2026 | **Confirmed** [V] | Recounted: 50,409 × 84, years 1984–2027, `Last-Modified` 18 Sep 2026 13:33 GMT. data.gov lists the EPA Data License, which says EPA data are "by default in the public domain" under 17 U.S.C. §105. Nuance: §105 concerns *domestic* (US) copyright, and EPA gives no warranty. That is low risk for this use | https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip · https://catalog.data.gov/dataset/www-fueleconomy-gov · https://edg.epa.gov/EPA_Data_License.htm |
| 11 | Pre-2008 EPA rows are re-rated to the 2008 method (was [U]) | **Confirmed** [U → V] | The web-services field notes say the MPG estimates for all 1984–2007 model years (and some 2011–2016) "have been revised" so that they compare with later years. Fixed in §2.3 | https://www.fueleconomy.gov/feg/ws/index.shtml |
| 12 | EPA method facts: 2008 "three additional tests" quote; combined = 55 % city / 45 % highway; city cycle 23 stops, 18 % idling, 21.2 mph (34 km/h); aggressive driving 10–40 % in stop-and-go; AC "more than 25 %" | **Confirmed** [V] | All quotes match their pages | https://www.fueleconomy.gov/feg/fe_test_schedules.shtml · https://www.fueleconomy.gov/feg/label/learn-more-gasoline-label.shtml · https://www.fueleconomy.gov/feg/driveHabits.jsp · https://www.fueleconomy.gov/feg/hotweather.shtml |
| 13 | WLTP → real-world ×1.20: petrol 7.89 vs 6.38 L/100 km, +23.7 % average / +20.4 % km-weighted; diesel +18.1 / +16.7; PHEV ≈ +250 %; NEDC gap "around 40 %" by 2017 | **Confirmed** [V] | These are in Table 3 of COM(2024) 122 (18 Mar 2024). The PHEV figures are exactly +238 % (average) / +251 % (km-weighted) for petrol PHEVs, and +252 / +267 % for all PHEVs | https://climate.ec.europa.eu/document/download/b644dafe-1385-4b56-98d9-21e7e9f3601b_en?filename=report.pdf |
| 14 | CO₂: 8,887 g/gal petrol and 10,180 g/gal diesel, giving 2.348 and 2.689 kg/L | **Confirmed** [V] | 8,887 / 3.78541 = 2,347.7 g/L; 10,180 / 3.78541 = 2,689.3 g/L. The median `co2TailpipeGpm × comb08` in the file is exactly 8,887 | https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle |
| 15 | ADEME Car Labelling: Licence Ouverte 2.0; 3,604 rows; updated 14–21 Sep 2026; Picanto 1.2 AT WLTP 5.38–5.73; i10 1.0 AT 5.24–5.94 | **Confirmed** [V] | The metadata gives `count` 3,604, "Licence Ouverte / Open Licence", data updated 14 Sep; data.gouv.fr gives `lov2`, updated 21 Sep. In the rows: Picanto 1.2 BVMA5 5.378–5.733 (CO₂ 122–130), i10 1.0 BVR 5.243–5.936 | https://data.ademe.fr/data-fair/api/v1/datasets/ademe-car-labelling · https://www.data.gouv.fr/datasets/ademe-car-labelling |
| 16 | Urban-peak factor ×1.14 = median EPA city ÷ combined consumption (p25 1.11, p75 1.17, n = 15,394) | **Confirmed** (median); n not reproducible | Recomputed from the file: median 1.136, p25 1.111, p75 1.167. n comes out between 14,372 and 17,368 depending on the petrol filter, while the median stays at 1.133–1.136 under every filter. IPTEC (2016) gives Greater Beirut peak speeds of 15–30 km/h, slower than the EPA city cycle's 34 km/h, which supports calling 1.14 "conservative" | `vehicles.csv` · https://www.iptgroup.com.lb/Library/Assets/Road%20Transport%20Sector%20and%20Air%20Pollution-%20Case%20of%20Lebanon%202016-011954.pdf |
| 17 | Land Cruiser 5.7 V8 "(2016–2021): EPA combined 15 mpg = 15.68 L/100 km"; "2024+ 2.4 hybrid 10.2" | **Partly wrong** | MY 2016–2019 are 15 mpg, but **2020–2021 are 14 mpg (16.80 L/100 km)**. Also, the US 2024+ "Land Cruiser" is the J250 (the Prado / LC250 elsewhere). A Lebanese **LC300 (2022+)** should alias to the **Lexus LX 600** (19 mpg = 12.4 L/100 km). The examples in §3.4 remain valid for MY 2016–2019. Fixed in §2.2 and §3.4 | `vehicles.csv` (Toyota Land Cruiser Wagon 4WD; Lexus LX 600) |
| 18 | Generator tariff 41,973 LBP/kWh (June 2026), 46,170 above 700 m; "an EV costs about the same as a Picanto" | **Outdated** | The June figure is correct, but the Ministry table stops there. The **August 2026** tariff (31 Aug) is **48,241 LBP/kWh**, and 53,065 for villages or above 700 m. At that tariff an EV costs US$12.13/100 km, **~11 % more** than a Picanto (US$10.93). The table's last column is also mislabelled "monthly outage hours". Fixed in §1.1 and §2.6 | https://www.energyandwater.gov.lb/ar/prices?type=2 · https://almarsadonline.com/257369 · https://www.lebanondebate.com/article/853779 |
| 19 | EDL: 10 ¢/kWh for the first 100 kWh, 27 ¢ above | **Confirmed** [V-s] | This has been the tariff since Nov 2022, with billing from Feb 2023. The fixed fees are not modelled, which is fine for a marginal kWh | https://www.thenationalnews.com/mena/lebanon/2022/11/02/lebanon-raises-electricity-tariff-raising-hopes-of-increased-power-supply/ |
| 20 | Law 341/2001 (amended by 380/2001 and 453/2002) bans diesel in private cars from 1 Jul 2002 | **Confirmed** [V-s]; scope widened | IPTEC/MoE 2016 states the ban covers **all vehicles < 3,500 kg** (Law 341 plus Decree 341/2002), so light pick-ups are included. No sign of a repeal in 2025–26 news. The primary text is still unread | IPTEC 2016 PDF (above) · https://www.thegef.org/sites/default/files/web-documents/10358_CC_PIF.pdf |
| 21 | Worked examples (§3.3–3.4, §2.5 CO₂ column, EV $10.55, the 08 comparison); default avoided CO₂ "3.8 kg" | **Examples confirmed; 3.8 kg wrong** | I recomputed all 6 whole-car costs, the 24 per-seat figures (rounded down to $0.05), the litres, the CO₂, and the 08 comparison ($0.70 / $1.65 / $2.55, −14 % / +96 %, 2.3×). Every one matches. The default avoided CO₂ is 188 × 20.3 × 1.14 = **4.4 kg**; the 3.8 kg left out `k_route`. Fixed in §4 | Recomputed locally |
| 22 | Picker "87 makes" and "1,023 make/model pairs"; seed of 14,341 variants | **Seed confirmed; counts on a different basis** | 14,341 variant keys reproduced exactly (MY ≥ 2005, no diesel). But the 87 makes and 1,023 pairs are **MY ≥ 2000** counts; at MY ≥ 2005 there are 80 makes and ~907 base models. CSV size is 678 kB by the author's encoding; I got ~960 kB with a looser one. Either way it is trivial. Fixed in §2.4 and §5.1 | `vehicles.csv` |
| 23 | Market and fleet facts: 2025 sales 20,710 (−15.3 %), Toyota 37.8 %; MoF 59 % used / 41 % new, DE+JP+US > ¾; "US Commercial Guide (2024)"; 71 % of cars > 10 years | **Confirmed**; guide date wrong | All the figures match. The Commercial Guide page is dated **23 Feb 2026**. The "60 % > 2.0 L" figure describes the 2007 fleet. Fixed in §2.2 | https://bestsellingcarsblog.com/2026/02/lebanon-full-year-2025-sales-off-15-3-toyota-hilux-snaps-first-win/ · https://www.finance.gov.lb/en-us/Finance/Rep-Pub/DRI-MOF/Thematic%20Reports//Car%20imports.pdf · https://www.trade.gov/country-commercial-guides/lebanon-automotive |

**Design finding (not a factual error) [I]:** auto-apply needs "2 sources agree to ±0.5 %" (§1.6), but the only other automated source (the Ministry AJAX) is about 6 weeks behind. So in practice **every new table goes to PENDING**. That is safe, but it means about 2 manual approvals a week. Either say so in the console spec, or add a text news adapter (for example Daily Beirut or Al Jadeed) as the confirming source. Noted in TL;DR 4 and §1.6.

**Still unverifiable [U]:** the UK VCA licence (the page shows only "© Crown copyright" and a T&C link); the EEA licence text (*resolved in round 2: CC BY 4.0*); the OSRM end points (distances are plausible for Kaslik→CST, Beirut→Zahlé and Beirut→Tripoli, but the coordinates were not recorded); the effort estimate (≈ 24 h lean / ≈ 44 h full) is [I] and cannot be refuted. It looks tight for the mobile picker (4 h including RTL) and the pricing function v2 with pgTAP (3.5 h), so keep the cut order in §5.2.

### Round 2 (re-run of the fact-check, independent pass)

| | |
|---|---|
| Date | Sat 2026-09-26, afternoon, after round 1 |
| Method | Read-only. I re-fetched these live: the IPT page, the EPA CO₂ page, the fueleconomy.gov web-services notes, the data.gouv.fr and ADEME metadata JSON, the EEA dataset page, EDL's tariff notice, the BDL XLS headers (HEAD only), the NHTSA vPIC page, GlobalPetrolPrices, three OSRM demo routes, and Wayback captures of the IPT page. I re-used this session's local copies of `vehicles.csv` (same 18 Sep file), the BDL XLS, the EC, IPTEC and MoF PDFs and the ADEME CSV for recomputation. Nothing was signed up for, logged into, submitted or sent. No POST was made. |
| Scope | 15 claims. Round 1 was re-tested where it matters most (price, FX, licences, factors). Claims round 1 did not test were attacked: the September rhythm, the `04` correction, whether IPT follows Tuesday tables, the EDL primary, the diesel-ban date, the EEA licence, the alias years, the market totals, R2's monotonicity, and OSRM |
| **Verdict** | **Sound. Usable with the four round-2 corrections.** Nothing that sets today's price survived round 1 only to fall here: the fuel table, FX, licences, the WLTP/EPA factors, CO₂ factors and the worked examples all hold. **4 claims were wrong**: `04`'s 2,718,000 (real, only misdated), R2's "never falls" (off by up to $0.05 through rounding), the alias years (Patrol 2025+, Prado J250), and the 2025 market total. **1 became uncertain** (the diesel-ban start date). **2 were upgraded**: EDL rates [V-s → V] and the EEA licence [U → V]. **One new risk was found:** Chinese brands are about 25 % of new registrations, and neither dataset covers them. |

| # | Claim (as written) | Verdict | Correction / note | Primary source |
|---|---|---|---|---|
| R2-1 | Current table (25 Sep 2026) = 2,845,000 / 2,863,000 / 2,771,000 / 1,249,000; IPT is the best automated mirror | **Confirmed, strengthened** [V] | A live re-fetch still shows « 25 / 09 / 2026 » with the same four figures. A doubt was that "Weekly Fuel Prices" might skip the Tuesday tables. It doesn't: captures on Wed 22 Apr 2026, Thu 7 Aug 2025 and Thu 18 Sep 2025 show 21/04, 05/08 and 16/09, all Tuesdays. Fixed in §1.1 | https://www.iptgroup.com.lb/ipt/en/our-stations/fuel-prices · https://web.archive.org/web/20260422105322/https://www.iptgroup.com.lb/ipt/en/our-stations/fuel-prices |
| R2-2 | Tables come "about twice a week, usually Tuesday and Friday"; "September 2026 news shows tables on 11, 18, 22 and 25 Sep" | **Confirmed; list incomplete** [V-s] | News also shows Tue 1 Sep (2,571,000), Tue 8 Sep (2,630,000) and ~Tue 15 Sep (2,718,000); the chain implies Fri 4 Sep. So September was strictly Tue + Fri, and every step was ≤ +3.4 %, inside the ±5 % band. Fixed in §1.1 | https://www.albahaasite.com/2026/09/4.html · https://www.albahaasite.com/2026/09/2_01488544213.html · https://www.arabwindow.net/economy/130373/ |
| R2-3 | `04`'s "2,718,000 on 23 Sep" is "wrong" | **Wrong correction** | The number is real: the ~15 Sep table (+39,000), quoted on 16 Sep, and exactly 92,000 below the 18 Sep table. Only `04`'s date is wrong. Fixed in §1.1 | https://www.arabwindow.net/economy/130373/ · https://www.albahaasite.com/2026/09/3_01741092130.html |
| R2-4 | BDL USD Mid 89,500 on all 2026 rows; flat since 28 Mar 2024 (15,000 before); `Last-Modified` 25 Sep 09:57:55 GMT | **Confirmed** [V] | 170 USD rows in 2026, none ≠ 89,500. 2024 sheet: 15,000 on 27 Mar, 89,500 on 28 Mar. A HEAD request at ~16:00 still returns `Last-Modified: Fri, 25 Sep 2026 09:57:55 GMT` | https://www.bdl.gov.lb/CB%20Com/Statistics%20And%20Research/Daily/BDL_DailyExchangeRates.xls |
| R2-5 | EDL 10 ¢/kWh (first 100 kWh), 27 ¢ above [V-s] | **Confirmed, upgraded to [V]** | EDL's own notice gives 10 ¢ and 27 ¢, applied from the Nov 2022 meter reading and billed from Feb 2023. The Arab Reform Initiative (22 Apr 2026) says no revision has been decided. The EV-at-EDL figure (US$6.08/100 km) stands. Fixed in §2.6 | http://www.edl.gov.lb/news.php?nid=290 · https://www.arab-reform.net/publication/navigating-the-energy-shock-electricity-and-social-equity-in-lebanon/ |
| R2-6 | Generator tariff Aug 2026 = 48,241 LBP/kWh (53,065 above 700 m); the Ministry table stops at June | **Confirmed** [V-s] | Several outlets give the same figures, with 385,000 / 685,000 LBP fixed for 5 A / 10 A. It is still the newest; the September 2026 tariff is not out. The "September 30,267" results that come up in search are from 2025 (diesel basis 1,400,283), so don't confuse them | https://www.albahaasite.com/2026/08/4_0436357022.html (31 Aug 2026; diesel basis 2,415,495 LBP/20 L) · https://www.energyandwater.gov.lb/ar/prices?type=2 |
| R2-7 | Law 341/2001 bans diesel in private cars "from 1 Jul 2002"; round 1 widened the scope to all vehicles < 3,500 kg | **Scope confirmed; date conflicting** [V-s] | IPTEC's policy table ties the use ban to Decree 8442/2002 and gives **15 Jun 2002** for private and public cars. No repeal was found; a 2010 parliamentary draft only revisited 16–24-seat diesel buses. Fixed in §2.2: the app states the ban and no date | IPTEC 2016 PDF (Sources) · https://lp.gov.lb/ContentRecordDetails?Id=10315 |
| R2-8 | Licences: EPA public domain; ADEME Licence Ouverte 2.0; EEA "[U] (usually CC BY 4.0)"; VCA [U] | **EPA and ADEME confirmed; EEA resolved; VCA still [U]** | data.gov points to the EPA Data License. data.gouv.fr JSON has `license: lov2`; ADEME's API gives "Licence Ouverte / Open Licence", count 3,604. (A summarising fetch wrongly reported "ODbL"; the raw JSON settles it.) EEA metadata: "License CC-BY 4.0 … Copyright holder: DG CLIMA". VCA: only "© Crown copyright", and its downloads page redirects to the home page. Fixed in §2.1 | https://catalog.data.gov/dataset/www-fueleconomy-gov · https://www.data.gouv.fr/api/1/datasets/ademe-car-labelling/ · https://data.ademe.fr/data-fair/api/v1/datasets/ademe-car-labelling · https://www.eea.europa.eu/en/datahub/datahubitem-view/fa8b1229-3db6-495d-b18e-9c9b3267c02b |
| R2-9 | WLTP → real ×1.20 (petrol 7.89 vs 6.38; +23.7 % / +20.4 %); NEDC "around 40 %" by 2017 | **Confirmed** [V] | Table 3 and the text of COM(2024) 122 give these exact values and the "around 40%" wording | https://climate.ec.europa.eu/document/download/b644dafe-1385-4b56-98d9-21e7e9f3601b_en?filename=report.pdf |
| R2-10 | EPA 8,887 g CO₂/gal petrol, 10,180 diesel; pre-2008 MPG re-rated | **Confirmed** [V] | Both figures are on the EPA page (updated 3 Jun 2026). Exact re-rating wording: "In order to make estimates comparable across model years, the MPG estimates for all 1984–2007 model year vehicles and some 2011–2016 model year vehicles have been revised." A footnote on the same page says "1985–2007 … updated". Either way the claim holds | https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle · https://www.fueleconomy.gov/feg/ws/index.shtml |
| R2-11 | ×1.14 urban-peak factor; EV median 36.2 kWh/100 mi (n = 1,546) = 22.5 kWh/100 km; per-model EPA medians in §2.2 | **Confirmed** [V, recomputed] | City/combined consumption median 1.133 (with hybrids) / 1.136 (without). EV median 36.24, n = 1,546, 22.52 kWh/100 km. All 12 per-model medians I re-derived match to 0.1 L (Rio, Corolla, Civic, Spark, Camry, Tucson, Grand Cherokee, RAV4, Versa, Elantra, Highlander, Tahoe) | `vehicles.csv` (https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip) |
| R2-12 | Aliases "Patrol (Y62 5.6) → Armada", "Prado 4.0 → 4Runner 4.0" | **Partly wrong (missing years)** | EPA's Armada is 5.6 V8 only for MY 2017–2024. From 2025 it is the Y63 3.5 twin-turbo V6 (16–18 mpg). The Patrol sold in Lebanon since 2025 is the Y63, so the untied alias would **overprice a new Patrol by ~7–20 %**. EPA's 4Runner 4.0 ends at MY 2024. The Prado J250 (2024+, 2.4 turbo petrol) fits the 4Runner 2025+ 2.4 non-hybrid (21–22 mpg). Fixed in §2.2 | `vehicles.csv` · https://www.carsguide.com.au/car-news/2025-nissan-patrol-y63-engine-detailed-twin-turbo-v6-confirmed-for-next-gen-4wd-via-new |
| R2-13 | "New-car sales 2025: 20,710 units (−15.3 %)", Toyota 37.8 % | **Contradicted** | The blog cites no data source. BLOMINVEST (from importers' registration data): **13,379 new passenger cars, +62.6 %**; Jan–Aug 2026: 9,885 (+23.3 %). December 2025 origins: JP 43 %, **CN 25 %**, EU 15 %, KR 14 %, US 4 %. EPA has no Jetour/Chery/Changan/Geely row; ADEME has only M.G. (6 rows). Fixed in §2.2: no market total in the pitch; plan for more category fallbacks | https://blog.blominvestbank.com/cumulative-lebanese-cars-market-expanded-by-62-64-yoy-by-december-2025/ · https://bestsellingcarsblog.com/2026/02/lebanon-full-year-2025-sales-off-15-3-toyota-hilux-snaps-first-win/ |
| R2-14 | R2: "The driver's total then never falls as the car fills" | **Wrong in edge cases** [V, brute force] | Checked on every cost from $2.00 to $50.00 in 1 ¢ steps. Rounding each seat to $0.05 lowers the total by $0.05 in 5 cases with up to 4 passengers ($2.20–2.24: $1.65 → $1.60), and in 150 cases with up to 6. Rounding each seat to 1 ¢ leaves 0 cases. The literal-R1 result ($1.25 → $0 → $0 → $0 for $2.53) reproduces. Fixed in §3.3 | Local script (arithmetic) |
| R2-15 | OSRM distances: Kaslik→CST 20.3 km, Huvelin→Zahlé 52.7 km, Huvelin→Tripoli 81.2 km | **Confirmed as plausible** [V, re-measured] | With my own end points, the demo router gives **20.3 / 51.8 / 83.3 km** (21 / 39 / 66 min), within ±3 %. Round 1 marked this unverifiable because the coordinates were not recorded. Record the end-point coordinates next to the golden test values in §5.2 | https://router.project-osrm.org/route/v1/driving/35.6195,33.9790;35.5620,33.8660 (and the two others with the Huvelin point 35.5119,33.8889) |

**Also checked, no change:** GlobalPetrolPrices still shows "21-Sep-2026: LBP 141,700 = US$1.44" under CC BY-NC-ND 3.0 Unported [V]. NHTSA vPIC mentions no key, serves XML/CSV/JSON, and states an "automated traffic rate control mechanism" [V]. The effort table adds up (24.5 h lean, 44 h full) but stays [I].

**Still unverifiable after round 2 [U]:** the primary texts of Law 341/2001 and Decree 8442/2002 (so the exact start date); the UK VCA licence; the bestsellingcarsblog figures; any real per-model mix of the Lebanese used fleet (still Q-PD4).
