# ADR 0017: the staging host (a Google Cloud trial VM) and the production compose stack (B16a)

- **Status:** accepted, Tue 15 Dec 2026 (the host: the student's choice, Mon 14 Dec 2026; the rest: Claude's
  technical calls, logged here)
- **Step:** B16a (host scripts and production compose); B16b adds the deploy workflow, B16c the first deploy
- **Design:** 01 §5.4, §5.6.3, §7.1, §7.2, §17.1; 08 §23 (P1.7); ADR 0002 (written at B16c)

## Context

Design 01 planned staging on an Oracle Always Free Ampere A1 (ARM64, 12 GB), with Azure for Students and the
PC as fallbacks. The Oracle sign-up has not gone through yet. The student created a Google Cloud free-trial VM
instead. The repository went public, deploys run after every merge to `main` until the release candidate (the
student, Tue 15 Dec 2026), and no error-tracking server is run (GlitchTip and Sentry are out).

## Decision

1. **The host.** Google Cloud Compute Engine free trial: one `e2-standard-2` (x86_64, 2 vCPU / 8 GB),
   zone `europe-west1-b`, Ubuntu 24.04 LTS, a 50 GB disk, inbound 80 and 443 open (22 for SSH, keys only),
   named `cousj-staging.duckdns.org` (DuckDNS also answers every subdomain, so `api.`, `console.`, `idp.`,
   `tiles.` and `www.` need no extra record). The trial is not on the student's own billing and is never
   upgraded. Cost: about US$59 a month drawn from the US$300 trial credit, **$0 billed**. It lasts until
   Sun 28 Feb 2027; a free Oracle VM stays the preferred long-term host, and the same compose and scripts run
   there (on an ARM64 host, each pinned digest is checked for an ARM64 image first, 01 §5.6.3).
2. **The full profile without GlitchTip.** `core,pooler,studio,edge,idp-dev` today; `routing` (B15),
   `backup` (B17), `mockwallet` (X6) and `waf` (B50a) join when their steps land. The `observability` profile
   is dropped. 8 GB should hold it (01 §3 budgets ≈ 4.6 GB without GlitchTip) [UNVERIFIED until B16c]; the
   monthly OSRM rebuild runs off the host.
3. **The upstream compose is vendored unedited** at supabase/supabase `d65dacdb` (Mon 30 Nov 2026, past the
   7-day release-age rule) under `infra/supabase-docker/`, with its demo `.env.example`, dev and test files
   and three docs left out (`infra/supabase-docker/VERSION` lists them and why). Our
   `infra/compose/docker-compose.cousj.yml` pins every image by digest, sets each service's profile, binds
   every port to 127.0.0.1 except Caddy's 80 and 443, forces sign-up by e-mail, phone and anonymous off, wires
   the ES256 key set into GoTrue, Realtime, Storage and the functions, and adds Caddy and Keycloak.
4. **A new check, `compose-guard`** (in `verify:fast`, `verify` and `pr-checks`): every service has a known
   profile, every image is pinned and in `images.lock`, every `build:` base image too, and no port binds a
   public address except Caddy's.
5. **Caddy is built with `caddy-ratelimit`** (Apache-2.0, $0, pinned by commit) and rate-limits the sign-in,
   Realtime and API paths per client IP. Only Caddy sets the client IP (`Sb-Forwarded-For`); with no trusted
   proxy listed, a client's `X-Forwarded-For` is ignored.
6. **Migrations are applied with `psql`, not `supabase db push`.** `deploy.sh` runs each new file of
   `supabase/migrations` in one transaction and records it in `supabase_migrations.schema_migrations`, the
   table the CLI uses, so the CLI still reads the history. The host then needs no Supabase CLI and no database
   URL leaves the host.
7. **The release comes from the public repository**, fetched over HTTPS by commit; `deploy.sh` refuses a
   commit that is not on `main`. No deploy key is needed (design 01 §5.4.2 assumed a private repository).
8. **The functions router does not check the JWT** (`VERIFY_JWT=false`): every function in
   `supabase/config.toml` has `verify_jwt = false` and checks its caller itself, as it does locally and in CI.
9. **`preflight.sh` and `smoke.sh` arrive in B16a**, since `deploy.sh` needs both; B16b adds the workflow.
   `preflight.sh` prints variable names only, never a value. Its backup-age rule (01 §5.4.4) arrives with B17.
10. **Single host mode is not built**: staging and production use subdomains (`PUBLIC_HOST_MODE=subdomains`).

## Consequences

- The student types the host values once (`/opt/cousj/.env`, root, mode 0600) and the deploy secrets in
  GitHub; the names are in `infra/compose/.env.example` and `docs/runbooks/staging-host.md`.
- A bad deploy is caught by `smoke.sh`, and `deploy.sh` goes back to the previous release; a bad migration is
  fixed forward or restored from the pre-deploy dump that `deploy.sh` takes.
- The trial ends: before Sun 28 Feb 2027 staging moves to Oracle (a restore and one DNS update) or stops.
- Design 01 §5.4.1, §5.4.4, §5.4.5 and §17.1 carry a dated note pointing here.
