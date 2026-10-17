# 14 · Behind USJ's WAF and reverse proxy

> Sources: design 01 §7.4 (the STI integration sheet); design 08 §16.6 owns the security rules. Written at: B50a (draft), B52 (part of the DG draft), B99 (measured values), B101 (the measured traffic profile, 09 §4.13), B108 (final).

TODO(docs): the STI integration sheet of 01 §7.4, in the order STI needs; its one-page summary is the SD's Annex I (08 §24).

## 14.1 What sits in front of CoUSJ

TODO(docs): STI's WAF or ADC; TLS ending there on STI's HARICA certificate (the full chain, cross-certificate included, tested on the oldest Android), re-encrypted to Caddy or sent over an isolated network; Caddy on STI's certificates without ACME and with HTTP/3 off.

## 14.2 The sheet

TODO(docs): hostnames and paths; methods `GET`, `HEAD`, `POST`, `OPTIONS`; content types (JSON; the photo as `multipart/form-data` with a filename; the Sentry envelope on `errors.*`; `.pmtiles` and `.pbf` with HTTP `Range`); body, header and URL limits; WebSocket rules (the pinned protocol version and its frame types, idle timeout ≥ 60 s, the 25 s heartbeat, no caching); the scoped exclusions (CRS 931130 on the console's `redirect_to`); the exemptions (the wallet partner's webhooks by HMAC and address allow-list, the uptime probe, k6); no bot defence, JavaScript challenge or CAPTCHA on `api.*`; the JSON 403 block page with a support ID.

## 14.3 The client-IP chain

TODO(docs): `TRUSTED_PROXY_CIDRS`; how Caddy, GoTrue and Envoy read it.

## 14.4 The health URL

TODO(docs): `/healthz`.

## 14.5 WAF logs

TODO(docs): masking, retention, who reads them.

## 14.6 The evidence

TODO(docs): the Coraza + OWASP CRS lane, its exclusions and its claim.

## 14.7 After a WAF policy change

TODO(docs): what to re-check after a WAF policy change (the integration suite through the WAF); the traffic profile.
