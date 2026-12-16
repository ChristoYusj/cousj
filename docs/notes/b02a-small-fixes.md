# b02a-small-fixes

Moved from the logs by `pnpm docs:adopt`.

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Recorded in full | Recorded in full |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------------- |
| Tue 15 Dec 2026 | B17 | Decided by the student (15 Dec 2026), carried out by Claude: no Sentry and no GlitchTip. B17 is encrypted backups and a GitHub watchdog only; design 05 (the dependency row, the crash-report rows, the plugin list and the `EXPO_PUBLIC_GLITCHTIP_DSN` variable) and the B17 and B18 cards no longer name an error-tracking server. Left for later: the optional `glitchtipDsn` fields of `apps/mobile/src/lib/env.ts` and `apps/console/src/config.ts`, their `.env.example` lines and tests, the B04 card, designs 01, 06, 08 and 09 and the `@sentry/cli` licence exception still name it. |                  |

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                                                                                              |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tue 15 Dec 2026 | B17  | Cloud lane L8: no Sentry or GlitchTip in design 05 and the B17 and B18 cards; B06 note and B33 status row; the Expo project link in `app.config.ts` (test first); the private vulnerability reporting line in `SECURITY.md`; Windows home paths removed from the design scripts and a doc. |

## CHANGELOG

### Added

- B02a: the app is linked to the Expo project `@cousj/cousj` (`owner` and `extra.eas.projectId` in `app.config.ts`).

## steps-status

```yaml
steps:
  B06:
    status: in-progress
    notes: 'built on the branch step/b06-ios-lane (9 commits, the last of Wed 11 Nov
      2026; issue #74), now on GitHub; the Codemagic account is set up (15 Dec
      2026); to do: a rebase on main, a fresh review, then the iOS simulator
      video'
  B33:
    status: in-progress
    notes: "parts merged: the Requests cards M13 and screen, the ConfirmSheet and
      M29 answering a request or an invite (#213), the bookings database with
      accept and decline (#205), the To answer card's hint and spoken day
      (#237), own seats block publishing and requests (part 3a, #244); open: the
      route cut (part 2d), hardening (part 4) and the rest of issue #212"
```
