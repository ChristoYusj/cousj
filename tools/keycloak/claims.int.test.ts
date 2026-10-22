// B07 claim test (01 §8.2; 08 §5.2): signs every persona in to the running realm `usj-dev` through the
// real client `cousj-supabase` (the browser's authorisation-code flow, no PKCE, as GoTrue does), then
// checks the five flat claims in Keycloak's userinfo response, which GoTrue copies into
// identity_data.custom_claims, and in the ID token. Needs `pnpm dev:up` (or the CI `idp` job).
// Usage: pnpm idp:test
import { execFileSync } from 'node:child_process';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import { read } from '../checks/lib/repo.ts';
import { parseLock } from '../checks/stack-parity.ts';
import {
  CLAIMS_SCHEMA_PATH,
  LOCAL_CLIENT_SECRET,
  PERSONA_PASSWORD,
  claimsOf,
  loadPersonas,
  type Persona,
} from './realm.ts';

const ISSUER =
  process.env['KEYCLOAK_ISSUER_URL'] ?? 'http://idp.127.0.0.1.sslip.io:8080/realms/usj-dev';
const CALLBACK =
  process.env['GOTRUE_CALLBACK_URL'] ?? 'http://api.127.0.0.1.sslip.io:54321/auth/v1/callback';
const SECRET = process.env['KEYCLOAK_SECRET'] ?? LOCAL_CLIENT_SECRET;
const OIDC = `${ISSUER}/protocol/openid-connect`;

const file = loadPersonas();
const validate = new Ajv({ allErrors: true }).compile(
  JSON.parse(read(CLAIMS_SCHEMA_PATH)) as object,
);

const basic = (secret: string): string =>
  `Basic ${Buffer.from(`cousj-supabase:${secret}`).toString('base64')}`;

/** The cookie header a browser would send back, from a response's Set-Cookie lines. */
function cookies(response: Response, jar: Map<string, string>): string {
  for (const line of response.headers.getSetCookie()) {
    const [pair = ''] = line.split(';');
    const at = pair.indexOf('=');
    if (at > 0) jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

/** GoTrue's authorisation request: no code_challenge, since the client does not require PKCE. */
const AUTH_QUERY = new URLSearchParams({
  client_id: 'cousj-supabase',
  redirect_uri: CALLBACK,
  response_type: 'code',
  scope: 'openid profile email',
  state: 'b07',
});

/** Signs in on Keycloak's login page and returns the authorisation code sent to GoTrue's callback. */
async function code(username: string): Promise<string> {
  const jar = new Map<string, string>();
  const page = await fetch(`${OIDC}/auth?${AUTH_QUERY}`, { redirect: 'manual' });
  const html = await page.text();
  expect(page.status, `${username}: login page`).toBe(200);
  const action = /<form[^>]*id="kc-form-login"[^>]*action="([^"]+)"/.exec(html)?.[1];
  if (action === undefined) throw new Error(`${username}: no login form`);
  const login = await fetch(action.replaceAll('&amp;', '&'), {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      cookie: cookies(page, jar),
    },
    body: new URLSearchParams({ username, password: PERSONA_PASSWORD, credentialId: '' }),
  });
  const location = login.headers.get('location') ?? '';
  expect(login.status, `${username}: sign-in`).toBe(302);
  expect(location.startsWith(`${CALLBACK}?`), `${username}: ${location}`).toBe(true);
  const back = new URL(location).searchParams;
  expect(back.get('state')).toBe('b07');
  return back.get('code') ?? '';
}

