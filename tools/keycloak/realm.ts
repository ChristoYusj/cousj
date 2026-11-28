// pnpm realm:gen (design 01 §8.2; 08 §5.1): writes the Keycloak realm `usj-dev` from the persona list,
// packages/test-fixtures/personas.json. The realm is the fictitious stand-in for USJ's Entra: one
// confidential client for GoTrue's built-in `keycloak` provider, five flat claim mappers, and every
// persona with its claims. Values that differ by host come from the container's environment through
// Keycloak's import placeholders (${KEYCLOAK_SECRET}, ${GOTRUE_CALLBACK_URL}, ${CONSOLE_LOGIN_URL}).
// Usage: node tools/keycloak/realm.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { read, repoRoot } from '../checks/lib/repo.ts';

export const PERSONAS_PATH = 'packages/test-fixtures/personas.json';
export const CLAIMS_SCHEMA_PATH = 'packages/test-fixtures/claims.schema.json';
export const REALM_PATH = 'infra/keycloak/realm-usj-dev.json';
export const FAKE_TENANT = '11111111-1111-4111-8111-111111111111';
/** Dev-only and not a secret: every persona's password, listed in infra/keycloak/personas.example.md. */
export const PERSONA_PASSWORD = 'cousj-demo';
/** Dev-only and not a secret (01 §6.3): the client secret on the PC and in CI. Staging sets its own. */
export const LOCAL_CLIENT_SECRET = 'cousj-local-dev';

export interface Persona {
  username: string;
  first: string;
  last: string;
  group: 'student' | 'teacher' | 'psg';
  /** The pgTAP code of 02 §12.1, for the 14 named personas. */
  code?: string;
  /** The 08 §5.5 rule that refuses an edge persona. */
  refused?: 'B3' | 'B4' | 'B5' | 'B6';
  email: string;
  /** The Keycloak user id, which GoTrue stores as the identity's provider_id. */
  sub: string;
  oid: string | null;
  tid: string;
  acct: number;
  xms_edov: boolean;
}

export interface PersonaFile {
  tenant: string;
  personas: Persona[];
}

interface Mapper {
  name: string;
  protocol: 'openid-connect';
  protocolMapper: string;
  consentRequired: false;
  config: Record<string, string>;
}

interface Client {
  clientId: string;
  attributes?: Record<string, string>;
  protocolMappers?: Mapper[];
  [setting: string]: unknown;
}

interface User {
  id: string;
  username: string;
  attributes: Record<string, string[]>;
  [setting: string]: unknown;
}

export interface Realm {
  realm: string;
  displayName: string;
  roles: { realm: { name: string; description: string }[] };
  clients: Client[];
  users: User[];
  components: Record<string, { providerId: string; config: Record<string, string[]> }[]>;
  [setting: string]: unknown;
}

export function loadPersonas(): PersonaFile {
  return JSON.parse(read(PERSONAS_PATH)) as PersonaFile;
}

/** The claims Keycloak's userinfo endpoint returns for a persona (scopes openid profile email). */
export function claimsOf(persona: Persona): Record<string, unknown> {
  return {
    sub: persona.sub,
    email_verified: true,
    name: `${persona.first} ${persona.last}`,
    preferred_username: persona.username,
    given_name: persona.first,
    family_name: persona.last,
    email: persona.email,
    tid: persona.tid,
    ...(persona.oid === null ? {} : { oid: persona.oid }),
    acct: persona.acct,
    xms_edov: persona.xms_edov,
    roles: [persona.group],
  };
}

// The 01 §8.2 table: each claim goes to userinfo (which GoTrue reads) and to the ID token.
const CLAIM = {
  'userinfo.token.claim': 'true',
  'id.token.claim': 'true',
  'access.token.claim': 'false',
};

function attributeMapper(name: string, type: 'String' | 'int' | 'boolean'): Mapper {
  return {
    name,
    protocol: 'openid-connect',
    protocolMapper: 'oidc-usermodel-attribute-mapper',
    consentRequired: false,
    config: {
      'user.attribute': name,
      'claim.name': name,
      'jsonType.label': type,
      multivalued: 'false',
      ...CLAIM,
    },
  };
}

const MAPPERS: Mapper[] = [
  attributeMapper('tid', 'String'),
  attributeMapper('oid', 'String'),
  attributeMapper('acct', 'int'),
  attributeMapper('xms_edov', 'boolean'),
  {
    name: 'roles',
    protocol: 'openid-connect',
    protocolMapper: 'oidc-usermodel-realm-role-mapper',
    consentRequired: false,
    config: { 'claim.name': 'roles', 'jsonType.label': 'String', multivalued: 'true', ...CLAIM },
  },
];

// Keycloak keeps only declared attributes while unmanaged attributes are off (01 §8.2). Only an admin
// edits anything, so a persona cannot change its own claims, names or e-mail on the account page.
const ADMIN_ONLY = { view: ['admin', 'user'], edit: ['admin'] };
const USER_PROFILE = {
  attributes: [
    { name: 'username', displayName: 'Username', permissions: ADMIN_ONLY, multivalued: false },
    {
      name: 'email',
      displayName: 'Email',
      validations: { email: {} },
      required: { roles: ['user'] },
      permissions: ADMIN_ONLY,
      multivalued: false,
    },
    ...['firstName', 'lastName'].map((name) => ({
      name,
      displayName: name === 'firstName' ? 'First name' : 'Last name',
      required: { roles: ['user'] },
      permissions: ADMIN_ONLY,
      multivalued: false,
    })),
    ...['tid', 'oid', 'acct', 'xms_edov'].map((name) => ({
      name,
      displayName: name,
      permissions: { view: ['admin'], edit: ['admin'] },
      multivalued: false,
    })),
  ],
};

