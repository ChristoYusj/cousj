# b18c-runtime-config

The console's staging config comes from the host at deploy (B18c, brief RI). `deploy.sh` builds the console on the
host (#498) and writes `config.js` into that build right after it, before the database is touched, so a refused value
stops the deploy with nothing changed; the file goes live with the console after the smoke test and replaces the live
one (a `console-rollback` keeps the live one). A changed `deploy.sh` runs from the next deploy on. Only Keycloak's
end-session URL is written, not Entra's (production, the student's release).

## CHANGELOG

### Changed

- B18c: the console takes its public values (API URL, publishable key, environment, end-session URLs) from a
  `/config.js` file that `deploy.sh` writes on the host from the host file's public names, so one console build
  serves any host and no value that the key generation decides is baked in. The build values still work (the local
  run and the tests use them). `VITE_GLITCHTIP_DSN` is gone: the project runs no error-tracking server.

## AI-USAGE

| Date            | Step | What was done                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B18c | Cloud thread (Claude Sonnet): the console reads its staging config from the host's file. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recorded in full |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | B18c | Decided by Claude (technical), carrying out the student's ask that tomorrow's key generation needs no rebuild: the console reads `window.__COUSJ_CONFIG__` from a classic script `/config.js`, not a `/config.json` fetched at start-up. Why: the console's CSP (06 §6.2) lets it connect to the API origin only, so a fetch of its own origin would need `connect-src 'self'` and loosen the CSP; a script of the same origin is already allowed by `script-src 'self'`, so the CSP is unchanged. `deploy.sh` writes the file from four public names only, each checked for its shape, before it touches the database; the host's value wins over a build value, each one on its own. `VITE_GLITCHTIP_DSN` is removed (no error-tracking server, 15 Dec). |                  |
