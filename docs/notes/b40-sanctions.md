# b40-sanctions

B40 part 3, first half (FC1a): `admin_preview_sanction` and `admin_apply_sanction` (06 §9.3; 03 §3.17), database only.
A warning works end to end; a suspension takes the same path but is refused until its effects land (FC1b: the trips,
seats, requests, pins, series and live sharing it ends, the lift and the expiry job). Ban comes after that.

## CHANGELOG

### Added

- B40 (part 3, first half): a moderator can preview a warning, a suspension or a ban's consequences and apply a
  warning. It writes one action row and one audit row, closes the reports it names as actioned (all in review or
  escalated, about the member, none involving the actor) and tells the member and the reporters. Suspensions and bans
  answer `not_available` for now.

## AI-USAGE

| Date            | Step | What was done                                                                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the preview and the warning; critique by an Opus subagent, Round 2 and /security-review. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Source                                                     |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Thu 17 Dec 2026 | B40 | Decided by Claude (technical; B40 part 3, first half). The sanctions are built in two pull requests for the 600-line rule: this one holds the preview, the apply (warn, plus the audit, report and notice path a suspension shares) and `private.suspend_effects`, a guard that refuses until FC1b replaces it with the real effects; a suspension is therefore `not_available` and writes nothing. A ban stays refused the same way until its own part (the identity row needs the Vault key, the sign-out an Edge Function).                                                                                                                                                                                                                                                          | migration `20261219230000_b40_sanctions.sql`, 55-sanctions |
| Thu 17 Dec 2026 | B40 | Decided by Claude (technical; B40 part 3, first half). Targets and reports: the target is never the actor, is active or suspended (a banned or deleting account is `invalid_state`), and a staff target needs an admin (06 §5.3). Every listed report must be about the member, in review or escalated (an escalated one only by an admin) and not involve the actor (`involved_party`); one refusal refuses the whole call. The ladder's hint reads the unlifted warn, suspend and ban rows of the last 12 months and is kept in the audit row as `suggested`. The preview returns the 06 counts plus `suggested`; `held_amount_returned_minor` is 0 until X6. The member and each reporter (`report.closed`) are told as the system's own, so a block on the moderator hides nothing. | migration `20261219230000_b40_sanctions.sql`, 55-sanctions |
| Thu 17 Dec 2026 | B40 | Decided by Claude (technical; B40 part 3, first half). The involved-party rule (06 §5.3) applies to the reports an action names, as 06 words it. A moderator who filed a report about a member can still warn them without naming it; this is open for FC1b, which must decide before suspensions work (option: refuse when the actor has an open report about the target).                                                                                                                                                                                                                                                                                                                                                                                                             | migration `20261219230000_b40_sanctions.sql`, 55-sanctions |
