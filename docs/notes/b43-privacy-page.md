# b43-privacy-page

The small privacy page (B43, 05 M58; S0-126): the first part of the Privacy centre. The list page behind its first row,
the consents, export and deletion pages (M59 to M61) and the retention jobs come in later parts. The draft privacy
notice of the lane (`privacy@v1`) is not in this pull request: it is a legal text, for the student's legal batch.

## CHANGELOG

### Added

- B43: the Privacy centre page (M58, `/privacy`), as plain rows: "What CoUSJ keeps about you", then under "Your
  choices" Consents, Download my data, Privacy notice and the data-protection contact, then Delete my account in red,
  apart. The contact row opens the mail app at the public support address and shows only once an address is known. A
  suspended or banned member reaches the page too (05 §3.1). Consents, Download my data and Delete my account open
  their M59 to M61 paths, which show the not-found page until those parts land.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                      |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B43  | Cloud thread (Claude Sonnet): rebuilt the lane's M58 page on main by cherry-pick, reusing B26's support address read instead of a second one; the notice left out. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                           | Evidence                      |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| Thu 17 Dec 2026 | B43 | Decided by Claude (technical): M58's data-protection contact is the support address B26 already reads (`useSupportAddress`, exported through the help feature's index), so there is one read of `support.contact_email` and no second hook in the privacy feature. | `PrivacyCentreRoute.test.tsx` |

## steps-status

```yaml
steps:
  B43:
    status: in-progress
    notes: 'part 1 built: the Privacy centre page (M58); the list page, consents, export, deletion, retention and the notice follow'
```
