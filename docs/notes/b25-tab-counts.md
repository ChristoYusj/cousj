# b25-tab-counts

The red count on Requests and the unread badge on Chats (B25, 05 §3.3, S0-62; demo walk gap 10).

## CHANGELOG

### Added

- B25: the Requests tab shows the number of requests and invites to answer, and the Chats tab the number of
  conversations with unread messages, in the red count badge ("9+" above 9, read with the tab: "Requests, 2 to
  answer"). They come from reads the two tabs already make, so there is no new server call.

## AI-USAGE

| Date            | Step | What was done                                                                                                    |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B25  | Cloud thread (Claude Sonnet): tests first (red output saved), then the tab-count store and `useTabCounts` reads. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Source                                                                                     |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B25 | Decided by Claude: the tab counts need no new RPC. Requests = the cards in the To answer box (a row whose other member the server hides is not counted, as it has no card); Chats = the threads with `unread_count` above 0 (05 §3.3: "conversations with unread messages", not messages). The Requests and Chats screens publish their counts to a small store in `lib/tab-count-store.ts`, and the shell reads both once the member is in and again on each return to the foreground. A failed read keeps the count shown. The Trips badge ("occurrences that need a decision") has no read yet and stays 0 until a count RPC is briefed; nothing is faked. | `apps/mobile/src/features/shell/useTabCounts.ts`, `apps/mobile/src/lib/tab-count-store.ts` |
