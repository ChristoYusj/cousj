# b13c-eas-environments

B13c: every EAS build profile names its environment, and the app drops the GlitchTip value. Notes as built: design 01
§10.3 and 05 §18 still mention a crash-report DSN (B17's paperwork branch owns those lines), and the console keeps its
own `VITE_GLITCHTIP_DSN` reader (outside this step). B13c stays `planned`: the phone check is still to do.

## CHANGELOG

### Fixed

- B13c: each `eas.json` profile now names its EAS environment (`development`, `preview` for e2e and staging,
  `production`), so a staging build reads its variables and the Firebase file. A test keeps it so.

### Removed

- B17: `EXPO_PUBLIC_GLITCHTIP_DSN` and its reader in the mobile app (no error-tracking server).

### Added

- B13c: runbook `docs/runbooks/push-credentials.md` (where the Firebase file, the FCM key and the two Expo tokens go).

## AI-USAGE

| Date            | Step | What was done                                                                                 |
| --------------- | ---- | --------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B13c | Cloud thread (Claude Sonnet): EAS profiles name their environment, push runbook, DSN removed. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                     | Recorded in full |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B13c | Decided by Claude: development reads the EAS environment `development`, e2e and staging read `preview`, production reads `production` (docs.expo.dev/eas/json, read 17 Dec). | Source           |
