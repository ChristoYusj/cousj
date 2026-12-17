# b43-consents-route

B43 part b2: the Consents page (M59) at `/privacy/consents`: its route, its calls and the withdrawals.

## CHANGELOG

### Added

- B43 part b2: the Consents page (M59, `/privacy/consents`): each consent in the server's order with its state; the
  charter and the notice open their text, location for pins and live location are withdrawn after a sheet that says
  what it costs, and the other rows open the phone's settings.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B43  | Cloud thread (Claude Sonnet): rebuilt the Opus lane's Consents route and calls on main, the tests first, reusing `withdrawConsent`; critique by an Opus and a Sonnet subagent. Part b2 of 2. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                | Source                                                               |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B43 | Decided by Claude (technical, within 05 M59). A confirmed withdrawal of location for pins or live location calls `withdrawConsent` at the version the grant named, then reads the list again; a refusal keeps the list and shows the mapped error in a snackbar, and the error state has Get help (M67). One withdrawal runs at a time. | `apps/mobile/src/features/privacy/screens/ConsentsRoute.tsx`; 05 M59 |
