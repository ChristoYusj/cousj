# ADR 0007: Maestro, and the API 36 result (B04d)

- **Status:** accepted, Tue 3 Nov 2026 (Claude, the recommended options; the student downloaded Maestro)
- **Step:** B04d
- **Design:** 05 §19.2; 09 §4.9 (the device table), §5.10; BUILD-STEPS B04 ("the API 36 result is recorded (ADR)")

## Context

05 §19.2 names Maestro for the app's end-to-end flows, and B04d's card asks for the `launch` flow on the
API 34 emulator, the main automation target, with the API 36 result recorded in an ADR. API 36 (Android 16) is
the target SDK; 09 §4.9 runs it nightly on alternate nights.

## Decision

**Maestro CLI 2.11.0**, installed outside the repository in `%LOCALAPPDATA%\cousj-tools\maestro-2.11.0` and run
by `pnpm e2e:android -- --suite <name>` (`tools/e2e-android.ts`; `MAESTRO_BIN` overrides the path).

| Tool                                 | Version                                                                                                                                    | Used for                              | Licence    | Cost                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- | ---------- | -------------------------------- |
| Maestro CLI (mobile-dev-inc/Maestro) | 2.11.0, `maestro.zip` SHA-256 `5384593cb4e7a106489e75a821d157dd43f4e438df6bc308b72e82c685e1283a` (the release's published digest, checked) | the app's end-to-end flows (05 §19.2) | Apache-2.0 | $0 (Maestro Cloud is never used) |

- 2.12.0 (26 Oct 2026) was 2 days old, under the 7-day release-age rule, when Maestro was chosen on Wed 28 Oct
  2026; 2.11.0 (29 Sep 2026) was the newest release past it. 2.12.0 is reviewed at the next monthly
  dependency review.
- Runs set `MAESTRO_CLI_NO_ANALYTICS=1`: the CLI otherwise reports usage to its maker ("Failed to record
  heartbeat" in its log on this PC).

**The `launch` flow (`e2e/maestro/launch.yaml`)** clears the development build, waits for Expo's launcher,
opens the dev server's link, dismisses Expo's first-run developer-menu notice, and checks the About stub's
title, its Environment row and `development`.

| Emulator      | Image                                             | Result (Tue 3 Nov 2026) |
| ------------- | ------------------------------------------------- | ----------------------- |
| `cousj-api34` | Android 14 (API 34), Google APIs, x86_64, Pixel 6 | **Passed** in 32 s      |
| `cousj-api36` | Android 16 (API 36), Google APIs, x86_64, Pixel 6 | **Passed** in 51 s      |

The borrowed phone is also Android 16 (`docs/devices.md`), so API 36 is covered on real hardware too, from the
phone check of each UI step.

## Consequences

- The first runs failed for real reasons, now fixed: the About title was drawn under the status bar (the stub
  now starts at the top safe-area inset, B04d), and the flow opened the link before Expo's launcher was up.
- The cold first bundle takes over a minute on this PC, so the flow waits up to two minutes for the app.
- A development build needs the dev server and `adb reverse tcp:8081 tcp:8081`; CI's Maestro lane (B04's later
  nightly, 09 §5.10) builds the `e2e` profile, which carries its bundle and needs neither.
