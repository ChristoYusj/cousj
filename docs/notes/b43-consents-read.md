# b43-consents-read

B43 part a: `list_my_consents()`, the Consents page's read (05 M59), its typed read, and `withdrawConsent` beside `recordConsent`.

## CHANGELOG

### Added

- B43 part a: `list_my_consents()`, the caller's consents for the Consents page (each purpose's latest state and
  version beside its current version), its typed read `listMyConsents`, and `withdrawConsent` for the page's
  withdrawals.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                                      |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B43  | Cloud thread (Claude Sonnet): rebuilt the Opus lane's part a on main, the tests first, and added `withdrawConsent`; the critique by an Opus subagent and by a Sonnet subagent, round 2 and /security-review (critical, migration). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Source                                                                          |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B43 | Decided by Claude (technical; B43 part a, the consents read; 03 and 02 name `list_my_consents` only in 05 M59). `list_my_consents()` returns one entry per purpose in M59's order (charter, privacy notice, location for pins, live location, notifications; the wallet terms last, only with `features.wallet` on): the latest row's state (`granted`, `withdrawn` or `none`), its version and time, the purpose's current version (the newest published text, or `private.consent_version`'s constant), and `up_to_date`, true only when the latest row grants the current version. Open to a suspended or banned member, closed to one being deleted, as `get_my_account_state`. No table or column; `record_consent` (B24) already writes withdrawals. `get_privacy_summary` waits for the retention part. | `20261217060000_b43_list_my_consents.sql`; `security/rpc-matrix.yaml`; 03 §4.10 |

## steps-status

```yaml
steps:
  B43:
    status: in-progress
    notes: 'part 1 built: the Privacy centre page (M58); part a built: list_my_consents and its typed read (listMyConsents, withdrawConsent); the Consents page, export, deletion, retention and the notice follow'
```