function user(persona: Persona): User {
  const attributes: Record<string, string[]> = {
    tid: [persona.tid],
    acct: [String(persona.acct)],
    xms_edov: [String(persona.xms_edov)],
  };
  if (persona.oid !== null) attributes['oid'] = [persona.oid];
  return {
    id: persona.sub,
    username: persona.username,
    email: persona.email,
    emailVerified: true,
    enabled: true,
    firstName: persona.first,
    lastName: persona.last,
    attributes,
    credentials: [{ type: 'password', value: PERSONA_PASSWORD, temporary: false }],
    realmRoles: [persona.group],
  };
}

// Q85 A (the student, Sat 28 Nov 2026): Sign out ends the session in the app only, so the phone's browser
// keeps Keycloak's session, and Keycloak 26.8 ignores prompt=select_account (select-account.int.test.ts).
// The test realm therefore always asks for the name and password: cousj-supabase's browser flow is the
// username and password form alone, with no cookie step. A realm that brings flows gets no default ones
// from Keycloak, so it also brings the client-secret check that GoTrue's token request needs, and binds
// both. The ids are this file's; Keycloak maps the client's override to the flow it imports.
const ALWAYS_ASK_FLOW = {
  id: '0b08b000-0000-4000-8000-00000000a5c0',
  alias: 'cousj always ask',
  description: 'The name and password every time, never the session cookie (Q85 A)',
  providerId: 'basic-flow',
  topLevel: true,
  builtIn: false,
  authenticationExecutions: [
    {
      authenticator: 'auth-username-password-form',
      authenticatorFlow: false,
      requirement: 'REQUIRED',
      priority: 10,
      userSetupAllowed: false,
    },
  ],
};

const CLIENT_SECRET_FLOW = {
  id: '0b08b000-0000-4000-8000-00000000c11e',
  alias: 'clients',
  description: "The client's secret, as GoTrue sends it to the token endpoint",
  providerId: 'client-flow',
  topLevel: true,
  builtIn: false,
  authenticationExecutions: [
    {
      authenticator: 'client-secret',
      authenticatorFlow: false,
      requirement: 'ALTERNATIVE',
      priority: 10,
      userSetupAllowed: false,
    },
  ],
};

export function buildRealm(file: PersonaFile): Realm {
  return {
    realm: 'usj-dev',
    displayName: 'CoUSJ demo sign-in · fictitious accounts only',
    enabled: true,
    sslRequired: 'external',
    registrationAllowed: false,
    resetPasswordAllowed: false,
    editUsernameAllowed: false,
    rememberMe: false,
    verifyEmail: false,
    loginWithEmailAllowed: true,
    duplicateEmailsAllowed: false,
    bruteForceProtected: true,
    authenticationFlows: [ALWAYS_ASK_FLOW, CLIENT_SECRET_FLOW],
    authenticatorConfig: [],
    browserFlow: ALWAYS_ASK_FLOW.alias,
    clientAuthenticationFlow: CLIENT_SECRET_FLOW.alias,
    roles: {
      realm: [
        { name: 'student', description: 'Student (02 profiles.badge; never shown to members)' },
        { name: 'teacher', description: 'Teacher (02 profiles.badge; never shown to members)' },
        { name: 'psg', description: 'PSG staff (02 profiles.badge; never shown to members)' },
      ],
    },
    clients: [
      {
        clientId: 'cousj-supabase',
        name: 'CoUSJ (Supabase Auth)',
        description: "GoTrue's built-in keycloak provider (design 01 §8.2)",
        enabled: true,
        protocol: 'openid-connect',
        publicClient: false,
        clientAuthenticatorType: 'client-secret',
        secret: '${KEYCLOAK_SECRET}',
        standardFlowEnabled: true,
        implicitFlowEnabled: false,
        directAccessGrantsEnabled: false,
        serviceAccountsEnabled: false,
        frontchannelLogout: false,
        redirectUris: ['${GOTRUE_CALLBACK_URL}'],
        webOrigins: [],
        // The console's login page, and the app's way back from Keycloak's logout page (B08b, the student's
        // rule of Sat 28 Nov 2026) in the schemes that sign in here: cousj-dev (development and e2e) and
        // cousj-staging (01 §7.3). Never production's cousj, which signs in with Entra.
        attributes: {
          'post.logout.redirect.uris':
            '${CONSOLE_LOGIN_URL}##cousj-dev://auth/signed-out##cousj-staging://auth/signed-out',
        },
        authenticationFlowBindingOverrides: { browser: ALWAYS_ASK_FLOW.id },
        fullScopeAllowed: true,
        defaultClientScopes: ['basic', 'profile', 'email'],
        optionalClientScopes: [],
        protocolMappers: MAPPERS,
      },
      // Keycloak creates admin-cli in every realm, public and with the password grant on, so it would
      // hand out persona tokens; nothing administers this realm through it (B07 review).
      {
        clientId: 'admin-cli',
        enabled: false,
        publicClient: true,
        standardFlowEnabled: false,
        directAccessGrantsEnabled: false,
      },
    ],
    users: file.personas.map(user),
    components: {
      'org.keycloak.userprofile.UserProfileProvider': [
        {
          providerId: 'declarative-user-profile',
          config: { 'kc.user.profile.config': [JSON.stringify(USER_PROFILE)] },
        },
      ],
    },
  };
}

export function realmText(file: PersonaFile): string {
  return `${JSON.stringify(buildRealm(file), null, 2)}\n`;
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  writeFileSync(join(repoRoot, REALM_PATH), realmText(loadPersonas()));
  console.log(`realm: wrote ${REALM_PATH}`);
}
