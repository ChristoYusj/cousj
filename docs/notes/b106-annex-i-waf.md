# b106-annex-i-waf

B106: Annex I of the security dossier (the step stays `planned` until B108's final pass, so there is no status fragment), drawn from DG chapter 14 and checked against `main`; and the design 01 §7.4 correction for `ops-health`.

## CHANGELOG

### Added

- B106: dossier Annex I (WAF integration summary), the one page STI configures its WAF from: names, methods, paths, content types and limits, the WebSocket rules, expected exclusions and exemptions, the client-address chain, the health URL, WAF logs, TLS, and what is left before any WAF claim can be made. The WAF lane (B50a) is not built, so every value is a design value and the annex says so; NOT BUILT and UNVERIFIED lines mark the rest.

### Fixed

- Design 01 §7.4 listed `ops-health` under `POST`; it answers `GET` and `HEAD` only (`supabase/functions/ops-health/health.ts`). DG chapter 14 now says `eta-live` has no HTTP entry point yet, instead of listing it as a deployed function.

## AI-USAGE

| Date            | Step | What was done                                                                                                  |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B106 | Cloud thread (Claude Sonnet): Annex I from DG chapter 14, design 01 §7.4 `ops-health` fix. Opus critique next. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                               | Recorded in full                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| Fri 18 Dec 2026 | B106 | Decided by Claude: design 01 §7.4's "Paths on `api.*`" row now says `ops-health` answers `GET` and `HEAD` only (code: `health.ts`, 405 otherwise). The other design mismatches DG 14 lists (`errors.*`, `trusted_proxies`) stay for a separate change. | docs/design/01-architecture.md §7.4 |
