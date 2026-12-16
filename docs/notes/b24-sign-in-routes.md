# b24-sign-in-routes

Moved from the logs by `pnpm docs:adopt`.

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Recorded in full |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Wed 16 Dec 2026 | B24 | Decided by Claude (technical; B24, the sign-in routes, 05 M02 and M03). The app has no connection listener, so an offline M02 checks again every 10 s and on return to the front (an attempt's offline clears; the gate's own offline re-runs the gate). M03 (`auth/callback`) is built in B24, since B24's `/welcome` cannot complete a sign-in on Android without it. A crafted callback link during a pending sign-in costs the member one more tap (auth-js drops the PKCE verifier on a failed exchange): recorded, not changed. Neither route keeps the splash up past the gate's 10 s limit. Reviewed by Sonnet in two rounds and /security-review, nothing high or medium. |                  |

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                                                                          |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Wed 16 Dec 2026 | B24  | Cloud landing thread (Claude Opus): the sign-in routes (M02 `/welcome`, M03 `auth/callback`) re-cut onto main after B08b (#210) landed, its five commits cherry-picked, one export-list conflict fixed by hand; a new Sonnet critique on the new head. |

## CHANGELOG

### Added

- B24: the sign-in routes: `(auth)/welcome` (M02) runs the system-browser sign-in from the signed-out
  state (busy until the answer, cancelled, refused, offline or S-ERR with Try again) and `auth/callback` (M03)
  completes a callback the router receives, once, then goes where the boot gate says; neither keeps the splash
  up past the gate's 10 s limit. Signed out now shows M02 instead of M68.

## steps-status

```yaml
steps:
  B24:
    notes: "parts merged: the first-run RPCs (#123), the account state and legal
      reads (#126), the update and not-found pages (#135), the first-run and
      driver pages (#136), their typed reads and writes (#152, #155), the boot
      runner and account_state_cache (#156), the restricted page and route
      (#158, #165), the environment ribbon (#162), the boot gate (#163, #179),
      what M06 and M08 send (#164), the How CoUSJ works sheet (#168), M06's
      route (#170), the driver page wired (#176), M10's route (#188), How CoUSJ
      works shown once on Home after Continue (#262), the /welcome and
      auth/callback sign-in routes (M02, M03); open: onb-01 (it needs B28's
      publish screens). Carries T-SEC-4 (03 §8.1) from B11a: each client RPC on
      the B11a tables (confirm_age_18, record_consent, attest_driver ...) called
      by a non-participant returns not_found, through its rpc-matrix.yaml others
      code; carries the boot runner from B11c (05 §6.1: get_my_account_state,
      the 10 s timeout, the offline account_state_cache), since B24 builds
      get_my_account_state"
```
