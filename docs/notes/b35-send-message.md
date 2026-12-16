# b35-send-message

`send_message`, the chat's one write (B35 part 2a).

## CHANGELOG

### Added

- B35 (part 2a, sending a message): `send_message` writes a line or a quick reply of the sender's side in one of
  their threads, once per `client_msg_id`, within 30 a minute per thread and 300 a day, until the thread turns
  read-only; the other member is told with a generic notification. A suspended member still reads their threads
  but cannot write; a banned member reads none.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                          |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B35  | Main thread (Claude Opus): B35 part 2a, `send_message`, rebuilt on part 1b by cherry-picking lane L5's commits (tests first, Sonnet review rounds 1 and 2), migration 20261216018000, pgTAP re-run on the local stack. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Recorded in full                                                             |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B35 | Decided by Claude (B35 part 2a; the main thread, Tue 15 Dec 2026: a cell that follows the design is ours): back to the design, D-Q1 dropped. A suspended member stays a member of their threads and reads them, as 03 §3.15 ("read-only for them only") and §4.8 ("a suspended member reads only") say; `send_message`'s `assert_active_member` keeps them from writing (`account_inactive`, reason `suspended`). Review round 1 (M): a banned or deleting member is no member (02 DM-8 "nothing social", 08 §6.7), so neither reads a thread nor joins its topic. This supersedes the 9 Dec row's "a suspended member is no conversation member".                                                                                                                                                                                                           | `20261216018000_b35_send_message.sql`; `34-conversations`, `36-send-message` |
| Tue 15 Dec 2026 | B35 | Decided by Claude (technical; B35 part 2a, `send_message`): (1) a thread that a block hides answers `not_found` (the 9 Dec row, conflict 2), and a thread closed by moderation, or by a block that was later lifted (nothing is restored, 03 §4.9), answers `invalid_state` with `detail.reason = read_only` alone, never `blocked` or `moderation` (08 AZ-9); design note as built in 03 §4.8 and 02 §6.5.2. (2) The day cap is 08 §9.3's 300 a Beirut day per sender, in the code (no setting holds it); the minute cap is `chat.max_per_minute` per conversation per sender. (3) A repeat `client_msg_id` returns the first message before the read-only check, so an offline retry never fails. (4) Left to their steps: the community-rules filter (08 §9.4) is part 2c, and the driver's `at_pickup` also runs `signal_at_pickup` from B38 (trip day). | `20261216018000_b35_send_message.sql`; `36-send-message.test.sql`            |
