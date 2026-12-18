# b50a-edge-tls-modes

The two TLS choices STI may make behind USJ's WAF, as opt-in modes of the Caddy template (part of B50a, the WAF lane). The step's status is unchanged, so there is no status fragment.

## CHANGELOG

### Added

- Edge: `EDGE_TLS_MODE` picks how TLS ends at Caddy. `acme` (empty means this) is today's behaviour. `files` serves STI's certificate and key from `$COUSJ_DATA_DIR/certs` (mounted read-only at `/certs`) with a `tls` line on each site and no ACME. `http` serves `http://` sites on port 80 only, with automatic HTTPS off, for a WAF on an isolated network. `EDGE_BIND_ADDRESS` names the one host address that serves ports 80 and 443 (needed by `http`). `preflight.sh` checks each mode (the certificate covers every name, has not expired and matches an owner-only key; `http` needs `TRUSTED_PROXY_CIDRS` and a bind address), `smoke.sh` calls the bind address on port 80 in `http` mode, and `compose-guard` reads a bind-address variable as the port's host. No certificate or key is in the repository.

## AI-USAGE

| Date            | Step | What was done                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B50a | Cloud thread (Claude Sonnet): the `files` and `http` TLS modes of the edge, with preflight and smoke rules. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                      | Recorded in full                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Fri 18 Dec 2026 | B50a | Decided by Claude: one mode name (`EDGE_TLS_MODE`) selects a file per mode inside the Caddyfile (the pattern of the trusted-proxies import), and the `http://` site prefix is derived from it by `compose()` in `lib/common.sh`, since Compose cannot map one value to two. A mistyped mode has no file, so Caddy refuses to start. The default stays `acme`. | docs/design/01-architecture.md §7.4 |
