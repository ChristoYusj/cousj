# b43-consents-screen

B43 part b1: the Consents screen (M59), pure, with its strings; the route and the withdrawals follow in part b2.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B43  | Cloud thread (Claude Sonnet): rebuilt the Opus lane's pure Consents screen on main, the tests first; critique by an Opus subagent. Part b1 of 2. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source                                                                |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B43 | Decided by Claude (product, within 05 M59). A given location-for-pins or live-location consent is withdrawn after a sheet that says what it costs (pins: the phone permission stays on until the member turns it off in Settings; live: no new rides until accepted again, a trip under way keeps sharing). Notifications, and pins not given, open the phone's settings; live location not given is a disabled row (asked when offering a ride). The OS permission states join the rows once the app reads them (B27, B25). | `apps/mobile/src/features/privacy/screens/ConsentsScreen.tsx`; 05 M59 |
