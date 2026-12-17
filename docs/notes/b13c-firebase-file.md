# b13c-firebase-file

The development and staging builds take the Firebase file for Android push from EAS (B13c prep; 01 §10.3).

## CHANGELOG

### Added

- B13c (prep): the development and staging builds take the Firebase file for Android push from the EAS file variable `GOOGLE_SERVICES_JSON`; the file stays out of the repository.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                          |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B13c | Cloud thread (Claude Opus): carried the Firebase-file part (written by Opus, critiqued by Sonnet) onto main by cherry-pick, fixed one import conflict, wrote its note. |

## steps-status

```yaml
steps:
  B13c:
    notes: "app.config.ts takes the Firebase file from GOOGLE_SERVICES_JSON (development and staging only); left: the student's EAS push credentials and the file variable, Done-when (3) the clip and the lock-screen screenshot, and (4) p95 on the phone"
```
