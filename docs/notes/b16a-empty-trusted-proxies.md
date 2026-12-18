# b16a-empty-trusted-proxies

B16a: with an empty `TRUSTED_PROXY_CIDRS` the Caddyfile has no `trusted_proxies` line, as design 01 §7.2 says (found by DG chapter 14, #563). The step's status is unchanged, so there is no status fragment.

## CHANGELOG

### Fixed

- Edge: the `trusted_proxies static` line of the Caddyfile is now imported from `infra/caddy/sites/trusted-proxies-on.caddy` only when compose sets `CADDY_TRUSTED_PROXIES=-on`, which it does only for a non-empty `TRUSTED_PROXY_CIDRS`. With an empty list, the empty `trusted-proxies.caddy` is imported and the Caddyfile has no such line, so no proxy is trusted and `{client_ip}` is the TCP peer. `CADDY_TRUSTED_PROXIES` is a derived name: empty in `.env.example` and `staging.plain.env`, and ignored if typed (compose sets it). Before, an empty list reached Caddy as `trusted_proxies static` with no argument.

## AI-USAGE

| Date            | Step | What was done                                                                                                    |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B16a | Cloud thread (Claude Sonnet): empty trusted proxies leave out the Caddy line; design 01 §7.2 and DG 14 reworded. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                        | Recorded in full                    |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Fri 18 Dec 2026 | B16a | Decided by Claude: the line is left out by the Caddyfile (an import chosen by compose), not by `deploy.sh` as design 01 §7.2 said; `deploy.sh` never edited the Caddyfile, which Caddy reads as mounted, and one more host file would be one more thing to trust. Design 01 §7.2 and the DG chapter now say so. | docs/design/01-architecture.md §7.2 |
