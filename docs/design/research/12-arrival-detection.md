# 12: Releasing the held seat amount on arrival

| | |
|---|---|
| Prepared | Sat 2026-09-26, for a solo USJ entrant (Expo SDK 57 / React Native + Supabase) |
| Binding inputs | `../APP-CONCEPT.md` (26 Sep: **in-app wallet is the only payment method**; the seat amount is **held when the driver accepts** and **released to the driver on arrival**, meaning the driver marks « Arrivé » or the live location detects it, followed by a short contest window; no-show = 100 % with 24 h to contest; **this file follows it**), `../00-brief-verbatim.md`, `08-payments.md` (state machine, ledger, disputes, 1 h complaint window), `09-live-location-safety.md` (opt-in driver-only sharing, nothing stored, stop rules), `04-geo-realtime-push.md` (OSRM, stored route, per-booking pickup/drop-off), `../PLAN.md` (PAY-8, PAY-9, PAY-13, LIV-1, D63) |
| Scope | Only the step **"hold → released to the driver"**: which signals say "arrived", which rules turn them into a release, how the rules resist cheating and failures, what is stored, the state machine, hours and tests. The wallet itself (top-up, balance cap, ledger accounts, partner) belongs to the wallet track |
| Legend | **[V]** verified in this pass (source read, URL given) · **[V, 0x]** verified in an earlier track · **[I]** inferred · **[U]** unknown, needs a spike or a question |
| Method | Primary docs (Android, Apple, Expo, Google Play, Maestro, Supabase, PostgreSQL, pgTAP, OSRM, BlaBlaCar terms) plus source code: **expo-location `sdk-57`**, **AOSP `Location.java`** and **Maestro**, because what the code does decides the mock-location and test questions. Read-only: nothing was signed up for, logged in to, submitted or sent |

---

## 0. Short answer

