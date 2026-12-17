# b40-moderation-tables

B40 part 1a: the moderation tables.

## CHANGELOG

### Added

- B40: the moderation tables, `moderation_actions` (append-only; the member reads the actions against them without the
  reason or the moderator) and the system-only `private.banned_subjects`.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                        |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40  | Cloud thread (Claude Sonnet): tests first, then the moderation tables; critique by an Opus subagent, Round 2 and /security-review (design 08 §23.1). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source                                                                     |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B40 | Decided by Claude: the CHECKs of 02 §6.7.3 are tightened where its text implies them: a suspension has its days and its end (`ends_at > starts_at`), `content_kind` and `content_ref` come together and only with `remove_content`, `trip_id` only with `security_cancel`, and a reason has a visible character. A rls-matrix cell beyond 02 §12.2: MA2 (U-BAN's ban) is read by U-BAN alone, by the same policy as MA1 (the target reads the actions against them). | migration `20261217160000_b40_moderation_tables.sql`, 51-moderation-tables |
