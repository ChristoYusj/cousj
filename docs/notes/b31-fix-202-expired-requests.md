# b31-fix-202-expired-requests

A pending request past its expiry that the minute tick has not closed yet is gone for the writes too (B31, issue
#202).

## CHANGELOG

### Fixed

- B31 (issue #202): a pending request past its expiry that the minute tick has not closed yet is gone for the
  writes too, as it already was for the reads. `create_ride_request` expires it inline instead of answering
  `duplicate_request`, the pending cap no longer counts it, `search_trips` no longer hides its trip, and
  `withdraw_ride_request` returns `status: 'expired'` instead of writing `withdrawn` and telling the driver.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                       |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B31  | Cloud thread (Claude Opus): rebuilt the #202 fix on main's B33 functions and helper, test first (14 of 23 red on main), with two Sonnet review rounds and a Sonnet security review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Recorded in full                                                           |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B31 | Decided by Claude (technical; issue #202, a pending request past its expiry that the minute tick has not closed yet): B33's `private.expire_request(request_id, p_now)` expires it, under the row's lock. `create_ride_request` runs it before its duplicate check and its pending cap counts only rows whose expiry is ahead; E9 ignores a stale row; `withdraw_ride_request` on a stale row commits the expiry and returns `status: 'expired'`, a returned outcome stored for the key (03 §1.4), as the accept after the expiry does (RC-7). `private.emit` never tells the caller about its own call (03 §3.20), so the passenger who calls create or withdraw learns the outcome from the answer, and the tick sends nothing later. | `20261216032000_b31_fix_expired_requests.sql`; `42-request-stale.test.sql` |