1. **Every location signal comes from the driver's phone.** The « Arrivé » tap, the live position and the geofence are all under the driver's control. The only independent signal is the **passenger**. So location is a **plausibility aid**, not proof; the real safeguard is the **passenger's contest window** plus a human decision in the console [I].
2. **Four signals, three evidence tiers:**

   | Tier | When | Release |
   |---|---|---|
   | **T0 confirmed** | The passenger taps « Bien arrivé(e) » | **Now** (the next job run, < 1 min) |
   | **T1 normal** | The driver taps « Arrivé » / « Déposé(e) », or the on-device geofence fires, **with no red flag** | **Arrival + 1 h**, unless contested. BlaBlaCar uses the same 1 h: *"the Passengers have a period of 1 hour to present a complaint"* [V] |
   | **T2 weak** | Any red flag (too early, far from the drop-off, mock location, position jump, partial trip), **or nobody acted** (auto-close at planned arrival + 2 h) | **+ 24 h**, with an explicit push asking the passenger to confirm or contest (the same 24 h as APP-CONCEPT's no-show rule) |

   A contest before release → **DISPUTED**, the money stays held, and an admin decides (release, refund or split, with a mandatory reason). A wallet hold never expires (APP-CONCEPT §3), so a dispute can wait for a human; the card-hold expiry sweeper in 08 §5.3 is not needed [I]. *[corrected in verification, pass 2]* That is true of the **MockWallet**, which is built that way. For production it is **[U]**: 08 found no Lebanese provider that publicly offers holds, and whether the licensed partner has a hold or escrow primitive at all, and whether it expires, is a go-live question. The `WalletProvider` adapter should declare it as a capability.
3. **Detect arrival on the driver's device, inside the live-location task that 09 already runs.** Parameters:
   - radius **150 m** around a named drop-off point (Android's own geofencing guide: *"the minimum radius … between 100 - 150 meters"* [V]), or the campus polygon + 50 m;
   - accuracy ≤ 50 m;
   - **dwell 60 s** with ≤ 40 m net movement (09 §3.4 already uses 150 m / 60 s for the last-drop-off stop).

   **Don't use OS geofencing.** On Android it requires `ACCESS_BACKGROUND_LOCATION` for apps targeting API 29+ [V]; on iOS it requires "Always" [V, 09]. The distance filter must be **0**: expo-location on Android passes `distanceInterval` to `setMinUpdateDistanceMeters`, so **a stopped car gets no new fixes** and a dwell could never be measured [V, expo source]. *[corrected in verification]* On Android, set `distanceInterval: 0` **for the whole share** (09's `timeInterval: 10000` still caps the rate, so a moving car costs the same). Don't switch to an "approach mode" by restarting the task near the drop-off: `startLocationUpdatesAsync` with a `foregroundService` option **throws `ForegroundServiceStartNotAllowedException` while the app is in the background** [V, expo `LocationModule.kt` lines 326–327], and a driver's app is normally in the background. iOS has no such guard, so a re-register near the drop-off stays possible there [V, `LocationModule.swift` lines 227–243]. *[corrected in verification, pass 2]* **Don't re-register on iOS either.** A re-register with the same task name updates the running consumer in place (`EXTaskService.m` lines 101–105), and `setOptions` re-reads **every** option with the source defaults. In code, `pausesUpdatesAutomatically` defaults to **true** (`EXLocationTaskConsumer.m` line 73), although the docs say `false`. With When In Use, Apple says a pause *"ends access to location changes until the app launches again"* [V] (https://developer.apple.com/documentation/corelocation/cllocationmanager/pauseslocationupdatesautomatically). A re-register that passes only `{distanceInterval: 0}` would therefore turn auto-pause back on just as the car stops. Simpler: use `distanceInterval: 0` on **both** platforms for the whole share. On iOS, add `deferredUpdatesInterval: 10000` so background deliveries are batched every 10 s (`EXLocationTaskConsumer.m` `shouldReportDeferredLocations`) [V, source; hardware behaviour I]. Keep all of 09's other options, including `pausesUpdatesAutomatically: false`. This removes approach mode completely.
4. **Time sanity check without any location.** The server holds the OSRM leg duration from booking time. An « Arrivé » earlier than **departure + max(5 min, 0.5 × OSRM leg duration)** gets the `too_early` flag, so T2 applies. Example: Jounieh → CST is 22 min free-flow [V, 04], so a tap before departure + 11 min is flagged. An « Arrivé » **before the scheduled departure is refused**.
5. **Mock location:**
   - **Android:** expo-location exposes `mocked` (from `isFromMockProvider`, i.e. an Android *test provider*) [V]. Rooted or repackaged phones can force it to `false` (the UnMock GPS module) [V].
   - **iOS:** expo doesn't expose Apple's `isSimulatedBySoftware` [V, source grep], and Apple says that flag is only set for Xcode's own simulation, never for third-party spoofers [V].

   So: **flag, never block**. Play Integrity needs a Google Cloud project, and quota increases require Play distribution [V], so it goes on the roadmap for USJ. **Maestro's `travel`/`setLocation` on Android uses exactly that test provider** [V, Maestro source] *[corrected in verification: plus the fused provider's mock mode (`setMockMode`/`setMockLocation`) when Play Services is present, which is the provider expo reads]*, so automated arrival tests will see `mocked = true` [I for the fused path; confirm in the LIV-1 spike] *[resolved in verification, pass 2: **[V]**. Google's `FusedLocationProviderClient.setMockLocation` docs say that when the location reaches FLP clients *"it will be marked as a mock location (see Location.isMock())"* (https://developers.google.com/android/reference/com/google/android/gms/location/FusedLocationProviderClient)]*. That is useful: it tests the anti-spoofing path, and it makes a good demo moment.
6. **Privacy: the server never sees a position, not even at arrival.** The device sends only the event (`arrived`, booking, time) and **coarse evidence buckets** (distance ≤ 150 m / ≤ 500 m / ≤ 2 km / > 2 km, accuracy bucket, dwell seconds, `mocked_seen`, `teleport_seen`). A **DB CHECK rejects any other key**, so `lat`/`lng` cannot be stored even by mistake. *[corrected in verification]* The original CHECK left `app_version` as free text and didn't type-check the booleans, so a coordinate string could still slip in under an allowed key; §5.3 now type-checks every value. *[corrected in verification, pass 2]* Even type-checked, `dwell_s` still took any number from 0 to 600, and `33.8612` fits. It must now be a whole multiple of 10, as §4.2 specifies. The semver pattern still admits `33.861.3556`, so the CHECK stops accidents, not a deliberately modified client (which §4.1 already concedes). The platform logs also record the caller's **IP address** (`cf-connecting-ip`, `x-real-ip`). On **Supabase Cloud**, the API gateway's `edge_logs` also record a Cloudflare **IP-derived** `request.cf.latitude` / `longitude` / `city` for every request, including the arrival call [V] (https://supabase.com/docs/guides/observability/log-field-reference). That is coarse IP geolocation, not GPS, but it belongs in `data-inventory.yaml` (§4.3). A partial trip is priced from **stored public named places** along the stored route (`ST_LineLocatePoint`), so it needs no new location either.
7. **Effort:** **22.5 h full**, about **19 h net** of what PLAN.md already budgets (PAY-8 auto-close and window, LIV-1 radius stop, PAY-13 disputes). The **recommended lean version** is **19.5 h gross, about 16 h net**: partial and interrupted trips go to admin review instead of automatic pro-rata, and 2 of the 4 Maestro flows are built. Tests: about **32 pgTAP assertions** *[corrected in verification, pass 2: 31 + P-24b]* (time passed as a parameter to the job functions, since `now()` is frozen per transaction [V]) plus **2–4 Maestro flows** driven by `travel` with a slow final segment that simulates the dwell.

---

## 1. Signals

### 1.1 The signals at a glance

| Signal | Who controls it | Available when | What it really shows | Strength |
|---|---|---|---|---|
| **Driver taps « Arrivé »** (trip level) or **« Déposé(e) »** (per passenger) | Driver | Always (works offline, queued) | The driver *says* the ride ended | Medium: the driver gets paid, so a conflict of interest |
| **Geofence on the driver's device** (inside the 09 live task) | Driver's phone | Only while the opt-in live share runs (09: T−15 until the last drop-off, cap = planned duration + 30 min, 1–4 h, D63) | The phone was within 150 m of the drop-off, nearly still, for 60 s | Medium: same party, but automatic and hard to get wrong by accident |
| **Passenger « Bien arrivé(e) »** | Passenger | Always | The payer agrees | **Strong** (the payer is the one who can lose) |
| **Passenger « Contester »** | Passenger | Until the release happens | The payer disagrees | Decisive: blocks the release |
| **OSRM time plausibility** | Server | Always (the route and leg durations are stored at booking time, 04 §3.4) | Whether the tap time is physically possible | A sanity check only; free-flow times, no live traffic [V] |
| **Auto-close** (cron) | Server | Planned arrival + 2 h with no signal | Nothing happened in the app | Weakest; it exists so money never stays stuck |

### 1.2 The driver's « Arrivé » / « Déposé(e) » tap

- **Trip-level « Arrivé »** marks every booking still on board (not dropped, not no-show, not cancelled) as arrived. This is the common case: everyone goes to CST.
- **Per-passenger « Déposé(e) »** chips, listed in drop-off order along the route, are for intermediate drop-offs (a Beirut → Zahlé Friday run dropping someone at Chtaura). The last one also triggers 09's last-drop-off stop of live sharing.
- **Guard rails (server):**
  - the caller must be the trip's driver;
  - the booking must be `accepted`;
  - **`now() ≥ departure_at`**: you cannot arrive before leaving (hard refusal);
  - no no-show or cancellation already recorded for that booking.
- **Plausibility (server, no location):** `too_early` if the effective time < `t0 + max(5 min, 0.5 × leg_duration)` (§1.5).
- **Distance check (only if live sharing is on):** the device knows the distance from its last fix to the drop-off.
  - **> 500 m:** a dialog « Vous semblez à ~1 km de la destination. [Déposé(e) ailleurs] [Confirmer quand même] ».
  - Confirming adds the `far` flag, so T2 applies [I].
  - With sharing off, the bucket is `unknown` and no distance flag is set.
- **Idempotent:** the device generates a `client_event_id` (UUID) per tap. A double tap or a retried request produces one event (the same pattern as 08 §4.3).

### 1.3 The live-location geofence (driver's device)

**Why not the OS geofence APIs.**
- **Android:** *"To use geofencing, your app must request … `ACCESS_BACKGROUND_LOCATION` if your app targets Android 10 (API level 29) or higher"* [V] (https://developer.android.com/develop/sensors-and-location/location/geofencing). 09 deliberately avoids that permission.
- **iOS:** `startGeofencingAsync` requires "Always" [V, 09 §1.1].
- **Latency:** Android geofence alerts are *"usually … less than 2 minutes"* [V, same page], which is slow for a campus drop-off anyway.

So the check runs **inside the location task that is already running** (09 L2), on each fix.

**Parameters (admin-configurable, pushed to the app in the trip payload):**

| Parameter | Default | Why |
|---|---|---|
| Radius, named point (pickup/drop-off place) | **150 m** | Android: *"For best results, the minimum radius of the geofence should be set between 100 - 150 meters"* [V]. The same number as 09 §3.4 #3 |
| Radius, campus | the campus polygon + 50 m buffer; if there is no polygon, **300 m** around the campus point | CST is a hill campus with several gates and car parks [I, 04 §3.3] |
| Accuracy gate | fix `accuracy ≤ 50 m` | Smartphone GPS is *"typically accurate to within a 4.9 m (16 ft.) radius under open sky"* and *"worsens near buildings, bridges, and trees"* [V] (https://www.gps.gov/gps-accuracy). Android cites Wi-Fi location at 20–50 m [V, geofencing page] |
| Dwell | **60 s** inside the radius **and** net displacement since the dwell started ≤ 40 m **and**, when the platform gives a valid speed, speed ≤ 1.4 m/s (5 km/h) | Android's own advice against drive-by alerts is a *"loitering delay"* / DWELL transition [V]. Displacement is used as well as speed because iOS reports *"a negative value"* for an invalid speed [V] (https://developer.apple.com/documentation/corelocation/cllocation/speed) and Maestro's mock fixes carry no speed *[corrected in verification: Maestro sets only lat/lng, accuracy 1 m and time, so expo reports `speed = 0` (it maps `location.speed`), not a missing value; the speed test passes and displacement does the work]* [V] (Maestro `MaestroDriverService.kt` `setLocation`; expo `LocationResults.kt` line 155) |
| **Distance filter** *[corrected in verification; was "approach mode"]* | **Android:** `distanceInterval: 0` for the whole share, keeping 09's `timeInterval: 10000`; throttle the Realtime broadcast in JS (skip a fix that moved < 25 m) so passengers see no extra traffic. **iOS:** a re-register with `distanceInterval: 0` within 1,000 m of the next drop-off is allowed (no foreground guard), or `distanceInterval: 0` throughout. *[corrected in verification, pass 2]* **Use `distanceInterval: 0` throughout, plus `deferredUpdatesInterval: 10000`.** A re-register resets every option it doesn't repeat to the source defaults, and `pausesUpdatesAutomatically` defaults to `true` in code (§0.3) | Android's request uses `setMinUpdateDistanceMeters(distance)` [V] (https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationHelpers.kt, lines 49–53), so with 09's `distanceInterval: 25` **a stopped car gets no fixes** and the dwell can't complete. Expo's own docs: *"Receive updates only when the location has changed by at least this distance"* [V]. A restart near the drop-off doesn't work on Android: with `foregroundService` set, `startLocationUpdatesAsync` throws *"Foreground service cannot be started when the application is in the background"* [V] (https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationModule.kt, lines 326–327; `LocationExceptions.kt` line 57), and dropping that option requires the background permission 09 avoids (line 323). This changes 09's `distanceInterval: 25` for Android; tell the 09 track. Note also that `Balanced` defaults to 100 m / 3 s and `High` to 50 m / 2 s when not overridden [V, `LocationHelpers.kt` lines 134–140] |
| Driver prompt | on entering the radius at low speed, a local notification « Arrivé à CST ? Touchez pour confirmer » | Covers the case where iOS delivers no fixes while stationary (with `distanceFilter` = none that is plausible but [U]; spike). A tap from that prompt counts as `driver_tap` with the `le150` evidence |

**When it fires:** the device creates an `arrived` event for **that booking** with `source = geofence` and the evidence buckets (§4.2), queues the RPC, removes the drop-off from its pending list, and after the last one stops sharing (09 §3.4 #3).

**False positives are low-harm.** A 60 s crawl in the 8 am queue at a CST gate could fire the event 100 m early. The passenger is effectively there, and the money still waits for the window, so nothing is lost [I].

### 1.4 The passenger's side

- **After any arrival event**, a push: « Rami a signalé votre arrivée à CST. Participation de 1,05 $ (fictif) versée à 09:12. Un problème ? [Contester] ». In the app, an arrival card shows a countdown with **« Bien arrivé(e) »** (releases now, T0) and **« Contester »**.
- **Contest reasons** (a code plus an optional ≤ 500-character note):
  - « Le trajet n'a pas eu lieu »
  - « Le conducteur n'est pas venu »
  - « Déposé(e) ailleurs »
  - « Montant incorrect »
  - « Autre »

  Each creates a « Paiement » report (the PAY-13 disputes queue).
- **Zero passenger action is needed on a normal day.** T1 releases by itself after 1 h. That matters for daily commutes and recurring trips: nobody wants to tap every morning [I].
- **Optional, cheap:** if the passenger is watching the live map (the app is foregrounded and receiving 09's broadcast) and the driver's dot enters the passenger's own drop-off radius, show an in-app « Vous êtes arrivé(e) ? [Oui] » banner. It uses data the passenger already receives and needs no new permission. It is not in the hour count; it's a 0.5 h add-on [I].

### 1.5 OSRM time sanity

- At booking time the server already calls OSRM origin → pickup → drop-off → destination to compute the detour (04 §3.4 step 3) [V, 04]. Store the **leg duration pickup → drop-off** (`leg_duration_s`) on the booking. OSRM gives *"the estimated travel time, in float number of seconds"* [V] (https://project-osrm.org/docs/v5.24.0/api/). That the leg durations come per `RouteLeg` is [I] from the same API; check it in W2. *[corrected in verification]* **[V]:** the same page gives `RouteLeg.duration` with the same definition, and a route through N waypoints has N − 1 legs, so the pickup → drop-off leg is `legs[1]` of the origin → pickup → drop-off → destination call.
- `t0` = the scheduled departure (pickup) time. There is no "boarded" tap in PLAN (the passenger taps were cut, N3), so the scheduled time is the anchor [I].
- **Earliest plausible arrival** = `t0 + max(5 min, 0.5 × leg_duration)`.
  - OSRM times are free-flow, so real trips are usually **slower**. A factor of 0.5 flags only taps made at or near the pickup, not fast drivers [I].
  - Examples from 04's measured free-flow times [V, 04 §3.3]:

    | Leg | Free-flow | Earliest plausible « Arrivé » |
    |---|---|---|
    | Jounieh → CST | 22 min | departure + 11 min |
    | Jbeil → CST | 37 min | departure + 18.5 min |
    | Dora → CST | 13 min | departure + 6.5 min |
    | Hamra → Huvelin | 5 min | departure + 5 min (floor) |
- **No "too slow" flag.** Beirut traffic can be several times slower than free-flow [I, 04 §3.3], so lateness is not evidence of anything. Lateness is handled by auto-close timing (§2.3).

### 1.6 Live location off: manual only

The live share is opt-in and ends at the cap (D63). Without it:
- no geofence;
- no distance bucket (`unknown`);
- no mock flags.

The signals become the **driver's tap + time plausibility + the passenger + auto-close**. A clean tap is still **T1 (1 h)**: APP-CONCEPT makes the tap sufficient on its own, and penalising drivers who don't share would push them into sharing, which 09 T9 forbids ("no must-share rule") [I].

### 1.7 How the signals combine

- **Red flags:** `too_early`, `far`, `mocked`, `teleport`, `partial`. Once raised on any event of a booking, they **stick**.
- **Tier:**
  - T0 if the passenger confirmed;
  - otherwise T1 if there is at least one driver arrival event (tap or geofence) and no red flag;
  - otherwise T2 (a flag, or only an auto-close).
- **`release_at` only moves earlier**, except when a **new red flag** appears, which resets it to `now + 24 h`. So:
  - a clean tap after an auto-close brings the release forward to tap + 1 h;
  - a flagged tap after a clean geofence event pushes it out to + 24 h;
  - the passenger's confirmation releases immediately in every case.
- **The contest window always starts when the server receives the event** (`received_at`), never at the device time, so the passenger always gets the full window after being notified [I].

---

## 2. Rules

### 2.1 Defaults (versioned `settlement_settings`, editable in the console, like 08's `payment_settings`)

| Setting | Default | Demo profile | Source / reason |
|---|---|---|---|
| T1 contest window | **60 min** | 1 min | BlaBlaCar: *"Following the Carpooling Trip, the Passengers have a period of 1 hour to present a complaint"* [V] (https://legal.blablacar.com/en-gb/terms-and-conditions/); 08 S4 / PLAN PAY-8 |
| T2 contest window | **24 h** | 3 min | APP-CONCEPT: no-show *"with 24 h to contest"*; the same window for every weak case keeps one rule to explain |
| Auto-close | **planned arrival + 2 h** (planned arrival = departure + OSRM trip duration) | + 5 min | 08 §5.9 `auto-close`, PLAN PAY-8. Leaves about 3 h for a Friday Beirut → Tripoli run (about 70 min free-flow [I]) |
| Driver reminder | planned arrival + 30 min without an event: push « Bien arrivé ? Touchez « Arrivé » pour recevoir la participation dans 1 h » | + 1 min | The incentive: tap → paid in 1 h; no tap → paid next day [I] |
| Earliest plausible arrival | `t0 + max(5 min, 0.5 × leg)` | same | §1.5 |
| "Far" threshold at the tap | 500 m (dialog + flag) | same | [I] |
| Geofence | 150 m / campus polygon + 50 m; accuracy ≤ 50 m; dwell 60 s, ≤ 40 m net movement | same | §1.3 |
| Teleport | two fixes implying > 55 m/s (≈ 200 km/h), both with accuracy ≤ 50 m | same | [I] |
| Post-release report | 7 days (moderation; money reversal only by an admin, if the wallet partner allows it) | same | [U] depends on the wallet partner's rules |
| Admin service level | 5 working days | — | 08 §4.5 [I] |
| Minimum paid amount | US$1.00; below it the seat is free | same | APP-CONCEPT |

### 2.2 Release after arrival plus the contest window

- **At the arrival event** the server computes the **final amount**: the share at the final number of occupants, never above the hold, rounded down to US$0.05; below US$1.00 the ride becomes free (the PAY-8 rule, 08 §5.1).
- It then sets the tier and `release_at`, and sends the pushes.
- **At `release_at`**, the `release_due` job calls the wallet adapter:
  - `release(hold, amount)` to the driver;
  - `refund(remainder)` to the passenger;
  - writes the balanced ledger journal (wallet track, 08 §5.5 pattern);
  - notifies both sides.
- **Ratings unlock at the arrival event**, not at release. Rating is about the ride, not the money (W9.4).

### 2.3 When nobody acts

- **At planned arrival + 30 min:** the driver gets the reminder.
- **At planned arrival + 2 h:** `auto_close` writes an `auto_closed` event (source `cron`), sets **T2**, and pushes both sides:
  - passenger: « Trajet clôturé automatiquement. Confirmez ou contestez avant demain 10:05 »;
  - driver: « Touchez « Arrivé » pour être remboursé plus tôt ».
- **Without further action**, the release happens about **planned arrival + 26 h**.
- **Why not release sooner with zero signal:** the failure case is "the driver never came and nobody opened the app". A stood-up passenger is usually engaged at T+15 (the « Le conducteur n'est pas venu » button, §3.3), but 24 h gives a distracted one a real chance [I].

### 2.4 Contest → funds stay held → the admin decides

1. The contest arrives before `released`. The settlement becomes **DISPUTED**, and `release_due` skips it (guarded by `not exists open dispute`, under `FOR UPDATE SKIP LOCKED`).
2. The **console dispute view** shows:
   - the booking timeline: acceptance, departure time, every event with its source, evidence buckets and flags;
   - the OSRM expected leg duration against the actual tap time;
   - the contest reason and note;
   - both users' dispute history.

   **No chat content** unless the reporter attached it, and **never a coordinate**. There are none to show (08 §4.4, 09 "admins get no access to positions").
3. **Admin actions:**
   - **Release** (full);
   - **Refund** (full);
   - **Split** (amount ≤ hold).

   Each needs a mandatory reason, writes an `audit_log` row and a `trip_events` row `admin_resolved`, and follows the wallet track's append-only ledger.
4. **Reliability events:** a dispute upheld against the driver counts like a driver no-show; one upheld against the passenger (a false contest) counts like a late cancellation. There are no automatic bans (W9.4).
5. **The wallet partner's rules may override ours.** BD 13790 gives the licensed provider's consumer claims 15 days [V, 08 §4.5]. *[corrected in verification]* More precisely, BD 13790 Art. 29(3)(c) requires the provider to publish a claims mechanism and *notify the customer of the outcome* **within 15 days of receiving the claim**. That is a deadline for the provider's decision, not a 15-day window for the customer to file, so our 1 h / 24 h contest windows and 5-working-day admin target fit inside it [V] (https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_13790_EN%C2%A711334_3.pdf, p. 13). The PDF notes it *"does not include the amendments of Intermediate Circular No. 777 of September 21, 2026"*, so re-read it before the pitch [U]. Keep the windows in settings and put the partner's rules on the go-live checklist [U].

### 2.5 « Arrivé » far from the destination or too early

| Case | Server response | Tier |
|---|---|---|
| Before the scheduled departure | **Refused** (`P0001` « Le trajet n'a pas encore commencé ») | — |
| Before `t0 + max(5 min, 0.5 × leg)` | Accepted with `too_early`; the driver sees « C'est plus tôt que prévu. Confirmer ? » first | T2 |
| Sharing on, last fix > 500 m from the drop-off | The dialog offers « Déposé(e) ailleurs » (§3.3 partial trip) or « Confirmer quand même » → `far` | T2 |
| Sharing on, 150–500 m | Accepted, bucket `le500`, no flag (a campus gate or car park) | T1 |
| Sharing off | Accepted, bucket `unknown` | T1 (time permitting) |

### 2.6 Multi-passenger drop-offs

- **One settlement per booking.** Events, windows and releases are independent: Maya's contest never holds Karim's release.
- **The trip-level « Arrivé »** closes every booking still on board. Passing a passenger's drop-off on the way to the destination counts as arrived for them too.
- **The geofence fires per drop-off** (the pending list on the device).
- **The final amounts use the final occupants** (08 §5.1). A passenger dropped early is still counted as an occupant for the km they shared: the 08 formula is per passenger km, so nothing changes for the others [I].
- **Each passenger gets their own push and window.**

### 2.7 Recurring trips

- Each occurrence is its own `trips` row with its own bookings and holds (07 A.4 #11, 08 §5.3). Arrival, windows and release are **per occurrence**.
- A contest on Monday's occurrence doesn't pause Wednesday's.
- **Two or more contests in 30 days on the same driver–passenger pair** flag the pair for moderation, and the admin can pause the series [I]. This complements 08's pair-frequency flag.
- No "auto-confirm my regular trips" setting: T1 already needs no action, and a standing confirmation would switch off the only independent safeguard [I].

### 2.8 How this fits with cancellations and no-shows (PAY-9)

- **Passenger no-show** marked by the driver at ≥ T+15: the no-show path applies (100 % after 24 h to contest). Arrival events for that booking are then refused.
- **Driver no-show** reported by the passenger (a « Le conducteur n'est pas venu » button from T+15, before any arrival event): full refund after 24 h unless the driver contests. **If the driver then reports « Arrivé »** for that booking, it goes to **DISPUTED**.
- **Why a driver gains little by faking an arrival instead of reporting a no-show:** the no-show fee is also 100 %, so the lie only gains time (1 h instead of 24 h) and costs a flag risk [I].
- **Driver cancellation at any point:** full refund, always (APP-CONCEPT).

---

## 3. Anti-fraud and edge cases

### 3.1 Who can cheat, and for how much

- **Amounts are small and capped:**
  - a seat is at most a few dollars (Beirut → Tripoli with 2 in the car ≈ US$5.40 at 142,250 LBP/L [V, 08 verification #15]; *[corrected in verification, pass 2]* that figure assumes the old 8 L/100 km default, which APP-CONCEPT has replaced with each model's own consumption, so a large SUV costs more and a small car less);
  - 08 proposes caps of 2 paid trips a day and US$60 a month per driver [I, 08].
- **Both parties are named, SSO-verified USJ members**, which is a strong deterrent [I, 08 §4.4].
- **Threats:**

  | Threat | Countered by |
  |---|---|
  | The driver claims a ride that never happened (driver no-show + fake « Arrivé ») | The passenger's contest and the driver-no-show button, **not** GPS |
  | The driver claims an arrival too early or at the wrong place | Time plausibility, the distance bucket, the passenger |
  | **Collusion** (both agree to a fake trip to move money) | **Arrival detection cannot stop this**, because both sides confirm. It is 08's problem: caps, the pair-frequency flag, payout delay, the wallet partner's AML |
  | The passenger contests a real ride to get the money back | Admin review with the event timeline; reliability events for false contests |

### 3.2 GPS spoofing

| Platform | What the app can see | Limits | Decision |
|---|---|---|---|
| **Android** | `LocationObject.mocked` (*"Supported platforms: Android. Whether the location coordinates is mocked or not"* [V], https://docs.expo.dev/versions/latest/sdk/location/). expo-location sets it from `location.isFromMockProvider` [V] (https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/records/LocationResults.kt, lines 104–113). AOSP: `isFromMockProvider()` is deprecated with *"Prefer isMock() instead"*, and both mean the fix *"was provided by a test location provider"* [V] (https://github.com/aosp-mirror/platform_frameworks_base/blob/android14-release/location/java/android/location/Location.java, lines 778–811) | A hooking module (the UnMock GPS module for LSPosed/LSPatch) *"forces `isMock()` and `isFromMockProvider()` to return `false`"* on Android 9+ [V] (https://github.com/Xposed-Modules-Repo/io.github.khalil212002.unmockgps). LSPatch repackages the app, so the signing certificate changes; a signature check would catch that [I]. *[corrected in verification]* **Not reliably:** LSPatch has a `--sigbypasslv` option (*"1 (pm), 2 (pm+openat)"*, default 0) whose loader replaces the signature PackageManager reports with the original one [V] (https://github.com/LSPosed/LSPatch/blob/master/patch/src/main/java/org/lsposed/patch/LSPatch.java line 78; `patch-loader/.../SigBypass.java`). An in-app check only catches the default setting. Only a server-verified attestation (Play Integrity `appRecognitionVerdict`) is robust. LSPatch itself has been archived since Dec 2023, but forks exist | Record `mocked_seen` for the session → **`mocked` flag → T2**. **Never block**: legitimate users sometimes leave a mock-location app selected in developer options, and our own tests use one |
| **iOS** | Nothing through expo: the SDK 57 iOS sources export no `sourceInformation` (grep of `EXLocation.m`, `Convertibles+CLLocation.swift`, `EXLocationTaskConsumer.m`) [V] (https://github.com/expo/expo/tree/sdk-57/packages/expo-location/ios). Apple's `isSimulatedBySoftware` (iOS 15+) is true *"if the system generated the location using on-device software simulation"* [V] (https://developer.apple.com/documentation/corelocation/cllocationsourceinformation/issimulatedbysoftware) | Apple DTS (Oct 2025): the flag is set *"only when simulating with Core Location … using the Xcode debugger"*; third-party spoofing tools *"will not have access to set that API flag"* [V] (https://developer.apple.com/forums/thread/803179) | **Don't build** a native module for it (≈ 1.5 h for a flag that misses real spoofers) |
| **Both** | Physics: a jump implying > 55 m/s between two accurate fixes → `teleport` | Catches crude teleporting, not smooth fake routes [I] | Keep (≈ 0.5 h, inside AR5) |
| **Roadmap (USJ go-live)** | Play Integrity: `MEETS_DEVICE_INTEGRITY` / an empty device verdict on *"signs of attack (such as API hooking) or system compromise (such as being rooted)"*; `UNRECOGNIZED_VERSION` when *"the certificate or package name does not match Google Play records"* [V] (https://developer.android.com/google/play/integrity/verdicts) | A Google Cloud project is mandatory; the default quota is **10,000 requests/day**; a quota increase requires the app to be *"available on Google Play"* [V] (https://developer.android.com/google/play/integrity/setup). The MVP has no Play account (PLAN D42) | Not in the MVP. List it in the go-live checklist, called only at the arrival event (1 call per trip, within quota at USJ scale [I]) |

**Bottom line for the pitch:** "Location makes honest mistakes visible and casual cheating costly. It is not proof. The passenger's 1-hour window and a human in the console are the proof." An STI jury reads that honesty as maturity (APP-CONCEPT §5).

### 3.3 Edge cases

| Case | What happens | Tier / money |
|---|---|---|
| **Network loss at arrival** | The tap (or geofence event) goes into a small **durable local queue**: event kind, booking, `client_event_id`, device time, buckets, **no coordinates**. It retries on reconnect, on the next fix and on app open. The server computes `effective_ts = least(client_ts, received_at)`, so a device clock can't move the event *later* than its receipt, and moving it earlier only makes it look worse (`too_early`). The window starts at `received_at` | As computed; `offline_late` (> 30 min between device time and receipt) is informational only, **not** a red flag |
| **Passenger offline** | Their confirm or contest is queued the same way. A contest that arrives after the release becomes a post-release report (7 days, moderation) | — |
| **Driver's battery dies / phone off** | Live sharing stops (passengers see « Partage interrompu » after 60 s, 09 §3.4). No tap, no geofence. Auto-close at planned arrival + 2 h → T2. The passenger can confirm at any time → T0. A tap after recharging → T1 from that moment | T2, or earlier with a signal |
| **App swiped away / force-quit** | Sharing stops (09 `killServiceOnDestroy`). On next open, a sticky « Trajet en cours » card offers « Arrivé » | As a normal tap |
| **Live share hits its cap before arrival** (D63: planned + 30 min, 1–4 h) | No geofence after the cap; the tap and auto-close still work | T1 or T2 |
| **Trip interrupted mid-way** (driver: « Interrompre le trajet » with reason *panne / accident / urgence / autre*) | *Accident / urgence* → **HELD_REVIEW**: no automatic money movement, the Urgence screen is offered, the admin decides. *Panne* → like a partial trip at the last named place passed. *Autre* (the driver abandons) → a **driver cancellation**: full refund + reliability event (APP-CONCEPT) | Admin / partial / refund |
| **Partial trip** (dropped before the planned drop-off: « Déposé(e) ailleurs » or the passenger's « J'ai quitté le trajet ») | **Full version:** the driver picks the **named place** where the passenger got out (the list is sorted by on-device distance and nothing is sent). The server computes `km_shared` along the **stored route** between two **stored public places** with `ST_LineLocatePoint` (04 §3.4). Amount = share × `km_shared ÷ km_planned`, rounded down to US$0.05, and free below US$1.00. `partial` flag → T2 with an explicit prompt showing the new amount. **Lean version:** → HELD_REVIEW, and the admin decides | T2 / admin |
| **Whole trip cancelled by the admin** (security closure, 07 R9) | Bulk refund, no penalties (08 §5.4) | Refund |
| **Double tap / retried request** | One event (unique `(booking_id, client_event_id)`) | — |
| **Conflicting claims** (a passenger no-show marked and a driver no-show reported, or a driver no-show reported followed by « Arrivé ») | DISPUTED | Admin |
| **Passenger never contests, but the ride didn't happen** | The residual risk. Mitigations: a stood-up passenger is engaged at the pickup time (driver-no-show button), the push at the arrival event, the 7-day report, caps | Accepted, disclosed |

---

## 4. Privacy

### 4.1 Where "arrived" is computed

| Option | Where | What the server sees | Can the server verify it? | Cost | Verdict |
|---|---|---|---|---|---|
| **A. On the driver's device**, inside the 09 location task; send only the event + buckets | Driver's phone | Event, time, coarse buckets. **No coordinates** | No more than it can verify a tap: a modified client can lie either way [I] | No new infrastructure | **Recommended** |
| B. The device sends one arrival fix to an RPC; PostGIS computes the distance; the point is discarded | Database | One coordinate in transit per event. PostgREST passes the body as a parameter [I]; Supabase `edge_logs` record every API request with its URL [I, search snippet of https://supabase.com/docs/guides/telemetry/logs]; whether bodies are logged is [U] *[corrected in verification: [V] the field reference lists `request.url`, `request.path`, `request.search` and a fixed header set, and **no request-body field**, plus Cloudflare IP geolocation `request.cf.latitude/longitude/city`] (https://supabase.com/docs/guides/observability/log-field-reference)*; `pgaudit.log_parameter` is not configurable on Supabase [V] (https://supabase.com/docs/guides/database/extensions/pgaudit) | Only against a *buggy* client, not a modified one | A log audit is needed | Rejected for the MVP: no security gain, and a new flow of coordinates |
| C. A server worker subscribes to every `live:*` topic and derives arrival from the stream | VPS | **Every position of every shared trip**, in memory | Same as B | A new always-on service holding a service key; it contradicts 09's "admins get no access to positions"; 09 T7 log risk | Rejected |

Option A keeps 09's promise word for word: *"Votre position n'est pas enregistrée : elle est transmise en direct et jamais stockée"* stays true, because at arrival **no position is even transmitted** beyond the live broadcast the passengers already receive.

### 4.2 What is stored, and what never is

**Stored** (`trip_events`, append-only):
- booking, kind, source, actor, `client_event_id`, `client_ts`, `received_at`;
- `flags[]`;
- `place_id` (a public named place, partial trips only);
- `evidence`, limited to the keys in the table below.

| Evidence key | Values |
|---|---|
| `dist_bucket` | `le150` · `le500` · `le2000` · `gt2000` · `unknown` |
| `acc_bucket` | `le20` · `le50` · `le100` · `gt100` · `unknown` |
| `dwell_s` | 0–600, rounded to 10 s |
| `mocked_seen` | boolean |
| `teleport_seen` | boolean |
| `live_share` | boolean |
| `app_version` | text |

**Never stored:** latitude, longitude, the fix trail, speed, heading, or the device's last fix. The device already keeps "only the last fix in memory" (09 §3.5).

A `dist_bucket` of `le150` says "near the drop-off at 08:04". That is exactly the arrival event itself, and the drop-off place is already on the booking, so it adds no new location information [I].

### 4.3 Enforcement (so it stays true)

1. **A DB CHECK** on `trip_events.evidence` rejects any key outside the whitelist and any value outside the buckets (§5.3). A `{"lat": …}` payload fails with `23514 check_violation`, and pgTAP proves it (§5.7 P-24). *[corrected in verification]* The first version only checked keys and the two bucket values. `app_version` was free text and `mocked_seen` / `teleport_seen` / `live_share` / `dwell_s` weren't type-checked, so `{"app_version":"33.8612,35.5621"}` passed. §5.3 now type-checks every key and pins `app_version` to a semver pattern; P-24 gets that payload as a second case. *[corrected in verification, pass 2]* `dwell_s` must also be a whole multiple of 10, because any number from 0 to 600 (for example `33.8612`) used to pass.
2. **A schema regression test:** no column in `trip_events` or the settlement tables is of type `geometry` or `geography` or is named like `lat%`, `lng%`, `lon%` or `coord%` (an `information_schema` query in pgTAP, P-25).
3. **All event RPCs are POST with a JSON body, never GET with query parameters.** URLs are what API logs keep [I].
4. **Extend the G-Live grep test** (PLAN: "no coordinate in any table or log"). After the Maestro arrival flow, grep the DB dump and the API/Postgres/Caddy logs for the seed coordinates' first 4 decimals: 0 hits. *[corrected in verification]* On **Supabase Cloud** staging, `edge_logs` hold `request.cf.latitude` / `longitude` (Cloudflare IP geolocation) for every call [V, log field reference]. The grep won't match them, because they are not the seed GPS values, so "no coordinate in any log" is not literally true there. Record them in `data-inventory.yaml` as "IP-based approximate location, platform logs, the provider's retention" *[pass 2: together with the client **IP address** itself, which the same schema logs in `request.headers.cf-connecting-ip` / `x-real-ip`; Cloudflare's own header names for these values, `cf-iplatitude` / `cf-iplongitude`, confirm that they come from the IP (https://developers.cloudflare.com/rules/transform/managed-transforms/reference/)]*, and on the self-hosted VPS check that Kong/Caddy add nothing similar (no Cloudflare proxy, no GeoIP module) [I].
5. **The device queue** holds only the event payload; code review plus a unit test assert that no `coords` field ever reaches the queue.

### 4.4 Consent wording: one sentence added to the 09 §3.6 disclosure sheet

The processing purpose widens from "show passengers where I am" to "also detect arrival for the payment". Law 81/2018 Art. 88 (the notice must state the purposes) makes this sentence necessary [V, 05 via 09 §3.6]:
- **FR:** « Pendant le trajet, votre téléphone utilise aussi votre position, sur l'appareil uniquement, pour détecter l'arrivée et déclencher le versement de la participation. Seul l'événement « arrivé » est envoyé, jamais la position. »
- **EN:** "During the trip, your phone also uses your position, on the device only, to detect arrival and trigger the payment of the contribution. Only the 'arrived' event is sent, never the position."
- **AR** (to be proof-read): «أثناء الرحلة، يستخدم هاتفك موقعك أيضاً، على الجهاز فقط، لاكتشاف الوصول وتحويل المساهمة. يُرسَل حدث "الوصول" فقط، وليس الموقع أبداً.»

The privacy notice and `data-inventory.yaml` get one row each: `trip_events.evidence`, with its purpose (payment release), visibility (participants, admin in disputes) and retention (§4.5).

### 4.5 Retention

- `trip_events` follow the trip: purged at departure + 30 days (07 A.4 #5, 09 §3.5), unless a dispute or report puts them on hold.
- The **ledger** (the money movements) follows the wallet partner's legal retention [U → wallet track / USJ legal]. It references the settlement, not the evidence, so purging evidence never breaks the books [I].

---

## 5. State machine, effort and tests

### 5.1 Settlement states (one per booking occurrence; the hold row comes from the wallet track)

```
                       driver accepts → wallet hold placed (wallet track)
                                       │
                                       ▼
   PAY-9 paths ◄───────────────── ┌─────────┐ ──── interrupted (accident/urgence), lean partial ───► HELD_REVIEW ──┐
   (no-show 100 % after 24 h,      │  HELD   │                                                                     │
    late cancel 50 %, driver       └────┬────┘                                                                     │
    cancel = refund)                    │ arrival signal: driver tap · geofence · auto-close · passenger confirm   │
                                        ▼                                                                          │
                            ┌─────────────────────────┐  another event: release_at only moves earlier,             │
                            │   RELEASE_SCHEDULED     │  except a new red flag → now + 24 h (T2)                   │
                            │ T0 now · T1 +1 h · T2 +24 h                                                          │
                            └───────┬───────────┬─────┘                                                            │
                passenger contest   │           │ release_at ≤ now and no open dispute (job every minute)          │
                before release      ▼           ▼                                                                  │
                            ┌──────────┐    ┌──────────┐  wallet: release(amount) to the driver,                   │
                            │ DISPUTED │    │ RELEASED │  refund(remainder), balanced ledger, pushes               │
                            └────┬─────┘    └──────────┘  (a report within 7 days → moderation only)              │
                                 │ admin: release │ refund │ split (reason mandatory, audit_log)                   │
                                 └──────────────► RELEASED │ REFUNDED │ SPLIT ◄────────────────── admin ────────────┘
```

### 5.2 Transitions (checked in one `SECURITY DEFINER` function under `SELECT … FOR UPDATE`, as in 08 §5.2)

| # | From | Trigger (actor) | Guard | To | Effect |
|---|---|---|---|---|---|
| 1 | HELD | `arrived` (driver: tap or geofence) | Caller = trip driver; booking accepted; `now() ≥ departure_at`; no no-show/cancel/driver-no-show report | RELEASE_SCHEDULED | Flags → T1/T2; `release_amount`; `release_at`; pushes; ratings unlocked |
| 2 | HELD | `auto_closed` (cron) | Planned arrival + 2 h passed, no arrival/no-show/cancel | RELEASE_SCHEDULED (T2) | `release_at = now + 24 h`; pushes to both |
| 3 | HELD / RELEASE_SCHEDULED | `passenger_confirmed` (passenger) | Caller = the booking's passenger; `now() ≥ departure_at` | RELEASE_SCHEDULED (T0) | `release_at = now` |
| 4 | RELEASE_SCHEDULED | another `arrived` | as #1 | RELEASE_SCHEDULED | `release_at = least(old, new)`, or `now + 24 h` if a new red flag |
| 5 | HELD / RELEASE_SCHEDULED | `passenger_contested` | Caller = passenger; not yet released | DISPUTED | « Paiement » report; push to the driver « Paiement en attente d'examen » |
| 6 | RELEASE_SCHEDULED | `release_due(p_now)` (cron) | `release_at ≤ p_now`; no open dispute | RELEASED | Wallet release + refund of the remainder; ledger; pushes |
| 7 | DISPUTED / HELD_REVIEW | `admin_resolved` | Admin role; reason not empty; split ≤ hold | RELEASED / REFUNDED / SPLIT | Wallet ops; ledger; `audit_log` |
| 8 | HELD | `dropped_elsewhere(place)` (driver) | as #1; place on the route (`ST_DWithin` 1–2 km as in 04 §3.4) | RELEASE_SCHEDULED (T2, `partial`); lean: HELD_REVIEW | Pro-rata amount; free below US$1.00 |
| 9 | HELD | `interrupted(accident \| urgence)` | as #1 | HELD_REVIEW | Pushes; Urgence screen offered |
| 10 | HELD | `interrupted(autre)` = driver abandons | as #1 | REFUNDED | Driver-cancel reliability event |
| 11 | RELEASE_SCHEDULED | a driver-no-show report or a conflicting no-show claim | — | DISPUTED | — |

### 5.3 Schema and RPC sketch (adapt to the real names; the settlement row belongs to the wallet track)

```sql
-- evidence whitelist: the privacy guarantee lives in the database, not in the app
create or replace function public.arrival_evidence_ok(e jsonb) returns boolean
language sql immutable as $$
  select jsonb_typeof(e) = 'object'
     and not exists (select 1 from jsonb_object_keys(e) k
                     where k not in ('dist_bucket','acc_bucket','dwell_s','mocked_seen',
                                     'teleport_seen','live_share','app_version'))
     and coalesce(e->>'dist_bucket','unknown') in ('le150','le500','le2000','gt2000','unknown')
     and coalesce(e->>'acc_bucket','unknown')  in ('le20','le50','le100','gt100','unknown')
     -- [corrected in verification] type-check every value, so no allowed key can carry a coordinate string
     and coalesce(jsonb_typeof(e->'mocked_seen'),   'boolean') = 'boolean'
     and coalesce(jsonb_typeof(e->'teleport_seen'), 'boolean') = 'boolean'
     and coalesce(jsonb_typeof(e->'live_share'),    'boolean') = 'boolean'
     and case when not (e ? 'dwell_s') then true               -- nested CASE: AND gives no evaluation order,
              when jsonb_typeof(e->'dwell_s') <> 'number' then false   -- so the cast below never sees a string
              else (e->>'dwell_s')::numeric between 0 and 600
                   and (e->>'dwell_s')::numeric % 10 = 0 end  -- [corrected in verification, pass 2] 10 s steps only (§4.2),
                                                             -- so a stray coordinate such as 33.8612 fails
     and coalesce(e->>'app_version','0.0.0') ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,4}$' $$;

create table public.trip_events (
  id              bigserial primary key,
  booking_id      uuid not null references public.bookings(id) on delete cascade,
  kind            text not null check (kind in ('arrived','dropped_elsewhere','interrupted','auto_closed',
                    'passenger_confirmed','passenger_contested','driver_no_show_reported','admin_resolved')),
  source          text not null check (source in ('driver_tap','geofence','passenger_tap','cron','admin')),
  actor_id        uuid references auth.users(id),             -- null for cron
  client_event_id uuid,
  client_ts       timestamptz,
  received_at     timestamptz not null default now(),
  effective_ts    timestamptz generated always as (least(coalesce(client_ts, received_at), received_at)) stored,
  place_id        uuid references public.places(id),          -- public named place, partial trips only
  flags           text[] not null default '{}'
                  check (flags <@ array['too_early','far','mocked','teleport','partial','offline_late']),
  evidence        jsonb not null default '{}' check (public.arrival_evidence_ok(evidence)),
  unique (booking_id, client_event_id)
);
alter table public.trip_events enable row level security;     -- participants read their own via a view; writes via RPC only
revoke insert, update, delete on public.trip_events from anon, authenticated;
-- + a trigger that raises on UPDATE/DELETE (append-only, as 08 §5.5); purge job runs as owner at departure + 30 d

alter table public.booking_settlements                        -- name per the wallet track
  add column release_tier text check (release_tier in ('T0','T1','T2')),
  add column release_at timestamptz,
  add column release_amount_minor bigint check (release_amount_minor >= 0),
  add column red_flags text[] not null default '{}';

create or replace function public.report_arrival(
  p_booking_ids uuid[], p_source text, p_client_event_id uuid,
  p_client_ts timestamptz, p_evidence jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare b record; v_flags text[]; v_eff timestamptz := least(coalesce(p_client_ts, now()), now());
begin
  if p_source not in ('driver_tap','geofence') then
    raise exception 'invalid source' using errcode = '22023'; end if;
  if not public.arrival_evidence_ok(p_evidence) then
    raise exception 'evidence rejected' using errcode = '23514'; end if;
  for b in select bk.id, bk.status, bk.leg_duration_s, t.departure_at, t.driver_id
             from public.bookings bk join public.trips t on t.id = bk.trip_id
            where bk.id = any(p_booking_ids) for update of bk loop
    if b.driver_id is distinct from (select auth.uid()) then
      raise exception 'not the driver' using errcode = '42501'; end if;
    if b.status <> 'accepted' then raise exception 'booking not open' using errcode = 'P0001'; end if;
    if now() < b.departure_at then raise exception 'trip not started' using errcode = 'P0001'; end if;
    if exists (select 1 from public.trip_events e
                where e.booking_id = b.id and e.client_event_id = p_client_event_id) then
      continue; end if;                                         -- idempotent replay
    v_flags := array[]::text[];
    if v_eff < b.departure_at + greatest(interval '5 min', make_interval(secs => 0.5 * b.leg_duration_s)) then
      v_flags := array_append(v_flags, 'too_early'); end if;
    if p_evidence->>'dist_bucket' in ('le2000','gt2000') then   -- i.e. > 500 m at the tap
      v_flags := array_append(v_flags, 'far'); end if;
    if (p_evidence->>'mocked_seen')::boolean then v_flags := array_append(v_flags, 'mocked'); end if;
    if (p_evidence->>'teleport_seen')::boolean then v_flags := array_append(v_flags, 'teleport'); end if;
    if now() - v_eff > interval '30 min' then v_flags := array_append(v_flags, 'offline_late'); end if;  -- informational
    insert into public.trip_events(booking_id, kind, source, actor_id, client_event_id, client_ts, flags, evidence)
    values (b.id, 'arrived', p_source, (select auth.uid()), p_client_event_id, p_client_ts, v_flags, p_evidence);
    perform public.settlement_retier(b.id);                     -- tier, release_at, amount, pushes (outbox)
  end loop;
end $$;
revoke all on function public.report_arrival(uuid[],text,uuid,timestamptz,jsonb) from public, anon;
grant execute on function public.report_arrival(uuid[],text,uuid,timestamptz,jsonb) to authenticated;

-- internal jobs take the clock as a parameter (testable), and clients can't call them
create or replace function public.release_due(p_now timestamptz default now()) returns int ...;
create or replace function public.auto_close(p_now timestamptz default now()) returns int ...;
revoke all on function public.release_due(timestamptz), public.auto_close(timestamptz)
  from public, anon, authenticated;
```

`settlement_retier` applies §1.7:
- T0 if a `passenger_confirmed` event exists;
- T1 if there is an `arrived` event and `red_flags` (the union of all events' flags, minus `offline_late`) is empty;
- else T2.

`release_at` follows the "only earlier, unless a new flag" rule. `passenger_confirm`, `passenger_contest`, `report_dropped_elsewhere` and `admin_resolve_settlement` follow the same pattern: SECURITY DEFINER, `search_path = ''`, a caller check, and `FOR UPDATE`.

**Cron (pg_cron):**
- `release-due` every minute;
- `auto-close` (with the 30-min driver reminder) every 5 minutes;
- the purge nightly.

Supabase Cron runs jobs *"anywhere from every second to once a year"*, and recommends *"no more than 8 Jobs run concurrently"*, each *"no more than 10 minutes"* [V] (https://supabase.com/docs/guides/cron). Together with 08 §5.9's seven jobs that makes about 10 jobs, **mostly staggered, never all at once** [I]. The wallet release itself goes through the payment worker and the `WalletProvider` adapter (MockWallet in the demo), with deterministic idempotency keys `sha256(settlement_id ‖ 'release' ‖ n)` (08 §4.3).

### 5.4 The detector on the device (inside the 09 location task)

```ts
// Runs on each batch of fixes in the TaskManager task. Nothing here is persisted; only events leave the device.
const APPROACH_M = 1000, DWELL_MS = 60_000, MAX_DRIFT_M = 40, SLOW_MS = 1.4, MAX_ACC_M = 50, TELEPORT_MS = 55;

export function onFix(fix: LocationObject, s: DetectorState): ArrivalEvent[] {
  const acc = fix.coords.accuracy ?? Infinity;
  if (fix.mocked) s.mockedSeen = true;                                 // Android only (isFromMockProvider)
  if (s.last && acc <= MAX_ACC_M && impliedSpeed(s.last, fix) > TELEPORT_MS) s.teleportSeen = true;
  const reported = fix.coords.speed != null && fix.coords.speed >= 0 ? fix.coords.speed : undefined; // iOS: <0 = invalid
  const out: ArrivalEvent[] = [];
  for (const d of s.pending) {                                         // drop-offs of passengers still on board
    const dist = haversineM(fix.coords, d);
    // [corrected in verification, pass 2] no approach mode on either platform: the task runs distanceInterval 0 for the
    // whole share (Android: a background restart throws; iOS: a re-register resets pausesUpdatesAutomatically to true), §0.3.
    // APPROACH_M is kept only for the driver prompt / broadcast throttle.
    const inside = dist <= d.radiusM && acc <= MAX_ACC_M && (reported === undefined || reported <= SLOW_MS);
    if (!inside) { d.dwell = undefined; continue; }
    d.dwell ??= { t: fix.timestamp, at: { ...fix.coords } };         // first fix inside (memory only)
    if (!d.prompted) { s.notifyDriver(d); d.prompted = true; }       // "Arrivé à CST ? Touchez pour confirmer"
    if (haversineM(fix.coords, d.dwell.at) > MAX_DRIFT_M) { d.dwell = { t: fix.timestamp, at: { ...fix.coords } }; continue; }
    if (fix.timestamp - d.dwell.t >= DWELL_MS) out.push(toEvent(d, dist, acc, fix.timestamp - d.dwell.t, s)); // buckets only
  }
  s.last = fix;                                                        // only the previous fix, in memory (09 §3.5)
  return out;   // caller: queue report_arrival per booking, drop fired items, stop sharing after the last one (09 §3.4 #3)
}
```

`toEvent` converts distance and accuracy to buckets and rounds the dwell to 10 s. It **drops the coordinates**; a unit test asserts that the serialised event has no numeric key besides `dwell_s` [I].

### 5.5 Effort (solo with Claude Code) [I]

| ID | Item | Full | Lean | Notes |
|---|---|---|---|---|
| AR1 | Schema: `trip_events` (append-only, evidence CHECK), settlement columns, `settlement_settings` values, transitions table | 2.0 | 2.0 | |
| AR2 | RPCs: `report_arrival` (trip-level + per-passenger, idempotent, plausibility, flags), confirm, contest, driver-no-show hook, `report_dropped_elsewhere` (pro-rata with `ST_LineLocatePoint`) | 3.5 | 2.5 | Lean: partial/interrupted → HELD_REVIEW |
| AR3 | Jobs `auto_close` (+ 30-min driver reminder) and `release_due` via the wallet adapter; 4 push templates × FR/EN/AR | 1.5 | 1.5 | |
| AR4 | Driver UI: « Arrivé » + « Déposé(e) » chips, too-early/far dialogs, « Déposé(e) ailleurs » place picker, durable offline event queue | 3.0 | 2.5 | Lean: no place picker |
| AR5 | On-device detector: approach mode *[pass 2: dropped; `distanceInterval 0` throughout]*, dwell, buckets, `mocked`/`teleport`, driver prompt, hand-off to 09's last-drop-off stop | 2.5 | 2.5 | Required by APP-CONCEPT ("or the live location detects it") |
| AR6 | Passenger UI: arrival card + countdown, « Bien arrivé(e) » / « Contester » with reasons, T2 prompt, receipt | 2.0 | 1.5 | Lean: one card component for all states |
| AR7 | Console: dispute timeline, release/refund/split with reason | 1.5 | 1.5 | |
| AR8 | pgTAP (§5.7, ~31 assertions in 6 files) | 3.0 | 3.0 | Not cut: money + RLS |
| AR9 | Maestro flows + emulator location scripts + CI wiring (§5.8) | 2.5 | 1.5 | Lean: M1 + M3 |
| AR10 | Docs: SD section, ADR "arrival on device, events only", consent line, charter clause, data-inventory rows | 1.0 | 1.0 | |
| | **Total** | **22.5** | **19.5** | |
| | Already in PLAN.md: PAY-8 auto-close + window job (≈ 1.5), LIV-1 destination-radius auto-stop (≈ 1.0), PAY-13 disputes queue (≈ 1.0) | −3.5 | −3.5 | Overlap estimates [I] |
| | **Net new** | **≈ 19.0** | **≈ 16.0** | |

**Cut order if hours run short** (keeps APP-CONCEPT's rule intact):
1. AR9 down to M1 only (−0.5);
2. the teleport flag (−0.5);
3. the durable offline queue replaced by retry-while-open (−0.5);
4. split in the console, keeping release/refund only (−0.5).

That is a floor of **≈ 17.5 h gross / ≈ 14 h net**. Below that, the geofence (AR5) would have to go, which **changes a student decision**, so ask first.

**Scope reality:** PLAN.md is already over its slack after payments (+35–45 h) and live location (+13.5 h in PLAN, ≈ 39 h net in 09). These ≈ 16 h must be found in the same rebalancing, for example by shrinking PAY-8/PAY-9 now that wallet holds don't need 08's card-expiry machinery (T−72 h deferred auth, the hold sweeper) [I]. Decide this at the week-10 checkpoint at the latest.

### 5.6 Renaming for consistency

- APP-CONCEPT says « Arrivé »; 08 and PLAN say « Trajet terminé ».
- Use **« Arrivé »** for the trip-level button, **« Déposé(e) »** for each passenger, and **« Trajet terminé »** only as the resulting status label.
- PAY-8's trigger becomes "the arrival event (§5.2 #1–#3)" [I].

### 5.7 pgTAP tests (`supabase/tests/arrival/*.test.sql`, run by `supabase test db` [V] https://supabase.com/docs/guides/database/testing)

**Time control.** `now()` returns *"the start time of the current transaction"* and doesn't change within it [V] (https://www.postgresql.org/docs/current/functions-datetime.html). Two consequences:
- client RPCs use `now()`, and fixtures are seeded relative to it (a departure 30 min ago);
- the job functions take `p_now` (called with `now() + interval '61 min'`), and **only the owner can execute them**, so a client can never pass a fake clock.

Persona helpers such as `tests.authenticate_as()` come from a test-helpers package or a small home-made equivalent [I].

| File | Tests |
|---|---|
| 01 authz | **P-01** the trip's driver can report; **P-02** another trip's driver → `42501`; **P-03** a passenger calling `report_arrival` → `42501`; **P-04** a passenger can't confirm or contest someone else's booking; **P-05** `anon` → denied; **P-06** `authenticated` has no EXECUTE on `release_due` / `auto_close` (`has_function_privilege`) |
| 02 tiers | **P-07** a report before `departure_at` → `P0001`; **P-08** plausible time, no flags → T1, `release_at − now() = 60 min`; **P-09** before `departure + max(5 min, 0.5 × leg)` → `too_early`, T2, 24 h; **P-10** `dist_bucket = gt2000` → `far`, T2; **P-11** `mocked_seen` → T2; **P-12** passenger confirm → T0, `release_at = now()`; **P-13** a clean tap after an auto-close → T1 and `release_at` moves earlier; **P-14** a flagged event after a T1 → `release_at` = now + 24 h (never silently earlier) |
| 03 jobs | **P-15** `release_due(now + 59 min)` → still scheduled; **P-16** `release_due(now + 61 min)` → RELEASED, driver credited `release_amount`, passenger refunded the remainder, ledger journal balanced; **P-17** `auto_close(planned arrival + 2 h 1 min)` → an `auto_closed` event, T2; **P-18** a replayed `client_event_id` → 1 event row; **P-19** the final share below US$1.00 → released 0, full refund (free) |
| 04 disputes | **P-20** a contest before release → DISPUTED, and `release_due(+25 h)` leaves it held; **P-21** admin split without a reason → exception; with a reason → SPLIT, released + refunded = hold, an `audit_log` row; **P-22** a non-admin resolve → `42501` |
| 05 multi/recurring/partial | **P-23a** a trip-level « Arrivé » closes all on-board bookings, not the no-show one; **P-23b** a contest on booking A doesn't block B's release; **P-23c** a contest on occurrence 1 doesn't block occurrence 2; **P-23d** (full version) dropped at named place P → pro-rata amount rounded down to US$0.05, `partial` flag, T2 |
| 06 privacy | **P-24** evidence containing `lat` or `lng` → `23514`; *[added in verification]* **P-24b** `{"app_version":"33.8612,35.5621"}` and `{"mocked_seen":"33.86"}` → `23514`; *[pass 2]* also `{"dwell_s":33.8612}` → `23514`; **P-25** no geometry/geography or lat/lng/coord-named columns in `trip_events` or the settlement tables (`information_schema.columns`); **P-26** UPDATE/DELETE on `trip_events` → raises; **P-27** a passenger reads only their own bookings' events through the view; **P-28** an admin reading events sees buckets, and the table has no position columns (covered by P-25) |

Sample (P-08 and P-24):

```sql
begin;
select plan(3);
select tests.seed_trip('kaslik_cst', departure => now() - interval '30 min', leg_s => 1320); -- 22 min leg, hold US$1.05
select tests.authenticate_as('rami_driver');
select lives_ok($$ select public.report_arrival(array[tests.booking('maya')], 'driver_tap',
                     gen_random_uuid(), now(), '{"dist_bucket":"unknown"}') $$, 'driver reports arrival');
select is((select release_at - now() from public.booking_settlements where booking_id = tests.booking('maya')),
          interval '60 minutes', 'plausible, no flags: T1 window is 60 min');
select throws_ok($$ select public.report_arrival(array[tests.booking('maya')], 'geofence',
                     gen_random_uuid(), now(), '{"lat":33.86,"lng":35.56}') $$,
                 '23514', null, 'coordinates can never be stored as evidence');
select * from finish();
rollback;
```

`is`, `lives_ok` and `throws_ok(:sql, :errcode, :errmsg, :description)` are standard pgTAP [V] (https://pgtap.org/documentation.html).

### 5.8 Maestro flows with simulated location

**What the tools do (verified in their source):**
- Maestro `setLocation` on Android *"requires API level 31 or higher"* [V] (https://docs.maestro.dev/reference/commands-available/setlocation.md).
- Its Android driver creates an **Android test provider** (`addTestProvider`, `setTestProviderLocation`) [V] (https://github.com/mobile-dev-inc/maestro/blob/main/maestro-android/src/androidTest/java/dev/mobile/maestro/location/LocationManagerProvider.kt). **So the app sees `mocked = true`.** *[corrected in verification]* When Play Services is available it **also** puts the fused provider into mock mode (`setMockMode(true)`, `setMockLocation`) [V] (`.../location/FusedLocationProvider.kt`, `MaestroDriverService.kt` `createMockProviders`), and expo reads the fused provider. That the fused mock fixes carry the mock flag is [I]; M1 checks it. *[resolved in verification, pass 2: **[V]**. Google's docs say FLP mock locations reach clients *"marked as a mock location"*. Maestro only enables the mock providers at the **first** `setLocation`/`travel` (`AndroidDriver.kt` lines 660–670) and disables them only in `close()`. While mock mode is on, the FLP *"will only report locations set through setMockLocation"*, for every app on the device (https://developers.google.com/android/reference/com/google/android/gms/location/FusedLocationProviderClient)]*. Each mock fix has accuracy 1 m, no speed, and **the last point is re-sent every 2 s** (`UPDATE_INTERVAL_IN_MILLIS = 2000L`) until the next command [V].
- `travel` interpolates **50 steps per segment** at `speed` in **metres per second** (`speedMPS`) [V] (https://github.com/mobile-dev-inc/maestro/blob/main/maestro-orchestra/src/main/java/maestro/orchestra/geo/Traveller.kt).
- `setAirplaneMode` works *"on Android only"* [V] (https://docs.maestro.dev/reference/commands-available/setairplanemode.md).

**The flows** (the seed script creates trips relative to the current time and uses the demo-profile windows):

| Flow | Device | What it proves | Build |
|---|---|---|---|
| **M1 `arrival_geofence_android`** | Emulator, driver « Rami » | Approach mode *[pass 2: `distanceInterval 0`]* + dwell fire an event; the mock flag gives T2 (the anti-spoofing path); **nothing blocks** | Full + lean |
| M2 `arrival_tap_no_share` | Emulator, driver, sharing off | Tap at a plausible time → T1; then as passenger « Maya » the card shows « versée dans 1 min » (demo profile) and the job releases it | Full |
| **M3 `passenger_contest`** | Emulator, passenger | « Contester » → « Paiement en attente d'examen »; the console shows the dispute (Playwright or by hand) | Full + lean |
| M4 `arrival_offline_android` | Emulator, driver | Airplane mode on → tap « Arrivé » → « En attente de réseau » → off → « Arrivée enregistrée »; the server holds one event | Full |
| CI step: clean geofence path | Emulator console | `adb emu geo fix <lng> <lat>` feeds the emulated GPS instead of a test provider, so `mocked` should be false and the result T1 [I]; verify in the LIV-1 spike | Full |
| iOS video lane | Simulator | `xcrun simctl location … start` waypoints (09 §5); expo exposes no iOS mock flag, so T1 [V, §3.2] | W8.3 / W12.4 |

M1 (coordinates come from the seed fixture's named places through `-e`, never hard-coded):

```yaml
# maestro test -e PICKUP="<lat>, <lng>" -e MID="<lat>, <lng>" -e GATE_A="<lat>, <lng>" -e GATE_B="<lat>, <lng>" arrival_geofence_android.yaml
appId: lb.usj.covoiturage.staging
---
- launchApp: { permissions: { location: allow } }
- runFlow: ../common/login_driver_rami.yaml
- setLocation: { latitude: "${PICKUP_LAT}", longitude: "${PICKUP_LNG}" }   # [corrected in verification, pass 2] mock the
                                     # position BEFORE sharing starts. Maestro turns mock mode on only at its first location
                                     # command, so without this step the first fix would be the emulator's own GPS position,
                                     # and the jump to PICKUP would raise `teleport` even at 40 m/s [I]. Add -e PICKUP_LAT/-e PICKUP_LNG
- tapOn: "Trajet du jour"
- tapOn: "Partager ma position"
- tapOn: "Partager ma position"                                 # affirmative button on the 09 disclosure sheet
- travel: { points: ["${PICKUP}", "${MID}", "${GATE_A}"], speed: 40 }    # m/s. [corrected in verification] was 200 m/s,
                                                                          # which is > the 55 m/s teleport threshold and so
                                                                          # also raised `teleport`; 40 m/s isolates the mock path
- travel: { points: ["${GATE_A}", "${GATE_B}"], speed: 0.12 }             # GATE_B ≈ 9 m away: ~75 s of crawling = dwell
- extendedWaitUntil: { visible: "Arrivée détectée", timeout: 30000 }
- assertVisible: "Position simulée détectée"                   # Maestro = Android test provider → mocked → T2
- assertVisible: "Participation versée dans 3 min sauf contestation"   # demo-profile T2 window
```

**Flake guards [I]:**
- the second `travel` segment is what exercises approach mode: with `distanceInterval: 25` it would deliver no fixes, so M1 **fails if approach mode is broken**, which is the point; *[corrected in verification]* read "the Android `distanceInterval: 0`" for "approach mode". Maestro drives the app **in the foreground**, where a task restart works, so M1 could never have caught the background `ForegroundServiceStartNotAllowedException` (§1.3). Add a variant that sends the app to the background (`pressKey: Home`) before the `travel` and asserts the event server-side (console or DB) [I];
- use generous `extendedWaitUntil` timeouts on CI emulators;
- *[added in verification, pass 2]* run the `adb emu geo fix` clean-path step on a fresh emulator boot, or only after a Maestro run that **exited normally**. A crashed run can leave the FLP in mock mode, where it reports only mock locations to every app, so `geo fix` would deliver **no** fixes and the step would fail for the wrong reason [I, from Google's `setMockMode` docs];
- the seed script resets the trip before each run.

### 5.9 The demo moment (about 30 s, fits S8 in PLAN)

1. The emulator driver « arrives » at CST.
2. The passenger phone shows « Rami a signalé votre arrivée · Participation versée dans 1 min (fictif) · [Contester] ».
3. The console shows the event: « source : géorepérage sur l'appareil · distance ≤ 150 m · **aucune coordonnée enregistrée** ».
4. Replay with the Maestro-driven route: « Position simulée détectée → délai de contestation 24 h ».

This is a security story the organiser can check live, and it reuses the S12 live-location recording.

---

## 6. Risks

| # | Risk | L / I | Mitigation |
|---|---|---|---|
| R-A1 | A stopped car gets no fixes (Android distance filter [V]; iOS stationary behaviour [U]), so the dwell never completes | M / M | Approach mode (`distanceInterval 0` within 1 km); the driver prompt on entering the radius; M1 catches a regression; spike in LIV-1. *[corrected in verification]* On Android use `distanceInterval 0` for the whole share, because a restart from the background throws [V]; the approach-mode restart is iOS only; add a backgrounded M1 variant. *[pass 2]* iOS too: `distanceInterval 0` throughout plus `deferredUpdatesInterval 10000`, with no re-register, and keep 09's `pausesUpdatesAutomatically: false`. The code default is `true`, and with When In Use a pause ends updates until the app is relaunched [V] |
| R-A2 | Drivers forget « Arrivé » and don't share, so they are paid about 26 h after planned arrival and complain | M / M | Reminder at + 30 min; the geofence when sharing; the copy says « Touchez Arrivé pour être remboursé en 1 h » |
| R-A3 | A ride that didn't happen is released because the passenger ignored the push | L / M | The driver-no-show button at T+15; the arrival push; the 7-day report; caps (08); small amounts |
| R-A4 | Mock-flag false positives (a user has a mock-location app selected) | L / L | T2 only, never a block; a help text explaining how to clear it |
| R-A5 | Undetectable spoofing (rooted or LSPatch-repackaged phones [V]; iOS [V]) | M / L | Location is a plausibility aid; the passenger window decides; Play Integrity on the go-live list |
| R-A6 | Scope: ≈ 16 h net on top of an already over-committed plan | H / H | The lean version; the §5.5 cut order; take hours from 08's card-expiry machinery, which a wallet no longer needs |
| R-A7 | The wallet partner imposes its own claim or dispute process (BD 13790: 15 days [V, 08]) | M / M | Windows in `settlement_settings`; a capability flag in the adapter; a go-live checklist item |
| R-A8 | Coordinates leak through the event path (a debug log, a GET parameter, a new column) | L / H | The evidence CHECK (P-24), the schema test (P-25), POST only, the extended G-Live grep test |
| R-A9 | Maestro timing flakiness on CI emulators | M / L | Demo-profile windows, generous waits, a reset seed; M1 and M3 are the only must-pass flows |

---

## 7. Open questions

### For the student (defaults in bold)

1. **Contest windows:** **1 h for a clean arrival, 24 h for anything flagged or for no signal at all**? Or one single window?
2. **Nobody acts:** auto-close at **planned arrival + 2 h**, then release **24 h later** (the driver is paid the next day if they never tap)?
3. **Partial trips:** **admin review (lean)**, or automatic pro-rata by named place (full, +1.5 h)?
4. **Mock location:** **flag and extend the window, never block**?
5. **Driver reminder** at planned arrival + 30 min: **yes**?
6. **Post-release report** within **7 days**, with reversal only by an admin if the wallet partner allows it?
7. **Labels:** **« Arrivé »** (trip), **« Déposé(e) »** (passenger), « Trajet terminé » only as a status?
8. The passenger's in-app « Vous êtes arrivé(e) ? » banner from the live map (+0.5 h): **later (v1.1)**?

### For USJ (merge into `../questions-for-el-bitar.md` next to item 4 / Q-P2)

- **Q-P9:** Which USJ office owns payment disputes, and with what service level? (Default: STI moderators, 5 working days.)
- **Q-P10:** Does USJ accept "released on arrival, with a 1 h contest window" as the moment the *participation aux frais* is due? And will the licensed partner's own claim rules (BD 13790) take precedence?
- **Q-C10+:** Add to the live-location question: the position is also used **on the device only** to detect arrival, and only the event is stored. Is that acceptable to USJ's DPO?

---

## 8. Sources read in this pass (2026-09-26)

**Android, Google Play**
- https://developer.android.com/develop/sensors-and-location/location/geofencing: 100–150 m minimum radius, DWELL / loitering delay, latency, the background-location requirement, Wi-Fi accuracy
- https://github.com/aosp-mirror/platform_frameworks_base/blob/android14-release/location/java/android/location/Location.java: `isMock()` / `isFromMockProvider()` javadoc
- https://developer.android.com/google/play/integrity/verdicts
- https://developer.android.com/google/play/integrity/setup: Cloud project mandatory, 10,000/day, a quota increase requires Play availability
- https://github.com/Xposed-Modules-Repo/io.github.khalil212002.unmockgps: mock-flag bypass

**Apple**
- https://developer.apple.com/documentation/corelocation/cllocationsourceinformation/issimulatedbysoftware (read through the JSON endpoint)
- https://developer.apple.com/forums/thread/803179: Apple DTS, Oct 2025
- https://developer.apple.com/documentation/corelocation/cllocation/speed: a negative value means invalid

**Expo SDK 57 (source and docs)**
- https://docs.expo.dev/versions/latest/sdk/location/: `mocked` (Android only), `distanceInterval`, `timeInterval`, `speed`
- https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/records/LocationResults.kt
- https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationHelpers.kt
- https://github.com/expo/expo/tree/sdk-57/packages/expo-location/ios: `EXLocation.m`, `Convertibles+CLLocation.swift` and `TaskConsumers/EXLocationTaskConsumer.m`, grepped: no `sourceInformation`; `distanceFilter` defaults to `kCLDistanceFilterNone`

**Maestro**
- https://docs.maestro.dev/reference/commands-available/setlocation.md
- https://docs.maestro.dev/reference/commands-available/travel.md
- https://docs.maestro.dev/reference/commands-available/setairplanemode.md
- https://github.com/mobile-dev-inc/maestro/blob/main/maestro-android/src/androidTest/java/dev/mobile/maestro/location/LocationManagerProvider.kt
- https://github.com/mobile-dev-inc/maestro/blob/main/maestro-orchestra/src/main/java/maestro/orchestra/geo/Traveller.kt
- https://github.com/mobile-dev-inc/maestro/blob/main/maestro-orchestra-models/src/main/java/maestro/orchestra/Commands.kt: `TravelCommand(points, speedMPS)`, no timeout field

**Database and testing**
- https://supabase.com/docs/guides/cron
- https://supabase.com/docs/guides/database/testing
- https://supabase.com/docs/guides/database/extensions/pgaudit
- https://supabase.com/docs/guides/telemetry/logs (search snippet only)
- https://pgtap.org/documentation.html
- https://www.postgresql.org/docs/current/functions-datetime.html

**Routing, accuracy, precedent**
- https://project-osrm.org/docs/v5.24.0/api/: route `duration` / `distance`
- https://www.gps.gov/gps-accuracy: 4.9 m under open sky
- https://legal.blablacar.com/en-gb/terms-and-conditions/: the 1 h complaint period; 15-min no-show rules

**Earlier tracks relied on:** `04` (OSRM free-flow times, the detour flow, the stored route), `08` (state machine, ledger, disputes, caps, BD 13790 claim period), `09` (the live task, stop rules, privacy rules, disclosure sheet), `PLAN.md` (PAY-8/9/13, LIV-1, D42, D63, N3).

**Not verified or not reachable in this pass:**
- whether iOS keeps delivering fixes to a stationary car with `distanceFilter` = none;
- whether `adb emu geo fix` fixes arrive with `mocked = false` in expo-location;
- whether Supabase API logs keep request bodies *[resolved in verification: no body field in the `edge_logs` schema, but IP-derived `request.cf.latitude/longitude` are logged]*;
- whether OSRM per-leg durations match the sum used here *[resolved in verification: `RouteLeg.duration` exists, N waypoints → N − 1 legs]*;
- *[added in verification]* whether the fused provider's mock fixes (Maestro `setMockMode`) arrive with `mocked = true` *[resolved in pass 2: yes, per Google's `setMockLocation` docs]*;
- *[added in verification]* whether iOS honours an approach-mode re-register while the app is in the background *[moot after pass 2: approach mode is dropped; in code a re-register is an in-place `setOptions`, which resets any option it doesn't repeat]*;
- *[added in pass 2]* the content of BDL Intermediate Circular No. 777 (21 Sep 2026), which amends BD 13790. The BDL site refuses automated fetches (HTTP 403) and no copy was found;
- the wallet partner's own dispute and retention rules;
- the hour figures, which are estimates.

---

## Verification (adversarial fact-check)

Sat 2026-09-26. Method: tried to refute the 15 claims that carry the design (OS behaviour, source-code facts, legal texts, partner capabilities, logs, numbers) against primary sources. For expo-location (`sdk-57`), Maestro (`main`), AOSP (`android14-release`) and LSPatch (`master`), the raw source files were downloaded and grepped at the cited lines. The BDL and Law 81/2018 PDFs were downloaded and read as text. Read-only: nothing was signed up for, logged in to, submitted or sent.

**Verdict: the document is sound on its facts, but 6 of 15 claims were wrong or overstated. One is a design fault: the Android "approach mode" restart cannot work while the driver's app is in the background, which is the normal case. It is fixed by running the Android task with `distanceInterval: 0` for the whole share.** The rest were over-strong privacy guarantees (the evidence CHECK, the platform logs), a wrong anti-tamper inference (LSPatch), a test-design slip (M1 at 200 m/s) and loose legal wording (BD 13790's 15 days). All are fixed inline and marked *[corrected in verification]*.

| # | Claim (section) | Verdict | Correction | Source |
|---|---|---|---|---|
| 1 | Android geofencing: 100–150 m minimum radius; `ACCESS_BACKGROUND_LOCATION` for API 29+; latency usually < 2 min; Wi-Fi 20–50 m; DWELL / loitering delay. GPS 4.9 m under open sky (§1.3) | **Upheld [V]** | None. Context: stationary-device latency can reach 6 min; 100 geofences per app | https://developer.android.com/develop/sensors-and-location/location/geofencing · https://www.gps.gov/gps-accuracy |
| 2 | BlaBlaCar: passengers have 1 h to complain after the trip; 15-min no-show wait (§2.1) | **Upheld [V]** | None. The terms in force are dated 15 Jun 2026, and the release to the driver follows "express or tacit confirmation", the same pattern as T1 | https://legal.blablacar.com/en-gb/terms-and-conditions/ |
| 3 | expo Android: `distanceInterval` → `setMinUpdateDistanceMeters` (lines 49–53); Balanced 100 m / 3 s, High 50 m / 2 s (lines 134–140); the background task uses the same request (§1.3) | **Upheld [V]** | None. Line 52; lines 136–137; `LocationTaskConsumer.kt` line 150 calls `prepareLocationRequest` | https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationHelpers.kt |
| 4 | "Approach mode": within 1 km, **restart the task** with `distanceInterval: 0` (§0.3, §1.3, §5.4) | **Refuted [V] (Android)** | `startLocationUpdatesAsync` with `foregroundService` throws `ForegroundServiceStartNotAllowedException` when `!AppForegroundedSingleton.isForegrounded` (lines 326–327); the flag goes false on `OnActivityEntersBackground` (lines 381–382). Without `foregroundService` it needs the background permission 09 refuses (line 323). **Fix:** Android runs `distanceInterval: 0` for the whole share (the 10 s `timeInterval` keeps a moving car's cost the same) and throttles broadcasts in JS. The iOS re-register has no foreground guard (`LocationModule.swift` 227–243), so it can stay there, [U] on hardware. **09's `distanceInterval: 25` must change for Android** | https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationModule.kt · `LocationExceptions.kt` line 57 |
| 5 | Android mock flag: expo `mocked` ← `isFromMockProvider` (LocationResults.kt 104–113); AOSP deprecates it for `isMock()` and ties it to a *test provider*; UnMock GPS forces both to `false` on Android 9+ (§3.2) | **Upheld [V]** | None. Line 112; AOSP lines 778–811; the repo says Android 9.0 (API 28)+ | https://github.com/aosp-mirror/platform_frameworks_base/blob/android14-release/location/java/android/location/Location.java · https://github.com/Xposed-Modules-Repo/io.github.khalil212002.unmockgps |
| 6 | "LSPatch repackages the app … a signature check would catch that" [I] (§3.2) | **Refuted [V]** | LSPatch's CLI has `--sigbypasslv` (levels 1 = PackageManager, 2 = PM + `openat`, default 0), and its loader swaps in the original signature. An in-app check catches only the default. Rely on server-verified Play Integrity (roadmap), and the passenger window meanwhile. The repo has been archived since 13 Dec 2023 | https://github.com/LSPosed/LSPatch/blob/master/patch/src/main/java/org/lsposed/patch/LSPatch.java (line 78) |
| 7 | iOS: expo exposes no `sourceInformation`; `isSimulatedBySoftware` (iOS 15+) is set only for Xcode/Core Location simulation, not third-party spoofers (Apple DTS, Oct 2025) (§3.2) | **Upheld [V]** | None. A grep of all 29 SDK-57 iOS source files finds 0 hits for `sourceInformation` / `isSimulated`. A second forum thread (797864) reports the same miss for PC-based spoofers | https://developer.apple.com/forums/thread/803179 · https://developer.apple.com/documentation/corelocation/cllocationsourceinformation/issimulatedbysoftware |
| 8 | Play Integrity: Cloud project mandatory; 10,000 requests/day; a quota increase needs Play availability; verdict texts for hooking/root and `UNRECOGNIZED_VERSION` (§3.2) | **Upheld [V]** | Nuance: the quota is per Cloud project number, not per app. A build installed outside Play gets `UNRECOGNIZED_VERSION`, and an emulator gets an empty device verdict, so it can't be demoed on the MVP setup (which the doc already says) | https://developer.android.com/google/play/integrity/setup · https://developer.android.com/google/play/integrity/verdicts |
| 9 | Maestro: `setLocation` needs API 31+; the Android driver uses a *test provider* → `mocked = true`; `travel` = 50 steps per segment, speed in m/s; `setAirplaneMode` Android only (§5.8) | **Upheld, incomplete [V]** | Maestro also puts the **fused** provider in mock mode (`setMockMode`/`setMockLocation`) when Play Services is present, and that is what expo reads; that its fixes carry the mock flag is [I]. Mock fixes have accuracy 1 m and no speed (expo reports `0`), and the last point is re-sent every 2 s. The travel docs' `speed: 150000` = "150 km/s" confirms m/s | https://docs.maestro.dev/reference/commands-available/setlocation.md · https://github.com/mobile-dev-inc/maestro/blob/main/maestro-orchestra/src/main/java/maestro/orchestra/geo/Traveller.kt · `maestro-android/.../MaestroDriverService.kt` |
| 10 | M1 isolates the mock path (T2 via `mocked`) and "fails if approach mode is broken" (§5.8) | **Corrected [V/I]** | At `speed: 200` m/s the drive exceeds the 55 m/s teleport threshold, so `teleport` fires too. Changed to 40 m/s. M1 runs with the app in the **foreground**, so it could not catch finding #4; add a backgrounded variant (`pressKey: Home`) | Traveller.kt (sleep = distance ÷ speed ÷ 50); §2.1 teleport setting |
| 11 | "A DB CHECK rejects any other key, so `lat`/`lng` cannot be stored even by mistake"; "any value outside the buckets" (§0.6, §4.3, §5.3) | **Overstated [V, SQL read]** | The CHECK checked keys and two bucket values only. `app_version` was free text and the booleans / `dwell_s` weren't type-checked, and `::int` on a non-integer raised `22P02`, not `23514`. Fixed: `jsonb_typeof` checks, a nested `CASE` guard, a semver pattern on `app_version`; new test P-24b | §5.3 as written; https://www.postgresql.org/docs/current/functions-json.html |
| 12 | Supabase `edge_logs` keep URLs; whether bodies are logged is [U]; with POST-only, "no coordinate in any log" (§4.1, §4.3) | **Partly refuted [V]** | The bodies question resolves in our favour: the schema has `request.url` / `path` / `search` and **no body field**. But on **Supabase Cloud** every request also logs Cloudflare IP geolocation `request.cf.latitude` / `longitude` / `city`. It is coarse, not GPS, but it breaks "no coordinate in any log" literally. Record it in `data-inventory.yaml`; the self-hosted VPS path doesn't have it unless it sits behind a Cloudflare proxy [I] | https://supabase.com/docs/guides/observability/log-field-reference |
| 13 | "BD 13790 gives the licensed provider's consumer claims 15 days" (§2.4, R-A7) | **Imprecise [V]** | Art. 29(3)(c) sets a **deadline for the provider**: notify the customer of the outcome *within 15 days at most* of receiving the claim. It is not a filing window, so our 1 h / 24 h windows and the 5-working-day admin target fit inside it. The PDF excludes the amendments of Intermediate Circular No. 777 of **21 Sep 2026**, so re-read it before the pitch [U] | https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_13790_EN%C2%A711334_3.pdf (p. 13) |
| 14 | Law 81/2018 Art. 88: the notice must state the purposes, so the arrival sentence is required (§4.4) | **Upheld [V]** | None. Art. 88 lists 6 items, the second being the "objectives of the processing", and requires them in the collection forms | https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf |
| 15 | Tooling and numbers: `now()` fixed per transaction; `make_interval(secs => double)`; pgTAP `throws_ok(:sql, :errcode, :errmsg, :description)`; Supabase Cron "every second to once a year", ≤ 8 concurrent, ≤ 10 min; `pgaudit.log_parameter` not configurable; OSRM `duration` in float seconds; 142,250 LBP/L → US$5.40 (2 in the car); effort sums; 31 pgTAP assertions | **Upheld [V]** | OSRM per-leg `RouteLeg.duration` moves from [I] to **[V]**. Fuel: 2,845,000 LBP / 20 L on 25 Sep 2026 [V-s, Al Jadeed]; 85 km × 8 L/100 × 142,250 ÷ 89,500 ÷ 2 ≈ US$5.40. Effort columns sum to 22.5 / 19.5; net 19.0 / 16.0; floor 17.5 / 14 | https://www.postgresql.org/docs/current/functions-datetime.html · https://pgtap.org/documentation.html · https://supabase.com/docs/guides/cron · https://supabase.com/docs/guides/database/extensions/pgaudit · https://project-osrm.org/docs/v5.24.0/api/ · https://www.aljadeed.tv/news/localnews/590141/lebanons-latest-fuel-price-update/en |

**Context found on the way (not a claim of this file, but APP-CONCEPT asks for it).** BD 13790 Art. 35 sets the **legal wallet limits** for a licensed Category A (e-money) provider. For natural persons: a balance of at most **US$3,000** at any time, and at most **US$10,000 a month** paid into the wallet, non-revolving [V, same PDF, p. 16]. These are the ceilings APP-CONCEPT's "maximum balance set by the legal limits" should point to; the wallet track owns them. They are far above any seat amount, so the fraud-exposure bound in §3.1 still comes from 08's app caps, not from the law.

**Effort impact of the corrections [I]:** about +0.5 to +0.75 h (evidence type checks in AR1, broadcast throttling in AR5 minus the Android restart logic, and a backgrounded M1 variant in AR9). This is not added to §5.5; absorb it within the cut order.

**Still [U] after this pass:** iOS delivery to a stationary car, and iOS honouring a background re-register (hardware spike); whether fused-provider mock fixes carry `mocked = true` (M1 will show it); whether `adb emu geo fix` fixes are unflagged; the Circular 777 amendments to BD 13790; the wallet partner's own dispute rules.

### Second pass (re-run, Sat 2026-09-26)

Method: a fresh adversarial pass over the 15 claims that matter most, **including the corrections made by the first pass**. The raw source files were downloaded again and grepped: expo-location and expo-task-manager `sdk-57` (Android and all 30 iOS files), Maestro `main` (`MaestroDriverService.kt`, `AndroidDriver.kt`, `FusedLocationProvider.kt`, `Traveller.kt`), AOSP `Location.java` (`android14-release`), LSPatch `master` plus the GitHub API. The BD 13790 PDF (created 23 Sep 2026, 52 pages) and the Law 81/2018 PDF were extracted with `pdftotext`. Primary docs were re-read at Google Play services, Android, Apple (DocC JSON), Supabase, Cloudflare, Maestro, OSRM, pgTAP, gps.gov and BlaBlaCar. No database was run: the SQL findings come from reading the code. Read-only: nothing was signed up for, logged in to, submitted or sent.

**Verdict: the facts hold. 11 of 15 claims are upheld, with one old [I] now [V]. 3 more are wrong or overstated, 1 is unverifiable, and there are 2 minor outdated details.** The most important new finding is on the iOS side of the first pass's own fix. Its iOS "approach mode" re-register would silently turn `pausesUpdatesAutomatically` back on (the code default is `true`) just as the car stops, and with When In Use a pause ends location updates until the app is relaunched. The fix is simpler than the design: `distanceInterval: 0` on **both** platforms and no re-register. The second finding is that M1 at 40 m/s still raises `teleport`, because Maestro mocks the location only from its first location command. The third is that the "type-checked" evidence CHECK still admitted a coordinate in `dwell_s`. All three are fixed inline and marked *[corrected in verification, pass 2]*.

| # | Claim (section) | Verdict | Correction / note | Source |
|---|---|---|---|---|
| 1 | Android geofencing: 100–150 m minimum radius, `ACCESS_BACKGROUND_LOCATION` for API 29+, latency usually < 2 min, Wi-Fi 20–50 m, DWELL / loitering delay; GPS 4.9 m under open sky (§1.3) | **Upheld [V]** | Exact quotes re-read; up to 6 min when stationary; 100 geofences per app | https://developer.android.com/develop/sensors-and-location/location/geofencing · https://www.gps.gov/gps-accuracy |
| 2 | BlaBlaCar: 1 h complaint period; 15 min no-show wait (§2.1) | **Upheld [V]** | Terms *"in force from June 15th 2026"* | https://legal.blablacar.com/en-gb/terms-and-conditions/ |
| 3 | `distanceInterval` → `setMinUpdateDistanceMeters`, so a stopped car gets no fixes; `distanceInterval: 0` fixes it (§1.3) | **Upheld [V]** | Google: an update that is *"not at least the specified distance away … will not be delivered"*. A 0 is honoured, because `options.distanceInterval?.let` overrides the accuracy preset (`LocationHelpers.kt` lines 116–118), and the task consumer uses the same request (`LocationTaskConsumer.kt` line 150) | https://developers.google.com/android/reference/com/google/android/gms/location/LocationRequest.Builder · https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationHelpers.kt |
| 4 | Android: `startLocationUpdatesAsync` with `foregroundService` throws from the background (§0.3, first-pass fix) | **Upheld [V]** | Lines 326–327, the flag reset at 381–382, and the message at `LocationExceptions.kt` line 57, all confirmed | https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationModule.kt |
| 5 | iOS: "no such guard, so a re-register near the drop-off stays possible" (§0.3, §1.3, §5.4, R-A1) | **Overstated [V, source + Apple]** | A re-register calls `setOptions` on the running consumer (`EXTaskService.m` lines 101–105), and that re-reads every option with its defaults. `pausesUpdatesAutomatically` defaults to **true** in code (`EXLocationTaskConsumer.m` line 73), although the expo docs say `false`. Apple: with in-use authorization a pause *"ends access to location changes until the app launches again"*. **Fix:** no re-register on either platform; iOS runs `distanceInterval: 0` + `deferredUpdatesInterval: 10000` (background batches every 10 s), keeping 09's `pausesUpdatesAutomatically: false` and `AutomotiveNavigation`. Approach mode is removed from §5.4 | https://github.com/expo/expo/blob/sdk-57/packages/expo-location/ios/TaskConsumers/EXLocationTaskConsumer.m · https://github.com/expo/expo/blob/sdk-57/packages/expo-task-manager/ios/EXTaskManager/EXTaskService.m · https://developer.apple.com/documentation/corelocation/cllocationmanager/pauseslocationupdatesautomatically |
| 6 | Android mock flag: expo `mocked` ← `isFromMockProvider` (line 112), AOSP deprecation, `speed` ← `location.speed` (line 155) so a mock fix reports 0; UnmockGPS forces `false` on API 28+; LSPatch `--sigbypasslv` (§3.2) | **Upheld [V]** | AOSP `getSpeed()` returns the stored field, 0 when unset. UnmockGPS also injects accuracy 5.0 m, which **passes our 50 m gate**. LSPatch `archived: true`, last push 13 Dec 2023 | `LocationResults.kt` · https://github.com/aosp-mirror/platform_frameworks_base/blob/android14-release/location/java/android/location/Location.java · https://github.com/Xposed-Modules-Repo/io.github.khalil212002.unmockgps · https://github.com/LSPosed/LSPatch |
| 7 | Maestro fused-provider mock fixes carry `mocked = true` [I] (§0.5, §5.8) | **Resolved → [V]** | Google: when a `setMockLocation` location reaches FLP clients *"it will be marked as a mock location"*. Also: mock mode *"affects all location clients"*, and the FLP then *"will only report locations set through setMockLocation"* | https://developers.google.com/android/reference/com/google/android/gms/location/FusedLocationProviderClient |
| 8 | M1 at 40 m/s "isolates the mock path" (§5.8, first-pass fix) | **Refuted [V source → I outcome]** | Maestro turns mock mode on lazily at the **first** `setLocation`/`travel` (`AndroidDriver.kt` lines 660–670), and the flow starts sharing before that. So the first fix is the emulator's own GPS, and the jump to PICKUP trips the 55 m/s check. **Fix:** a `setLocation` to PICKUP before « Partager ma position ». Also, a crashed Maestro run can leave the FLP in mock mode, which starves the later `adb emu geo fix` step (flake guard added) | https://github.com/mobile-dev-inc/maestro/blob/main/maestro-client/src/main/java/maestro/drivers/AndroidDriver.kt · `MaestroDriverService.kt` (`close()` → `disableLocationUpdates`) |
| 9 | iOS: expo exposes no `sourceInformation`; `isSimulatedBySoftware` is set only for Core Location / Xcode simulation (§3.2) | **Upheld [V]** | 0 hits across the 30 SDK-57 iOS files; DTS answer (Oct 2025) re-read; iOS 15+ per the DocC metadata | https://developer.apple.com/forums/thread/803179 · https://developer.apple.com/documentation/corelocation/cllocationsourceinformation/issimulatedbysoftware |
| 10 | Play Integrity: Cloud project mandatory; 10,000/day; an increase needs Play availability; empty device verdict on hooking/root (§3.2) | **Upheld [V]** | The quota is *"tied to the associated Cloud Project Number"*; an emulator that fails the checks gets an empty verdict | https://developer.android.com/google/play/integrity/setup · https://developer.android.com/google/play/integrity/verdicts |
| 11 | Supabase `edge_logs`: no body field; IP-derived `request.cf.latitude/longitude` (§4.1, §4.3) | **Upheld, incomplete [V]** | The same schema logs the **client IP** (`cf-connecting-ip`, `x-real-ip`); add it to `data-inventory.yaml`. Cloudflare's matching header names are `cf-iplatitude` / `cf-iplongitude`, which confirms the values come from the IP | https://supabase.com/docs/guides/observability/log-field-reference · https://developers.cloudflare.com/rules/transform/managed-transforms/reference/ |
| 12 | The corrected CHECK "type-checks every value, so no allowed key can carry a coordinate string" (§0.6, §4.3, §5.3) | **Still overstated [I, SQL read]** | `dwell_s` accepted any number from 0 to 600 (`33.8612`, `35.5621`), and the semver pattern admits `33.861.3556`. **Fix:** `dwell_s % 10 = 0` (the §4.2 spec); P-24b gets `{"dwell_s":33.8612}`. The CHECK stops accidents, not a modified client (already conceded in §4.1). Minor: `jsonb_object_keys` on a non-object can raise `22023` before the `jsonb_typeof` test; it is still rejected, only with a different code | §5.3 as written; https://www.postgresql.org/docs/current/functions-json.html |
| 13 | BD 13790 Art. 29(3)(c): the provider decides claims *"within 15 days at most"*; Art. 35: US$3,000 balance / US$10,000 a month for natural persons, non-revolving; the PDF excludes Intermediate Circular 777 of 21 Sep 2026 (§2.4, verification context) | **Upheld [V]; Circular 777 [U]** | Decision dated 9 Jan 2026 (Governor Karim Souaid). "p. 13" and "p. 16" are the **printed** page numbers (PDF pages 14 and 17). What Circular 777 amends is unknown: bdl.gov.lb returns 403 to automated fetches and no copy was found. Re-read it by hand before the pitch | https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_13790_EN%C2%A711334_3.pdf |
| 14 | "A wallet hold never expires, so a dispute can wait for a human" (§0.2) | **Unverifiable for production [U]** | True of the MockWallet by construction. No source shows that a licensed Lebanese partner offers holds at all (08 found none publicly), let alone non-expiring ones. Make it an adapter capability and a go-live checklist item | APP-CONCEPT §3; 08-payments.md |
| 15 | Tooling and numbers: `now()` fixed per transaction; pgTAP `throws_ok(:sql, :errcode, :errmsg, :description)` with a NULL message; Supabase Cron (every second to yearly, ≤ 8 concurrent, ≤ 10 min); `pgaudit.log_parameter` not configurable; OSRM `RouteLeg.duration` in float seconds, legs between waypoints; `adb emu geo fix <lng> <lat>`; Law 81/2018 Art. 88; 142,250 LBP/L → US$5.40; effort sums; "about 31" pgTAP assertions | **Upheld [V], 2 minor fixes** | pgTAP: *"pass NULL as the third argument"* is documented. Fuel: 95-octane 2,845,000 LBP / 20 L on 25 Sep 2026 [V-s, secondary media]. **Minor:** the US$5.40 assumes the old 8 L/100 km default that APP-CONCEPT replaced (noted in §3.1), and the assertion count is now **32** after P-24b (§0.7). Effort columns re-summed: 22.5 / 19.5, net 19.0 / 16.0, floor 17.5 / 14.0 | https://www.postgresql.org/docs/current/functions-datetime.html · https://pgtap.org/documentation.html · https://supabase.com/docs/guides/cron · https://supabase.com/docs/guides/database/extensions/pgaudit · https://project-osrm.org/docs/v5.24.0/api/ · https://developer.android.com/studio/run/emulator-console · https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf · https://www.aljadeed.tv/news/localnews/590141/lebanons-latest-fuel-price-update/en |

**Effort impact of pass 2 [I]:** about −0.25 h net. Dropping approach mode on iOS removes the re-register code from AR5, and the `dwell_s` check (AR1) and the M1 `setLocation` step (AR9) are a few minutes each. §5.5 is not changed.

**Tell the 09 track:** the live task changes to `distanceInterval: 0` on both platforms, with iOS `deferredUpdatesInterval: 10000` and a JS broadcast throttle (skip a fix that moved < 25 m). Any later change of options must repeat the **full** 09 options object, because the iOS consumer resets anything it doesn't receive.

**Still [U] after pass 2:** whether iOS keeps delivering fixes to a stationary car with `distanceFilter` = none and auto-pause off (hardware spike); whether `adb emu geo fix` fixes arrive unflagged; what Circular 777 changes in BD 13790; whether the wallet partner has holds, and its dispute and retention rules; the hour figures.
