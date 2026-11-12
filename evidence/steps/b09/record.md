# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Thu 12 Nov 2026). Fictitious data only.
-->

## Step

Step: B09 · Auth hooks, identity links and roles
Issue: #79
Design: 08 §5.2–§5.7, §5.9, §5.12, §23 P1.2–P1.3; 02 §5.1–§5.3, §6.1, §13.3 P1-DB-2; 03 §1.1–§1.3, §4.9; 06 §5.2–§5.7; B08a review R2-2, R2-3
Lanes on the pull request: none (no screen; Maestro `auth-02` needs B08b's M02, below)

## Goal and scope

Only eligible USJ identities get an account, and privileges come from `user_roles`, never from token user data. Delivered: the six identity tables of 02 §6.1 (`faculties`, `profiles`, `profile_private`, `private.identity_links`, `private.session_sso`, `user_roles`) with RLS, policies and column grants, and `app_settings.updated_by`'s foreign key; `private.is_active_member`, `private.has_role`, `private.in_ride_context` / `rls_in_ride_context` ("self" only), `private.assert_recent_sso`, `private.subject_hash`; the Before User Created hook (B1–B7, B9) and the Custom Access Token hook (C1–C7 with the first-login provisioning), both on in `supabase/config.toml`; `admin_grant_role` / `admin_revoke_role` (admin, 10-minute step-up, reason, not self, active target, audited, last-admin guard); `private.bootstrap_admin` and `infra/scripts/bootstrap-admin.sh --tid --oid`; `private.audit()` now writes `admin` / `moderator` actor kinds; the local allow-lists (`tools/keycloak/auth-gucs.ts`, run by `pnpm dev:up` and the idp suite's global setup); `AUTH_ALLOWED_PROVIDERS` in `infra/compose/.env.example` (name only); the matrix rows and 41 inventory rows. In plain words: the four edge personas that got a session before B09 are now refused at sign-in, an eligible persona gets an account and a token that says whether it is active and staff, and only an admin with a fresh sign-in can hand out roles.

Left out, each recorded in `docs/decisions-log.md` (B09) and the dated B09 amendment of `BUILD-STEPS.md`: hook rule B8 and T-HOOK-BUC-08 (they name `private.banned_subjects`, created in B40; BUILD-STEPS §0 now has the row); `faculties.campus_id` and `profiles.home_campus_id` (they name `campuses`, B11); `private.require_staff`'s MFA check in the role RPCs (B19); the `staff.admin_granted` notification (`private.emit`, B13); Maestro `auth-02` (it needs B08b's M02; the emulator is not used in this lane); the integration-test JWT helper of 09 §4.4 (B09's live tests sign personas in for real, so nothing needs a minted token yet); the canary of B10.

## Brief and concept rows

F-01 and S-01 (evidence added: `tools/keycloak/hooks.int.test.ts`, the two hook pgTAP files), S-02 (planned → in-progress, same evidence).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): `d3c4604` (`test(auth): the B09 hook, identity and role tests, red`; before any rebase; the orchestrator writes the full SHA after its rebase)

