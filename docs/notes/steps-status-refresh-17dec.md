# steps-status-refresh-17dec

Refreshes the stale `notes` text of seven in-progress steps from the 17 Dec 2026 close-out audit (main 4886477), and
logs two calls made for brief NZ. Docs only; no status moves to done. B26 is left out: docs/notes/b26-settings.md
already sets its notes and the two must not differ.

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                             | Source                     |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Thu 17 Dec 2026 | B34  | Decided by Claude: job_catch_up_daily is not built. Staging is the always-on Google Cloud VM (ADR 0017), so no daily run is missed. B34 stays CODE-COMPLETE until the lock-screen screenshot exists. | Brief NZ, call 1; ADR 0017 |
| Thu 17 Dec 2026 | B14a | Decided by Claude: the cost rows of B14a live in ADR 0016; docs/td/15 gathers the rows when it is written. B14a stays CODE-COMPLETE until the first real tiles:build run.                            | Brief NZ, call 2; ADR 0016 |

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                         |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | NZ   | Cloud thread (Claude Haiku 5.5): refreshed the stale steps-status notes of B08b, B18b, B25, B27, B28, B30 and B31 from the close-out audit, and logged two decisions. |

## steps-status

```yaml
steps:
  B08b:
    notes: 'on main: the sign-in screens M01 to M03, the sign-out tests and the errors.<code> strings; left: the iOS privacy-manifest data types (Name, EmailAddress, UserID), Maestro auth-01 to auth-03 and the device checks'
  B18b:
    status: in-progress
    notes: "on main: the console's Playwright and axe tests, the Caddy CSP and nonce, get_public_config at start-up, the shared components and the console tokens; left: the three carried lines (Lucide check of the console half of UI-6, the Semgrep R-2 rule, the logical-class lint inside cva) and the three-browser run, which today runs only nightly"
  B25:
    status: in-progress
    notes: 'on main: the inbox M43, the tabs, the bell, push registration and Android channels, deep-link routing and the list, mark-read and push-token RPCs; left: the user: Realtime channel client, the in-context push pre-prompt sheet, the notif-01 and link-01 flows, and the device evidence (staging push clip, TalkBack)'
  B27:
    status: in-progress
    notes: 'on main: the pin picker M17 with its route and lists, the trip-quote pin mode, the bottom sheet, the location guard and the location consent; left: expo-animation is not vendored, the device flows pin-01, map-01 and priv-01, and the M17 screenshots at three heights'
  B28:
    status: in-progress
    notes: "on main: trips and trip_stops, publish_trip, get_trip, the trip topic and the publish screens M16, M19, M20, M21 and M38 with the driver view; left: M20's route map (an empty slot until B14b), the S0-78 first-publish sheet (needs B25's pre-prompt), the Find passengers now button (its M28 screen comes with B32), and pub-01 on the phone"
  B30:
    status: in-progress
    notes: "on main: the search_trips and recent-campus RPCs, the WhereTo and results screens M22 and M23 (no map), the trip card and the Home card M11; left: the search-trips Edge Function, trip-quote's refine mode, the M11 full map, the M23 map and sheet, the EXPLAIN and p95 evidence, and the find and home device flows"
  B31:
    status: in-progress
    notes: 'on main: ride_requests and its RPCs, the passenger and driver trip sheets and the request sheet M27; left: the M26 map and three-height sheet, the RU-EXP and RU-SEAT checks by name, and the M26 screenshots and flows'
```
