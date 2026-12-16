# b35-chat-topic

The `conversation:<id>` Realtime topic (B35 part 1b).

## CHANGELOG

### Added

- B35 (part 1b, the chat topic): the `conversation:<id>` Realtime topic. Its two members join it (nobody else, and
  neither once a block separates them), and each new message sends `message.created` with the message's id alone,
  so the text is fetched under RLS and never travels on Realtime.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                                                                                         |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B35  | Project lane L5 (Opus): B35 part 1a brought up to batch 4 with a new draft migration version, review round 2 (Sonnet) and /security-review, the week-long chat window of S0-126 built; part 1b, the conversation: Realtime topic, tests first (pgTAP and the live integration suite). |
| Wed 16 Dec 2026 | B35  | Landing thread (Claude Opus): B35 part 1b rebuilt on main by cherry-picking its own commits (migration 20261216017000, the matrices merged, the generated tests rebuilt, its log rows moved into this note), pgTAP re-run on the local stack.                                         |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Recorded in full                                                              |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B35 | Decided by Claude (technical; B35 part 1b, the `conversation:` topic): (1) `message.created` is sent by an AFTER INSERT trigger on `messages` (03 §4.8 "(trigger)"), so every writer broadcasts, part 2a's `send_message` included. (2) Its `message_id` is a new kind, `row_id` (digits only, up to 16, no leading zero), since a bigint identity can pass B12's 2^31 − 1 counter; like `trip.updated`'s counters it must name a real row, a message of the topic's own conversation, so no packed number rides on it. (3) The branch calls `private.rls_conversation_topic`, B28's `trip:` form (02 :1954). (4) 12-realtime's later-prefix refusals move from `conversation:` to `live:`, as its header planned. | `20261216017000_b35_conversation_topic.sql`; `35-conversation-topic.test.sql` |
| Tue 15 Dec 2026 | B35 | Decided by Claude (B35 part 1b; the card and 08 disagree): the card's done-when "access ends after a cancellation" is read with 08 :650 ("the two participants while the conversation is not purged") and the Ccx cells: a cancelled booking's members keep joining until purge, and access to new content ends with the thread's writable window (cancel + 2 h, 03 §3.15), after which `send_message` (part 2a) refuses, so nothing more is sent on the topic. A block ends a new join at once (35-conversation-topic, the integration suite).                                                                                                                                                                    | `35-conversation-topic.test.sql`; `tools/realtime/user-topic.int.test.ts`     |

## steps-status

```yaml
steps:
  B35:
    status: in-progress
    notes: 'parts merged: the chat bubble, composer and quick replies (#142), the quick-reply sets and the message thread (#143), part 1a (the chat tables, their access, the booking triggers; #261) and part 1b (the conversation: topic); built: the conversation screen M42 with typed props (the header, the read-only banner, the trip-day quick replies, the announcer); part 2 (send, read, list) and the wiring of M42 next'
```
