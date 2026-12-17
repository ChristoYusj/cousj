# b26-nav-preference

B26 (M64) part 1: the per-device navigation app preference that Settings changes and M37 will read.

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B26  | Cloud thread (Claude Sonnet): the Navigate app preference (`nav-preference.ts`), tests first, critique by Opus. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                  | Source                 |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Thu 17 Dec 2026 | B26 | Decided by Claude (M64, S0-114): the per-device navigation app lives in `features/trip/nav-preference.ts` (key `nav_app`, the app's name only, AsyncStorage, never sent) so M37 reads it where it navigates; an unknown value, a failing storage, or "Other app" off Android all read as "Ask each time". | nav-preference.test.ts |
