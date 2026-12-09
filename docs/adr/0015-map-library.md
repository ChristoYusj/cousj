# ADR 0015: the map library, MapLibre React Native 11.4.0 (B14b)

- **Status:** accepted, Wed 9 Dec 2026 (the library: the student's answer Q8a, "Yes, approve all three", Tue 8 Dec
  2026; its location permissions: Q8b, "Allow both, ask on map open (Recommended)", Wed 9 Dec 2026, relayed by
  the Orchestrator session)
- **Step:** B14b (map components), its third part: the map itself, `CousjMap`
- **Design:** 05 §1 (D9, the dependency table), §4.9; 07 §6.5; 08 §16.2, L-2; 09 §4.14; ADR 0005, ADR 0010
- **Number:** 0012 and 0013 are taken on open branches (the time picker, push notifications, the bottom sheet),
  so this record takes 0015, leaving 0014 for a renumbering.

## Context

Five screens are maps (M17, M23, M26, M28, M36). 05 D9 fixes MapLibre React Native 11.4.0 with the v11 names
(`Map`, `Camera`, `GeoJSONSource`, `Layer`, `UserLocation`) and map style D, bundled with the app and filled
from the public config (07 §6.5). `react-native-maps` is banned (a Google key and billing). The repository
rule asks for an ADR, a licence line and a cost row for each new dependency.

## Decision

| Package (in the app)                                                                | Version (locked)          | Used for                                                 | Licence      | Cost |
| ----------------------------------------------------------------------------------- | ------------------------- | -------------------------------------------------------- | ------------ | ---- |
| `@maplibre/maplibre-react-native`                                                   | 11.4.0, pinned exactly    | the native map, its camera and the member's own position | MIT          | $0   |
| `@maplibre/maplibre-gl-style-spec`                                                  | 26.2.1 (MapLibre's)       | the style types and expressions                          | ISC          | $0   |
| `@turf/distance`, `helpers`, `invariant`, `length`, `meta`, `nearest-point-on-line` | 7.5.1 (MapLibre's)        | MapLibre's geometry helpers                              | MIT          | $0   |
| `@mapbox/jsonlint-lines-primitives`                                                 | 2.0.3 (the style spec's)  | style parsing                                            | MIT          | $0   |
| `@mapbox/unitbezier`                                                                | 1.0.0 (the style spec's)  | easing curves                                            | BSD-2-Clause | $0   |
| `json-stringify-pretty-compact`, `minimist`                                         | 4.0.0, 1.2.8 (the spec's) | the spec's own command-line tools, not called by the app | MIT          | $0   |
| `quickselect`, `tinyqueue`                                                          | 3.0.0 (the spec's)        | sorting helpers                                          | ISC          | $0   |
| `@types/geojson` (dev)                                                              | 7946.0.16                 | MapLibre's peer: GeoJSON types                           | MIT          | $0   |

`pnpm licences` passes (OSI licences only). The map tiles, glyphs and sprite are OpenFreeMap's today, free
and keyless (01 §3.1, 07 §6.1); the self-hosted Lebanon set replaces them through the config, with no app
update (07 §6.5). No paid service.

1. **11.4.0 exactly, not 11.5.2.** 05 D9 and the v11 names were read for 11.4.0 (published 19 Sep 2026, past
   `minimumReleaseAge`). A bump is taken by hand in a dependency pass.
2. **Location (Q8b).** The library's own Android manifest asks for `ACCESS_FINE_LOCATION` and
   `ACCESS_COARSE_LOCATION`, which 08 §16.2 already lists ("foreground location, requested just in time").
   `native-guard` and `cleartext-guard` now allow these two and nothing more; background location stays
   blocked in `app.config.ts`, and `native-guard` now also refuses an iOS "always" key or a `location`
   background mode (08 L-2). Only a map that needs the position (`askLocation`: the pin picker, M17) asks, once, the first
   time it opens, after our explainer and a tap on Continue (08 BR-07.1); Home, the trip day and app start never
   ask (05 §10.1); later opens only read the answer (`src/map/map-location.ts`). A refusal or "Not now" leaves the
   map working and the pin is placed by hand. iOS asks "while using the app", with 05 §10.1's
   `NSLocationWhenInUseUsageDescription`.
3. **The default location engine**, not Google Play Services' (`locationEngine: "default"`): no Google
   dependency, and the map works on phones without Play Services.
4. **Only `src/map` imports MapLibre**; tests mock it with `jest.mock` in the test file (no `jest.config` change).

## Consequences

- The release APK grows by MapLibre's native libraries (05 §17's 35 MB budget names it as the largest part).
- The member's position is shown on the phone only: `CousjMap` never sends, stores or logs it. A pin the member
  places is sent by B27's RPCs, with their own consent (`location_pin`, 08 §20.8).
- Not proven here: the map on a device (spike S-MAP-1) and the merged manifest of the release build
  (`native-guard`'s Gradle step, which runs on CI).
