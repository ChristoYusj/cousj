# b35-conversation-route

The conversation screen wired to the chat calls (B35 part 3c, M42).

## CHANGELOG

### Added

- B35 (part 3c): the conversation screen (M42) opens at `/chat/<id>`: it reads the thread, shows new messages as they
  come, sends text and the trip-day quick replies with Retry for a failed send, marks the thread read, says
  "Reconnecting…" when the live line drops, and says why the server refused a message.

## AI-USAGE

| Date            | Step | What was done                                                                                                           |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B35  | Cloud thread (Claude Opus): B35 part 3c, M42's route and its data hook, tests first, with a Sonnet review and critique. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Recorded in full |
| --------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Wed 16 Dec 2026 | B35 | Decided by Claude (technical; B35 part 3c, M42's route): (1) ⋯ opens the person card (M35), which holds section 11's Report and Block, until B39's routes bring the menu sheet; a long press on a message reports it from then too. (2) A send without network fails and keeps Retry under its client_msg_id; 05 §9's queue of sends while offline waits for the offline layer. (3) The read mark (`other_read_at`) is not drawn yet: `ChatBubble` has no "read" state, a design-pass item. (4) A refusal (`invalid_input` `community_rules`, `rate_limited`, `invalid_state`) shows as an error strip above the composer, worded by errorText, which gains the case `errors.invalid_input.community_rules` (03 §4.8 "never blocks silently"). (5) A thread whose other member is hidden opens M68, like the person card. (6) Older pages (`before`) are not loaded yet: the screen shows the newest 30 and everything after. | 05 M42 as built  |
