# b25-push-native-config

B25 part 3a: expo-notifications and expo-device, the native configuration and the guards (ADR 0014).

## CHANGELOG

### Added

- B25 (push registration, part 3a, the native side; ADR 0014): the app depends on expo-notifications 57.0.25
  and expo-device 57.0.2. 08 §16.2 is amended with the student's yes: the guards also allow `POST_NOTIFICATIONS`
  and Firebase Cloud Messaging's `WAKE_LOCK`, `ACCESS_NETWORK_STATE` and c2dm `RECEIVE`; `app.config.ts`
  removes `RECEIVE_BOOT_COMPLETED` and ShortcutBadger's twenty badge permissions, and both guards still refuse
  them. The iOS privacy manifest declares the `DeviceID`; `aps-environment` is production in staging and
  production builds; `native-guard` refuses any iOS background mode.

## AI-USAGE

| Date            | Step | What was done                                                                                                                       |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B25  | Cloud thread (Claude Opus): carried B25 part 3's native configuration and guards onto a fresh branch from main, merged with B14b's. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Refs               |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Wed 9 Dec 2026  | B25 | Decided by the student (Wed 9 Dec 2026, their yes to lane 1's question Q1, relayed by the Orchestrator: "Allow Firebase's 3 (Recommended)"), and by Claude where technical (B25, push registration part 3, the native side; ADR 0014). (1) Android: allow `POST_NOTIFICATIONS` and Firebase Cloud Messaging's `WAKE_LOCK`, `ACCESS_NETWORK_STATE` and c2dm `RECEIVE`; remove `RECEIVE_BOOT_COMPLETED` and ShortcutBadger's twenty badge permissions; 08 §16.2 amended. (2) The project id is `app.config.ts`'s `extra.eas.projectId` (the public id of @cousj/cousj; the first draft's `EXPO_PUBLIC_EAS_PROJECT_ID` is gone); without it no token is registered (Q2's default). (3) iOS: `aps-environment` production for staging and production builds; `DeviceID` declared as ADR 0006 planned. | 08 §16.2; ADR 0014 |
| Wed 16 Dec 2026 | B25 | Decided by Claude (technical, landing): part 3 lands in two pull requests at the native seam: (a) the packages, `app.config.ts`, the guards, ADR 0014 and 08 §16.2's amendment; (b) the push adapter, boot registration and sign-out. Merged with B14b's location rules: the allowed list is now `INTERNET`, foreground location, the network state and push's three; `native-guard` keeps B14b's location messages and refuses every other background mode too, so B14b's test that accepted `remote-notification` beside in-use location now expects it refused (stricter, 08 L-2).                                                                                                                                                                                                             | ADR 0014; 08 L-2   |
