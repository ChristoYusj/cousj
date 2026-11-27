# CoUSJ

A closed carpool app for the USJ community (students, teachers and staff), built for the USJ student
competition. Members going to the same campus share rides: drivers offer the trips they already make,
passengers request a seat. It looks like a taxi app but works as a carpool: no driver is ever dispatched.

**Status:** Phase 1, foundations (steps B01 to B22), in progress. The step list and its progress are in
[`docs/steps.md`](docs/steps.md); what changed is in [`CHANGELOG.md`](CHANGELOG.md). Nothing is deployed yet.

## Repository layout

| Folder         | What it holds                                                                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile`  | The Expo (React Native) app, from step B04                                                                                                                  |
| `apps/console` | The admin console (React + Vite), from step B18                                                                                                             |
| `packages/`    | Shared code: configs, design tokens, i18n, the API client, push, test fixtures (schemas from B08b)                                                          |
| `supabase/`    | Database migrations, tests (pgTAP), Edge Functions and seed data                                                                                            |
| `infra/`       | Docker Compose for the local sidecars, Keycloak, the Realtime settings; the admin bootstrap script; Caddy, OSRM and the other host scripts from B15 and B16 |
| `tools/`       | Node TypeScript scripts: the doctor, the checks and the generators                                                                                          |
| `security/`    | Security rules, matrices and scanner configs                                                                                                                |
| `docs/`        | The documentation and the design, from step B01b                                                                                                            |
| `design/`      | The design sources: the canvases, the brand files and the design tools                                                                                      |
| `e2e/`         | The Maestro flows                                                                                                                                           |
| `evidence/`    | The step records and the evidence index                                                                                                                     |
| `patches/`     | pnpm patches of dependencies                                                                                                                                |

## Getting started (Windows 11)

1. Node 24 LTS and Git for Windows. Enable pnpm through Corepack (`corepack enable pnpm`).
2. `pnpm install`. This also points Git at the hooks in `.githooks/`.
3. `pnpm setup:tools` installs the pinned command-line tools (osv-scanner, Deno) once per user, for every
   build folder; `pnpm dev:doctor` checks the tools.
4. For the backend: Docker in WSL2, then `pnpm dev:up` (the local Supabase stack and Keycloak) and `pnpm db:test`.

The quick check is `pnpm verify:fast`; the full local check is `pnpm verify` (it needs Docker). Every command and
when to use it: `CONTRIBUTING.md`.

`pnpm mem` shows the PC's free memory and whether a heavy job fits (`pnpm mem -- --for verify`);
`pnpm dev:up:checked` asks it before it starts the stack. When it says memory is short and you know better,
`pnpm dev:up:checked --force` (or `COUSJ_MEMORY_CHECK=off`) starts the stack anyway.

## Licence

Apache License 2.0. See `LICENSE` and `NOTICE`.
