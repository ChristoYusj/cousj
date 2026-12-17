# correction-staging-host

A dated correction of the staging host record (#474, merged), and AT-1's status after the student's 15 Dec 2026 answers. The merged row is not edited: this note adds a correction.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                               |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16  | Cloud thread (Claude Haiku, brief RA): the dated correction of the staging host row, AT-1 kept dropped, and the staging runbook rewritten for the Google VM; critique by a Sonnet subagent. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                              | Recorded in full                        |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Thu 17 Dec 2026 | B16  | Correction 17 Dec 2026: the #474 row on the staging host was not a student decision (it came from the PC manager's wording); ADR 0017's Google Cloud trial VM stands; the student confirms the host on Fri 18 Dec.                                    | ADR 0017; docs/runbooks/staging-host.md |
| Thu 17 Dec 2026 | AT-1 | AT-1 stays dropped (student, 15 Dec 2026): Keycloak stands in for USJ's Microsoft sign-in on local and staging, and the deck says so; the Azure for Students subscription is in USJ's tenant, so it holds backup storage only, never an Entra object. | CLAUDE.md (hard limits); ADR 0017       |

## steps-status

```yaml
steps:
  AT-1:
    notes: "fired Wed 7 Oct 2026 (ADD-AUTH): Branch B, our own Entra test directory; dropped by the student on 15 Dec 2026: Keycloak stands in for USJ's Microsoft sign-in on local and staging, and the Azure for Students subscription holds backup storage only (no Entra object); see the 17 Dec 2026 correction"
```
