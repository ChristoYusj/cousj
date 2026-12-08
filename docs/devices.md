# Devices

The devices CoUSJ is built and tested on (design 09 §4.9, §9.5 `docs/devices.md`; B04d).

## The phone

|           |                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------- |
| Model     | Infinix X6887 (XOS)                                                                             |
| Android   | 16 (API 36), the target SDK                                                                     |
| Owner     | the student: it is their own phone, plugged in for sessions only; its own data is never touched |
| Until     | no return date (the student's answer, recorded Fri 27 Nov 2026: decisions log)                  |
| Installed | `CoUSJ Dev` (`app.cousj.dev`), kept between sessions                                            |

What this phone needs on each new install:

- USB debugging on, and the PC allowed ("Always allow from this computer").
- XOS blocks Wi-Fi for an app installed over USB until it is allowed: the phone asks "…is banned from using WLAN, do you want to lift this restriction?" on the first launch. The app loads its code over USB (`adb reverse tcp:8081 tcp:8081`), and needs Wi-Fi from B08 on (the sign-in server on the PC).
- The lock screen (a pattern) is the student's to unlock.

## Emulators

| Name          | Image                                                     | Use                                                                             |
| ------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `cousj-api34` | Android 14 (API 34), Google APIs, x86_64, Pixel 6 profile | the main automation target (09 §4.9): T-min and Maestro                         |
| `cousj-api36` | Android 16 (API 36), Google APIs, x86_64, Pixel 6 profile | the target SDK, nightly on alternate nights; the `launch` result is in ADR 0007 |

## The toolchain on the PC

| Tool        | Version                                                                                                                                     | Where                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| JDK         | Microsoft OpenJDK 17.0.20                                                                                                                   | `C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot` (`JAVA_HOME`)                 |
| Android SDK | platform 36, build-tools 36.0.0, NDK 27.1.12297006 (React Native 0.86's versions), CMake 3.22.1 (the Android Gradle plugin's default)       | `%LOCALAPPDATA%\Android\Sdk` (native-guard uses it when `ANDROID_HOME` is not set) |
| Maestro     | 2.11.0 (chosen on 28 Oct, when 2.12.0 was under the 7-day rule), SHA-256 `5384593cb4e7a106489e75a821d157dd43f4e438df6bc308b72e82c685e1283a` | `%LOCALAPPDATA%\cousj-tools\maestro-2.11.0` (`pnpm e2e:android` finds it there)    |

## Running the app

- `pnpm mobile:dev` starts the dev server; `pnpm android:device` builds and installs the development build
  on the connected device. A development build loads its code from the dev server: with `adb reverse tcp:8081
tcp:8081`, open `cousj-dev://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`.
- The first Gradle build takes about an hour on this PC (native code for two processor types); later builds
  take minutes. The PC runs one heavy job at a time: a Gradle build, the emulator and the dev server together
  ran it out of memory (B04d).
- `pnpm e2e:android -- --suite launch` runs the `launch` flow on the running emulator or phone.
- A shell that does not set `ANDROID_HOME` stops Gradle at "SDK location not found": set it to
  `%LOCALAPPDATA%\Android\Sdk` first. `apps/mobile/android` is generated and kept between builds, so after a
  staging build it still holds the staging app (`app.cousj.staging`): delete the folder before
  `pnpm android:device`, which then generates the development one (Tue 10 Nov 2026).
- `pnpm android:device` opens the app at the PC's Wi-Fi address, which the development build refuses
  ("CLEARTEXT communication … not permitted": only sslip.io, localhost, 127.0.0.1 and 10.0.2.2 may use HTTP,
  01 §5.2.4). On the phone, open the `localhost` link above after `adb reverse`.
- On the phone, Maestro 2.11.0 does not finish the `launch` flow: XOS stops Maestro's helper app
  mid-run ("Device server died during 'deviceInfo' … DEADLINE_EXCEEDED", twice on Tue 10 Nov 2026), once
  while it waited for the first screen and once at the tap on "Continue". Claude does not change the phone's
  settings, so Maestro runs on the emulators, and the phone's clip is recorded with the same steps sent
  over `adb` (clear the app's data, launch, the `localhost` link, "Continue", back, the About stub).
- _Sat 28 Nov 2026 (B25):_ the app now opens on the Home tab, so the `launch` flow waits for "Continue" or
  the "Trips" tab (the dev launcher's own tab bar shows "Home" too), then for the Home screen by its test
  ID `home`, then opens `cousj-dev://settings/about` for the About stub; the steps sent over `adb` add that link
  (`adb shell am start -a android.intent.action.VIEW -d cousj-dev://settings/about`) after "back". Not yet
  run on a device. _Tue 8 Dec 2026:_ it cannot pass yet: since the boot gate (#163), a cleared, signed-out
  start goes to `/welcome`, which no route draws until B08's sign-in screens; Home and About need an active
  member (issue #184, whose fix waits for the student).
