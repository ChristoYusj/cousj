# 09: Live location, women-only rides and the emergency screen

| | |
|---|---|
| Prepared | Sat 2026-09-26, for a solo USJ entrant (Expo SDK 57 / React Native + Supabase) |
| Binding inputs | `../APP-CONCEPT.md` (26 Sep decisions, **these win**), `../00-brief-verbatim.md`, `07-synthesis.md` (APP-CONCEPT overrides it on live location, women-only, iOS fallback and budget) |
| Student decisions implemented here | Live location is **opt-in**. The driver's position is visible **only to accepted passengers**, from **T−15 min before pickup until the trip ends**, and is **not stored**. Women-only is **on, as an optional filter**: gender is optional and private, and eligibility is enforced by the server. An **emergency screen** calls 112 and shares the trip details. iOS may be shown **only through simulator videos**. |
| Legend | **[V]** verified in this pass (the source was read, URL given) · **[V, 0x]** verified in an earlier track · **[I]** inferred · **[U]** unknown, so it needs a spike or a question |
| Method | Primary docs (Expo, Android, Apple, Google Play, Supabase, Maestro, Xcode release notes) plus the **Expo SDK 57 source code** (`expo/expo@sdk-57`, expo-location 57.0.20), because what the library actually checks decides the permission question. Read-only. Nothing was signed up for, logged in to or sent. |

---

## 0. Short answer

1. **No background-location permission is needed on either platform.** The expo-location SDK 57 source says so explicitly:
   - **Android** starts `startLocationUpdatesAsync` with **foreground permission only**, as long as `foregroundService` is set and the app is in the foreground at the moment of the call;
   - **iOS** checks only **When In Use**, plus the `location` background mode in Info.plist.

   So: **no `ACCESS_BACKGROUND_LOCATION`, no iOS "Always"**, and a foreground service started by the driver's tap. [V, source §1.1]
2. **Transport:** Supabase Realtime **Broadcast on a private channel per sharing session** (`live:<random uuid>`), authorised by RLS on `realtime.messages`. Client broadcasts are **never written to the database** [V]. Only the session start/stop metadata is logged, never coordinates.
3. **Privacy guard rails:**
   - server-checked window: start ≥ pickup − 15 min, hard cap of 2 h;
   - automatic stop at the last drop-off;
   - no trail or history on the map;
   - a new topic on every start or change of passengers;
   - access-log redaction on OSRM and Caddy, since coordinates would otherwise leak into logs (§3.5).
4. **Women-only:** a single private opt-in declaration ("I am a woman"), not a general gender field. Rules:
   - women-only trips are **hidden** from ineligible users, with a neutral info card instead;
   - only eligible drivers can publish them;
   - eligibility is checked in RLS and in the booking RPC;
   - a cool-down applies after a declaration change;
   - "report → eligibility revoked" is the misuse path.

   Lebanon's Constitution does not prohibit sex discrimination [V, UNDP 2018]; that no *statute* forbids a single-sex *service* is [I] (UNDP covers the Constitution, penal, personal-status, nationality and labour law, not services) [corrected in verification]. The EU benchmark explicitly allows single-sex services with a legitimate aim [V]. **Still ask USJ** (Q-C2).
5. **Emergency screen:** Lebanese numbers checked on primary sources:
   - **112** ISF [V];
   - **140** Red Cross [V];
   - **125** Civil Defence [V].

   **175 is the Beirut Fire Brigade, not the Civil Defence** [V, secondary]; the brief given to this track had it wrong. The screen uses `tel:` links to the dialer and the OS share sheet, and **never promises monitoring** (Apple 5.1.5).
6. **iOS simulator videos can show:**
   - live location (`xcrun simctl location … start` or Maestro `travel`) [V];
   - push (`xcrun simctl push`) [V].

   They **cannot** show a real APNs delivery or a `tel:` call (the simulator has no dialer) [V]. Show those two on Android.
7. **Effort:** about **21.5 h** for live location (**15.5 h core**), **10.5 h** women-only, **6 h** emergency screen and **3 h** for the iOS video lane, so **≈ 41 h** in total (≈ 39 h net of the 2 h PLAN.md already holds; ≈ 34–35 h trimmed) [corrected in verification]. APP-CONCEPT's 12–16 h covers only the live-location core (§8).

---

## 1. Mobile mechanics (Expo SDK 57)

### 1.1 What the libraries actually do (read from the SDK 57 source)

