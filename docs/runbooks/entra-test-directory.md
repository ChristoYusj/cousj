# Runbook: our own Entra test directory for staging (AT-1)

- **Purpose:** show the real Microsoft sign-in page on staging, and exercise GoTrue's Azure provider and the
  `custom_claims` of the sign-in hooks, without touching USJ's tenant (design 01 §8.3).
- **Trigger:** once, on the day the student sets up the staging accounts; again when the client secret nears its
  expiry (RB-03 rotates it).
- **Who:** the student, signed in with their **personal** Microsoft account in a browser, then on the host.
  Claude creates nothing in any Entra directory, never signs in to one and never sees a value (CLAUDE.md hard
  limits). Nothing here is ever done in USJ's tenant, and no USJ account is used.
- **Sources:** design 01 §8.3 and §8.5, 08 §5.1, §5.2 and §5.5; `infra/scripts/preflight.sh`; this runbook is
  checked by `tools/checks/host-scripts.test.ts`.
- **Keycloak stays the default login.** `AUTH_PROVIDER=keycloak` does not change in this runbook. These steps only
  make the Microsoft sign-in ready; the switch itself is AT-1's acceptance run (after B48).

## Steps

### A. The directory and the test users

1. **The directory.** Sign up for Azure for Students with a **personal** Microsoft account (never the USJ account:
   a subscription made with it would sit in USJ's tenant). The sign-up creates a default directory on Entra ID
   Free, and you are its Global Administrator. In the Entra admin center (entra.microsoft.com), Overview, rename it
   "CoUSJ Test Directory (fictitious)". Copy its **Tenant ID** (a GUID) and its **primary domain**
   (`<name>.onmicrosoft.com`) into the password manager.
2. **Six fictitious users**, Users, New user, "Create new user": `<first>.<last>@<primary domain>`. Use six of the
   seed's personas, so the demo reads the same: `karim.haddad`, `maya.khoury`, `jad.tannous`, `rana.nassar`,
   `nour.salameh`, `elie.karam` (design 02 §14.2; `packages/test-fixtures/personas.json`). Give each a strong
   password (password manager). In each user's Properties, fill **Email** with the same address as the user
   principal name: Supabase's Azure provider needs Microsoft to return an e-mail, and a user without a mailbox has
   an empty `mail`. Leave the user type at "Member" (a guest gets `acct=1` and is refused on purpose).
3. **Security defaults stay on** (Properties, Manage security defaults: Enabled). Every user is asked to register
   an authenticator at first sign-in: do it once for each of the six in a private browser window, and save each
   one's authenticator seed or codes in the password manager. USJ probably enforces MFA too, and the demo signs in
   before the jury arrives.

### B. The app registration

4. App registrations, New registration: name **CoUSJ staging**, "Accounts in this organizational directory only"
   (single tenant). Redirect URI: platform **Web**, `https://api.cousj-staging.duckdns.org/auth/v1/callback`.
   After creating it, Authentication: add a second Web redirect URI,
   `https://console.cousj-staging.duckdns.org/login` (the console's sign-out page), and leave implicit grant and
   hybrid flow **off**. No SPA or mobile platform.
5. **Permissions.** The scopes are `openid profile email`. API permissions: keep only those three delegated OpenID
   permissions, and remove the `User.Read` that the portal adds by default. There is no `offline_access` and nothing
   else (08 §5.2). Then "Grant admin consent for CoUSJ Test Directory", so no user is asked to consent.
6. **Optional claims.** Token configuration, Add optional claim, token type **ID**: `acct`, `email`, `xms_edov`,
   `given_name`, `family_name`. Accept the prompt to turn on the Microsoft Graph `email` permission. Without
   `xms_edov` the sign-in hook refuses every Entra user (rule B7). Microsoft emits `xms_edov` only when `email` is
   also in the token; whether the directory's own `onmicrosoft.com` users get `xms_edov=true` is [I] until the
   acceptance run (a user refused with `not_eligible` there is that finding, not a typo).
7. **App roles (optional).** App roles, create `Student`, `Teacher` and `PSG` (allowed member types: Users), then
   Enterprise applications, CoUSJ staging, Users and groups: assign each of the six users **directly** a role
   (assigning groups needs Entra ID P1). Leave "Assignment required" off.
8. **The client secret.** Certificates & secrets, New client secret, description `staging`, expiry **90 days**:
   the shortest preset that still covers 18 Jan 2027 when it is made on 18 Dec 2026. A longer one is allowed only
   when this one cannot be chosen. **Copy the secret's _Value_ at once** (it is shown once). The _Secret ID_ in the
   next column is a GUID and is not the secret: preflight refuses it. Put the value and its expiry date in the
   password manager, and a calendar reminder two weeks before the date. Then copy the **Application (client) ID**
   from the registration's Overview.

### C. The host's environment file

Open `/opt/cousj/.env` on the host in an editor (`sudo nano /opt/cousj/.env`): never pass a value on a command
line, and never paste one in a chat or an issue. Set these names:

- `AZURE_ENABLED=true`
- `AZURE_CLIENT_ID=` the Application (client) ID of step 8
- `AZURE_SECRET=` the secret **Value** of step 8
- `AZURE_TENANT_URL=https://login.microsoftonline.com/<tenant-id>`: the Tenant ID of step 1 in lower case, with
  **no `/v2.0` and no trailing slash** (GoTrue adds its own paths, so a `/v2.0` makes the Microsoft page 404)
- `AUTH_ALLOWED_PROVIDERS=keycloak,azure`
- `AUTH_ALLOWED_TIDS=` what it holds now (the Keycloak realm's tenant), a comma, then the same Tenant ID
- `AUTH_ALLOWED_EMAIL_DOMAINS=` what it holds now, a comma, then the primary domain of step 1
  (`<name>.onmicrosoft.com`); a defence in depth only, never used for authorisation
- Leave `AUTH_PROVIDER=keycloak` and `KEYCLOAK_ENABLED=true`.

Then run `sudo infra/scripts/preflight.sh` from a checkout of the commit. It prints `preflight: OK`, or the
**names** of the variables to fix and never a value. It refuses, for example: a client ID that is not a GUID, the
secret's ID in place of its value, `/v2.0`, `common` or `organizations` in the tenant URL, a tenant that is not in
`AUTH_ALLOWED_TIDS`, and `azure` missing from `AUTH_ALLOWED_PROVIDERS`. When it is OK, deploy the same commit again
(the "Rollback" of the staging-host runbook): `deploy.sh` writes the allowed providers, tenants and domains into the
database settings and restarts Auth.

## Verification

- `preflight: OK`, and a deploy that ends with `smoke.sh` all PASS.
- Auth's log has no "azure" error at start. That Microsoft sign-in works is **not** checked here: it is AT-1's
  acceptance run after B48 (a Keycloak persona and an Entra test user both sign in with the same claim shape, the
  edge personas are refused). Until then the app keeps its Keycloak button: do not set the public `auth.provider` to
  `azure` before that run.

## Rollback

Set `AZURE_ENABLED=false` (the other `AZURE_*` values are then ignored), deploy again, and delete the app
registration's secret in Certificates & secrets if it may have leaked; a leaked or expired secret is replaced
with a new one (step 8), never reused. The directory and its users cost nothing and may stay.
