# ADR 0014: push notifications, expo-notifications and expo-device (B25)

- **Status:** accepted, Wed 9 Dec 2026 (the dependencies and their Android permissions: the student's yes, 9 Dec
  2026, via the Orchestrator chat; the rest Claude's, technical)
- **Step:** B25 (notifications), push registration part 3: the native side
- **Design:** 05 §10.2, §11 (Sign-out), §18; 03 §4.1; 08 §16.2 (amended Wed 9 Dec 2026), §20.4; ADR 0006

## Context

05 §10.2 registers this install's Expo push token with `register_push_token` at each boot once notifications
are on, and sign-out unregisters it. The token comes from expo-notifications'
`getExpoPushTokenAsync({ projectId })`, and Android 13 shows the notification prompt only once a channel
exists, which the same package creates. The repository rule asks for an ADR, a licence line and a cost row
for each new dependency.

## Decision

| Package (in the app, `dependencies`) | Version (locked)                 | Used for                                                                                    | Licence | Cost |
| ------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------- | ------- | ---- |
| `expo-notifications`                 | 57.0.25 (`~57.0.25`, Expo's pin) | the channels, the permission prompt, the Expo push token and its change listener (05 §10.2) | MIT     | $0   |
| `expo-device`                        | 57.0.2 (`~57.0.2`, Expo's pin)   | tells a simulator, which gets no push token, from a phone (05 §10.2 step 5)                 | MIT     | $0   |
| `badgin`                             | 1.2.3 (expo-notifications')      | the web badge, never used on a phone                                                        | MIT     | $0   |
| `ua-parser-js`                       | 0.7.42 (expo-device's)           | expo-device's web build, never used on a phone                                              | MIT     | $0   |

Expo's push service (exp.host) is free and needs no account beyond the student's EAS project; Firebase Cloud
Messaging and Apple's push service are free. No paid service is added.

1. **57.0.25, not 57.0.26.** 57.0.26 asks for an `expo-constants` the rest of the app does not use yet, which
   would put two copies in the bundle; 57.0.25 passes the 7-day `minimumReleaseAge`. Installed with
   `EXPO_OFFLINE=1 node tools/expo.ts development install`. Dependabot ignores both through the `expo-*` rule.
2. **Android permissions (08 §16.2, amended).** Allowed: `POST_NOTIFICATIONS` (already listed) and Firebase Cloud
   Messaging's `WAKE_LOCK`, `ACCESS_NETWORK_STATE` and `com.google.android.c2dm.permission.RECEIVE`. Removed in
   `app.config.ts` (`blockedPermissions`): `RECEIVE_BOOT_COMPLETED`, which expo-notifications declares to
   restore scheduled local notifications after a reboot (CoUSJ schedules none), and the twenty launcher badge
   permissions of ShortcutBadger 1.1.22 (read from its AAR on Maven Central). `cleartext-guard` and
   `native-guard` allow these four beside `INTERNET` and B14b's foreground location (ADR 0015; the network
   state is also MapLibre's), and nothing else; the merged manifest of a real build is checked by
   `native-guard` where the Android toolchain runs (CI). Firebase's three are from its documentation, not yet
   from a merged manifest: if `native-guard` finds another one, it fails, and that permission is a new question.
3. **iOS.** The config plugin sets the `aps-environment` entitlement (`production` for staging and production,
   `development` otherwise) and no background mode. The privacy manifest declares `DeviceID` (linked, not
   tracking, App Functionality), as ADR 0006 planned "with push". Both packages' Required Reason APIs
   (UserDefaults CA92.1; SystemBootTime 35F9.1) are already in the union.
4. **The project id** is `extra.eas.projectId` in `app.config.ts`, the public id of the Expo project
   @cousj/cousj (owner `cousj`; the hand-over: not a secret), which the Expo project link change writes there
   (Tue 15 Dec 2026). The first draft read it from `EXPO_PUBLIC_EAS_PROJECT_ID`; that name is gone. Without an
   id (none in a build), the app registers no token.
5. **Landing (Wed 16 Dec 2026).** Part 3 lands in two pull requests: first the packages, the native
   configuration and the guards (this ADR, 08 §16.2's amendment); then the push adapter, boot registration and
   sign-out, which read the project id.

## Consequences

- No push reaches an Android phone until the student's Firebase project gives the build its
  `google-services.json` (B13c, waiting); registration then answers "no token" and the inbox still works.
- The server's dispatcher sends no `channelId` yet, so a push lands on the default channel; mapping each
  notification type to its channel is a server follow-up.
- The token is a credential (08 §20.4): held in memory for sign-out, never logged or stored by the app.
