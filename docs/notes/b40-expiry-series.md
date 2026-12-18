# b40-expiry-series

B40 part 3 follow-up (FC1d) to the moderation-expiry job of #509: the series a suspension paused resume when it expires, and the job skips a member whose locks an apply holds. Database only.

## CHANGELOG

### Fixed

- B40: when a suspension ends by itself, the member's repeating trips start again at once (an early lift already did), instead of on the next day.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the expiry job's series resume and lock skipping; Opus critique, Round 2 and /security-review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Source                                                                 |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical; B40 part 3 follow-up; Opus critique, 03 §6 "resumes their series"). The expiry job resumes the series a suspension paused, as the early lift does, and supersedes the line that expiry needs no series code (`materialise_series` would only have resumed them the Beirut day after the end): a paused series whose `paused_until` is on or before that day resumes with the account, one paused beyond it is the member's own pause and stays. The series rows are locked between the profile row and the user lock, the apply's order (03 §1.8). `series_bookings` are not Core and need no code.                             | migration `20261220140000_b40_expiry_series.sql`, 57-moderation-expiry |
| Fri 18 Dec 2026 | B40 | Decided by Claude (security; B40 part 3 follow-up; Opus Round 2, 03 §1.8 "jobs skip locked work rows"). The job takes each member's profile row with `for update skip locked` and the user lock with `pg_try_advisory_xact_lock`, and leaves a member whose row or lock is held for the next run, five minutes later. It keeps earlier members' locks until it commits, and the apply takes passengers' user locks in trip order, so a wait there closed a deadlock cycle (40P01), shown with two live sessions in the review; a single-session pgTAP file cannot show it. Known and left: no test forces one account's block to fail while the others go on. | migration `20261220140000_b40_expiry_series.sql`, 57-moderation-expiry |
