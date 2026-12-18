# b52-dg-14-waf

B52: draft of deployment guide chapter 14 (behind USJ's WAF and reverse proxy), written from design 01 §7.2 and §7.4, design 08 §16.6, the Caddy template, the compose file, `preflight.sh` and the client code.

## CHANGELOG

### Added

- B52: DG chapter 14, the STI integration sheet as the design sets it, checked against `main`: what sits in front of CoUSJ, the sheet (hostnames, methods, paths, content types, headers, size limits, WebSocket, the block page, expected exclusions, exemptions, traffic profile), the client-IP chain, the health URL, WAF logs, the evidence and what to re-check after a policy change. The WAF lane (B50a) is not built, so every measured value is still a design value and the chapter says so. Lines that need a run are marked UNVERIFIED; what the design asks for and the repository lacks is marked NOT BUILT (STI's two TLS choices at Caddy, `infra/waf/`, the `waf` profile and `waf-*` names, the `media-upload` and `wallet-webhook` functions, the OpenAPI generator, `errors.*`, which the project dropped). Chapter 04 now points at chapter 14. The chapter waits for B108's rehearsal.

## AI-USAGE

| Date            | Step | What was done                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B52  | Cloud thread (Claude Sonnet): DG chapter 14 from the design and the files. Opus critique next. |
