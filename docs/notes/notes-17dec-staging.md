# notes-17dec-staging

The student's decisions of Thu 17 Dec 2026 (B99 to B102 after the freeze; the staging host), and B26's status checked on main.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                    |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B26  | Cloud thread (Claude Haiku, brief NZ2): the notes for the student's 17 Dec decisions and B26's status checked by content on main; critique by a Sonnet subagent. |

## decisions-log

| Date            | Id          | Decision                                                                                                                                                                                                                                                                                                                                             | Source                                                                                                   |
| --------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B99 to B102 | Student decision 17 Dec 2026: B99 (self-pentest), B100 (production readiness), B101 (load test) and B102 (accessibility pass) move to after the Thu 31 Dec 2026 feature freeze, still before the Thu 14 Jan 2027 submission. This amends the Q81 row of Mon 14 Dec 2026 for those four steps only; nothing else changes and nothing is dropped.      | Student decision 17 Dec 2026; amends the Q81 row (Mon 14 Dec 2026)                                       |
| Thu 17 Dec 2026 | B16         | Student decision 17 Dec 2026: the staging host is Oracle Cloud Free Tier A1 (ARM64, Always Free) first; if there is no A1 capacity, the student's Azure for Students VM. This replaces the Google Cloud trial host of 14 to 15 Dec 2026. The student sets the host up and holds its keys; the amendment of ADR 0017 follows in its own pull request. | Student decision 17 Dec 2026                                                                             |
| Thu 17 Dec 2026 | B26         | Decided by Claude (process): B26 stays in-progress. Every screen of its scope (M15, M35, M44, M64, M66, M66b, M67) is on main with tests, but its Done when still lists the TalkBack notes, which no run or note yet records. It becomes done when those notes land.                                                                                 | `docs/design/BUILD-STEPS.md` B26; screens under `apps/mobile/src/features/{profile,settings,legal,help}` |

## steps-status

```yaml
steps:
  B26:
    status: in-progress
  B99:
    status: planned
    notes: 'after the freeze (student decision 17 Dec 2026)'
  B100:
    status: planned
    notes: 'after the freeze (student decision 17 Dec 2026)'
  B101:
    status: planned
    notes: 'after the freeze (student decision 17 Dec 2026)'
  B102:
    status: planned
    notes: 'after the freeze (student decision 17 Dec 2026)'
```
