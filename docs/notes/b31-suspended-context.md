# b31-suspended-context

Issue #203: a suspended member is out of every ride context as a subject too (B31).

## CHANGELOG

### Fixed

- B31 (issue #203): a member whose suspension is running is out of every ride context as a subject too, so the
  other party of a pending request or a conversation no longer reads their name through `profiles` or the person
  card.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                   |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B31  | Cloud thread (Claude Opus): rebuilt issue #203 on main, `private.in_ride_context` from B35's text plus the suspended-subject guard, with a conversation case in the pgTAP test; Sonnet reviews. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Source                |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Wed 16 Dec 2026 | B31 | Decided by Claude (technical; issue #203, DL-19 (j) and 02 §5.3): the subject guard of `private.in_ride_context` now drops a member whose suspension is running (`suspended` with `suspended_until` ahead) beside a banned or deleting one, as `private.person` already reads it, so `profiles_select` and `get_person_card` stop giving the other party of a pending request or a conversation a suspended member's name and mark, both ways. A suspension that has ended reads active, as `private.is_active_member` reads it. This settles the choice of B31 part 1c round 1 (1) to wait for RQ-6 (B40): failing closed now costs nothing, and RQ-6 still closes the pending requests when B40 lands. | 03 DL-19 (j); 02 §5.3 |
