# Changelog

All notable changes to CoUSJ are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow the gate tags (design 09 §7).

## [Unreleased]

### Added

- B01a: the repository rails: the pnpm workspace with the release-age and build-script policies,
  shared TypeScript, ESLint and Prettier configs, the Git hooks (secrets and personal data, commit
  messages, no push to `main` or tags), the Claude Code deny rules, the licence and policy files, the
  pull request and step issue templates, the `.env.example` files with `env:check` and
  `profile-guard`, and the folder skeleton.
- B01b: the docs: the concept and design records with the design sources; the docs skeleton (the
  bilingual « Guide de lecture » index, the TD, IG, DG, UG, AG and SD chapter stubs, the FS card
  template, the runbook index, the handover pack, `CONTRIBUTING.md`, the decisions and AI-usage
  logs); `docs/rcm.yaml` with the 101 brief rows and the 14 addendum rows; `docs/features.yaml` with
  the cards FS-01 … FS-32; the generators `docs:gen` (`docs/steps.md`, the FS cards, the
  configuration reference) and the checks `docs:check` (rcm-check, fs-coverage, generated-docs
  drift) and `rcm-check`; `docs:pdf` with pandoc in a pinned container; the USJ trademark line in
  `NOTICE`.
- B02a: the CI merge gate: `pr-checks.yml` (`static`, `unit`, a placeholder `db` and the required
  aggregator `ci-ok`; drafts run nothing), the `security-critical` labeler, the PR-title and
  no-skipped-tests checks, gitleaks on every PR's commits, actionlint and zizmor, and
  `tools/ci/fetch-tool.ts` installing the CI tools from `tools/ci/versions.json` with a SHA-256 check.
- B02b: the scanners: Semgrep (the official image by digest, blocking high-severity findings), osv-scanner
  and `pnpm audit` on every PR; Dependabot for npm and GitHub Actions; the `nightly.yml` and
  `weekly.yml` skeletons; ADR 0004 (`pnpm sbom`); pnpm's `trustPolicy: no-downgrade`.
- B02c: the licence check (`pnpm licences`: OSI-approved licences from a pinned SPDX list, the four
  data, style and font licences for review, no GPL family in the app or the console,
  `security/licence-exceptions.yaml`) and the 90 % coverage floor of `tools/` with
  `@vitest/coverage-v8`.
- B03a: the local backend: the Supabase CLI stack (`pnpm dev:up`, `dev:down`, `db:reset`), the
  baseline migration's platform part (schemas `private` and `svc`, the DM-3 revokes, the four
  extensions), the sidecar compose with placeholders, `infra/compose/images.lock`, the real `db` job
  (pgTAP, `db:lint`, splinter), and the `stack-parity` and SQL-conventions checks.
- B03b: the database building blocks: the check helpers of 02 §1.4, the trigger helpers, the
  status-transition guard, the P1 enums, `app_settings` with its value validation and public rows,
  and `get_public_config()`, the only function `anon` may execute; `docs/data-inventory.yaml`.
- B03c: the audit trail: `private.audit_log`, append-only and hash-chained (with a diff check that
  refuses personal data), `private.audit()`, `private.verify_audit_chain()` and `private.job_runs`.
- B04a: the i18n and lint rails: `@cousj/i18n` (the flat English catalogue, the banned words of 07
  §8.3, the pseudo-locale and the `tk()` key marker); `pnpm i18n:check` (every key the apps use is in
  the catalogue and every catalogue key is used; key names; banned words); the app's ESLint rules
  (no literal text in JSX or visible props, no physical direction styles, no `console`, Supabase only
  through the API client).
- B04b: the app: an Expo SDK 57 app with Expo Router (routes in `src/app`), the About stub (version,
  build, commit, environment), the i18n set-up, `env.ts`, `app.config.ts` and `eas.json` for the four
  profiles; the cleartext plugin (the development build's LAN exception, strict transport security everywhere
  else) and `cleartext-guard`; Jest and React Native Testing Library; the app's type-checked and React hooks
  lint rules; the Android bundle check in CI; ADR 0005. Two advisories fixed (`uuid`, `decode-uri-component`),
  three with no fix accepted until 2026-11-17.
- B04c: `native-guard` (it runs `expo prebuild` for staging and production and checks the generated
  release manifests, network security files, `Info.plist` and privacy manifest); the iOS privacy manifest
  and the export-compliance answer (ADR 0006); the U3 app icon in every form and build look, and the
  splash with USJ's French colour logo, generated from SVG redraws by `pnpm brand:build` with a drift test.
- B00: the UD-READY handover (S0-160): the screen exports and `screen-map.md`, the English copy draft, the
  demo script v0, the accessibility checklist and annotations, the hallway test kit with the clickable
  prototype's link, and the design-doc amendments these rely on.

### Changed

- ESLint 10; the shared ESLint module is `packages/config/eslint.js`, so ESLint 10 never takes it as a
  folder's (empty) config; `@types/node` stays on the Node 24 line.
