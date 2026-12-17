# ADR 0019: the driver's live-location task, expo-location and expo-task-manager (B38a)

- **Status:** accepted, Thu 17 Dec 2026 (Claude, technical; iOS foreground-only is the coordinator's choice,
  matching CLAUDE.md and Q8b; the two Android permissions were allowed by the student, #427)
- **Step:** B38a, client part 1: the sharing task (this ADR lands with the packages and the config, the task itself with the next pull request). **Design:** 04 §5.2 to §5.4, 05 §1, 08 L-1, L-2, §16.2

## Decision

Both packages are free, open-source Expo SDK 57 modules (04 §5.3, 05 §1) that send nothing by themselves.

| Package (`dependencies`) | Version (locked)                   | Used for                                         | Licence | Cost |
| ------------------------ | ---------------------------------- | ------------------------------------------------ | ------- | ---- |
| `expo-location`          | 57.0.24 (`~57.0.24`, npm `sdk-57`) | location updates, foreground permission, precise | MIT     | $0   |
| `expo-task-manager`      | 57.0.24 (`~57.0.24`, npm `sdk-57`) | defines the task that receives the fixes         | MIT     | $0   |
| `unimodules-app-loader`  | 57.0.2 (expo-task-manager's own)   | loads the task at app start on Android           | MIT     | $0   |

1. **Versions.** 04 §5.3 named 57.0.20; on 17 Dec 2026 the `sdk-57` tag is 57.0.24 for both (published 23 Nov, past
   the 7-day age rule), which satisfies Expo's own pins. 04 §5.3 and 05 §1 now say 57.0.24.
2. **Foreground only, on both platforms** (the coordinator, 17 Dec 2026). The plugin sets both background flags to
   `false` and no "Always" permission; no geofence anywhere (the lint rule and native-guard refuse both). On iOS
   expo-location's task refuses to start without `UIBackgroundModes: location` (04 §5.3 had it; native-guard
   refuses it, 08 L-2), so iOS uses a foreground `watchPositionAsync` that feeds the same throttle and channel, and
   the task runs on Android only. A driver who leaves the app on iOS shows as "Last position … ago" (04 §5.7, no
   penalty). 04 §5.3 is amended. expo-task-manager's own plugin adds the iOS `fetch` mode, which native-guard also
   refuses: `plugins/without-background-fetch.ts` removes it again, so no check is loosened.
3. **Android foreground service.** `isAndroidForegroundServiceEnabled: true` adds `FOREGROUND_SERVICE` and
   `FOREGROUND_SERVICE_LOCATION`; the student allowed both in `cleartext-guard` (#427). Background location stays
   refused. Nothing here is proven on a device: the first phone session checks the service on Android 14.
4. **The channel and the clock.** Positions leave through `openLiveChannel` (Broadcast on the private topic, never
   "Broadcast from Database"). While sending, the task asks `getSession` once a minute and hands the token to the
   socket (04 §5.3, 05 §7.1). It passes `Date.now()` to the throttle so a stale cached fix cannot start the zone.
5. **No coordinate is kept:** no storage, log line or error text (08 L-1). Not in this part: the Start trip wiring
   (M36), the passenger's side, the live ETA (04 §5.6), arrival detection.

Consequences: two native modules, so the next development build is rebuilt; MobSF's expected finding for
expo-location's mutable `PendingIntent` (05 §19) applies.
