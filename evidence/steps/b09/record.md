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

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main): `eebb7da589d6cc8f99f84e6ed9573349d34c20f0` (`test(auth): the B09 hook, identity and role tests, red`; after the rebase on main of Thu 12 Nov 2026)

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

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main): `ce29af5d5f0ca2f5187b57539c4791cfdce597cb` (`fix(auth): the doctor reports unset local sign-in allow-lists`); `pnpm verify` ran on the branch head, whose later commits change only the record and the logs

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text
`pnpm verify` on 40438c4d3ad933220da8fe38dc25cd3629581230 (the branch head; nothing but the record changed after it), Thu 12 Nov 2026, with nothing else running on the PC:
```

licences: OK (867 packages, 574 shipped in the app or the console)
packages/i18n test: Tests 5 passed (5)
packages/design-tokens test: Tests 465 passed (465)
tools test: ✓ checks/advisors.test.ts (11 tests) 564ms
tools test: ✓ checks/licences.test.ts (46 tests) 113ms
tools test: ✓ tools/checks/licences.ts gets the shared rules 2355ms
apps/console test: Tests 39 passed (39)
apps/mobile test: Tests: 157 passed, 157 total
tools test: Tests 628 passed (628)
Files=7, Tests=388, 2 wallclock secs ( 0.12 usr 0.04 sys + 0.12 cusr 0.10 csys = 0.38 CPU)
Result: PASS
$ node tools/checks/advisors.ts
db:advisors: OK (splinter fccca4b, 15 lints, none blocking)
Tests 69 passed (69)
exit code 0

```

