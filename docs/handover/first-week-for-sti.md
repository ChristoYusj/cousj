# First week for STI

> Sources: 09 §9.2 (Handover; TD chapter 16 holds the "first week for STI" list; DG chapter 15's maintenance calendar is repeated here); `BUILD-STEPS.md` B113. Written at: B113.

Where STI starts:

- the docs index « Guide de lecture »: [docs/README.md](../README.md);
- the workflow for human developers: [CONTRIBUTING.md](../../CONTRIBUTING.md);
- the maintenance calendar (below; DG chapter 15);
- the STI registration checklist (01 §8.4.1), handed over at B113.

TODO(docs): the "first week for STI" list of TD chapter 16.

## Maintenance calendar (from DG chapter 15)

| When                             | What                                                                                                 | Runbook                                                                       |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Daily                            | Read the watchdog and GlitchTip alerts; check `backup_ok`                                            | 01 §14.4–§14.6                                                                |
| Weekly                           | `restic check`; the Trivy results; disk use                                                          | restore, RB-PATCH, RB-DISK                                                    |
| Monthly                          | Restore drill [I]; OSRM refresh; OS patching; audit-log review (AG 09)                               | restore, RB-OSRM-REFRESH, RB-PATCH                                            |
| Quarterly                        | Tiles refresh; review of dependency and stack upgrades                                               | RB-TILES-REFRESH, RB-UPGRADE-STACK                                            |
| Yearly, before the academic year | The holiday calendar and the campus list; the Expo SDK and the store minimums                        | RB-CALENDAR, RB-UPGRADE-APP                                                   |
| At expiry                        | The Entra client secret (6–12 months); certificates ACME does not renew                              | RB-CERT, RB-03                                                                |
| On an event                      | An incident, a lost authenticator, a deletion request, a failed job, load growth, a client ID change | RB-IR, RB-MFA-RESET, deletion requests, RB-JOBS, RB-SCALE-OUT, RB-AUTH-RELINK |

The runbooks live in `docs/runbooks/`, one file each; they are written at B100 (`BUILD-STEPS.md` B100).
