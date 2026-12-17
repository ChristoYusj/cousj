# b38a-live-packages

B38a client part 1b, first half: the two Expo packages, their config and the readiness check (the task is next).

## CHANGELOG

### Added

- B38a: expo-location and expo-task-manager 57.0.24, the foreground-only location config (Android foreground
  service on, no background location, no iOS background mode) and the driver's readiness check.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B38a | Cloud thread (Claude Sonnet): packages, app.config entry, the plugin that removes the iOS fetch mode, readiness check, ADR 0019; Opus critique, Round 2. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Source                           |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Thu 17 Dec 2026 | B38a | Decided by the coordinator (17 Dec 2026): live location is foreground only on both platforms (CLAUDE.md, Q8b). 04 §5.3's `isIosBackgroundLocationEnabled: true` becomes `false` and D4-10 is amended. Found in review: expo-location's iOS task refuses to start without `UIBackgroundModes: location`, so iOS shares through a foreground watch and the task is Android's; expo-task-manager's plugin adds the iOS `fetch` mode, which a local plugin removes (native-guard stays unchanged). | ADR 0019; 04 §5.3, D4-10; 08 L-2 |
