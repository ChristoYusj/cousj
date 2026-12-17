# b18b-console-e2e

The console's Playwright run with axe and a CSP listener, behind the local Caddy site (B18b part 3, second of three
parts; the CI steps follow in part 3c).

## CHANGELOG

### Added

- B18b part 3: `pnpm e2e:console`, Playwright with axe and a CSP listener on the built console served by the
  digest-pinned Caddy (`infra/caddy/console-local.Caddyfile`, :8088) against the local stack: the shell, a deep
  link, the menu under 1024 px, "Service unavailable" then Retry, no browser storage, every 06 §6.2 header and a
  nonce per response.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                         |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B18b | Cloud thread (Claude Opus): B18b part 3b on main, the console-e2e runner and its specs from the lane branch (tests first), `@playwright/test` and `@axe-core/playwright` in ADR 0018. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Recorded in full |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B18b | Decided by Claude (technical; B18b part 3b). `pnpm e2e:console` reads only `API_URL` and `PUBLISHABLE_KEY` from `supabase status`, refuses an API that is not on this machine, builds the console, serves `dist/` with the Caddy of `images.lock` (by digest) and removes the container after. An auto fixture fails any test that raises a `securitypolicyviolation`; axe allows no serious or critical violation. Specs run in Chromium, Firefox and WebKit at 1280×800 and 768×1024 (`CONSOLE_E2E_BROWSERS` picks the browsers). `@playwright/test` 1.63.0 and `@axe-core/playwright` 4.14.1 (approved Mon 14 Dec 2026) are test-only; licences and $0 cost in ADR 0018. | ADR 0018         |