async function token(authCode: string, secret: string): Promise<Response> {
  return fetch(`${OIDC}/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: basic(secret) },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: authCode,
      redirect_uri: CALLBACK,
    }),
  });
}

const payload = (jwt: string): Record<string, unknown> =>
  JSON.parse(Buffer.from(jwt.split('.')[1] ?? '', 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;

const FLAT = ['tid', 'oid', 'acct', 'xms_edov', 'roles'] as const;
const flat = (claims: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(FLAT.filter((name) => name in claims).map((name) => [name, claims[name]]));

describe('the realm usj-dev, live (01 §8.2)', () => {
  it('publishes the single issuer host (01 §5.2.3)', async () => {
    const response = await fetch(`${ISSUER}/.well-known/openid-configuration`);
    expect(((await response.json()) as { issuer: string }).issuer).toBe(ISSUER);
  });

  it.each(file.personas.map((p): [string, Persona] => [p.username, p]))(
    'signs %s in and returns the five flat claims in userinfo and the ID token',
    async (_name, persona) => {
      const response = await token(await code(persona.username), SECRET);
      expect(response.status).toBe(200);
      const tokens = (await response.json()) as { access_token: string; id_token: string };
      const info = await fetch(`${OIDC}/userinfo`, {
        headers: { authorization: `Bearer ${tokens.access_token}` },
      });
      const claims = (await info.json()) as Record<string, unknown>;
      expect(claims).toEqual(claimsOf(persona));
      expect(validate(claims), persona.username).toBe(persona.oid !== null);
      expect(flat(payload(tokens.id_token))).toEqual(flat(claims));
      expect(payload(tokens.id_token)['iss']).toBe(ISSUER);
    },
  );

  it('titles the login page as a demo of fictitious accounts and offers no registration (08 §5.1)', async () => {
    const html = await (await fetch(`${OIDC}/auth?${AUTH_QUERY}`)).text();
    expect(html).toContain(
      '<title>Sign in to CoUSJ demo sign-in · fictitious accounts only</title>',
    );
    expect(html).not.toContain('kc-registration');
    const register = await fetch(`${OIDC}/registrations?${AUTH_QUERY}`, { redirect: 'manual' });
    expect(register.status).toBe(400);
  });

  it('refuses the code exchange without the client secret from the environment', async () => {
    const response = await token(await code('karim.haddad'), '${KEYCLOAK_SECRET}');
    expect(response.status).toBe(401);
  });

  it('refuses the password grant on cousj-supabase (standard flow only)', async () => {
    const response = await fetch(`${OIDC}/token`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        authorization: basic(SECRET),
      },
      body: new URLSearchParams({
        grant_type: 'password',
        username: 'karim.haddad',
        password: PERSONA_PASSWORD,
        scope: 'openid',
      }),
    });
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toBe('unauthorized_client');
  });

  it('issues no token through the built-in admin-cli client (B07 review)', async () => {
    const response = await fetch(`${OIDC}/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: 'admin-cli',
        username: 'karim.haddad',
        password: PERSONA_PASSWORD,
        scope: 'openid',
      }),
    });
    expect(response.ok).toBe(false);
    expect(await response.json()).not.toHaveProperty('access_token');
  });

  it('has no admin account in the master realm (08 §5.1: no default admin credentials)', async () => {
    const master = ISSUER.replace(/\/realms\/usj-dev$/, '/realms/master');
    const response = await fetch(`${master}/protocol/openid-connect/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: 'admin-cli',
        username: 'admin',
        password: 'admin',
      }),
    });
    // Keycloak 26 answers a refused login with 400 invalid_grant (changed from 401 with the student's
    // approval, B07: the first run showed the real status).
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'invalid_grant',
      error_description: 'Invalid user credentials',
    });
  });

  // Keycloak's welcome page asks for an administrative user while the master realm has none, and drops
  // the prompt once one exists (checked in B07 with a bootstrap admin), so this shows no admin of any
  // name or password exists (Codex review, B07).
  it('still asks for a first administrative user on its welcome page (no admin of any name)', async () => {
    const page = await (await fetch(new URL('/', ISSUER))).text();
    expect(page).toContain('You will need local access to create the administrative user.');
  });

  // GoTrue runs in a container on the stack's network and must reach the same issuer URL (01 §5.2.3).
  it('serves the issuer URL inside the stack network too, where GoTrue runs', () => {
    const image = parseLock(read('infra/compose/images.lock')).images.get(
      'quay.io/keycloak/keycloak',
    );
    if (image === undefined) throw new Error('images.lock pins no Keycloak image');
    const url = new URL(`${ISSUER}/.well-known/openid-configuration`);
    const request = `GET ${url.pathname} HTTP/1.0\\r\\nHost: ${url.host}\\r\\n\\r\\n`;
    const out = execFileSync(
      'docker',
      [
        'run',
        '--rm',
        '--network',
        'supabase_network_cousj',
        '--entrypoint',
        'bash',
        `quay.io/keycloak/keycloak:${image.tag}@${image.digest}`,
        '-c',
        `exec 3<>/dev/tcp/${url.hostname}/${url.port} && printf '${request}' >&3 && cat <&3`,
      ],
      { encoding: 'utf8' },
    );
    expect(out).toContain(`"issuer":"${ISSUER}"`);
  });
});
