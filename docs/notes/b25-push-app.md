# b25-push-app

B25 part 2: the app's push registration logic, behind a port (`apps/mobile/src/lib/push.ts`).

## CHANGELOG

### Added

- B25 (push registration, part 2, the app's logic): `apps/mobile/src/lib/push.ts` creates Android's five core
  channels before any prompt (trip updates, requests, reminders and messages high; account default), registers
  at each boot only when notifications are already on (never a prompt of its own), asks just in time (channels,
  the phone's prompt unless denied for good, then the registration), fetches Expo's token afresh when the phone's
  token changes, and unregisters at sign-out, best effort under 3 s, after letting a registration on its way
  land (holding only the newest token); nothing registers while a sign-out runs, a second sign-out joins the
  first, and a registration still on its way when sign-out starts is aborted and its token unregistered inside the
  same 3 s. The native module is a port, so the adapter over expo-notifications and the wiring come with part 3.
  The token is held in memory only.

## AI-USAGE

| Date            | Step | What was done                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B25  | Cloud thread (Claude Sonnet): carried B25 part 2 (push registration logic) onto a fresh branch from main. |

## decisions-log

| Date           | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Refs                  |
| -------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Wed 9 Dec 2026 | B25 | Decided by Claude (technical; B25, push registration part 2, the app's logic). (1) The native module sits behind a PushPort, so the logic is tested without a phone; the adapter comes with part 3. (2) Five core channels of 05 §10.2: `wallet` waits for X6's flag and `live_location` for B38a. The server's notify-dispatch sends no channelId yet, so the channels only meet Android 13's prompt rule until a server follow-up maps each type to its channel. (3) On a token change the Expo token is fetched afresh: expo-notifications' listener hands over the device's FCM or APNs token, which the server's format check refuses (round 2 of part 1). Decided for you (easy to undo, not in the demo): the channel names "Trip updates", "Ride requests and invites", "Trip reminders", "Messages", "Account notices". | 05 §10.2; lib/push.ts |
