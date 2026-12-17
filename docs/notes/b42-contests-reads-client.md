# b42-contests-reads-client

B42 part 3a: the console's typed contest reads and the client provider (06 §9.4, §10). The C04 pages are part 3b.

## CHANGELOG

### Added

- B42 (part 3a, 06 §9.4): the console's two typed contest reads, `adminListDisputes` and `adminGetDispute`, with their
  parsers, and `ConsoleClientProvider` and `useConsoleClient`, so a console page calls the server only through the one
  client. A malformed answer is the `unknown` error; the contest's evidence keeps only its three buckets.

## AI-USAGE

| Date            | Step | What was done                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B42  | Cloud thread (Claude Sonnet): the contest reads' parsers and typed calls, and the client provider (3a). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Source           |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Thu 17 Dec 2026 | B42 | Decided by Claude (technical, easy to undo; B42 part 3a). The contest answers keep the server's own snake_case keys (no second camelCase copy), and subject, status, decision and the timeline's kinds are text, so an enum value a later step adds (`late_arrival`, X6's `payment`) draws a generic label instead of failing the page. The table's cursor is the server's `{opened_at, id}` as one opaque string, decoded again before the call; one that is not a cursor is `invalid_input` and nothing is sent. The queue's status is always sent, `null` for every status, since an absent key means the open queue. The console gets its client from `ConsoleClientProvider` in `main.tsx`. | 06 §9.4 as built |