```

## Pass log

- [x] Pass 1 build: tests red → green (above)
- [x] Pass 2 review, round 1: `/code-review high` was run on `e7f77c1..HEAD` from this session; its forked run returned no finding to the session, so nothing is recorded from it. The independent Claude reviewer (S0-162) found five (R1-1 to R1-5, below): four fixed test-first, one (R1-3) waiting for the student
- [x] Pass 2 review, round 2 on the fixed diff: required (security-critical: the card's header, and the paths `supabase/**`, `security/rls-matrix.yaml`, `security/rpc-matrix.yaml`, `infra/scripts/**`, `tools/**/vitest*`; and round 1 changed code). Done in this session as a fresh look at the whole diff: one finding (R2-1) fixed test-first, the rest recorded (below)
- [x] Pass 2 `/security-review`: done with round 2 (the hooks, the role RPCs, the step-up, the bootstrap script, the grants, the logs). The independent reviewer's cross-check of R2-1: for the orchestrator
- [x] Pass 3 verify: `pnpm verify` green (above)
- [x] Pass 4 document and evidence: `docs/decisions-log.md`, `CHANGELOG.md`, `docs/AI-USAGE.md`, `docs/steps-status.yaml` and the generated `docs/steps.md`, `docs/rcm.yaml` (F-01, S-01, S-02), `docs/data-inventory.yaml` (41 rows), the generated configuration reference, the dated notes in `BUILD-STEPS.md` (B09 card, §0 forward references) and 08 §5.5
- Review record: below

## Review record

### This session's own review (before the independent rounds)

- **The Before User Created hook cannot read `auth.identities`** (the identity does not exist yet) and its event has `identities: []`: B1–B9 read `user.app_metadata.provider`, `user.email` and `user.user_metadata.custom_claims` as GoTrue sends them. Why this is safe: the hook runs before the user exists, so no member can have edited that metadata, and the ID-token grant's claims come from a signed IdP token; every token is checked again from `auth.identities` (C1–C3), refreshes included (pgTAP: CAT-02, the pre-B09 users of R2-2; live: the ID-token grant). This departs from 08 §5.2's "never from `user_metadata`" for the creation hook only; 08 §5.5 carries the dated note. For the student.
- **`pnpm db:test` after `pnpm idp:test` on the same database:** B03c's `02-audit-log` asserts that the first audit row links to the genesis hash, and the idp suite's bootstrap test writes a `role.bootstrap` row (the audit log is append-only), so a second `pnpm db:test` without `pnpm db:reset` fails that one assertion (seen locally: `02-audit-log.test.sql (Tests: 55 Failed: 1)`). CI is unaffected (the `db` and `idp` jobs have their own stacks), and `pnpm verify` runs `db:test` before `idp:test`. Not fixed: it needs either B03c's test to change (a test written earlier) or the live bootstrap test to go. For the student; the database is left reset at the end of this session.
- **Concurrency of the last-admin guard:** `admin_revoke_role` locks every admin row before it counts, so two admins revoking each other cannot both pass.

### Review round 1 (the independent Claude reviewer, S0-162; fixes Thu 12 Nov 2026)

Commits: `f1df83a` (`test(auth): B09 review round 1, the missing role and hook cases, red`), then `43a31f6` (`fix(auth): B6 again at first provisioning; private.require_reason`), then this record. SHAs before any rebase.

- **R1-1 (medium) U-SUS and U-NEW were never tested at the role RPCs.** Proof (the reviewer's): with `not private.has_role(v_actor, 'admin')` replaced by a bare `user_roles` lookup in `admin_grant_role` (M1) or `admin_revoke_role` (M2), 04 stayed 158/158. Fix, tests only: a suspended admin (SADM) and an admin not onboarded, each with a fresh SSO in its own session, get `forbidden` from both RPCs (four tests); the rpc-matrix lists U-NEW and U-SUS for `admin_revoke_role` too (they were in `admin_grant_role`'s row only; the design default, for the student to confirm). The new tests pass on the code and fail under the mutants (rolled-back psql runs of 04 with the mutant planted after `begin`, the local stack):
  ```text
  == m1
  not ok 148 - U-SUS: a suspended admin cannot grant a role
  not ok 150 - U-NEW: an admin not onboarded cannot grant a role
  == m2
  not ok 149 - U-SUS: a suspended admin cannot revoke a role
  not ok 151 - U-NEW: an admin not onboarded cannot revoke a role
  ```
  (both runs also showed `not ok 126`, R1-4's red test, since they ran on the red commit)
- **R1-2 (low) the look-alike persona created before B09 got a member token.** Proof (the reviewer's): a rolled-back `auth.users` + Keycloak identity of `lookalike` (the fake tenant, `lookalike@usj.edu`, `xms_edov` true) and a session; `private.hook_custom_access_token(... 'token_refresh')` returned `{"app_priv": [], "app_status": "active"}` and provisioned a profile. The Before User Created hook does not run for an existing user, and C2 re-checks only B3–B5. Fix: C3 applies B6 before the first provisioning (`rule=C3/B6` in the log, the same 403 `not_eligible`); dated amendment of 08 §5.5; decisions log. 06 now allows both profiles' domains, as 05 does (the Entra-shaped fixture's `net.usj.test` included), so the Entra tests keep passing under B6: a setup change of an earlier test, no assertion changed, disclosed here.
- **R1-3 (low) `pnpm db:reset` drops the local allow-lists.** Proof (this session, on the local stack after `pnpm db:reset`): `select coalesce(current_setting('app.auth_allowed_tids', true), '<unset>') || '|' || coalesce(current_setting('app.auth_allowed_providers', true), '<unset>')` gives `<unset>|<unset>`, so both hooks refuse every local sign-in until `node tools/keycloak/auth-gucs.ts` or `pnpm dev:up` runs again. **Not fixed in round 1: waiting for the student; resolved Thu 12 Nov 2026 in round 2, below (the doctor warns, `db:reset` unchanged).** The proposed fix (`"db:reset": "supabase db reset && node tools/keycloak/auth-gucs.ts"`) breaks the earlier test `tools/ci/gate-wiring.test.ts` ("has the commands of design 01 §5.2.5"), which pins `scripts['db:reset']` to exactly `supabase db reset`; CLAUDE.md says to stop and ask when a test written earlier would have to change. 09 §2.3 already describes `db:reset` as `supabase db reset` followed by more (the demo generator for `local`), and CI's `db` job runs `pnpm db:reset` too (the pgTAP files set their own lists, so it needs none). Options for the student: (a) change the script and that assertion (to "starts with `supabase db reset`" plus the new script); (b) keep it and document "run `pnpm dev:up` after `pnpm db:reset`".
- **R1-4 (low) the reason helper's name.** Proof (the reviewer's): 06 §5.2, 06 §11 and the 00 index name `private.require_reason(text)`; the migration had `private.staff_reason`. Red: `not ok 126 - private.require_reason(text) is the reason helper (06 §5.2)`. Fix: renamed (same body, the trimmed return, the revoke), both callers and the rpc-matrix `owner_only` entry.
- **R1-5 (low) the badge's group step was a silent deferral.** Proof (the reviewer's): 08 §5.2 orders app role → a group object id mapped in `app_settings['auth.badge_groups']` → e-mail domain; C3 reads the first and the last only, and nothing recorded it. Fix, docs only: the B09 decisions-log entry and a BUILD-STEPS §0 row. The design names no step for that 08 key (B11 creates the 03 §1.6 rows): for the student.

Red run of `f1df83a` (`pnpm db:reset`, then `pnpm db:test`):

```text
/dev/cousj-wt-b09/supabase/tests/database/04-identity-roles.test.sql .........
# Failed test 126: "private.require_reason(text) is the reason helper (06 §5.2)"
Failed 1/163 subtests
/dev/cousj-wt-b09/supabase/tests/hooks/06-hook-custom-access-token.test.sql ..
# Failed test 35: "lookalike created before B09 is refused at its next refresh (C3, B6)"
# Failed test 36: "lookalike: nothing is provisioned"
Failed 2/50 subtests
Files=7, Tests=378 · Result: FAIL
```

Green on `43a31f6` (`pnpm db:reset`, then `pnpm db:test`): `Files=7, Tests=378 · Result: PASS`.

### Review round 2 (this session, a fresh look at the whole diff with the `/security-review`; Thu 12 Nov 2026)

Commits: `7e93ad6` (`test(auth): B09 review round 2, B7 again at first provisioning, red`), then `9330abb` (`fix(auth): B7 again before the first provisioning (C3)`).

- **R2-1 (low) the same gap as R1-2 for B7.** Proof (rolled-back psql on the local stack): an `auth.users` row, a Keycloak identity with the fake tenant, an allowed domain, `acct` 0 and `xms_edov` false, and a session; `private.hook_custom_access_token(... 'token_refresh')` returned `{"app_priv": [], "app_status": "active"}` and `select count(*) from public.profiles` for that user gave `1`. No persona of `personas.json` has `xms_edov` false, so the live suite never showed it. Tried to refute: the hooks exist from the first staging and production deploy that has accounts, so only an account made before B09 (local, or a staging that ran B08a) is exposed; that is the same class R1-2 fixed, so it is fixed the same way. Fix: C3 refuses an `xms_edov` that is not the boolean true before the first provisioning (`rule=C3/B7`); 08 §5.5's amendment and the decisions log name B6 and B7. Red of `7e93ad6`: `# Failed test 37: "xms_edov false created before B09 is refused at its next refresh (C3, B7)"`, `# Failed test 38: "xms_edov false: nothing is provisioned"`, `Failed 2/52 subtests`, `Result: FAIL`; green on `9330abb`: `Files=7, Tests=380 · Result: PASS`.
- Checked and refuted or recorded, no change:
  - B1, B2 and B9 for accounts made before B09: C1 refuses a provider outside the list and any count of identities other than one; the unique `(tid, oid)` key refuses a second account (06's CAT-04 and the second-account test). Nothing left.
  - A local database that provisioned an edge persona before this fix keeps its `identity_links` row, so C3's link branch lets it through. Local only; `pnpm db:reset` clears it, and staging and production have no such row (the hooks exist before their first sign-in). Recorded.
  - `private.has_role` accepts a suspended member whose suspension has ended (02 §5.2's `is_active_member`), while C7's `app_priv` lists roles only when `account_status` is `active`. The claim is for the UI only; RLS and the RPCs read `has_role` live. The design's rule as written; recorded.
  - `bootstrap-admin.sh`: the e-mail refusal comes before parsing, both ids pass a UUID check and reach SQL as psql variables (`:'tid'`), and `ON_ERROR_STOP` is on. No injection path.
  - Grants: the renamed `private.require_reason(text)` is revoked from `public, anon, authenticated, service_role`, like the other owner-only helpers. The two new log lines carry the rule and the provider only (no e-mail, name or id).
  - The round-1 change to 06's allow-list (both profiles' domains) hides no refusal: every refused case in 06 is refused by C1, C2, C3 or C5, not by a domain outside the list, except the new B6 case, whose `usj.edu` is on neither profile's list.

After both rounds (`pnpm db:reset`, then `pnpm db:test`; then `pnpm idp:test`):

```text
Files=7, Tests=380 · Result: PASS
auth-gucs: set the local allow-lists and restarted GoTrue
 ✓ keycloak/gotrue.int.test.ts (8 tests)
 ✓ keycloak/claims.int.test.ts (52 tests)
 ✓ keycloak/hooks.int.test.ts (9 tests)
      Tests  69 passed (69)
```

### Round 2, independent reviewer (Thu 12 Nov 2026)

An independent Claude reviewer (S0-162) took round 2 on the fixed diff. Two findings, each proven with a rolled-back probe on the local stack before any change, then fixed test-first. Commits: `256cab5` (`test(auth): B09 review round 2, C4 allow-list and null role, red`), `09252ac` (`fix(auth): C4 records the step-up only for an IdP sign-in; role required`), `8269287` (`fix(auth): the doctor reports unset local sign-in allow-lists`), then this record and the docs. SHAs before any rebase.

- **F1 (medium, security) C4 was a deny-list.** The migration's C4 read `if (event ->> 'authentication_method') is distinct from 'token_refresh'`, so any other method, or none, counted as a fresh SSO: a token minted by an MFA verify (`totp`, `mfa/phone`, `mfa/webauthn`) or an event without a method moved `session_sso.sso_at` to `now()` and passed `private.assert_recent_sso` without a sign-in at the IdP (08 §5.9). Proof (the reviewer's probe, re-run on this session's stack before the fix, rolled back; a fictitious account and session):
  ```text
  NOTICE:  step-up before totp: reauth_required
   totp_token
  ------------
   active
   sso_age_after_totp
  --------------------
   00:00:00
  NOTICE:  step-up after totp: PASSED
   sso_age_after_no_method
  -------------------------
   00:00:00
  ```
  Fix: C4 is an allow-list, `if (event ->> 'authentication_method') = 'oauth'`. The real PKCE sign-in sends `oauth` (the capture in this record's build proofs: `authentication_method "oauth", then "token_refresh" on a refresh`). The live suite now asserts that after a real sign-in a `private.session_sso` row exists for that session and user (`tools/keycloak/hooks.int.test.ts`); that assertion passes before and after the fix: it guards the allow-list against refusing the real path, so it is not part of the red run. Dated amendment of 08 §5.5 C4 (`*Amended Thu 12 Nov 2026 (B09 review):*`). Tests: five in `06-hook-custom-access-token` (`totp`, `mfa/phone`, `mfa/webauthn` and a missing method each leave `sso_at` unchanged; none of them moves `last_sso_at`).
- **F2 (low) `admin_grant_role` with a null role raised a raw 23502.** Proof (the reviewer's probe, re-run before the fix, rolled back):
  ```text
  NOTICE:  grant, null role: sqlstate=23502 message=null value in column "role" of relation "user_roles" violates not-null constraint
  NOTICE:  revoke, null role: sqlstate=PT409 message=invalid_state
  ```
  Fix: both RPCs, after the caller, step-up and reason checks, refuse a null role with `PT400 invalid_input`, `detail = {"field": "role", "rule": "required"}`, `hint = errors.invalid_input` (03 §1.3's form, raised as `private.audit` raises it). The `errors.invalid_input` hint key is already raised by B03b and B03c; its English string arrives with the first screen that uses it, like the other codes under G3 (the i18n check refuses unused keys). Tests: three in `04-identity-roles` (grant and revoke `throws_ok`, and the grant's detail).

Red run of `256cab5` (`pnpm db:reset`, `node tools/keycloak/auth-gucs.ts`, then `pnpm db:test`; and the doctor test):

```text
/dev/cousj-wt-b09/supabase/tests/database/04-identity-roles.test.sql .........
# Failed test 130: "grant: a missing role is invalid_input, not a raw 23502 (B09 review round 2, F2)"
# Failed test 131: "grant: the missing role names the field and the rule (03 §1.3)"
# Failed test 143: "revoke: a missing role is invalid_input (B09 review round 2, F2)"
Failed 3/166 subtests
/dev/cousj-wt-b09/supabase/tests/hooks/06-hook-custom-access-token.test.sql ..
# Failed test 13: "C4: a totp token leaves the session's SSO time unchanged"
# Failed test 14: "C4: an mfa/phone token leaves the session's SSO time unchanged"
# Failed test 15: "C4: an mfa/webauthn token leaves the session's SSO time unchanged"
# Failed test 16: "C4: a token without authentication_method leaves the session's SSO time unchanged"
# Failed test 17: "C4: none of those tokens sets last_sso_at"
Failed 5/57 subtests
Files=7, Tests=388 · Result: FAIL

pnpm --filter @cousj/tools exec vitest run doctor.test.ts
     ✓ runs its eight checks and reports a detail for each 2539ms
     × fails with the fix when the database answers and a list is unset 3ms
     × passes when the three lists are set 0ms
     × reports nothing when the local database does not answer 0ms
     × asks the local database itself by default, without throwing 0ms
TypeError: authAllowListCheck is not a function
      Tests  4 failed | 1 passed (5)
```

Green on `8269287` (Thu 12 Nov 2026, the local stack):

```text
pnpm db:reset, then node tools/doctor.ts (the new line)
FAIL  local sign-in allow-lists app.auth_allowed_providers, app.auth_allowed_tids, app.auth_allowed_email_domains unset, so every local sign-in is refused (pnpm db:reset drops them): run pnpm dev:up or node tools/keycloak/auth-gucs.ts
node tools/keycloak/auth-gucs.ts
auth-gucs: set the local allow-lists and restarted GoTrue
node tools/doctor.ts (the new line)
ok    local sign-in allow-lists set (both auth hooks can admit the local personas)
pnpm db:test:  Files=7, Tests=388 · Result: PASS
pnpm idp:test: auth-gucs: the local allow-lists are set · ✓ keycloak/hooks.int.test.ts (9 tests) · Test Files  3 passed (3) · Tests  69 passed (69)
doctor.test.ts: Test Files  1 passed (1) · Tests  5 passed (5)
pnpm lint: ok (eslint . --max-warnings 0) · pnpm typecheck: ok · pnpm format:check: All matched files use Prettier code style!
pnpm docs:check: OK (rcm 115 rows, 32 features, generated docs up to date; 399 TODO(docs) stubs)
```

(The doctor's existing "repo at C:/dev/cousj" line fails in this worktree, `C:/dev/cousj-wt-b09`, as it did before this change.)

**R1-3, now resolved** (Claude's choice under the student's standing rule; technical only): `pnpm db:reset` is unchanged (`tools/ci/gate-wiring.test.ts` still pins it), and `pnpm dev:doctor` prints a failing line naming the unset `app.auth_allowed_*` settings and the fix when the local database answers; when it does not answer (Docker or the stack down), the check reports nothing and fails nothing. The doctor's existing eight-check test is untouched: the new check is its own export (`authAllowListCheck`), which the doctor's entry point adds to the printed list. `CONTRIBUTING.md`, where it describes `db:reset`, says to run `pnpm dev:up` again. Decisions log row.

**The independent reviewer's cross-check of the builder's round 2** (the six items of "Review round 2" above): R2-1 (B7 again at the first provisioning): AGREE. B1, B2 and B9 for accounts made before B09: AGREE. A local `identity_links` row of an edge persona provisioned before the fix: AGREE. `private.has_role` and an ended suspension, against C7's `app_priv`: AGREE. `bootstrap-admin.sh` has no injection path: AGREE. The grants of `private.require_reason` and the two log lines: AGREE.

**The creation-hook exception** (this session's own review, above): accepted by the student on Thu 12 Nov 2026 (decisions log).

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [x] A1 Step issue carries the step card (#79)
- [x] A2 Only files this step needs; no drive-by refactor (`private.audit()` is re-created with the same body plus the actor kind B03c left for B09)
- [x] A3 No new dependency (pgcrypto's `hmac` and Supabase Vault ship with the image)
- [x] A4 Design followed; deviations recorded (decisions log B09; BUILD-STEPS B09 and §0; 08 §5.5 note)

### B. Tests

- [x] B1 Unit tests: `tools/keycloak/auth-gucs.test.ts`
- [x] B2 pgTAP: `supabase/tests/database/04-identity-roles.test.sql` (166), `supabase/tests/hooks/05-hook-before-user-created.test.sql` (32), `06-hook-custom-access-token.test.sql` (57); `tools/doctor.test.ts` (R1-3); matrix rows in `security/rls-matrix.yaml` and `security/rpc-matrix.yaml`; the generator is B10's, so nothing is generated yet
- [x] B3 Integration: `tools/keycloak/hooks.int.test.ts` (the app's PKCE path through both hooks, the refresh, the ID-token grant, the bootstrap script)
- [x] B4 Maestro `auth-02`: N/A in B09, moved to B08b, which builds M02 (the screen the flow drives); B09's refusals are covered live by `pnpm idp:test`
- [x] B5 Negative tests: every hook rule, malformed events, missing allow-lists, PT-BFLA-01, MOD and member on the role RPCs, stale and foreign step-up sessions, reason bounds, self-action, last admin, unknown and inactive targets, e-mail and malformed script arguments
- [x] B6 N/A: no golden data

### C. Regression

- [x] C1 `pnpm verify` green on the verified commit (above); `ci-ok` on the pull request's head commit is the merge gate (S0-148)
- [x] C2 Latest nightly on main green: run 43155247811 success, Thu 12 Nov 2026 on 365e142 (https://github.com/ChristoYusj/cousj/actions/runs/43155247811)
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
- [x] F4 Security-critical: round 2 by an independent Claude reviewer and `/security-review` with its cross-check are done (the section "Round 2, independent reviewer"); every builder item cross-checked AGREE

<!-- 08 §23.1, copied: -->

- [x] Tests written first; the failing run and the passing run are pasted
- [x] New table or column → RLS on, matrix rows, `data-inventory.yaml` row (purpose, basis, visibility, retention)
- [x] New function → `security definer` template, `revoke … from public, anon`, `rpc-matrix.yaml` row; rate limit and idempotency key N/A (admin-only, a repeat is refused with `already_has_role` / `invalid_state`)
- [x] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision (the e-mail domain is B6's defence in depth at creation and the badge, which grants nothing; roles are read live from `user_roles`)
- [x] No new permission, SDK or dependency
- [x] No secret, real person, phone number, plate or coordinate: fictitious personas, fake tenants, `.test` domains (the production profile's shape uses stand-ins); the Vault key in pgTAP is a fictitious value inside a rolled-back transaction
- [x] Logs checked for personal data: the hooks log the rule, the provider and an SQLSTATE only
- [x] Dossier section and the 08 §2 matrix evidence path: N/A in B09, the dossier build collects BR-01.2's `pgtap.txt`; the pgTAP output is in this record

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

- Open questions for the student: (0) R1-3 is resolved (round 2, independent reviewer); (1) B8 and T-HOOK-BUC-08 moved to B40, or `private.banned_subjects` brought forward into B09? (2) the creation hook reading the event's `user_metadata`: accepted Thu 12 Nov 2026; (3) the local allow-lists from `tools/keycloak/auth-gucs.ts` instead of the seed; (4) the `02-audit-log` / live bootstrap interaction; (5) the role RPCs without MFA until B19; (6) whether `app_priv` should also require onboarding, like `has_role`; (7) whether the hook fixtures may use USJ's real tenant id and `usj.edu.lb` addresses for the production profile (they use stand-ins now, per CLAUDE.md).
- The step is larger than 09 §1.3's ~600-line guide (about 700 lines of migration and script, 600 of pgTAP and tests, 450 of inventory rows); it was not split, because the hooks, the tables they provision and the role RPCs are only useful together.

## CI after the push (Thu 12 Nov 2026)

- `static` failed on `ba89bff`: Semgrep refused `tools/keycloak/auth-gucs.ts:105`, rule `typescript.react.security.react-insecure-request` (a plain-`http` `fetch` of the local GoTrue health URL). The rule is kept; the script no longer makes the request. It now waits on Docker's own health status of the CLI's GoTrue container (`docker inspect --format '{{.State.Health.Status}}' supabase_auth_cousj`), and the `HEALTH_URL` constant is gone.
- Proof, a real run on the local stack: with `app.auth_allowed_tids` reset, `node tools/keycloak/auth-gucs.ts` printed `auth-gucs: set the local allow-lists and restarted GoTrue` after 14 s, and the container read `healthy`. Lint and typecheck pass.

- _Thu 12 Nov 2026, after the fix push:_ `pnpm verify` on `8aff6e96967926f28f5196fd55c25fcc44306ee8` (the new head; the verified commit is now this one), on a fresh local stack (`pnpm dev:up`, `pnpm db:reset`, `auth-gucs`) with nothing else running: `Result: PASS` for pgTAP, every unit suite green, `verify-exit=0`.

  ```
  packages/i18n test:       Tests  5 passed (5)
  packages/design-tokens test:       Tests  465 passed (465)
  apps/console test:       Tests  39 passed (39)
  apps/mobile test: Tests:       157 passed, 157 total
  tools test:       Tests  628 passed (628)
  Files=7, Tests=388,  4 wallclock secs ( 0.17 usr  0.12 sys +  0.19 cusr  0.32 csys =  0.80 CPU)
  Result: PASS
  Tests  69 passed (69)
  ```

_Correction Mon 16 Nov 2026 (audit of Fri 13 Nov 2026, B01b realign):_ in the pass log, "The independent reviewer's cross-check of R2-1: for the orchestrator" is a leftover from the build. The cross-check was done and is recorded under "Round 2, independent reviewer" ("The independent reviewer's cross-check of the builder's round 2": R2-1 AGREE).
