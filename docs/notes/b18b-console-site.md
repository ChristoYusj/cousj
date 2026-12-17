# b18b-console-site

The console's Caddy site body in one file for staging and the local run, and the CSP fixes (B18b part 3, first
of three parts).

## CHANGELOG

### Changed

- B18b part 3: the console site body moves to `infra/caddy/sites/console.caddy`, imported by staging's
  `Caddyfile.tmpl` and by the local prod-like site `infra/caddy/console-local.Caddyfile` (:8088).

### Fixed

- B18b part 3: the console's `index.html` is never cached on `/` or a deep link (the header now matches the
  `text/html` response, not the path); zod's JIT is off before any schema is built, so the console's CSP sees no
  eval probe; the start-up gate names the page.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                                                         |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B18b | Cloud thread (Claude Opus): B18b part 3a on main, the shared console site imported by B16a's `Caddyfile.tmpl` (tests first), `caddy validate` and `adapt` on both files, the jitless and title fixes. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Recorded in full |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B18b | Decided by Claude (technical; B18b part 3a). The console site body is one file, `infra/caddy/sites/console.caddy`, with the API origin as its argument: staging's `Caddyfile.tmpl` (B16a) keeps only `import access_log` and `import sites/console.caddy https://api.{$PUBLIC_BASE_DOMAIN}`, and the local `:8088` site imports it with `{$API_ORIGIN}`. `CSP_UPGRADE` never reaches the edge container (a test refuses the name in compose; `infra/compose/.env.example` lists it with that warning, for env:check), so staging and production keep `upgrade-insecure-requests`. Found by the lane's first browser run and fixed here: `index.html` had no `Cache-Control` on `/` and deep links (a path matcher runs before `try_files`; it now matches the `text/html` response); zod's eval probe ran before `jitless` was set (`zod-jitless.ts` is now `main.tsx`'s first import); the start-up gate had no `<title>` (axe). | 06 §6.2          |
