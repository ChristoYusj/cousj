# ADR 0012: the time picker, `@react-native-community/datetimepicker` at Expo's pin (B28)

- **Status:** accepted, Sat 28 Nov 2026 (the student's approval of 05 §1.3's Core libraries, in chat the same
  day: each step adds only what it uses, at the design's version)
- **Step:** B28 (publish a one-day trip), its screen part: M16's time fields
- **Design:** 05 §1.3, M16, M18; 07 §5.2 (`TimeField`), UI-1; 03 DL-6; ADR 0005, ADR 0010

## Context

M16 asks for the departure and, to a campus, the latest arrival. 07 §5.2 builds `TimeField` as a read-only
`AppTextField` that opens each platform's own picker (iOS wheels, Android's Material dialog), and 05 §1.3
lists `@react-native-community/datetimepicker` in the "SDK 57 set". The repository rule asks for an ADR, a
licence line and a cost row for each new dependency.

## Decision

| Package (in the app, `dependencies`)     | Version (locked)            | Used for                                                   | Licence | Cost |
| ---------------------------------------- | --------------------------- | ---------------------------------------------------------- | ------- | ---- |
| `@react-native-community/datetimepicker` | 9.1.0, Expo 57's pin, exact | `TimeField`'s native time picker, 24 hours, in Asia/Beirut | MIT     | $0   |
| `invariant` (its dependency)             | 2.2.4, already locked       | its argument checks                                        | MIT     | $0   |

1. **Expo's pin, 9.1.0, not 07's 9.2.1.** Installed with `node tools/expo.ts development install
@react-native-community/datetimepicker`, which wrote the version SDK 57 is tested with (05 §1.3: "SDK 57
   set"). 07 §15 row 11 read 9.2.1 on npm on 27 Sep 2026; Expo's pin wins for a native module, as it did for
   `@expo/vector-icons` (ADR 0010).
2. **Native.** The package has Android and iOS code, so the development build must be built again before
   any lane runs on a phone: on Android a build made before this change stops at launch, since the native
   module is looked up when the `ui` barrel loads, not only when a time field opens (review, Tue 8 Dec 2026).
   Its config plugin is not added: it only themes the Android dialog, and the default theme follows Paper's.
3. **Not added:** `react-hook-form` and `@hookform/resolvers` (05 §1.3, "forms with the shared zod
   schemas"). The publish form has no typed text: a reducer holds the choices and `draft.ts` checks the times,
   so the form library comes with the first screen that needs it.

## Consequences

- No permission, tracker or network call; the picker reads only the value it is given.
- The picker is set with `timeZoneName="Asia/Beirut"`, so the time shown and the instant returned are Beirut
  times whatever the phone's zone (03 DL-6; business time is Asia/Beirut).
- 24 hours on both phones (07 §5.2): in 9.1.0 `is24Hour` is read by Android (and Windows) only, and the iOS
  wheels follow the `locale` prop, so `TimeField` passes `locale="en-GB"` on iOS; without it an iPhone set
  to 12 hours shows AM and PM. A test checks the prop on each platform; the wheels themselves are proven
  only on an iPhone (the `ios-lane`), not yet.
- 07 §5.2 (which read 9.2.1 on npm) and 05 §1.3 carry a dated note pointing here (Sat 28 Nov 2026).
