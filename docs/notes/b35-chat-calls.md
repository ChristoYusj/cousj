# b35-chat-calls

The chat's typed calls and the conversation topic (B35 part 3a).

## CHANGELOG

### Added

- B35 (part 3a): the chat's typed calls and the conversation topic in `@cousj/api-client` and `@cousj/schemas`
  (`listConversations`, `listMessages`, `markConversationRead`, `sendMessage`, `subscribeConversation`).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                              |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B35  | Lane L5 (Claude Opus): B35 part 3a, the chat calls and the conversation topic, tests first, with Sonnet review rounds 1 and 2 and a /security-review pass. |
| Wed 16 Dec 2026 | B35  | Main thread (Claude Opus): B35 part 3a rebuilt on part 2c by cherry-picking the lane's commits (the schemas index kept both sides).                        |
