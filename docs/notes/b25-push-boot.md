# b25-push-boot

B25 part 3b: the push adapter over expo-notifications and the boot and sign-out wiring.

## CHANGELOG

### Added

- B25 (push registration, part 3, the app side): `lib/push-native.ts` is the PushPort over expo-notifications
  (no token on a simulator; iOS is never asked for the badge; the Expo project id comes from `extra.eas.projectId`)
  and the app's one registrar; the signed-in shell registers at each boot (`usePushRegistration`), and both
  interim sign-outs unregister the token first (05 §6.1 step 1). Suites that render the shell take a do-nothing
  registrar (`src/test/push-stub.ts`).

## AI-USAGE

| Date            | Step | What was done                                                                                                      |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------ |
| Wed 16 Dec 2026 | B25  | Cloud thread (Claude Sonnet): carried B25 part 3b (push adapter, boot registration, sign-out) onto a fresh branch. |
