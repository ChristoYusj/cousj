# at1-entra-preflight

Preflight checks and the runbook for wiring our Entra test directory into staging (AT-1, part 1).

## CHANGELOG

### Added

- AT-1: `preflight.sh` checks the Entra test directory while `AZURE_ENABLED=true`: the client id, the secret value
  (not the portal's secret ID), a tenant URL of one lower-case tenant listed in `AUTH_ALLOWED_TIDS`, and `azure` in
  `AUTH_ALLOWED_PROVIDERS`; it names variables, never values. The runbook `docs/runbooks/entra-test-directory.md`
  gives the student's steps (directory, six fictitious users, app registration, secret, `.env` names).

### Fixed

- AT-1: design 08 §5.1 gave the Azure tenant URL as `…/<tenant-id>/v2.0`; GoTrue builds its own `/oauth2/v2.0/…`
  paths from the URL and expects `<URL>/v2.0` as the issuer, so the setting ends at the tenant id.

## AI-USAGE

| Date            | Step | What was done                                                                                                                          |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | AT-1 | Cloud thread (Claude Sonnet): red tests first, then the preflight checks, the runbook and the 08 §5.1 URL fix; reviews as the PR says. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Recorded in full |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thu 17 Dec 2026 | AT-1 | Decided by Claude: `AZURE_TENANT_URL` is `https://login.microsoftonline.com/<tenant-id>` with no `/v2.0` and no trailing slash. The brief and 08 §5.1 said `/v2.0`, but the pinned GoTrue's `azure.go` sets `AuthURL` to `<URL>/oauth2/v2.0/authorize` and the expected issuer to `<URL>/v2.0`, and Supabase's Azure page and 01 §6.2 give no suffix; the suffix would send the sign-in to a missing page. Preflight refuses `/v2.0`, `common`, `organizations`, a trailing slash, an upper-case id and a tenant not in `AUTH_ALLOWED_TIDS`. The client secret expiry is 90 days (the shortest preset covering 18 Jan 2027 from 18 Dec 2026), not 01 §8.3's 6 months. Not run against a real directory: the acceptance run after B48 proves the sign-in. |                  |

## steps-status

```yaml
steps:
  AT-1:
    status: in-progress
    notes: 'part 1: preflight checks for AZURE_ENABLED and the tenant, the runbook entra-test-directory.md and the 08 §5.1 tenant URL fix; the student sets up the directory (Fri 18 Dec); the acceptance run (both sign-ins, edge personas refused, production-mode preflight) comes after B48'
```
