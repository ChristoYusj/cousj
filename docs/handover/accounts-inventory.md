# Accounts inventory

> Sources: 09 §9.2 (Handover), §9.5; 08 §17.1 (the secrets inventory and their owner at handover), §17.2 (the project accounts); APP-CONCEPT §2. Written at: B113 (complete); each account is added when it is created.

Every project account, its owner, its purpose and its transfer path. **No secrets here:** no password, key, token, recovery code or e-mail address (08 §17.2). Secret values live where 08 §17.1 says, and their rotation is RB-03.

The accounts named in 08 §17.2. Each one uses the student's USJ address with a personal recovery e-mail and 2FA, except the two noted.

| Account                        | Purpose (from the design)                                          | Sign-in (08 §17.2)                                                                       | Owner now   | Transfer path             |
| ------------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ----------- | ------------------------- |
| GitHub                         | The private repository `cousj` (09 §2.1) and its CI                | USJ address, 2FA                                                                         | the student | TODO(docs): transfer path |
| Supabase                       | TODO(docs): purpose                                                | USJ address, 2FA                                                                         | the student | TODO(docs): transfer path |
| Expo                           | The Expo push access token and EAS (08 §17.1)                      | USJ address, 2FA                                                                         | the student | TODO(docs): transfer path |
| Codemagic                      | The iOS simulator lane (09 §5.5; B06)                              | USJ address, 2FA                                                                         | the student | TODO(docs): transfer path |
| Oracle Cloud                   | The first staging host (hosting order of 28 Sep 2026)              | USJ address, 2FA                                                                         | the student | TODO(docs): transfer path |
| The Entra test directory       | The fictitious Microsoft sign-in users of AT-1, branch B (01 §8.3) | USJ address, 2FA                                                                         | the student | TODO(docs): transfer path |
| Keycloak admin                 | The staging identity provider with fictitious users                | USJ address, 2FA                                                                         | the student | TODO(docs): transfer path |
| Azure for Students (exception) | The Entra test directory, outside USJ's tenant (01 §8.3)           | The personal Microsoft account of 01 §8.3, verified as a student through the USJ address | the student | TODO(docs): transfer path |
| DuckDNS (exception)            | The free staging hostname (01 §7.1)                                | No password of its own: signed in through the project GitHub account (01 §5.4.1)         | the student | TODO(docs): transfer path |
| Tailscale, if used (exception) | TODO(docs): purpose                                                | No password of its own: signed in through the project GitHub account (01 §5.4.1)         | the student | TODO(docs): transfer path |