Versions on branch `sdk-57`: `expo` 57.0.25, RN 0.86.3, `expo-location` 57.0.20, `expo-task-manager` 57.0.20 [V] (https://github.com/expo/expo/tree/sdk-57/packages).

| Fact | Evidence |
|---|---|
| **Android** `startLocationUpdatesAsync` throws only if (a) neither coarse nor fine is granted, (b) there is **no** `foregroundService` option **and** no background permission, (c) a `foregroundService` is requested while the app is **not foregrounded** (`ForegroundServiceStartNotAllowedException`), or (d) `FOREGROUND_SERVICE` / `FOREGROUND_SERVICE_LOCATION` is missing. Source comment: *"As a user-initiated foreground service with notification, this does NOT require the background location permission."* | [V] https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationModule.kt (lines 314–336) |
| **iOS** `startLocationUpdatesAsync` checks only that location services are on, **foreground (When In Use) permission**, and `UIBackgroundModes` containing `location`. Source comment: *"we only check foreground permission"*. | [V] https://github.com/expo/expo/blob/sdk-57/packages/expo-location/ios/LocationModule.swift (lines 227–243) |
| **iOS geofencing (`startGeofencingAsync`) requires background ("Always") permission.** So **don't use OS geofences for the arrival auto-stop**; compute the distance inside the location task instead. | [V] same file (lines 259–266) |
| The iOS task consumer sets `allowsBackgroundLocationUpdates = YES`. From the options, `pausesLocationUpdatesAutomatically` defaults to **true** and `showsBackgroundLocationIndicator` to **false**; `distanceFilter` and `activityType` also come from the options. | [V] https://github.com/expo/expo/blob/sdk-57/packages/expo-location/ios/TaskConsumers/EXLocationTaskConsumer.m (lines 52–74) |
| The library manifest declares the service with `android:foregroundServiceType="location"` and only COARSE/FINE permissions. The config plugin adds `FOREGROUND_SERVICE` + `FOREGROUND_SERVICE_LOCATION` only when `isAndroidForegroundServiceEnabled: true`, and `ACCESS_BACKGROUND_LOCATION` only when `isAndroidBackgroundLocationEnabled: true` (default false). | [V] https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/AndroidManifest.xml · https://github.com/expo/expo/blob/sdk-57/packages/expo-location/plugin/src/withLocation.ts |
| The plugin **always writes the iOS "Always" purpose strings** with default text unless they are set to `false` (the type is `string \| false`; the docs for the sibling motion key say *"Set to `false` to omit the key"*). | [V] withLocation.ts. That `false` omits the location keys too is now **[V]**: `applyPermissions` in `@expo/config-plugins` runs `delete infoPlist[permission]` when the value is `false` (https://github.com/expo/expo/blob/sdk-57/packages/%40expo/config-plugins/src/ios/Permissions.ts). **Caveat [corrected in verification]:** the expo-location binary still references the "Always" API, so App Store Connect can raise **ITMS-90683 "Missing purpose string … NSLocationAlwaysAndWhenInUseUsageDescription"** on upload. Developer reports describe it as a warning ("Your delivery was successful") [V, secondary] (https://developer.apple.com/forums/thread/721395); whether it ever blocks is [U]. See §1.4 #4 |
| The Android foreground-service notification supports **only a title, body and colour**. There are **no action buttons**: tapping opens the app. `killServiceOnDestroy` (default false) stops the service when the user swipes the app away. The `PendingIntent` is created **mutable** (a MobSF finding to expect in STI's review). | [V] https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/services/LocationTaskService.kt |
| Background location is **not supported in Expo Go**, so it needs a development build. On iOS the task stops if the user force-quits the app. `TaskManager.defineTask` must be called at **global scope**. | [V] https://docs.expo.dev/versions/latest/sdk/location/ · https://docs.expo.dev/versions/latest/sdk/task-manager/ |
| Accuracy enum: `Low` ≈ 1 km, `Balanced` ≈ 100 m, `High` ≈ 10 m, `BestForNavigation`. | [V] https://docs.expo.dev/versions/latest/sdk/location/ |

### 1.2 Android (targetSdk 36; test on 10 → 16)

| Version | What matters for a driver-started share | Status |
|---|---|---|
| All | A running **foreground service counts as foreground location**. The docs say the app *"retains access when it's placed in the background, such as when the user presses the Home button … or turns their device's display off."* Background location is any other situation. | [V] https://developer.android.com/develop/sensors-and-location/location/permissions |
| All | Approximate ≈ 3 km², precise ≈ 50 m. From Android 12, users can grant **approximate only**, *"regardless of which location permissions your app declares."* | [V] same page |
| 12 (31) | Apps *"can't start foreground services while running in the background"*, with exemptions. | [V] https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start |
| 13 (33) | If `POST_NOTIFICATIONS` is denied, the foreground-service notice still runs but appears **only in the Task Manager**, not in the notification drawer. | [V] https://developer.android.com/develop/ui/views/notifications/notification-permission |
| 14 (34) | The `location` type needs `FOREGROUND_SERVICE_LOCATION`, location services on, and coarse or fine **granted before start**. *"You cannot create a `location` foreground service while your app is in the background unless granted the `ACCESS_BACKGROUND_LOCATION` runtime permission."* Permissions are checked **at creation**, so a violation throws a `SecurityException`. | [V] https://developer.android.com/develop/background-work/services/fgs/service-types · restrictions page above |
| 14 (34) | Ongoing notifications **become dismissible** by the user, except on the lock screen. So the UI must not rely on the notification staying visible. | [V] https://developer.android.com/about/versions/14/behavior-changes-all |
| 15 (35) | The foreground-service changes concern `dataSync` / `mediaProcessing` timeouts, the `BOOT_COMPLETED` list and `SYSTEM_ALERT_WINDOW`. **None of them touches `location`.** | [V] https://developer.android.com/about/versions/15/behavior-changes-15 |
| 16 (36) | The target-36 changes page lists health foreground-service permissions and the local-network permission. **Nothing new for the `location` foreground service.** JobScheduler quotas also apply to jobs started from a foreground service (only relevant if we schedule jobs). | [V] https://developer.android.com/about/versions/16/behavior-changes-16 · [V, 04 §7.1] |
| 17 (37) | A system **location button** for session-scoped precise location; Play will require it for session-only use once apps target 37. That's after this project (SDK 57 targets 36). **[corrected in verification]** The same Play policy also says *"All apps requesting precise location (`ACCESS_FINE_LOCATION`) must complete a declaration in the Play Console"*: the declaration opens in **November 2026** and compliance is mandatory from **27 Jan 2027** (30-day self-extension). The page also says the requirements bind apps that *target Android 17+*, so whether a targetSdk-36 app must file the precise-location declaration is [U]. Continuous sharing through a foreground service is reviewed under the separate FGS policy (§2.1). It only matters if USJ publishes on Play, but add it to the L8 compliance texts. The Play timeline sits 9 days after the competition deadline | [V, 04 §7.1] · [V] https://support.google.com/googleplay/android-developer/answer/17033915 |

**Doze and battery.** Doze needs the device **unplugged, stationary and screen-off** for a while [V] (https://developer.android.com/training/monitoring-device-state/doze-standby). A phone in a moving car doesn't qualify, and drivers often charge in the car [I], so Doze is a small risk during a trip. The real risk is **OEM battery managers**. dontkillmyapp.com ranks Huawei, Xiaomi and OnePlus worst [V] (https://dontkillmyapp.com/); whether they kill a *location* foreground service on current firmware is [U]. Mitigation:
- a staleness indicator for passengers ("dernière position il y a 2 min");
- a one-time "battery optimisation" help page for those brands (linking to dontkillmyapp);
- **don't** request `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`. Play restricts it: Android says *"Google Play policies prohibit apps from requesting direct exemption from Power Management features … unless the core function of the app is adversely affected"* [V, was [I]] (https://developer.android.com/training/monitoring-device-state/doze-standby). "Safety app" is one of the listed acceptable categories, but a carpool app's core function is not that, so don't claim it [I].

### 1.3 iOS (min iOS 16.4)

- **When In Use is enough.** Apple: *"Core Location sets When in Use authorization implicitly when you process events from … or use a `CLBackgroundActivitySession`"*, and the session must be created **while the app is in the foreground** [V] (https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background).
- **`allowsBackgroundLocationUpdates`:** when true and updates start in the foreground, *"Core Location configures the system to keep the app running … and arranges to show the background location indicator (blue bar or pill)"*. Setting it without `UIBackgroundModes: location` *"is a fatal error"* [V] (https://developer.apple.com/documentation/corelocation/cllocationmanager/allowsbackgroundlocationupdates). expo-location sets it for us (§1.1).
- **Blue indicator:** `showsBackgroundLocationIndicator` *"affects only apps that received Always authorization"*. With When In Use, *"the system changes the appearance of the status bar"* automatically [V] (https://developer.apple.com/documentation/corelocation/cllocationmanager/showsbackgroundlocationindicator). With our When-In-Use-only design, **the pill will show**, which is good for transparency.
- **The auto-pause trap:** *"For apps that have in-use authorization, a pause to location updates ends access to location changes until the app launches again"* [V] (https://developer.apple.com/documentation/corelocation/cllocationmanager/pauseslocationupdatesautomatically). expo-location's default is `pausesUpdatesAutomatically: true`, so a traffic jam on the Jounieh highway could silently end sharing. **Set it to `false`** and use `activityType: AutomotiveNavigation`. *(Verification note: the Expo docs and `Location.types.ts` say `@default false`, but the native code, which is what runs, uses `defaultValue:true`, and the JS layer passes options through without filling defaults. So the source wins, and the value must be set explicitly [V] https://github.com/expo/expo/blob/sdk-57/packages/expo-location/ios/TaskConsumers/EXLocationTaskConsumer.m · https://github.com/expo/expo/blob/sdk-57/packages/expo-location/src/Location.ts)*
- **"Always"** would only add relaunch after termination and geofences. Neither is needed; the only cost of not having it is that a force-quit stops sharing, which we accept.

### 1.4 Can we do it foreground-only plus a user-started foreground service? **Yes.**

Conditions, all enforced in code:

1. Location permission (When In Use / "while using the app") is granted **before** the tap. Precise is needed for a useful marker. If the grant is approximate only, show "Activez la position précise pour partager" and don't start [I].
2. The driver taps **"Partager ma position"** on the trip screen while the app is visible. Our `start_live_share` RPC accepts the tap from **T−15 min**. The T−15 push reminder deep-links to that screen, but **cannot start sharing on its own**: expo-location refuses a background start, and Android 14 forbids it [V].
3. The service **stops immediately** when the purpose ends (§3.4). This is also Google Play's condition (§2.1).
4. CI guard: fail the build if the merged `AndroidManifest.xml` contains `ACCESS_BACKGROUND_LOCATION` [I; ~0.5 h]. **[corrected in verification]** On iOS, don't fail on `NSLocationAlways*` keys: expo-location's binary references the "Always" API, so omitting the keys can trigger ITMS-90683 on App Store upload (§1.1). Guard the **code path** instead: fail if the app source calls `requestBackgroundPermissionsAsync` or `startGeofencingAsync`. Then keep the plist choice open: omit the keys (default, accept the warning) or, if Apple ever blocks the upload, add an honest Always string that the app never triggers. A purpose string alone never shows a prompt [I].

`app.config.ts` (the plugin part):

```ts
["expo-location", {
  locationWhenInUsePermission:
    "USJ Covoiturage utilise votre position pour la partager avec vos passagers pendant un trajet, et seulement si vous l'activez.",
  locationAlwaysAndWhenInUsePermission: false,   // never ask for Always
  locationAlwaysPermission: false,
  isIosBackgroundLocationEnabled: true,          // UIBackgroundModes: location (for When-In-Use sessions)
  isAndroidBackgroundLocationEnabled: false,     // no ACCESS_BACKGROUND_LOCATION
  isAndroidForegroundServiceEnabled: true,       // FOREGROUND_SERVICE + FOREGROUND_SERVICE_LOCATION
  androidForegroundServiceIcon: "./assets/fgs-icon-96-white.png",
}]
```

Starting the task (driver):

```ts
await Location.startLocationUpdatesAsync(LIVE_TASK, {
  accuracy: Location.Accuracy.High,            // approach phase; drop to Balanced after "tout le monde à bord"
  timeInterval: 10_000,                        // Android: at most every 10 s
  distanceInterval: 25,                        // metres
  activityType: Location.ActivityType.AutomotiveNavigation,
  pausesUpdatesAutomatically: false,           // iOS: avoid the When-In-Use pause trap
  showsBackgroundLocationIndicator: true,      // harmless with When In Use (pill shown anyway)
  foregroundService: {
    notificationTitle: "Position partagée avec vos passagers",
    notificationBody: "Jusqu'à la fin du trajet (2 h max). Touchez pour arrêter.",
    killServiceOnDestroy: true,                // swiping the app away = stop sharing
  },
});
```

**Implementation notes [I]:**
- The task body runs outside React. Create the Supabase client at module scope and read the session from secure storage there.
- Send with `channel.send()`. The docs say *"Sending a message before subscribing will use HTTP"* [V] (https://supabase.com/docs/guides/realtime/broadcast), so a dropped WebSocket still delivers. Whether private-channel RLS applies to that HTTP path with the user's JWT is [U]; test it in the spike.
- **[added in verification] Token expiry inside the 2 h window.** Supabase: if no new JWT is sent, *"clients disconnect when their current token expires"* [V] (https://supabase.com/docs/guides/realtime/authorization), and the default access-token lifetime is 1 h [V] (https://supabase.com/docs/guides/auth/sessions). A 2 h share therefore always crosses at least one refresh. The task must refresh the session and call `supabase.realtime.setAuth(newToken)` itself, because supabase-js's auto-refresh timer may not run in a backgrounded JS context [I]. Test it in the spike with the JWT expiry set to 5 min.

### 1.5 Sharing lifecycle

```
 OFF ──(driver tap ≥ T−15, consent ok, precise ok)──► STARTING ──RPC start_live_share ok──► SHARING
  ▲                                                                                          │
  │   stop reasons (any):  driver taps Stop · trip completed/cancelled · last passenger dropped off
  │                        · within destination privacy radius · expires_at (≤ 2 h) reached
  └──────────────── STOPPED ◄─ app swiped away (Android killServiceOnDestroy / iOS force-quit) ─┘
                   (RPC stop_live_share(reason); passengers see "Partage terminé")
```

---

## 2. Store policies

### 2.1 Google Play

| Requirement | Applies to us? | What to do |
|---|---|---|
| **Foreground-service declaration** (Play Console → App content). Every app targeting 14+ that uses a foreground-service type gives a description, the user impact if the task is deferred or interrupted, and **"a link to a video demonstrating each foreground service feature"**. The `location` type's pre-set use cases include **"User-initiated location sharing"** and "Navigation". | **Yes** (`FOREGROUND_SERVICE_LOCATION`) | Pick "User-initiated location sharing". Record a video of about 30 s: accept booking → T−15 → tap "Partager" → notification → map on the passenger phone → Stop. **Reuse it as a demo asset.** [V] https://support.google.com/googleplay/android-developer/answer/13392821 |
| **Location policy:** location through a foreground service with while-in-use permission is allowed *"if the use: has been initiated as a continuation of an in-app user-initiated action, and is terminated immediately after the intended use case…"*. | **Yes**, and this is our main compliance argument | A start button only; the auto-stops in §3.4; never start from a push or a timer. [V] https://support.google.com/googleplay/android-developer/answer/9888170 |
| **Background-location declaration**, plus prominent disclosure and a video, is required when `ACCESS_BACKGROUND_LOCATION` is requested. Google's own example of a foreground-only feature: *"Delivery/service tracking (for things like food, packages, or a ride) for users (not drivers)"*. If foreground-service use is "equivalent" to background, the background rules apply. | **No** (not requested), but the driver side isn't covered by that example, so the start/stop discipline matters | Keep the CI guard (§1.4). [V] https://support.google.com/googleplay/android-developer/answer/9799150 |
| **User Data "Prominent Disclosure & Consent"** applies when data use may be *"not within the reasonable expectation of the user"*. It must be in-app, in normal use, need an **affirmative action**, and back/home must **not** count as consent. | **Yes, to be safe** (location continues with the screen off) | Show the §3.6 disclosure sheet once per device, and again after a policy-version change. It must use the word "position/location" and say "en arrière-plan / écran éteint". [V] https://support.google.com/googleplay/android-developer/answer/10144311 |
| **Data safety form.** Precise location = an area < 3 km². A transfer *"based on a specific user-initiated action, where the user reasonably expects the data to be shared"* is **not "sharing"**. Ephemeral processing (in memory only) is still declared as collected but can be marked ephemeral. | Yes | Declare "Precise location: collected, ephemeral, app functionality, optional". Not shared. [V] https://support.google.com/googleplay/android-developer/answer/10787469 |

**Rejection triggers [I, from the texts above]:**
- sharing that starts without a tap;
- sharing that keeps running after the trip;
- a video that doesn't show the trigger;
- a manifest that pulls in `ACCESS_BACKGROUND_LOCATION` through a dependency;
- a disclosure only in the privacy policy.

### 2.2 Apple (only matters if USJ publishes on the App Store)

- **2.5.4:** *"Multitasking apps may only use background services for their intended purposes: VoIP, audio playback, location, …"* [V]. Location background mode for trip sharing is an intended purpose. **Trigger to avoid:** declaring `UIBackgroundModes: location` with no reviewer-visible feature. Put the steps and a video link in the App Review notes [I].
- **5.1.1(ii):** *"Ensure your purpose strings clearly and completely describe your use of the data."* **5.1.1(iv):** give alternatives to users who decline [V].
- **5.1.2(i):** the app *"may not require users to enable system functionalities (e.g. push notifications, location services…)"* to use it [V]. So the whole app must work with location denied (07/04 already designed this).
- **5.1.5:** use location only when directly relevant; *"notify and obtain consent before collecting, transmitting, or using location data"*; and *"Location-based APIs shouldn't be used to provide emergency services"* [V]. This constrains the emergency screen (§7).
- All [V] from https://developer.apple.com/app-store/review/guidelines/ .

### 2.3 For the competition itself

- Nothing here needs a store account before judging. The demo runs as an APK on Android and simulator builds on iOS.
- **Build as if both reviews will happen**, because "déployable" is judged and STI validates before production. The Play foreground-service text, the disclosure copy and the App Review note go into the security/compliance dossier (~1.5 h, §8).

---

## 3. Transport and privacy

### 3.1 Architecture

```
Driver phone (FGS / iOS bg session)                 Supabase                          Accepted passengers
 expo-location task ──10 s / 25 m──► throttle ─► Realtime Broadcast  ──► private topic "live:<session uuid>" ──► map marker
      │   rounds 4 dp, drops acc>100 m          (NOT persisted)          RLS on realtime.messages:
      │                                                                   SELECT = accepted passenger & session active
      │                                                                   INSERT = the trip's driver & session active
      ├──► RPC start_live_share(trip) ─► live_share_sessions (start/stop metadata only, no coordinates)
      └──► Edge fn eta (≤ 1/min) ─► OSRM /route (driver→pickup) ─► eta_s included in the broadcast payload
```

- **Client broadcasts are not stored.** Supabase: *"Realtime does not store any messages in your `realtime.messages` table"*; policies are checked by a query that is then rolled back [V] (https://supabase.com/docs/guides/realtime/authorization).
- **Never use "Broadcast from Database" (`realtime.send`) for positions.** Those rows are stored and kept for *"at least 72 hours and at most 4 days"* [V] (https://supabase.com/docs/guides/realtime/broadcast).
- **Private channels:** set `config: { private: true }` and **turn off "Allow public access"** in the Realtime settings [V].

### 3.2 Schema and RLS (a sketch to adapt to the real table names in 07 A.4 #11)

```sql
create table public.live_share_sessions (
  id          uuid primary key default gen_random_uuid(),   -- also the unguessable topic suffix
  trip_id     uuid not null references public.trips(id) on delete cascade,
  driver_id   uuid not null references auth.users(id),
  started_at  timestamptz not null default now(),
  expires_at  timestamptz not null,                          -- least(arrival + 30 min, now() + 2 h)
  ended_at    timestamptz,
  end_reason  text check (end_reason in ('driver_stop','trip_completed','trip_cancelled',
                                         'last_dropoff','privacy_radius','cap','app_closed','roster_changed'))
);
create unique index live_one_active_per_trip on public.live_share_sessions(trip_id) where ended_at is null;
alter table public.live_share_sessions enable row level security;  -- writes only via SECURITY DEFINER RPCs

create or replace function public.live_session_from_topic(t text) returns uuid
language sql immutable as $$
  select case when t ~ '^live:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then substring(t from 6)::uuid end $$;

create policy live_receive on realtime.messages for select to authenticated using (
  realtime.messages.extension = 'broadcast'
  and exists (select 1 from public.live_share_sessions s
              join public.bookings b on b.trip_id = s.trip_id
              where s.id = public.live_session_from_topic((select realtime.topic()))
                and s.ended_at is null and now() < s.expires_at
                and b.passenger_id = (select auth.uid()) and b.status = 'accepted'));

create policy live_send on realtime.messages for insert to authenticated with check (
  realtime.messages.extension = 'broadcast'
  and exists (select 1 from public.live_share_sessions s
              where s.id = public.live_session_from_topic((select realtime.topic()))
                and s.driver_id = (select auth.uid())
                and s.ended_at is null and now() < s.expires_at));
```

**RPCs:**
- `start_live_share(trip_id)`:
  - the caller must be the driver, with a current consent version;
  - the trip must be `scheduled|in_progress`;
  - `now() >= pickup_at − 15 min`;
  - it ends any earlier session and returns `(session_id, expires_at)`;
  - it queues the push "Rami partage sa position".
- `stop_live_share(session_id, reason)`.
- **Cron:** a `pg_cron` job every 5 min closes expired sessions with `cap`.
- **Roster change:** when a booking is cancelled or rejected while a session is active, the server ends the session with `roster_changed`, and the driver's app restarts it silently on a **new uuid**.

**Why the new uuid matters.** Authorisation is *"cached for the duration of the connection"* and lasts until *"their JWT expires or a new one is sent"* [V]. The default JWT lifetime is 1 h [V] (https://supabase.com/docs/guides/auth/sessions). Changing the topic is the only instant revocation.

**Pitfalls:**
- RLS policies are OR-combined, so the chat policies on `realtime.messages` **must also check their own topic prefix**; otherwise a chat policy could open `live:*` topics [I].
- Add pgTAP tests for:
  - passenger accepted / pending / cancelled;
  - another trip's passenger;
  - the driver;
  - a stranger;
  - an admin (**admins get no access to positions either**);
  - an expired session;
  - a malformed topic.

### 3.3 Rate, precision, payload

| Parameter | Value | Why |
|---|---|---|
| OS sampling | `timeInterval` 10 s (Android), `distanceInterval` 25 m (both) | Smooth enough for a car; saves battery [I] |
| Send throttle | send if ≥ 5 s since the last send **and** (moved ≥ 20 m **or** 30 s passed as a heartbeat) | Stationary cars still show "à jour" [I] |
| Drop | fixes with `accuracy > 100 m`; `mocked` fixes on Android are flagged, not blocked | Avoid jumping markers [I] |
| Precision sent | lat/lng rounded to **4 decimals** (≈ 11 m N–S, ≈ 9 m E–W at 34°N); accuracy rounded to 10 m; heading to 15°; no altitude | Data minimisation (Law 81 / GDPR Art. 5 benchmark) [I] |
| Payload | `{v:1, seq, ts, lat, lng, acc, hdg, eta_s}`, about 120 bytes | Well under the 256 KB Free limit [V] https://supabase.com/docs/guides/realtime/limits |
| Accuracy mode | `High` from start until "tout le monde à bord"; then `Balanced` + 20 s | Pickup precision matters; the in-car phase matters less [I] |
| ETA | driver side, at most once per 60 s or after moving 500 m; OSRM `route` driver→next pickup, `overview=false` | One call per trip, not per passenger [I] |

**Capacity [I, from the limits page].** Free Realtime allows **100 msg/s and 200 concurrent connections**; Pro allows 500 and 500 [V]. At a 10 s cadence, 100 trips sharing at once with 3 passengers each produce about 40 msg/s including fan-out. Supabase bills a broadcast as *"1 message sent plus one message per subscribed client"* [V] (https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages), so that part fits. **[corrected in verification]** Those 100 trips also need **400 concurrent connections** (1 driver + 3 passengers each), which is **2× the Free cap**, before counting users who only have chat open. Free therefore covers about **40–50 simultaneous shared trips at most**. That is far more than the demo needs (2–3 phones), but it is not "100 trips on Free". Two more Free limits apply: 2 M messages/month, and projects **paused after 1 week of inactivity** [V] (https://supabase.com/pricing). So keep staging active, for example with a daily CI smoke run, or the demo backend may be paused on judging day. At USJ scale, self-hosting has no plan quota [I].

### 3.4 Stop rules (the "terminated immediately" evidence for Play)

1. **Driver taps Stop**, or taps "Trajet terminé" (which also triggers payment capture and ratings, per APP-CONCEPT §3).
2. **The trip is completed or cancelled server-side.** The driver's app receives the status change and calls `stopLocationUpdatesAsync`; passengers unsubscribe.
3. **Last drop-off.** Each passenger taps "Déposé(e) ✓", or the task sees the driver within 150 m of a passenger's drop-off with speed < 5 km/h for 60 s [I]. Once nobody is left in the car, sharing stops. **This is the main protection for the driver's home**: the trip after the last passenger is never shared.
4. **Destination privacy radius.** The driver can set up to 2 private zones (e.g. home), **kept only on the device**. Inside them nothing is broadcast; passengers see "Position masquée". Default radius: 500 m [I].
5. **Hard cap:** `expires_at = least(scheduled_arrival + 30 min, start + 2 h)`. It is checked by the task on every fix, and by the server for new joins.
6. **App swiped away or force-quit:** Android stops through `killServiceOnDestroy: true`; iOS stops by OS behaviour. Passengers see "Partage interrompu" after 60 s of silence.

### 3.5 What to log, and the hidden log leak

- **Log:** `live_share_sessions` rows (start, stop, reason) plus an `audit_log` entry `live_share.start/stop`. **No coordinates, ever.** Retention: with the trip (purge at departure + 30 days, per 07 A.4 #5), unless a report puts it on hold.
- **The leak to close:** OSRM is a GET API with **coordinates in the URL path** [V] (https://project-osrm.org/docs/v5.24.0/api/), so Caddy or nginx access logs would store a trail of driver positions. Disable or redact access logs for `/route` on the OSRM proxy. The Edge Function must not `console.log` its body. Set the Realtime server's log level to `error` in production, since whether it logs payloads is [U]; check it in the self-host compose.
- **Client:** no persistence of positions (no AsyncStorage). Keep only the last fix in memory.

### 3.6 Consent wording (the Play prominent disclosure and Law 81 consent in one sheet)

**The legal hook.** Law 81/2018 Art. 94(7) makes **prior consent the robust basis**; Art. 88 lists what the notice must say; Art. 90 limits retention to the declared period [V, 05 §4.1 / 07 B.1 #11]. GDPR benchmark: *"It shall be as easy to withdraw as to give consent"* (Art. 7(3)) [V] (https://gdpr-info.eu/art-7-gdpr/). Here the Stop button is the withdrawal. Each sheet shown is recorded as `consents(user_id,'live_location', version, granted_at)`.

**FR:**
> **Partager votre position en direct ?**
> Seuls les passagers acceptés de ce trajet verront votre position sur la carte, de 15 min avant le départ jusqu'à la fin du trajet (2 h maximum). Pendant ce trajet uniquement, l'application continue d'utiliser votre position lorsqu'elle est en arrière-plan ou que l'écran est éteint. Votre position n'est pas enregistrée : elle est transmise en direct et jamais stockée. Le partage s'arrête automatiquement après le dernier passager déposé. Vous pouvez l'arrêter à tout moment.
> [Partager ma position] [Pas maintenant]

**EN:**
> **Share your live location?**
> Only the accepted passengers of this trip will see your position on the map, from 15 minutes before departure until the end of the trip (2 hours maximum). During this trip only, the app keeps using your location while it is in the background or the screen is off. Your location is not saved: it is sent live and never stored. Sharing stops automatically after the last passenger is dropped off. You can stop it at any time.
> [Share my location] [Not now]

**AR** (to be proof-read by a native speaker):
> **مشاركة موقعك المباشر؟**
> سيرى الركّاب المقبولون في هذه الرحلة فقط موقعك على الخريطة، من ١٥ دقيقة قبل الانطلاق حتى نهاية الرحلة (ساعتان كحدّ أقصى). خلال هذه الرحلة فقط، يستمرّ التطبيق في استخدام موقعك حتى عندما يكون في الخلفية أو تكون الشاشة مطفأة. لا نحفظ موقعك: يُرسَل مباشرةً ولا يُخزَّن أبداً. تتوقّف المشاركة تلقائياً بعد إنزال آخر راكب. يمكنك إيقافها في أيّ وقت.
> [مشاركة موقعي] [ليس الآن]

**Passenger-side notice** (shown once, and added to the charter):
- FR: « La position du conducteur vous est montrée uniquement pour ce trajet. Ne l'enregistrez pas et ne la partagez pas. »
- EN: "The driver's position is shown to you only for this trip. Don't record or share it."
- AR: «يُعرَض موقع السائق لك لهذه الرحلة فقط. لا تسجّله ولا تشاركه.»

### 3.7 Threat cases

| # | Threat | Mitigation | Residual |
|---|---|---|---|
| T1 | A former passenger keeps watching after the trip (stalking) | The sender stops (§3.4); RLS refuses joins outside the window; a new topic per session; no history exists to query | None once the sender stops [I] |
| T2 | A cancelled or rejected passenger stays subscribed while sharing continues | `roster_changed` → new uuid (auth is cached up to JWT expiry, 1 h [V]) | A few seconds |
| T3 | A stranger guesses a topic | A random uuid (122 bits); private channel; public access off; the RLS join check | Negligible |
| T4 | **The driver's home is revealed at the end of the trip** | Last-drop-off stop; on-device privacy zones; destinations are **zones**, not addresses (07 A.4 #6) | The driver forgets and has no zone: the 2 h cap limits it [I] |
| T5 | Screenshots or screen recording by a passenger | **Don't block.** `preventScreenCaptureAsync` would block Android screenshots and recordings [V] (https://docs.expo.dev/versions/latest/sdk/screen-capture/), which breaks accessibility and **our own demo recordings**. Show only the current dot (no trail); charter clause; report | A screenshot of one point in time |
| T6 | Sharing never stops (a bug or a lost event) | Client cap checked on each fix + server cap + pg_cron + staleness UI | Low |
| T7 | Location data leaks through logs | §3.5 (OSRM/Caddy redaction, no Edge Function logging, Realtime log level) | Audit it in the security dossier |
| T8 | A modified driver client keeps broadcasting after expiry (the INSERT check is cached per connection [V]) | It's the driver's own data; the join check still stops new viewers | Accepted |
| T9 | A passenger is coerced into watching, or the driver is coerced into sharing | Opt-in each time; Stop is always visible; no "must share" rule for booking | — |
| T10 | Spoofed GPS by the driver | Low harm; `mocked` flag available on Android [I] | Accepted |

---

## 4. Map UI (MapLibre React Native)

- **Library:** `@maplibre/maplibre-react-native` **11.4.0** is the npm `latest` (published 2026-09-19) [V] (https://registry.npmjs.org/@maplibre/maplibre-react-native). Pin it after the spike.
- **Driver marker on the passenger screen:** use **`LayerAnnotation`**, a *"convenience wrapper around a GeoJSONSource for a Point/LngLat, optionally animated"* with `animationDuration`. It renders on the GPU through a Symbol/Circle layer. Avoid **`Marker`** for a moving dot: it is a native view, and the docs advise *"consider using ViewAnnotation or SymbolLayer for better performance"* [V] (https://github.com/maplibre/maplibre-react-native/tree/main/docs/content/components/annotations).
- **Passenger's own dot:** optional. `UserLocation` needs location permission through MapLibre's `LocationManager` (`requestWhenInUseAuthorization` / FINE+COARSE) [V]. Show it only if the passenger has already granted permission; **never ask for it on this screen** (5.1.2(i)).
- **ETA chip:** « Rami arrive dans ≈ 7 min » using `eta_s` from the payload.
  - OSRM speeds come from the static Lua profile, **not live traffic** [V] (https://project-osrm.org/docs/v5.24.0/api/). OSRM supports traffic only through offline speed files [V] (https://github.com/Project-OSRM/osrm-backend/wiki/Traffic).
  - So show "≈" and add an admin-set peak-hour multiplier (e.g. ×1.3 between 7:00 and 9:00) with a tooltip « estimation sans trafic en temps réel » [I].
- **Battery-friendly rendering [I]:**
  - fit the camera once to driver + pickup; re-fit only when the marker leaves the padded viewport;
  - no follow-mode, no route polyline redraw, no trail;
  - pause subscription rendering while `AppState !== 'active'`, and unmount the map when leaving the screen;
  - animate between fixes over about 1 s.
- **States:** "En attente du partage" · "À jour (il y a 8 s)" · "Position masquée (zone privée)" · "Partage interrompu" · "Partage terminé". Each needs an accessible text alternative (WCAG 2.2 AA) and must mirror correctly in RTL.

---

## 5. iOS simulator: what the videos can and cannot prove

| Feature | Shown in an iOS simulator video? | How | Evidence |
|---|---|---|---|
| When-In-Use prompt | **Yes, but not with Maestro permissions** **[corrected in verification]** | Maestro `launchApp` / `setPermissions` with `location: inuse` **pre-grants** the permission; on iOS it *"automatically dismisses the system prompt"*, so the prompt never appears on camera. To film the prompt, leave permissions `unset` and tap "Allow While Using App" in the flow (or by hand). Use `inuse` for the other clips | [V] https://docs.maestro.dev/maestro-flows/flow-control-and-logic/permissions.md |
| Driver moving along a route | **Yes** | `xcrun simctl location <sim> start --speed=15 lat,lon lat,lon …`: *"`simctl` now supports controlling simulated location, including running scenarios and interpolating between a list of waypoints"* (Xcode 14). Or Maestro `setLocation` / `travel` (a list of points plus a speed) | [V] Xcode 14 release notes (https://developer.apple.com/documentation/xcode-release-notes/xcode-14-release-notes) · [V] https://docs.maestro.dev/reference/commands-available/setlocation.md · https://docs.maestro.dev/reference/commands-available/travel.md · exact `start` flags [I]; check with `xcrun simctl location --help` in CI |
| Keeps sharing after Home, blue pill | **Probably** | Press Home in the simulator while a route plays | [U]; spike it |
| Passenger map with the moving marker | **Yes** | Simulator = passenger, Android emulator = driver (or the reverse), both on staging; record side by side | [I] |
| Push "Rami partage sa position" | **Yes, but simulated** | `xcrun simctl push <sim> <bundle-id> payload.apns`: Xcode 11.4 added simulated remote pushes. Notification Service Extensions don't work there | [V] https://developer.apple.com/documentation/xcode-release-notes/xcode-11_4-release-notes |
| **A real** Expo/APNs push to the simulator | **No** (without an Apple account) | Xcode 14 lets the simulator receive **real APNs sandbox** pushes (iOS 16+ simulator, **macOS 13+ on Apple silicon or T2 Macs**), but the server needs APNs credentials, which come with the paid programme | [V] Xcode 14 notes. The paid-credential link is now **[V]**: Apple's capability table ticks "Push notifications" for ADP and ADEP only, and leaves the free "Apple Developer" column empty (checked in the raw HTML) https://developer.apple.com/help/account/reference/supported-capabilities-ios |
| Emergency `tel:112` | **No** | *"`tel:` links are not able to be handled in the iOS simulator as there's no access to the dialer app"*. Show it on Android; on iOS catch the error and show "Composez le 112" | [V] https://reactnative.dev/docs/linking |
| OS share sheet (trip card) | **Yes** | React Native `Share.share` | [I] |
| Women-only filter and badges | **Yes** | Pure UI and server | [I] |

**What this means.** Without an Apple account, the jury sees iOS live location and notifications **only as simulated evidence**. Three things stay unproven on real iOS hardware:
- background reliability;
- battery;
- APNs delivery.

Label every simulated clip honestly on screen (« Simulateur iOS – notification simulée, APNs indisponible sans compte Apple ») and keep the Android device demo live. Recording on a CI macOS runner: `xcrun simctl io booted recordVideo out.mp4` [I]. This strengthens the Apple question in the e-mail (APP-CONCEPT §5).

---

## 6. Women-only rides

### 6.1 Design

1. **Minimal data.** Store a single opt-in **declaration**, not a general gender field: `profile_private.declared_woman boolean` (default null), with `declared_at` and a consent row `consents('women_only', version)`.
   - Collecting "homme" or other values serves no function, so data minimisation (brief: *"limitation de la collecte"*) argues against it [I].
   - The value is **never displayed**, and never exposed through PostgREST: the column is revoked and only read by SECURITY DEFINER functions.
   - This refines APP-CONCEPT's "gender optional + private" (**student to confirm**, §9).
2. **Eligibility function:** `is_women_only_eligible(uid)` returns true when `declared_woman`, declaration age ≥ **cool-down 48 h** (admin-tunable), no active `women_only_revoked` sanction, and the account is in good standing.
3. **Who can publish.** Only an **eligible driver** can mark a trip `women_only`. This blocks the worst abuse: a man advertising "women only" to attract women. Every passenger must be eligible too.
4. **Server enforcement:**
   - **RLS** on `trips` SELECT: `not women_only or is_women_only_eligible((select auth.uid()))`;
   - the `request_seat` / `instant_book` RPCs re-check eligibility under `FOR UPDATE`;
   - the `create_trip` / `update_trip` RPCs check the driver;
   - an eligibility change (withdrawal, revocation) **cancels pending requests** on women-only trips and flags accepted ones for the driver.
   - pgTAP personas: W (eligible), W-new (inside the cool-down), M/unset, W-revoked.
5. **Visibility: hidden, not greyed out.**
   - A greyed "Rana, Kaslik → CST 7:30, femmes uniquement" shown to everyone would advertise a **woman's commute pattern to men**, which is exactly the harm this feature exists to reduce [I; consistent with R14 in 07].
   - Ineligible users see one neutral card in search results: « Certains trajets sont réservés aux femmes. Option disponible dans Paramètres › Trajets entre femmes. » No count, no details.
6. **Passenger-side filter** « Afficher uniquement les trajets entre femmes » for eligible users. **Suggestion:** a softer « Préférer les conductrices » ranking boost as well, like Uber's preference approach ("increases the chances, not guaranteed") [V, secondary] (https://time.com/7332356/uber-lawsuit-sex-discrimination-lyft/).
7. **Chat, ratings, reports:** unchanged. A report reason « Fausse déclaration (trajet entre femmes) » is added; a moderator can revoke eligibility (audited) and escalate to a ban under the charter.

### 6.2 Abuse cases

| Abuse | Mitigation | Residual |
|---|---|---|
| A man self-declares to join women-only rides | Cool-down; driver approval by default (APP-CONCEPT); profile photo and first name visible to the driver; one-tap report; revocation + ban; a charter clause. **Optional (a USJ question):** eligibility from USJ records instead of self-declaration | Real. Self-declaration can't be verified [I]; 05 AC-11 rated it 1/3 |
| A man publishes a "women-only" trip | Impossible: the driver must be eligible (server-side) | — |
| Flip-flopping the declaration to probe trips | Each change resets the cool-down; changes are rate-limited (e.g. 2 per 90 days) and logged | Low |
| Harassing eligible women through ratings or chat | Existing block/report; double-blind ratings | As for all trips |
| Stigma or outing (the declaration is inferable) | Never displayed; women-only trips reveal only that everyone on board opted in; the consent text says so | Accepted and disclosed |

### 6.3 Wording

- **Setting title:** FR « Trajets entre femmes » · EN "Women-only rides" · AR «رحلات للنساء فقط».
- **Trip badge:** FR « Entre femmes » · EN "Women only" · AR «للنساء فقط».
- **Consent (FR):**
  > Si vous déclarez être une femme, vous pourrez voir et réserver les trajets « Entre femmes », et en proposer si vous conduisez. Votre réponse est privée : elle n'apparaît jamais sur votre profil et sert uniquement à contrôler l'accès à ces trajets. Les participantes sauront seulement que chaque personne à bord a choisi cette option. Une fausse déclaration enfreint la charte et peut entraîner la suspension du compte. Vous pouvez retirer cette déclaration à tout moment.
  > ☐ Je suis une femme et je veux accéder aux trajets entre femmes. [Confirmer]
- **Consent (EN):**
  > If you declare that you are a woman, you can see and book "Women only" rides, and offer them if you drive. Your answer is private: it never appears on your profile and is used only to control access to these rides. Participants will only know that everyone on board chose this option. A false declaration breaks the charter and can lead to suspension. You can withdraw it at any time.
  > ☐ I am a woman and want access to women-only rides. [Confirm]
- **Consent (AR, to proof-read):**
  > إذا صرّحتِ بأنكِ امرأة، يمكنكِ رؤية رحلات «للنساء فقط» وحجزها، وعرضها إذا كنتِ تقودين. إجابتكِ خاصة: لا تظهر أبداً في ملفكِ الشخصي وتُستخدم فقط للتحكّم في الوصول إلى هذه الرحلات. ستعرف المشاركات فقط أنّ كلّ من في السيارة اختار هذا الخيار. التصريح الكاذب مخالف للميثاق وقد يؤدّي إلى تعليق الحساب. يمكنكِ سحب هذا التصريح في أيّ وقت.
  > ☐ أنا امرأة وأريد الوصول إلى رحلات النساء فقط. [تأكيد]

### 6.4 Fit with Lebanon and the law

- **Need:**
  - 62.6% of USJ students are women [V, 02];
  - in a UN Women/KAFA survey in Tripoli, 68% had experienced or witnessed harassment in taxis [V, 06];
  - HEYA RIDE, a women-only taxi app, is active in Lebanon [V, 02].
- **Usage expectation:** BlaBlaCar's women-only option is rarely used (99.4% of rides are open to all), mostly by first-time women members [V, 06]. Pitch it as a **confidence feature for first rides**, not segregation.
- **Lebanese law:**
  - Constitution Art. 7 guarantees equality *before* the law, but UNDP notes *"there is no specific reference to sex or gender equality"* and no article defining sex discrimination [V] (https://www.unescwa.org/sites/default/files/inline-files/lebanon-adjusted.pdf, UNDP/UN Women/UNFPA/ESCWA "Gender Justice & The Law: Lebanon", 2018);
  - Law 205/2020 criminalises sexual harassment [V] (https://www.aub.edu.lb/cibl/news/Pages/LebanonAntiSexualHarassmentLawNo205PassesNowWhat.aspx);
  - so no statute is known to forbid an opt-in single-sex option [I], but **USJ's own policies are the real test** (a Jesuit university with non-discrimination values; [U]).
- **Benchmarks:**
  - EU Directive 2004/113/EC Art. 4(5) allows services *"exclusively or primarily to members of one sex"* when *"justified by a legitimate aim"* and the means are *"appropriate and necessary"*; recital 16 cites the *"protection of victims of sex-related violence"* [V] (https://publications.europa.eu/resource/celex/32004L0113.ENG.xhtml);
  - in the US, male drivers' Unruh Act suits against the Uber/Lyft women-preference features were ordered to individual arbitration (May 2026). The plaintiffs then **voluntarily dismissed their class claims without prejudice**, so no court ruled on the merits [V, secondary] (https://www.courthousenews.com/male-drivers-hit-dead-end-in-discrimination-suits-against-uber-lyft/, 31 Aug 2026) [refined in verification];
  - California SB 623 was **signed on 25 June 2026** [V, official: https://sd34.senate.ca.gov/news/governor-newsom-signs-sb-623-umberg-protect-accident-victims-and-strengthen-rideshare-safety]. The senator's release does not mention gender matching. That the bill authorises same-gender matching, retroactively, rests on secondary sources only (the Courthouse News article and legal-press coverage) [V, secondary; primary bill text not read]. It is a US-state benchmark and has no force in Lebanon.
- **Open questions:**
  - trans and non-binary users: the rule is self-declaration, but USJ must decide how to word it;
  - minors, if any.

  **Put all of this to USJ (Q-C2).** Keep an admin flag that can switch the feature off without a release.

---

## 7. Emergency screen

### 7.1 Numbers (admin-configurable, each with a source URL and a "checked on" date; cached for offline use)

| Number | Service | Source | Status |
|---|---|---|---|
| **112** | Internal Security Forces (police), labelled "ISF Hotline"; the ISF text says *"contacting the Operations Room at /112/"* | https://www.isf.gov.lb/en (footer, `tel:112`) | [V] primary |
| **140** | Lebanese Red Cross ambulance: « Call 140 », the *"'140' national medical emergency hotline"* | https://www.redcross.org.lb/get-in-touch/ · https://www.redcross.org.lb/ems-article/ | [V] primary |
| **125** | Civil Defence (الدفاع المدني): « رقم الطوارئ 125 » | https://civildefense.gov.lb/ (homepage). **[corrected in verification]** Use this URL: `www.civildefense.gov.lb` over HTTPS serves a certificate for `industry.gov.lb`, so the old `http://www.` link fails TLS checks | [V] primary |
| **175** | **Beirut Fire Brigade** (Beirut only). **Not the Civil Defence**, which fixes the brief given to this track | Danish MFA, Lebanon useful contacts: https://um.dk/libanon/en/travel-and-residence/usefulcontacts (it lists "Fire Brigade: 175, +961 1 445 000"; the "Beirut" label comes from the Brigade's own pages, and "Beirut only" is [I]) | [V] secondary (government). **Note:** CST Mar Roukoz (Mkalles/Dekwaneh, Metn) is probably outside Beirut municipality [I], so for the pilot campus, fire and rescue is **125**. Order the buttons 112 → 140 → 125, with 175 labelled « Pompiers de Beyrouth » |
| (optional) 1745 | ISF domestic-violence line | https://www.isf.gov.lb/en | [V]; probably out of scope |
| USJ campus security (CST) | — | — | **[U] → ask USJ (Q-C5)** |

### 7.2 Screen design

- **Entry point:** a shield button labelled « Urgence » on every trip-day screen, plus one in the main menu. Prefer « Urgence / Sécurité » to « SOS »: "SOS" suggests a dispatch service, and Apple 5.1.5 forbids location-based "emergency services" [I, reading 5.1.5 [V]].
- **Top banner:** « En danger immédiat ? Appelez le 112. »
- **Call buttons:** `Linking.openURL('tel:112')`. On Android this opens the **dialer with the number filled in**, so no `CALL_PHONE` permission is needed [I]; on iOS the system asks for confirmation [I]. **Don't use `canOpenURL`**: on iOS it needs `LSApplicationQueriesSchemes`, and on Android 11+ a `<queries>` entry, or it returns false [V] (https://reactnative.dev/docs/linking). Call `openURL` directly, and on error show « Composez le 112 depuis votre téléphone ».
- **« Partager mon trajet »** uses the OS share sheet (`Share.share`, text only). Content:
  > Covoiturage USJ · Conducteur : Rami (étudiant) · Kia Picanto grise · plaque ••• 23 · Départ Sortie Kaslik 07:30 → CST Mar Roukoz · arrivée prévue 08:05 · [Ma position actuelle : https://www.openstreetmap.org/?mlat=…&mlon=…]
  - The position line appears only if the user taps « Ajouter ma position ». That is a one-shot `getCurrentPositionAsync` in the foreground: it **goes straight to the chosen app and never to our server**.
  - Masked plate per APP-CONCEPT. **Suggestion:** allow the full plate on this card, because the person sharing is in the car and can read it anyway (§9).
- **« Signaler un problème (non urgent) »** opens the in-app report, which moderators review during working hours.
- **Required footer** (Apple 5.1.5, no monitoring promise):
  - FR « Cette application n'alerte pas les secours à votre place et ne surveille pas les trajets. Les appels passent par le téléphone. »
  - EN "This app does not alert emergency services for you and does not monitor trips. Calls go through your phone."
  - AR «لا يُبلغ هذا التطبيق خدمات الطوارئ نيابةً عنك ولا يراقب الرحلات. تتمّ المكالمات عبر هاتفك.»
- **Works offline:** the numbers and the last trip card are cached, which fits the offline trip-day card in 07.
- **Don't** auto-notify USJ, send automatic SMS or record audio. These are either monitoring promises or new data flows needing USJ approval (roadmap: an expiring "trusted contact" link, Q-C10).

---

## 8. Recommendation, effort and risks

**Recommendation:** build live location as **foreground permission + a user-started foreground service (Android) / When-In-Use background session (iOS)**, sent over **private Realtime Broadcast per session**, stored nowhere, with the stop rules in §3.4. Build women-only as a **single private declaration** with server-side eligibility and hidden trips. Build the emergency screen as **dialer links + OS share + an honest disclaimer**.

| ID | Item | Hours | Notes |
|---|---|---|---|
| L1 | Permission flow, disclosure sheet (FR/EN/AR), consent rows, precise-location check | 2.5 | |
| L2 | Driver task: expo-location + task-manager, foreground-service notification, throttle, caps, last-drop-off / arrival stop, app-kill handling | 5 | Core |
| L3 | `live_share_sessions`, start/stop RPCs, Realtime RLS, pg_cron expiry, pgTAP matrix | 3.5 | Core |
| L4 | Passenger map: LayerAnnotation marker, pickup pin, ETA chip, stale states, AppState pause, RTL | 3 | Core |
| L5 | ETA Edge Function → OSRM, and log redaction (Caddy/OSRM) | 1.5 | Core |
| L6 | On-device privacy zones | 1.5 | Can be cut: last-drop-off covers most of it |
| L7 | Tests: Maestro `setLocation`/`travel` on the emulator, a 45-min battery run on the borrowed Android, the CI manifest/plist guard | 3 | |
| L8 | Compliance texts: Play foreground-service declaration + video script, App Review note, data inventory, privacy notice section | 1.5 | |
| | **Live location total** | **21.5** (core L1–L5 = **15.5**) | APP-CONCEPT estimated 12–16 h |
| W1 | Schema, eligibility function, RLS, RPC checks, cool-down, cascade on change | 3 | |
| W2 | UI: setting + consent, publish toggle (eligible only), filter, badge, info card, strings | 3 | |
| W3 | pgTAP personas and abuse flows | 2 | |
| W4 | Admin: revoke eligibility, audit, feature flag | 1.5 | |
| W5 | Charter clause, privacy notice, legal note for the dossier | 1 | |
| | **Women-only total** | **10.5** | |
| S1 | Emergency screen, admin-configurable numbers (source + date), tel fallback, offline cache | 2.5 | |
| S2 | Trip card share, one-shot position link | 1.5 | |
| S3 | Wording FR/EN/AR, accessibility, Maestro test | 1 | |
| S4 | Admin editing of the numbers | 1 | |
| | **Emergency screen total** | **6** | |
| V1 | iOS simulator video lane: simctl location route script, simctl push payloads, recording, captions | 3 | |
| | **Grand total** | **≈ 41 h** | **[corrected in verification]** Trimming saves about 6–7 h, not 15: dropping L6 (1.5) and S4 (1), cutting W4 to the flag only (−1) and recording clips by hand instead of V1 (−2 to −3) leaves **≈ 34–35 h**, not "~26 h". Reaching ~26 h would also need L7 and L8 cut, which removes the Play/App Store evidence. **Net of the plan:** PLAN.md already budgets **2.0 h** for the emergency screen and share sheet (W10.1), and women-only was a 3 h Tier-2 item drawn from slack (T2-1). So the net new load is **≈ 39 h full / ≈ 32–33 h trimmed** |

**Risks:**

| # | Risk | L / I | Mitigation |
|---|---|---|---|
| R-L1 | **iOS background sharing is unproven on hardware** (simulator only) | H / M | Fixes `pausesUpdatesAutomatically:false`; staleness UI; label clips honestly; a strong Apple question to USJ |
| R-L2 | OEM battery killers stop the service (Xiaomi, Huawei) | M / M | Staleness UI; help page; test on the borrowed device |
| R-L3 | Scope: ≈ +39 h net (41 h gross, minus PLAN.md W10.1's 2 h) against the plan's 22 h slack (payments are already +35–45 h) [corrected in verification] | H / H | Cut order: L6 → V1 automation → W4 console → S4 console. Freeze by the week-10 checkpoint |
| R-L4 | RLS mistakes open `live:*` to other users (the classic Supabase failure) | M / Critical | Topic-prefixed policies, pgTAP matrix in CI, admins excluded |
| R-L5 | Coordinates persisted by accident (OSRM/Caddy logs, `realtime.send`, debug logging) | M / H | §3.5 checklist in the security dossier; grep CI rule for `realtime.send` / `console.log(coords` |
| R-W1 | USJ refuses women-only, or refuses self-declared gender | M / M | Admin flag; data model ready; pitch it as "ready to enable" |
| R-W2 | False declarations | M / M | §6.2; be honest in the pitch that self-declaration is the limit |
| R-S1 | An emergency number changes, or a line is down (the 125 outage in news reports) | L / H | Admin-editable with source and date; 112 always first |
| R-S2 | Apple 5.1.5 reading of "SOS" | L / M | The « Urgence » label, the disclaimer, and no location sent to us |

---

## 9. Open questions

### For the student (answer when you can; defaults in brackets)

1. **Gender field:** is a single private « Je suis une femme » declaration OK, rather than a gender field with several values? (**Default: the single declaration.**)
2. **Women-only visibility:** should trips be **hidden** from ineligible users with a neutral info card, or shown greyed? (**Default: hidden.**)
3. **Women-only cool-down** after a declaration: 48 h? (**Default: 48 h, admin-tunable.**)
4. **Sharing end:** should sharing stop at the **last drop-off** even if the driver hasn't tapped "Trajet terminé"? Your rule says "until trip end". (**Default: yes, last drop-off or trip end, whichever comes first.**)
5. **Driver privacy zones** (on-device only): keep them, or cut them to save 1.5 h? (**Default: cut to v1.1 if hours are short.**)
6. **Swiping the app away** stops sharing (`killServiceOnDestroy: true`)? (**Default: yes.**)
7. **Emergency button label:** « Urgence » rather than « SOS »? (**Default: « Urgence ».**)
8. **Plate on the emergency share card:** masked, or full? (**Default: masked, per your decision; full is safer for a trusted contact.**)
9. **Passenger "Je suis à bord / Déposé(e)" taps:** OK to add? They drive the automatic stop. (**Default: yes.**)
10. **Scope:** do these 41 h fit, or do we take the ≈ 34–35 h trimmed version (≈ 32–33 h net of what PLAN.md already holds)? *[corrected in verification: the earlier "~26 h" was an arithmetic error.]* This needs deciding together with the payments rebalancing in PLAN.md.

### For USJ (merge into `../questions-for-el-bitar.md`)

- **Q-C2+:** Is a women-only option acceptable? Is a self-declared, private declaration acceptable, or should eligibility come from USJ records? How should trans or non-binary students be handled?
- **Q-C5+:** The CST campus security number, and whether a USJ office should receive incident reports.
- **Q-C10+:** Does USJ (or its DPO) accept live sharing as designed: opt-in, only for accepted passengers, 2 h cap, nothing stored, start/stop metadata kept for 30 days?

---

## 10. Sources read in this pass (2026-09-26)

**Expo SDK 57 source:**
- https://github.com/expo/expo/tree/sdk-57/packages/expo-location (LocationModule.kt, LocationModule.swift, EXLocationTaskConsumer.m, LocationTaskService.kt, withLocation.ts, AndroidManifest.xml)

**Expo docs:**
- https://docs.expo.dev/versions/latest/sdk/location/
- https://docs.expo.dev/versions/latest/sdk/task-manager/
- https://docs.expo.dev/versions/latest/sdk/screen-capture/

**Android:**
- https://developer.android.com/develop/sensors-and-location/location/permissions
- https://developer.android.com/develop/background-work/services/fgs/service-types
- https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start
- https://developer.android.com/develop/ui/views/notifications/notification-permission
- https://developer.android.com/about/versions/14/behavior-changes-all
- https://developer.android.com/about/versions/15/behavior-changes-15
- https://developer.android.com/about/versions/16/behavior-changes-16
- https://developer.android.com/training/monitoring-device-state/doze-standby
- https://dontkillmyapp.com/

**Google Play:**
- https://support.google.com/googleplay/android-developer/answer/13392821
- https://support.google.com/googleplay/android-developer/answer/9888170
- https://support.google.com/googleplay/android-developer/answer/9799150
- https://support.google.com/googleplay/android-developer/answer/10144311
- https://support.google.com/googleplay/android-developer/answer/10787469

**Apple:**
- https://developer.apple.com/app-store/review/guidelines/
- https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background
- https://developer.apple.com/documentation/corelocation/cllocationmanager/allowsbackgroundlocationupdates
- https://developer.apple.com/documentation/corelocation/cllocationmanager/showsbackgroundlocationindicator
- https://developer.apple.com/documentation/corelocation/cllocationmanager/pauseslocationupdatesautomatically
- https://developer.apple.com/documentation/xcode-release-notes/xcode-11_4-release-notes
- https://developer.apple.com/documentation/xcode-release-notes/xcode-14-release-notes

**Supabase:**
- https://supabase.com/docs/guides/realtime/authorization
- https://supabase.com/docs/guides/realtime/broadcast
- https://supabase.com/docs/guides/realtime/limits
- https://supabase.com/docs/guides/auth/sessions

**Maps and routing:**
- https://registry.npmjs.org/@maplibre/maplibre-react-native
- https://github.com/maplibre/maplibre-react-native/tree/main/docs/content
- https://project-osrm.org/docs/v5.24.0/api/
- https://github.com/Project-OSRM/osrm-backend/wiki/Traffic

**Testing:**
- https://docs.maestro.dev/reference/commands-available/setlocation.md
- https://docs.maestro.dev/reference/commands-available/travel.md
- https://docs.maestro.dev/maestro-flows/flow-control-and-logic/permissions.md
- https://reactnative.dev/docs/linking

**Emergency numbers:**
- https://www.isf.gov.lb/en
- https://www.redcross.org.lb/get-in-touch/
- https://www.redcross.org.lb/ems-article/
- https://civildefense.gov.lb/ (was `http://www.civildefense.gov.lb/`; the `www` host fails TLS, [corrected in verification])
- https://um.dk/libanon/en/travel-and-residence/usefulcontacts

**Law and precedent:**
- https://www.unescwa.org/sites/default/files/inline-files/lebanon-adjusted.pdf
- https://www.aub.edu.lb/cibl/news/Pages/LebanonAntiSexualHarassmentLawNo205PassesNowWhat.aspx
- https://publications.europa.eu/resource/celex/32004L0113.ENG.xhtml
- https://www.courthousenews.com/male-drivers-hit-dead-end-in-discrimination-suits-against-uber-lyft/
- https://time.com/7332356/uber-lawsuit-sex-discrimination-lyft/
- https://gdpr-info.eu/art-7-gdpr/

**Not verified or not reachable:**
- the exact `simctl location start` flags (secondary sources only);
- whether Supabase's REST broadcast applies private-channel RLS with a user JWT;
- whether the iOS simulator shows the blue pill;
- whether Realtime logs payloads;
- the primary text of California SB 623;
- the NNA emergency-numbers page (no numbers rendered).

---

## Verification (adversarial fact-check)

Done Sat 2026-09-26. Method: I tried to **refute** each decision-bearing claim against primary sources: the Expo `sdk-57` source (fetched raw from GitHub), Android and Apple docs (Apple through its JSON doc endpoints, plus raw HTML where the summariser misread icon cells), Google Play Console Help, Supabase docs, Lebanese government sites, EUR-Lex and the UNDP PDF (text extracted locally). Read-only: nothing signed up for, logged in to or submitted. Verdicts: **Holds** (survived refutation) · **Corrected** (wrong or outdated; fixed inline and marked "[corrected in verification]") · **Refined** (true but overstated or missing a caveat) · **Unverifiable** (no primary source found).

**Scope note.** This file doesn't cover the payment-provider questions (Lebanese availability, hold/capture/payout, sandbox access). Those belong to the payment research track and were not checked here.

| # | Claim (section) | Verdict | Correction / nuance | Primary source(s) |
|---|---|---|---|---|
| 1 | Android: a user-started **location FGS needs no `ACCESS_BACKGROUND_LOCATION`** in expo-location SDK 57 (§0.1, §1.1) | **Holds** | The comment *"does NOT require the background location permission"* sits at line 322. The 4 throw conditions are as described. expo-location on npm: `latest` = `sdk-57` = 57.0.20 (published 24 Sep 2026) | https://raw.githubusercontent.com/expo/expo/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/LocationModule.kt · https://registry.npmjs.org/expo-location |
| 2 | Android 14: a location FGS **can't be created from the background**, so the T−15 push can't start sharing by itself (§1.2, §1.4) | **Holds** | Verbatim on the FGS types page. Android 14 dismissible-notification exceptions (lock screen, "Clear all") and the Android 13 Task-Manager-only notice both hold | https://developer.android.com/develop/background-work/services/fgs/service-types · https://developer.android.com/about/versions/14/behavior-changes-all · https://developer.android.com/develop/ui/views/notifications/notification-permission |
| 3 | iOS: **When In Use + `UIBackgroundModes: location`** is enough; expo checks only foreground permission; **geofencing needs Always** (§1.1, §1.3) | **Holds** | The source comment *"we only check foreground permission"* is confirmed; `startGeofencingAsync` calls `ensureBackgroundLocationPermissions`. Apple: for When-In-Use apps *"the system changes the appearance of the status bar"* when location is used in the background. Nuance: Apple's "create in the foreground" sentence is about `CLServiceSession`; expo uses the legacy `CLLocationManager` path, which the `allowsBackgroundLocationUpdates` doc covers | https://github.com/expo/expo/blob/sdk-57/packages/expo-location/ios/LocationModule.swift · https://developer.apple.com/tutorials/data/documentation/corelocation/cllocationmanager/showsbackgroundlocationindicator.json · https://developer.apple.com/tutorials/data/documentation/corelocation/handling-location-updates-in-the-background.json |
| 4 | iOS **pause trap**: with in-use authorisation a pause ends updates until relaunch; expo's default is `true` (§1.1, §1.3) | **Holds (with a trap in Expo's docs)** | Apple's text is verbatim. The **Expo docs and TS types say `@default false`**, but the native `setOptions` uses `defaultValue:true` and the JS passes options through unchanged. Anyone who trusts the docs ships the bug. Keep `pausesUpdatesAutomatically: false` explicit | https://developer.apple.com/tutorials/data/documentation/corelocation/cllocationmanager/pauseslocationupdatesautomatically.json · https://github.com/expo/expo/blob/sdk-57/packages/expo-location/ios/TaskConsumers/EXLocationTaskConsumer.m · https://docs.expo.dev/versions/latest/sdk/location/ |
| 5 | Config plugin: `false` omits the "Always" purpose strings, and a **CI guard should fail on `NSLocationAlways*`** in Info.plist (§1.1, §1.4) | **Corrected** | That `false` deletes the key is now [V] (it was [I]). But omitting the keys invites **ITMS-90683** on App Store upload, because the expo-location binary references the Always API; reports call it a warning, and whether it blocks is [U]. The iOS guard now checks the **code path** (`requestBackgroundPermissionsAsync` / `startGeofencingAsync`), not the plist | https://github.com/expo/expo/blob/sdk-57/packages/%40expo/config-plugins/src/ios/Permissions.ts · https://developer.apple.com/forums/thread/721395 (secondary) |
| 6 | Google Play: the **FGS declaration needs a video link**; "User-initiated location sharing" is a preset `location` use case. The **location policy** allows FGS + while-in-use use when it is *"initiated as a continuation of an in-app user-initiated action, and … terminated immediately"*; ride tracking *"for users (not drivers)"* is a foreground example; FGS use "equivalent" to background falls under the background rules (§2.1) | **Holds** | The exact preset label is "Background Location Updates: User-initiated location sharing". Prominent-disclosure rules (in-app, affirmative action, back/home ≠ consent) and the Data-safety 3 km² / ephemeral definitions are verbatim | https://support.google.com/googleplay/android-developer/answer/13392821 · https://support.google.com/googleplay/android-developer/answer/9888170 · https://support.google.com/googleplay/android-developer/answer/9799150 · https://support.google.com/googleplay/android-developer/answer/10144311 · https://support.google.com/googleplay/android-developer/answer/10787469 |
| 7 | The Android 17 **location button** only matters "after this project" (§1.2) | **Corrected (incomplete / outdated)** | The same Play policy adds a **Play Console precise-location declaration**: it opens in Nov 2026 and is mandatory from **27 Jan 2027** (+30-day self-extension). Whether targetSdk-36 apps must file it is [U], because the page scopes the requirements to Android 17+ targets. Added to §1.2 and belongs in the L8 texts. Also verified: Play restricts `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` (was [I]) | https://support.google.com/googleplay/android-developer/answer/17033915 · https://developer.android.com/training/monitoring-device-state/doze-standby |
| 8 | Apple **2.5.4, 5.1.1(ii)/(iv), 5.1.2(i), 5.1.5** wording, including *"Location-based APIs shouldn't be used to provide emergency services"* (§2.2, §7.2) | **Holds** | All verbatim. The "may not require users to enable system functionalities" sentence really is 5.1.2(i) | https://developer.apple.com/app-store/review/guidelines/ |
| 9 | Supabase: **client broadcasts are not stored**; "Broadcast from Database" rows are kept **72 h–4 days**; use private channels + turn off "Allow public access" (§0.2, §3.1) | **Holds** | *"Realtime does not store any messages in your realtime.messages table"*; the policy check is rolled back; daily partitions give *"at least 72 hours and at most 4 days"*. Whether RLS applies to REST/HTTP broadcast with a user JWT stays **Unverifiable** (the docs are silent) | https://supabase.com/docs/guides/realtime/authorization · https://supabase.com/docs/guides/realtime/broadcast |
| 10 | Supabase: authorisation is **cached per connection until JWT expiry**; the default JWT is **1 h**, so a new topic is the only instant revocation (§3.2) | **Holds + refined** | Also verbatim: without a new JWT, *"clients disconnect when their current token expires"*. So a 2 h share always crosses a token refresh, and the background task must refresh and call `realtime.setAuth` itself. Added to §1.4 | https://supabase.com/docs/guides/realtime/authorization · https://supabase.com/docs/guides/auth/sessions |
| 11 | Capacity: **100 trips × 3 passengers "fits the demo on Free"** (§3.3) | **Corrected** | The message rate (≈ 40 msg/s, fan-out counted as sent + each receiver) fits under 100 msg/s. But **connections = 400 > the 200 Free cap**, so Free holds about 40–50 concurrent shared trips at most (plenty for a 2–3-phone demo). Also: 2 M msgs/month, and Free projects **pause after 1 week of inactivity**, a demo-day risk | https://supabase.com/docs/guides/realtime/limits · https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages · https://supabase.com/pricing |
| 12 | Emergency numbers: **112 ISF, 140 Red Cross, 125 Civil Defence, 175 Beirut Fire Brigade** (§0.5, §7.1) | **Holds; source URL corrected** | 112: ISF footer plus *"Operations Room at /112/"*. 140: *"Call 140"* under "For Emergencies". 125: *"رقم الطوارئ 125"*, but only at `https://civildefense.gov.lb/` (`www.` over HTTPS serves an `industry.gov.lb` certificate). 175: the Danish MFA lists "Fire Brigade: 175" (secondary); "Beirut only" is [I]. For CST (Metn), 125 is the likely fire/rescue number [I] | https://www.isf.gov.lb/en · https://www.redcross.org.lb/get-in-touch/ · https://civildefense.gov.lb/ · https://um.dk/libanon/en/travel-and-residence/usefulcontacts |
| 13 | iOS simulator lane: `tel:` can't be shown; `simctl push` is simulated (Xcode 11.4, no NSE); `simctl location` supports waypoints (Xcode 14); **real APNs to the simulator needs the paid programme**; Maestro `setPermissions` **shows** the When-In-Use prompt (§5) | **Partly corrected** | tel:, simctl push/location and Maestro `travel` all hold. The APNs-paid link is now **[V]**: in Apple's capability table (raw HTML), "Push notifications" has no tick for the free "Apple Developer" tier. Real simulator APNs also needs **macOS 13+ on Apple silicon/T2**. **Wrong:** Maestro `setPermissions` *pre-grants* the permission and dismisses the iOS prompt, so it cannot film the prompt; row fixed | https://reactnative.dev/docs/linking · https://developer.apple.com/tutorials/data/documentation/xcode-release-notes/xcode-11_4-release-notes.json · https://developer.apple.com/tutorials/data/documentation/xcode-release-notes/xcode-14-release-notes.json · https://developer.apple.com/help/account/reference/supported-capabilities-ios · https://docs.maestro.dev/maestro-flows/flow-control-and-logic/permissions.md |
| 14 | Law: **no Lebanese sex-discrimination rule for services [V, UNDP]**; EU 2004/113 Art. 4(5) + recital 16; US male-driver suits "dismissed"; CA SB 623 (June 2026) (§0.4, §6.4) | **Refined** | UNDP (2018) verbatim: the Constitution has *"no specific reference to sex or gender equality"* and does not prohibit sex discrimination. It doesn't examine services law, so "no statute forbids it" is re-tagged [I]. The EU text is verbatim. US: arbitration compelled, then **voluntary dismissal without prejudice** (no merits ruling). SB 623: signed **25 Jun 2026** [V official]; the gender-matching clause is secondary-only. The report is from 2018, so a later Lebanese statute can't be excluded [U]; USJ legal is the real test | https://www.unescwa.org/sites/default/files/inline-files/lebanon-adjusted.pdf · https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32004L0113 · https://www.courthousenews.com/male-drivers-hit-dead-end-in-discrimination-suits-against-uber-lyft/ · https://sd34.senate.ca.gov/news/governor-newsom-signs-sb-623-umberg-protect-accident-victims-and-strengthen-rideshare-safety |
| 15 | Effort: **≈ 41 h**, **"~26 h trimmed"**, and R-L3 **"+41 h against slack"** (§0.7, §8) | **Corrected** | The line items add up (21.5 + 10.5 + 6 + 3 = 41). But the named trims save only ≈ 6–7 h, giving **≈ 34–35 h, not 26**. PLAN.md W10.1 already holds **2.0 h** for the emergency screen and share sheet, so the net new load is **≈ 39 h full / ≈ 32–33 h trimmed**. The hour figures themselves are estimates: **Unverifiable** ([I]) | `../PLAN.md` (W10.1 line, §Tier 2 T2-1), this file §8 |

**Minor checks (no decision impact):**
- The Android line numbers 314–336 match the raw source.
- `Linking.canOpenURL` without `LSApplicationQueriesSchemes` / `<queries>` *rejects* on current RN docs rather than always returning false; the advice (call `openURL` directly) is unchanged.
- `killServiceOnDestroy` defaults to `false` and the FGS `PendingIntent` uses `FLAG_MUTABLE` on API 31+ [V] (https://github.com/expo/expo/blob/sdk-57/packages/expo-location/android/src/main/java/expo/modules/location/services/LocationTaskService.kt).
- `@maplibre/maplibre-react-native` `latest` = 11.4.0, published 2026-09-19 [V].
- Heads-up: npm's `expo@next` is `58.0.0-preview.7`, so SDK 58 may ship before January. Pin SDK 57 and re-check §1.1 if you upgrade [V] (https://registry.npmjs.org/expo).

**Still unverifiable after this pass:**
- whether REST broadcast honours private-channel RLS;
- whether self-hosted Realtime logs payloads;
- whether the iOS simulator shows the blue pill;
- whether OEM battery managers kill a location FGS on current firmware;
- whether the Play precise-location declaration binds targetSdk-36 apps;
- whether ITMS-90683 ever blocks an upload;
- the SB 623 primary text.

**Net effect on decisions:** none of the core design choices is refuted. These all still hold:
- foreground-only permissions plus a user-started FGS;
- private, non-persisted Broadcast with a new topic per session;
- hidden women-only trips with server-side eligibility;
- dialer links plus an honest disclaimer.

Five things change:
1. the iOS CI guard targets code, not plist keys;
2. the background task must handle JWT refresh;
3. staging must be kept active (Free pause) and sized with the connection cap in mind;
4. the Play precise-location declaration joins the compliance texts;
5. the scope conversation uses ≈ 39 h net (≈ 32–33 h trimmed), not 41/26.
