# ADR 0001: the workspace toolchain (B01a)

- **Status:** accepted, Sat 17 Oct 2026
- **Step:** B01a (repository bootstrap: the rails)
- **Design:** 09 §2.3 (workspace and pins), §2.5 (TypeScript), §2.6 (lint and format), §4.1 (Vitest)

## Context

The repository rule says no new dependency without an ADR, a licence line and a cost row. B01a adds
the workspace's first dependencies, all of them development tools that design 09 already names. None
ships in the app or the console. B01b creates the rest of `docs/`; this record comes first because
the rule binds the first merge.

## Decision

Pin pnpm through Corepack and add these development dependencies. pnpm's `minimumReleaseAge`
(7 days) chose the versions; the lockfile is the source of truth.

| Package                 | Version (locked) | Used for                                                                        | Licence    | Cost |
| ----------------------- | ---------------- | ------------------------------------------------------------------------------- | ---------- | ---- |
| pnpm (`packageManager`) | 11.28.5          | package manager and workspaces (09 §2.3)                                        | MIT        | $0   |
| `typescript`            | 6.0.3            | type checking (09 §2.5)                                                         | Apache-2.0 | $0   |
| `eslint`, `@eslint/js`  | 9.39.5           | linting (09 §2.6)                                                               | MIT        | $0   |
| `typescript-eslint`     | 8.71.1           | TypeScript lint rules (09 §2.6)                                                 | MIT        | $0   |
| `globals`               | 17.13.0          | ESLint's Node globals                                                           | MIT        | $0   |
| `prettier`              | 3.9.9            | formatting, and the staged-content check of the pre-commit hook (09 §2.6, §2.7) | MIT        | $0   |
| `vitest`                | 5.0.3            | unit tests of `tools/` (09 §4.1)                                                | MIT        | $0   |
| `@types/node`           | 24.19.2          | Node type definitions                                                           | MIT        | $0   |

Tools installed on the PC, not in the lockfile:

| Tool                        | Version                                  | Used for                                                                                  | Licence    | Cost                             |
| --------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------- | ---------- | -------------------------------- |
| gitleaks                    | 8.30.1 (GitHub release, SHA-256 checked) | the pre-commit secret and personal-data scan (08 §22.3)                                   | MIT        | $0                               |
| Codex CLI (`@openai/codex`) | 0.162.1                                  | the second-model review of every PR (design index S0-146); never a dependency of the code | Apache-2.0 | the student's ChatGPT plan quota |

## Consequences

- Every package is MIT or Apache-2.0, inside 09 A3's allow-list; nothing is copyleft.
- Dependabot (B02) proposes updates; a major version needs its own ADR line here.
- `pnpm test` runs the gitleaks rule tests, so CI must install the same pinned gitleaks (B02).

## Amended Sat 17 Oct 2026 (B01b)

B01b adds one development dependency and one container for the docs tools (design 09 §9.3, §9.4).
They stay under this record, which lists the build tools, so that ADR 0002 and 0003 keep the
numbers 09 §9.5 gives them (environments, the iOS lane).

| Package or image              | Version (locked)                                                        | Used for                                                                                                    | Licence                                                                                                                             | Cost |
| ----------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `yaml`                        | 2.9.1                                                                   | reading `docs/rcm.yaml`, `docs/features.yaml` and `docs/steps-status.yaml` in `tools/docs/` and `rcm-check` | ISC                                                                                                                                 | $0   |
| `pandoc/latex` (Docker image) | 3.11.0, pinned by digest `sha256:cdbf139f…3b277` in `tools/docs/pdf.ts` | `pnpm docs:pdf`: the PDFs of the deliverables (09 §9.4)                                                     | pandoc GPL-2.0-or-later; TeX Live's free licences (LPPL and others); the Latin Modern fonts embedded in the PDFs, GUST Font License | $0   |

- `yaml` has no dependencies. Like the rest of this record, it never ships in the app or the console.
- The pandoc image runs only on the PC and in CI, with no network, and nothing from it ships: the
  PDFs are our documents, and the GUST Font License allows embedding the fonts. Using a GPL program
  as a build tool puts no condition on the repository's licence.
- Docker is already part of the toolchain (design 01 §5.2.1, for the local backend); Docker
  Desktop is free for the student's personal and education use (01 §3.1).
