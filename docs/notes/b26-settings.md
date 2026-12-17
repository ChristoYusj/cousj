# b26-settings

B26 (M64) part 2: the Settings screen and route (part 1, the navigation app preference, is #387).

## CHANGELOG

### Added

- B26: Settings (M64): Notifications and Location with the phone's state and a way to its settings, the Navigation
  app choice (Google Maps, Waze, Other app on Android, or Ask each time; kept on this phone, the app's name only),
  Language as a read-only line, then Privacy notice and About.

## AI-USAGE

| Date            | Step | What was done                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B26  | Cloud thread (Claude Sonnet): the M64 Settings screen and route, tests first, critique by an Opus subagent. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                         | Source                                          |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Thu 17 Dec 2026 | B26 | Decided by Claude (M64): iOS location reads "See your phone settings" because MapLibre has no read that never prompts. Emergency numbers (X5) is left out until its flag exists. | SettingsScreen.test.tsx, SettingsRoute.test.tsx |

## steps-status

```yaml
steps:
  B26:
    status: in-progress
    notes: "the own profile, faculties and the person card database merged (#128); the legal texts' Markdown reader (lib/markdown-lite.ts) built ahead of M66 (#161); the own profile's typed calls (getMyProfile, updateMyProfile) (#169) and data hooks (#175); the person card and faculty list typed reads (getPersonCard, listFaculties) (#177) and hooks (#178); M64 Settings built (the Settings screen and route, the per-device navigation app preference that M37 will read); open: the other screens of the card (M15, M35, M44, M66, M66b, M67 as far as not yet on main), their RPC calls and routes"
```
