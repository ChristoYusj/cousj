# ADR 0022: the node image that makes the host's Supabase keys (B16a)

- **Status:** accepted, Thu 17 Dec 2026 (Claude; the hand-over of Tue 15 Dec 2026 leaves free open-source
  dependencies to Claude, each with an ADR, a licence line and a $0 cost row)
- **Step:** B16a (`infra/scripts/env-assemble.sh`)
- **Design:** 01 §5.4.4, §6.4; 09 §2.3 (A3)

## Context

Upstream's `utils/add-new-auth-keys.sh` needs node 16 or later, or Docker, and falls back to pulling the
unpinned `node:26-alpine`. The staging VM has no node (the runbook installs no node), and `env-assemble.sh` must make
the key set with no manual step and no unpinned image. The script sees `JWT_SECRET`, so the image is part of the
trust base of the host's secrets.

## Decision

Pin the official Docker image `node:24.23.0-alpine3.23` by its multi-architecture index digest in
`infra/compose/images.lock` (the same file and rule as the stack's images; the digest was read from the registry on
Thu 17 Dec 2026). `env-assemble.sh` runs `add-new-auth-keys.sh` in it once, with `--network none`, every capability
dropped, `no-new-privileges`, 256 MB of memory and 64 processes, on a root-only scratch folder deleted at the end. The
image is not part of the running stack, not in any compose file, and is never run again after the file is made.
Node 24 is the repository's own major (`engines`), so the key code runs on the version the project already trusts.

| Image                     | Pinned by                     | Used for                                    | Licence                                                                                                               | Cost |
| ------------------------- | ----------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---- |
| `node:24.23.0-alpine3.23` | index digest in `images.lock` | upstream's key script, once, at host set-up | MIT (Node.js); Alpine's packages: MIT, GPL-2.0 and similar, used unmodified in a short-lived container, never shipped | $0   |

## Consequences

- A bump is a hand edit of `images.lock` with the 7-day release-age rule, in the grouped dependency pass.
- The vendored scripts put the secret on a command line (`openssl dgst -hmac`, `node -e … "$jwt_secret"`): any local
  user can read it from `/proc` while they run (a few seconds, once). The staging VM has one administrator and one
  deploy account that cannot log in to a shell; the runbook still asks for `hidepid=2` on `/proc`, as a cheap
  second line.
