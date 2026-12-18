# b16a-arm64

ARM64: every pinned image lists linux/arm64, and a new CI check keeps it so (B16a).

Checked Thu 17 Dec 2026 (17:2x UTC) from the cloud VM with `node tools/checks/images-arch.ts --table`: for each line of
`infra/compose/images.lock` (which holds every `image:` of the compose files and every `FROM` of `infra/caddy/Dockerfile`,
by `compose-guard`), the index manifest was read by digest from its registry (read-only GET; Docker Hub images from
`mirror.gcr.io`, which serves them by digest; quay.io and ghcr.io from themselves), and its bytes were hashed to prove
they are the pinned digest. Result: **all 15 pinned images list both linux/amd64 and linux/arm64. No pin has to change.**

| Image                                    | Registry                       | Index digest           | linux/amd64 | linux/arm64 |
| ---------------------------------------- | ------------------------------ | ---------------------- | ----------- | ----------- |
| `supabase/postgres:17.12.0.002`          | Docker Hub (via mirror.gcr.io) | `sha256:0b64586fb841…` | yes         | yes         |
| `quay.io/keycloak/keycloak:26.8.2`       | quay.io                        | `sha256:7e66a96e4739…` | yes         | yes         |
| `busybox:1.38.0`                         | Docker Hub (via mirror.gcr.io) | `sha256:fd7dc98638c8…` | yes         | yes         |
| `supabase/studio:2026.11.30-sha-2135b29` | Docker Hub (via mirror.gcr.io) | `sha256:4f8a96d736c1…` | yes         | yes         |
| `envoyproxy/envoy:v1.39.6`               | Docker Hub (via mirror.gcr.io) | `sha256:1fde8efee875…` | yes         | yes         |
| `supabase/gotrue:v2.199.0`               | Docker Hub (via mirror.gcr.io) | `sha256:85c8323c0585…` | yes         | yes         |
| `postgrest/postgrest:v14.18`             | Docker Hub (via mirror.gcr.io) | `sha256:c7cd7e265a85…` | yes         | yes         |
| `supabase/realtime:v2.177.1`             | Docker Hub (via mirror.gcr.io) | `sha256:d7592d8b5dc9…` | yes         | yes         |
| `supabase/storage-api:v1.98.7`           | Docker Hub (via mirror.gcr.io) | `sha256:4d72e2a44685…` | yes         | yes         |
| `ghcr.io/imgproxy/imgproxy:v4.0.25`      | ghcr.io                        | `sha256:cad8bfc8031d…` | yes         | yes         |
| `supabase/postgres-meta:v0.100.1`        | Docker Hub (via mirror.gcr.io) | `sha256:fb86956e979d…` | yes         | yes         |
| `supabase/edge-runtime:v1.79.2`          | Docker Hub (via mirror.gcr.io) | `sha256:24e7dcf98a5d…` | yes         | yes         |
| `supabase/supavisor:2.10.2`              | Docker Hub (via mirror.gcr.io) | `sha256:f3b520dbbb6c…` | yes         | yes         |
| `caddy:2.11.9`                           | Docker Hub (via mirror.gcr.io) | `sha256:ba5419d52b77…` | yes         | yes         |
| `caddy:2.11.9-builder`                   | Docker Hub (via mirror.gcr.io) | `sha256:409a9e515de4…` | yes         | yes         |

**The check.**
`pnpm images-arch` (`tools/checks/images-arch.ts`) fails when a pinned digest lists no linux/amd64 or no linux/arm64,
is a single manifest instead of an index, does not hash to the pinned digest, is not found, or when a registry cannot
be reached (it never passes unproven). A `FROM` line of the Caddy Dockerfile that `images.lock` does not pin fails
too. It needs the network, so it runs in `static` of `pr-checks.yml` and in `pnpm verify`, not in `verify:fast`. A
registry's bearer-token server must be the registry's own host. If an image ever lacks arm64, the check names it; the
fix is a pin change in its own pull request (same version from another registry, or the upstream multi-arch tag, and
the 7-day release-age rule), never a silent swap.

The check proves the index lists arm64, not that the arm64 image runs: the first start on an Ampere A1 host is B16c.

**Caddy.**
The Caddy build (`infra/caddy/Dockerfile`: xcaddy + `caddy-ratelimit` on the pinned `caddy:2.11.9-builder`) was
**cross-compiled for arm64 in the cloud VM and succeeded**: the VM has no QEMU (`tonistiivi/binfmt` is not reachable
and `/proc/sys/fs/binfmt_misc` is empty), so `docker buildx build --platform linux/arm64` cannot run its `RUN` steps
there. A throwaway Dockerfile in `/tmp` (not committed) ran the same `xcaddy build v2.11.9 --with
github.com/mholt/caddy-ratelimit@5625512f…` in the pinned amd64 builder with `GOOS=linux GOARCH=arm64
CGO_ENABLED=0`; the result's ELF header read `7f 45 4c 46 02 01 01 …` with `e_machine` `b7 00` (EM_AARCH64), a
47 MB `caddy`. So the module compiles for arm64. UNVERIFIED: a native arm64 `docker build` of the real Dockerfile and
Caddy running on arm64; the first happens on the Oracle host at B16c (`deploy.sh` builds there).

**Notes as built.**
Design 01 §5.6.3 and ADR 0017 say each pinned digest is checked for an ARM64 image first: this is that check, made
automatic and run in CI.

## CHANGELOG

### Added

- B16a: `pnpm images-arch`, a CI check that every pinned container image lists linux/amd64 and linux/arm64, so the
  staging stack can run on an Oracle Ampere A1 host.

## AI-USAGE

| Date            | Step | What was done                                                                                                       |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B16a | Cloud thread (Claude Sonnet): the `images-arch` check, the arm64 table of `images.lock`, Caddy's arm64 cross-build. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                      | Recorded in full           |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Thu 17 Dec 2026 | B16a | Decided by Claude (the coordinator's brief PB): the arm64 check reads each pinned index from its registry and compares the body's hash to the pinned digest, runs in CI's `static` job and `pnpm verify` and not in `verify:fast`, and fails closed on an unreachable registry. All 15 pins list amd64 and arm64 (table above), so no pin changes. Caddy's arm64 build is proven by a cross-compile only (no QEMU in the VM). | `docs/notes/b16a-arm64.md` |
