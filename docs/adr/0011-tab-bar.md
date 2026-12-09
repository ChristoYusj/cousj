# ADR 0011: the tab bar, native on iOS and Paper's on Android (B25)

- **Status:** accepted, Sat 28 Nov 2026 (decided by Claude after one council round: Gemini Neon on high
  reasoning and one Claude reviewer; decisions log, B25)
- **Step:** B25 (app shell), its first part: the tab bar
- **Design:** 05 §3.2, §3.3, §4.10; 07 §4, §5.7, §5.12; S0-62; `BUILD-STEPS.md` B25 (S0-144); ADR 0010

## Context

S0-62 locked iOS 26's floating Liquid Glass tab bar and Android's Material navigation bar, both with red
count badges at most "9+", read with the tab ("Requests, 2 to answer"; 05 §3.3, 07 §5.7). 07 §5.12 names
"Expo Router `Tabs`; Android: Paper `BottomNavigation.Bar`; iOS: the floating iOS tab bar". In expo-router
57.0.30 the only native tab bar is `NativeTabs`, exported from `expo-router/unstable-native-tabs`, and the JS
`Tabs` of the package root is deprecated for `expo-router/js-tabs`. The options were A, `NativeTabs` on both
phones; B, the JS tabs with Paper's bar on both; C, A on iOS and B on Android. None needs a new dependency:
react-native-screens 4.26.2, already installed, draws the native tabs; Paper and `@expo/vector-icons` are ADR
0010's.

## Decision

**Option C**, behind one `AppTabs` in `apps/mobile/src/ui` with a file per platform:

1. **`AppTabs.ios.tsx`:** `NativeTabs`, the active tab tinted `primary`; the MDI glyphs of 07 §4 through
   `NativeTabs.Trigger.VectorIcon` (`family={MaterialCommunityIcons}`, the outline glyph as `default`, the
   filled one as `selected`); `badgeBackgroundColor` `error` on the bar, which in expo-router 57.0.30
   reaches the normal, focused and selected states alike (so a selected tab never shows Apple's `#FF383C`;
   the test reads both states and goes red without the prop), with no per-badge `selectedBackgroundColor`;
   each trigger's `accessibilityLabel`, which reaches the item's `tabBarItemAccessibilityLabel`. No
   `unstable_nativeProps`.
2. **`AppTabs.tsx`** (Android, and any platform without its own file): `Tabs` from `expo-router/js-tabs`
   with Paper's `BottomNavigation.Bar` as its `tabBar`. Paper's `getBadge` is left out (its number badge is
   16 dp with its number at 8 sp and takes no style); the red `CountBadge` (16 dp, the `chip` role) is drawn
   in `renderIcon`; the label is ours (`renderLabel`, `AppText` role `tabLabel`): one line, capped at 1.5×,
   shrunk only as far as its slot's width needs, and placed out of Paper's 16 dp label box so its height is
   free; every colour from the theme (`src/ui/OVERRIDES.md`).
3. **One table, `src/ui/tab-spec.ts`:** the order, the route names, the label keys, the 07 §4 glyphs, the
   badge's text (nothing at 0, "9+" above 9, `CountBadge`'s `COUNT_MAX`) and the spoken label with the real
   count. `src/app/(app)/(tabs)/_layout.tsx` only re-exports the layout.

**The council.** The Claude reviewer chose A: one native bar on both phones, Material 3's bar for free, and
the vendored expo-router skill's advice ("Always prefer NativeTabs"). Gemini chose C: on Android
`NativeTabs` cannot set the badge's size or font (07: 16 dp, the 12 sp `chip` role), the bar's height or a
1.5× label cap, and Jest cannot find its tabs by role and name, which `CLAUDE.md` requires; Android is the
student's demo phone; C is 07 §5.12's own wording. B cannot draw the glass bar S0-62 locked. Claude chose C.

## Consequences

- **The `unstable-` entry point** may change in a minor version of expo-router. The app is frozen on SDK 57
  (`expo-router ~57.0.30`, patches only) until the demo, so the risk is one of a later upgrade: any
  expo-router bump re-reads this ADR and the props above. Found while building: the vendored skill's
  `VectorIcon vector=` prop is not in 57.0.30's types; the installed API is `family=` inside `Icon src`.
- **The fallback** is one file: deleting `AppTabs.ios.tsx` makes the Paper bar the iPhone's too (option B: no
  glass, the same tabs, labels, badges and tests).
- **Tests.** Android's bar is found by role and name (`AppTabs.test.tsx` imports `AppTabs.tsx` by its full
  name, because jest-expo resolves `.ios.tsx` first, and sets `Platform.OS` to `android`; Paper's bar takes
  no touch until it is laid out, so the press test fires a layout first). iOS's bar is read through its host
  props only (the titles, `badgeValue`, both badge colours, `tabBarItemAccessibilityLabel`): Jest renders
  `NativeTabs` as host components with no role or name (the council's probe). That gap is closed by the
  simulator video and a Maestro flow (each tab's `testID`, `tabs.home` … `tabs.profile` in 05 §4.8's form, is the item's accessibility identifier on iOS).
- **On iOS the badge's size and font are the system's** (no prop sets them), not 07's 18 pt and `chip` role;
  Android keeps its 16 dp badge in the `chip` role. A design change waiting for the student (decisions log, B25).
- Two navigators and two test strategies. Native tabs draw no headers, so each of the four titled tabs gets
  its own native stack (B25's shells), for iOS's large titles, on both phones.

## To prove on a device

- **The Android phone:** the colours under a non-default wallpaper (Material You must not tint the
  `secondaryContainer` indicator or the `elevation.level2` bar); the labels at 1.5× ("Requests" in its slot,
  S0-62's open point); the badge and "9+"; TalkBack reads "Requests, 2 to answer" once, the badge silent; the
  bar hidden under `publish/*`, once those routes exist.
- **The iOS simulator video** (the B06 lane): the glass bar; the red badge on a tab in the normal and the
  selected state; VoiceOver's label; the large titles collapsing on scroll.
