# CoUSJ

A closed carpool app for the USJ community (students, teachers and staff), built for the USJ student
competition. Members going to the same campus share rides: drivers offer the trips they already make,
passengers request a seat. It looks like a taxi app but works as a carpool: no driver is ever dispatched.

**Status:** Phase 1, foundations. Step B01a (the repository rails) is in progress. The step list and its
progress live in `docs/steps.md` from step B01b.

## Repository layout

| Folder         | What it holds                                                      |
| -------------- | ------------------------------------------------------------------ |
| `apps/mobile`  | The Expo (React Native) app, from step B04                         |
| `apps/console` | The admin console (React + Vite), from step B18                    |
| `packages/`    | Shared code: configs, design tokens, schemas, the API client, i18n |
| `supabase/`    | Database migrations, tests (pgTAP), Edge Functions and seed data   |
| `infra/`       | Docker Compose, Caddy, Keycloak, OSRM and the host scripts         |
| `tools/`       | Node TypeScript scripts: the doctor, the checks and the generators |
| `security/`    | Security rules, matrices and scanner configs                       |
| `docs/`        | The documentation and the design, from step B01b                   |

## Getting started (Windows 11)

1. Node 24 LTS and Git for Windows. Enable pnpm through Corepack (`corepack enable pnpm`).
2. `pnpm install`. This also points Git at the hooks in `.githooks/`.
3. `pnpm dev:doctor` checks the tools.

Useful commands so far: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm format:check`,
`pnpm env:check`, `pnpm profile-guard`, `pnpm verify:fast`.

## Licence

Apache License 2.0. See `LICENSE` and `NOTICE`.
