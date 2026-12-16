# b26-support-contact

B26: the support contact in the parsed public config, for M67's Contact support.

## CHANGELOG

### Added

- B26 (the support contact, for M67's Contact support): `parsePublicConfig` reads the public setting
  `support.contact_email` as `supportEmail`: one plain address or null (missing, empty, or any value that
  could add a recipient or a header to the `mailto:` link), never a reason to refuse the rest of the config.

## AI-USAGE

| Date            | Step | What was done                                                                                                                        |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Wed 16 Dec 2026 | B26  | Cloud thread (Claude Opus): carried the B26 lane's support contact read (written 9 to 15 Dec, Opus) onto main, the base of M67 Help. |

## decisions-log

| Date           | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Recorded in full                                                           |
| -------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Wed 9 Dec 2026 | B26 | The app reads the support contact from the public setting `support.contact_email` (05 Q4, 06 OQ-C5) as `supportEmail` in `@cousj/schemas`' `parsePublicConfig`, for M67's Contact support. It goes into a `mailto:` link, so only one plain address is used: 1 to 64 letters, digits or `._+-` before the `@`, a dotted domain of letters, digits and `-`, at most 254 characters in all; anything else (`?`, `&`, `#`, `%`, `,`, a space, a newline, a second address, a `mailto:` prefix) is null, as is a missing or empty row. A bad support value never refuses the rest of the config, which the boot needs (`auth.provider`, the minimum versions, maintenance). | Claude (technical; the address rule closes a header injection in the link) |