Red output of that commit (main's `config.toml`, so no hook; no B09 migration; trimmed to the failing assertions):

```text
=== supabase test db ===
psql:/dev/cousj-wt-b09/supabase/tests/database/04-identity-roles.test.sql:39: ERROR:  relation "public.profiles" does not exist
Failed 158/158 subtests
psql:/dev/cousj-wt-b09/supabase/tests/hooks/05-hook-before-user-created.test.sql:102: ERROR:  function private.hook_before_user_created(jsonb) does not exist
Failed 32/32 subtests
psql:/dev/cousj-wt-b09/supabase/tests/hooks/06-hook-custom-access-token.test.sql:96: ERROR:  function private.hook_custom_access_token(jsonb) does not exist
Failed 48/48 subtests
Files=7, Tests=133 · Result: FAIL

=== (tools) vitest run keycloak/auth-gucs.test.ts ===
Error: Cannot find module './auth-gucs.ts' imported from C:/dev/cousj-wt-b09/tools/keycloak/auth-gucs.test.ts

=== pnpm idp:test ===
     × guest.acct1 (rule B5) is refused at its first sign-in, with the one generic answer, and gets no account
     × foreign.tenant (rule B3) is refused at its first sign-in, with the one generic answer, and gets no account
     × lookalike (rule B6) is refused at its first sign-in, with the one generic answer, and gets no account
     × no.oid (rule B4) is refused at its first sign-in, with the one generic answer, and gets no account
     × signs an eligible persona in: app_status and app_priv from the database, no role claim
     × refuses the ID-token grant: a foreign tenant gets no account, a member no token (08 §5.6; B08a R2-3)
     × refuses an e-mail argument, without touching the database
     × refuses an unknown tid + oid: the person has not signed in yet
     × makes a signed-in persona admin by tid + oid; the next token shows it in app_priv
AssertionError: expected '4a8c801f-4b37-4c91-b292-4b3c58d62512' to be null      (each edge persona got a code)
AssertionError: expected undefined to be 'active' // Object.is equality       (no app_status claim)
AssertionError: expected 200 to be greater than or equal to 400               (the ID-token grant gave foreign.tenant a session)
AssertionError: expected 127 to be 2 // Object.is equality                    (no bootstrap-admin.sh)
      Tests  9 failed | 60 passed (69)
```

The red run reproduces the B08a review's R2-2 (all four edge personas get a code) and shows R2-3 for real: before B09 the ID-token grant gave `foreign.tenant` a session (200).

Changed after the red commit, disclosed (`8640c4c`, test isolation, no assertion weakened): the idp suite signs the same personas in on the same local database, so a pgTAP run after it found their `identity_links` (B9 then refused the Keycloak fixture) and their audit rows. The two hook files now delete the accounts inside their rolled-back transaction, and 04's two audit assertions read the test's own `entity_id`. Two plan counts were set before the red commit from the first green run; one assertion that compared a value with itself was removed before the red commit.

Proofs taken while building (local stack):

```text
--- The Before User Created event as the pinned GoTrue sends it (a capture hook, karim.haddad, fictitious):
    "identities": [], "app_metadata": {"provider": "keycloak", ...},
    "user_metadata": {"iss": ..., "custom_claims": {"oid": ..., "tid": ..., "acct": 0, "roles": ["student"], "xms_edov": true, "given_name": "Karim", ...}}
    (the user.id in the event differs from the id GoTrue then creates; the Custom Access Token event carries
     user_id, claims with session_id, and authentication_method "oauth", then "token_refresh" on a refresh;
     the session row is visible to the hook)
--- Postgres 17: only a superuser sets a custom setting on the database
    psql -U postgres: alter database postgres set app.auth_test_probe = 'a,b';
    ERROR:  permission denied to set parameter "app.auth_test_probe"
    supabase db reset with that line in supabase/seed.sql:
    MigrationSeedError ... permission denied to set parameter "app.auth_test_probe" (SQLSTATE 42501)
    (a value set by supabase_admin does not survive supabase db reset either)
--- What the app receives (scratch probe, statuses only):
    karim.haddad   callback -> code; exchange 200; claims app_status active, app_priv []; refresh 200
    foreign.tenant callback -> error=access_denied, error_description=not_eligible (no code)
    guest.acct1, lookalike, no.oid: the same
    db log: cousj.auth.refused hook=before_user_created rule=B3|B4|B5|B6 provider=keycloak (no e-mail, no name)
--- bootstrap-admin.sh by hand
    --email karim@net.demo.usj.test -> "an e-mail is never an argument ..." exit=2
    --tid x --oid y                  -> "--tid must be the tenant id, a UUID" exit=2
    unknown tid + oid               -> ERROR:  not_found / HINT:  errors.not_found  exit=3
--- Planted mutants, each on a fresh db reset (then reset again):
    claims_eligible -> true, in_ride_context -> true:
      04-identity-roles Failed 5 (99-100, 102-103, 117); 06-hook-custom-access-token Failed 3 (31-33)
    auth_allowed -> true, assert_recent_sso -> no check:
      04-identity-roles Failed 5 (122-126); 05-hook-before-user-created Failed 11; 06 Failed 3 (31-32, 45)
--- Who may execute what (after the migration):
    supabase_auth_admin: private.hook_before_user_created(jsonb), private.hook_custom_access_token(jsonb); no table
    authenticated: get_public_config(), admin_grant_role, admin_revoke_role, private.rls_in_ride_context(uuid)
    anon: get_public_config()
--- The ID-token grant for an existing member: GoTrue rewrites the identity from Keycloak's ID token, which
    carries none of the flat claims (userinfo only, 01 §8.2), so C2 refuses it (403 not_eligible); the app's
    own sign-in restores the identity (asserted in hooks.int.test.ts).
```

Green before `pnpm verify` (Thu 12 Nov 2026, on `8640c4c`, after `supabase db reset`):

```text
pnpm lint: ok · pnpm typecheck: ok · pnpm format:check: ok · docs:check: ok (rcm 115 rows, 32 features, generated docs up to date)
i18n:check: ok · tokens:check: ok · env:check: ok (5 example files, 132 names, no values) · profile-guard: OK
sql-conventions: OK (4 migrations) · no-skipped-tests: OK (69 test files) · stack-parity: OK · gitleaks-branch: no leaks found
cleartext-guard: OK
pnpm test:
  packages/i18n test:       Tests  5 passed (5)
  packages/design-tokens test:       Tests  465 passed (465)
  apps/console test:       Tests  39 passed (39)
  apps/mobile test: Test Suites: 12 passed, 12 total   Lines        : 100% ( 86/86 )
  tools test:       Tests  599 passed (599)   Lines        : 96.16% ( 1381/1436 )   Branches     : 90.77% ( 984/1084 )
pnpm db:test: Files=7, Tests=371 · Result: PASS
pnpm db:lint: No schema errors found
pnpm db:advisors: OK (splinter fccca4b, 15 lints, none blocking)
pnpm idp:test:
  auth-gucs: set the local allow-lists and restarted GoTrue
  ✓ keycloak/gotrue.int.test.ts (8 tests)
  ✓ keycloak/hooks.int.test.ts (9 tests)
  ✓ keycloak/claims.int.test.ts (52 tests)
      Tests  69 passed (69)
```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): VERIFY_PENDING

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
VERIFY_PENDING
```

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [ ] Pass 2 review, round 1: `/code-review high` was run on `e7f77c1..HEAD` from this session; its forked run returned no finding to the session, so nothing is recorded from it. The independent Claude reviewer's review (S0-162) is still to be done by the orchestrator. This session's own checks are above (mutants, privilege audit) and below
- [ ] Pass 2 review, round 2 on the fixed diff: required (security-critical: the card's header, and the paths `supabase/**`, `security/rls-matrix.yaml`, `security/rpc-matrix.yaml`, `infra/scripts/**`, `tools/**/vitest*`): to be done
- [ ] Pass 2 `/security-review` with the independent cross-check: required (security-critical): to be done
- [ ] Pass 3 verify: `pnpm verify` is run by the orchestrator (VERIFY_PENDING)
- [x] Pass 4 document and evidence: `docs/decisions-log.md`, `CHANGELOG.md`, `docs/AI-USAGE.md`, `docs/steps-status.yaml` and the generated `docs/steps.md`, `docs/rcm.yaml` (F-01, S-01, S-02), `docs/data-inventory.yaml` (41 rows), the generated configuration reference, the dated notes in `BUILD-STEPS.md` (B09 card, §0 forward references) and 08 §5.5
- Review record: below

## Review record

### This session's own review (before the independent rounds)

- **The Before User Created hook cannot read `auth.identities`** (the identity does not exist yet) and its event has `identities: []`: B1–B9 read `user.app_metadata.provider`, `user.email` and `user.user_metadata.custom_claims` as GoTrue sends them. Why this is safe: the hook runs before the user exists, so no member can have edited that metadata, and the ID-token grant's claims come from a signed IdP token; every token is checked again from `auth.identities` (C1–C3), refreshes included (pgTAP: CAT-02, the pre-B09 users of R2-2; live: the ID-token grant). This departs from 08 §5.2's "never from `user_metadata`" for the creation hook only; 08 §5.5 carries the dated note. For the student.
- **`pnpm db:test` after `pnpm idp:test` on the same database:** B03c's `02-audit-log` asserts that the first audit row links to the genesis hash, and the idp suite's bootstrap test writes a `role.bootstrap` row (the audit log is append-only), so a second `pnpm db:test` without `pnpm db:reset` fails that one assertion (seen locally: `02-audit-log.test.sql (Tests: 55 Failed: 1)`). CI is unaffected (the `db` and `idp` jobs have their own stacks), and `pnpm verify` runs `db:test` before `idp:test`. Not fixed: it needs either B03c's test to change (a test written earlier) or the live bootstrap test to go. For the student; the database is left reset at the end of this session.
- **Concurrency of the last-admin guard:** `admin_revoke_role` locks every admin row before it counts, so two admins revoking each other cannot both pass.

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#79)
- [x] A2 Only files this step needs; no drive-by refactor (`private.audit()` is re-created with the same body plus the actor kind B03c left for B09)
- [x] A3 No new dependency (pgcrypto's `hmac` and Supabase Vault ship with the image)
- [x] A4 Design followed; deviations recorded (decisions log B09; BUILD-STEPS B09 and §0; 08 §5.5 note)

### B. Tests

- [x] B1 Unit tests: `tools/keycloak/auth-gucs.test.ts`
- [x] B2 pgTAP: `supabase/tests/database/04-identity-roles.test.sql` (158), `supabase/tests/hooks/05-hook-before-user-created.test.sql` (32), `06-hook-custom-access-token.test.sql` (48); matrix rows in `security/rls-matrix.yaml` and `security/rpc-matrix.yaml`; the generator is B10's, so nothing is generated yet
- [x] B3 Integration: `tools/keycloak/hooks.int.test.ts` (the app's PKCE path through both hooks, the refresh, the ID-token grant, the bootstrap script)
- [ ] B4 Maestro `auth-02`: not done (needs B08b's M02 and the emulator, which this lane may not use)
- [x] B5 Negative tests: every hook rule, malformed events, missing allow-lists, PT-BFLA-01, MOD and member on the role RPCs, stale and foreign step-up sessions, reason bounds, self-action, last admin, unknown and inactive targets, e-mail and malformed script arguments
- [x] B6 N/A: no golden data

### C. Regression

- [ ] C1 `pnpm verify`: VERIFY_PENDING (the orchestrator runs it)
- [ ] C2 Latest nightly on main: to be linked by the orchestrator
- [x] C3 No test deleted, skipped or weakened (the isolation change of `8640c4c` is disclosed above)

### D. Compatibility (tier: T-min; no screen)

- [x] D1 N/A: no screen
- [x] D2 N/A: no Maestro flow ran (B4)
- [x] D3 N/A: not native-affecting
- [x] D4 N/A: no client flow changed
- [x] D5 No tagged app build exists; the refused sign-in answer (`access_denied`, `not_eligible`) is what B08b's M02 handles (05 §4.4)

### E. Accessibility

- [x] X1–X4 N/A: nothing drawn; `tokens:check` green

### F. Security and privacy

- [x] F1 N/A: `pnpm security:all` does not exist yet
- [x] F2 08 §23.1 checklist below
- [x] F3 (this step's share) P1.2: both hooks, `identity_links`, the session rules (C5) and the step-up helper; T-HOOK-* green except T-HOOK-BUC-08 (B40); the Entra-shaped fixture passes both hooks. P1.3: `user_roles`, `has_role`, the role RPCs (step-up, audit), the bootstrap script; matrix rows; PT-BFLA-01 green. The config check is B10's
- [ ] F4 Security-critical: round 2 and `/security-review` with the independent cross-check: to be done

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → RLS on, matrix rows, `data-inventory.yaml` row (purpose, basis, visibility, retention)
- [x] New function → `security definer` template, `revoke … from public, anon`, `rpc-matrix.yaml` row; rate limit and idempotency key N/A (admin-only, a repeat is refused with `already_has_role` / `invalid_state`)
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (the e-mail domain is B6's defence in depth at creation and the badge, which grants nothing; roles are read live from `user_roles`)
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate: fictitious personas, fake tenants, `.test` domains (the production profile's shape uses stand-ins); the Vault key in pgTAP is a fictitious value inside a rolled-back transaction
- [x] Logs checked for personal data: the hooks log the rule, the provider and an SQLSTATE only
- [ ] Dossier section and the 08 §2 matrix evidence path: not updated (BR-01.2's `pgtap.txt` comes with the dossier build)

### G. Docs

- [x] G1 Docs per 09 §3.6; `pnpm docs:gen` run (configuration reference, `docs/steps.md`)
- [x] G2 rcm.yaml evidence paths; `docs/steps-status.yaml` (`status: in-progress`, notes); CHANGELOG "Unreleased"
- [x] G3 No visible string added; `i18n:check` green. The new error codes (`not_eligible`, `reason_required`, `self_action_forbidden`, `target_not_active`, `already_has_role`, `last_admin`) get their `errors.<code>` strings when an app or console screen first uses them (the i18n check refuses unused keys)

### H. Evidence

- [x] H1 N/A: backend step, no clip
- [x] H2 Every output above is pasted from a real run

## Phone check (over USB)

N/A: no screen in this step.

## Notes for the reviewer

- Open questions for the student: (1) B8 and T-HOOK-BUC-08 moved to B40, or `private.banned_subjects` brought forward into B09? (2) the creation hook reading the event's `user_metadata` (above); (3) the local allow-lists from `tools/keycloak/auth-gucs.ts` instead of the seed; (4) the `02-audit-log` / live bootstrap interaction; (5) the role RPCs without MFA until B19; (6) whether `app_priv` should also require onboarding, like `has_role`; (7) whether the hook fixtures may use USJ's real tenant id and `usj.edu.lb` addresses for the production profile (they use stand-ins now, per CLAUDE.md).
- The step is larger than 09 §1.3's ~600-line guide (about 700 lines of migration and script, 600 of pgTAP and tests, 450 of inventory rows); it was not split, because the hooks, the tables they provision and the role RPCs are only useful together.
