# b23-seed-rides

B23 IE1: the demo seed's rides layer (seats, requests, chats, the demo profile and DS-06's Wednesday CSH trip).

## CHANGELOG

### Added

- B23: the demo seed now holds the rides its scenes need: 13 seats (7 upcoming, 6 completed, each with its request, pickup stop and chat of 3 to 5 messages), 6 pending requests made through `create_ride_request`, and the demo profile with its short windows; the CSH trip of DS-06 now leaves Kaslik exit on a Wednesday.

## AI-USAGE

| Date            | Step | What was done                                                                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B23  | Cloud thread (Claude Sonnet): IE1, the rides layer of the demo seed (`seed-rides.ts`, `demo-rides.json`), tests first, critique by Opus. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Source                               |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Thu 17 Dec 2026 | B23 | Decided by Claude (IE1): the seed writes its seats directly, as the accept path leaves them (request accepted, booking, pickup stop, trip counters; the booking trigger opens the chat), because `accept_ride_request` needs a stored quote from an Edge Function; pending requests go through `create_ride_request` as their passenger, so the database's own checks apply to them.                                                                             | seed-rides.test.ts, seed.int.test.ts |
| Thu 17 Dec 2026 | B23 | Decided by Claude (IE1): `app_settings.profile = 'demo'` alone changes no timing (`private.setting` has no demo override), so the seed also writes 03 §1.6's demo column (lead 2 min, expiry 1 min, auto-close 5 min, Absent 1 min, contest 3 min, releases 1 and 3 min). The seed still has no `no_show` or late-cancelled bookings (02 §14.4 B4, DS-10) and 7 upcoming seats and 6 pending requests, not 18 and 12: those come with B38 and a later seed part. | seed.int.test.ts                     |

## steps-status

```yaml
steps:
  B23:
    status: in-progress
    notes: 'part a1: the demo members; a2: the trips with their stops and the Verified marks; a3: demo:reset --target local; part b1: the holidays table, private.is_holiday and the 2026-27 days to Thu 11 Mar 2027; part IE1: the seats, requests, chats and demo profile (7 upcoming and 6 completed seats, 6 pending requests); part b: faculties, legal texts v1, places and pinned routes (after B15) to come; staging with B16'
```
