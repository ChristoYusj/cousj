# b19-console-auth-storage

The console's auth storage (B19 part 3): the session in memory, only the PKCE verifiers in `sessionStorage`.

## CHANGELOG

### Added

- B19 part 3: the console's auth storage: the session lives in the tab's memory without the provider's tokens, only
  the PKCE verifiers go to `sessionStorage`, and the console's Supabase client signs in with PKCE and shares no
  session with another tab.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                             |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B19  | Cloud thread (Claude Opus): rebuilt the console lane's auth storage on main, tests first, with a test against the real supabase-js; two review rounds, a security review and a Sonnet critique on the PR. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                    | Source  |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Thu 17 Dec 2026 | B19 | Decided by Claude (technical; B19 part 3). The console closes supabase-js's cross-tab `BroadcastChannel` as soon as its client is made: with `persistSession: true` the library posts every auth event there with the whole session, provider tokens included, which 06 §4.3 rules out. The console also leaves the flow id off the redirect, so the callback reads the fixed verifier key. | 06 §4.3 |
