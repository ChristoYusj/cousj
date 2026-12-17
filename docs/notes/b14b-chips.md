# b14b-chips

B14b part 6: the chip helper's JavaScript side (07 §6.4 "Chip images").

Notes as built: 07 §6.4 names one helper, a native module `apps/mobile/modules/chip-image` with `renderChipImage(spec)`, and a hook `useChipImages`. This part lands the pure side in `apps/mobile/src/map/chip-images.ts`: the scale (f from the OS text size capped at 1.5 and rounded to 0.1, r, Bold Text), the style image ids (`chip:`, `chip-campus:`, `chip-cluster:` and the numbered markers' suffix; `listKey` is FNV-1a over the codes and short names in display order), the chip's size (`chipGeometry`), the cluster chip's text from its mask (arithmetic, so a list past 32 campuses reads right) and a least-recently-used cache of at most 256 files (one draw for simultaneous asks, a purged file drawn again, a failed draw never kept). The native module is reached only through the cache's `render` port, so nothing here imports MapLibre. The cluster chip's count words ("{n} campuses") come from the caller as i18n copy; the codes' separators come from the same copy. A chip id carries no language, so on a language change the caller calls the cache's `clear()` and resets MapLibre's `<Images>` (French and Arabic arrive later). f follows the OS size below 1 as well (07 §6.4 says only min(OS scale, 1.5)). Still owed, each its own part: the Swift and Kotlin module (it needs a development build, so it is checked in S-UI-2 on a phone and the iOS simulator), `useChipImages` (the pre-draw with supercluster, the fallback and Bold Text events), `chipPlacement.ts`, and the gallery's chip rows.

## CHANGELOG

### Added

- B14b: the map chip helper's pure side, with the chip ids, sizes, cluster text and image cache the native drawing will use.

## AI-USAGE

| Date            | Step | What was done                                                                      |
| --------------- | ---- | ---------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B14b | Cloud thread (Claude Sonnet): the chip helper's ids, scale, sizes, text and cache. |

## steps-status

```yaml
steps:
  B14b:
    status: in-progress
    notes: 'part 1, the map controls and the attribution plate; part 2, the stop list (src/ui, plain React Native); part 3, MapLibre 11.4.0 (ADR 0015), CousjMap and location asked when the pin picker first opens, after an explainer (Q8b); part 4, the map settings; part 5, RouteMap with the route, campus and marker layers; part 6, the chip helper (ids, sizes, cluster text, cache); open: the native chip-image module and useChipImages, the marker images, S-UI-2 in a development build, and the reference screenshots'
```
