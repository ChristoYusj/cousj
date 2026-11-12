// B08a sign-in plumbing, live (01 §6.2, §8.2; 08 §5.2–§5.4, §5.12 item 1): the app's PKCE sign-in through
// the local GoTrue and its built-in `keycloak` provider, against the running realm `usj-dev`. A persona
// signs in on Keycloak's login page, GoTrue sends the app's redirect a one-time code, and the code with the
// PKCE verifier yields a session; no authorise request asks for offline_access; sign-up and anonymous
// sign-in are refused (PT-AUTH-01/02). Needs `pnpm dev:up` (or the CI `idp` job). Usage: pnpm idp:test
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { read, repoRoot } from '../checks/lib/repo.ts';
import { PERSONA_PASSWORD, loadPersonas, type Persona } from './realm.ts';

const ISSUER =
  process.env['KEYCLOAK_ISSUER_URL'] ?? 'http://idp.127.0.0.1.sslip.io:8080/realms/usj-dev';
const CALLBACK =
  process.env['GOTRUE_CALLBACK_URL'] ?? 'http://api.127.0.0.1.sslip.io:54321/auth/v1/callback';
const API = process.env['SUPABASE_API_URL'] ?? 'http://127.0.0.1:54321';
const AUTH = `${API}/auth/v1`;
// The development build's redirect (05 §6.1 step 2; 08 §5.3's exact allow-list entry).
const REDIRECT = 'cousj-dev://auth/callback';

/** The app's own scopes, read from its sign-in module, so this test asks GoTrue exactly what the app asks. */
function appScopes(): string {
  const source = read('apps/mobile/src/features/auth/sign-in.ts');
  const scopes = /export const SIGN_IN_SCOPES = '([^']+)'/.exec(source)?.[1];
  if (scopes === undefined)
    throw new Error('apps/mobile/src/features/auth/sign-in.ts: no SIGN_IN_SCOPES');
  return scopes;
}

/** The local stack's publishable key, from the CLI (a local default, never printed). */
function publishableKey(): string {
  const fromEnv = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (fromEnv !== undefined && fromEnv !== '') return fromEnv;
  const out = execFileSync(
    process.execPath,
    [join(repoRoot, 'node_modules/supabase/dist/supabase.js'), 'status', '-o', 'json'],
    { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );
  const key = (JSON.parse(out) as { PUBLISHABLE_KEY?: string }).PUBLISHABLE_KEY;
  if (key === undefined) throw new Error('supabase status: no publishable key (is the stack up?)');
  return key;
}
const KEY = publishableKey();

const persona: Persona = (() => {
  const found = loadPersonas().personas.find((p) => p.username === 'karim.haddad');
  if (found === undefined) throw new Error('personas.json: no karim.haddad');
  return found;
})();

/** A PKCE pair as supabase-js makes it: a random verifier and its S256 challenge. */
function pkce(): { verifier: string; challenge: string } {
  const verifier = randomBytes(56).toString('hex');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}

/** The cookie header a browser would send back, from a response's Set-Cookie lines. */
function cookies(response: Response, jar: Map<string, string>): string {
  for (const line of response.headers.getSetCookie()) {
    const [pair = ''] = line.split(';');
    const at = pair.indexOf('=');
    if (at > 0) jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

/** GoTrue's /authorize, as signInWithOAuth builds it for the app; returns the redirect to Keycloak. */
async function authorize(challenge: string): Promise<URL> {
  const query = new URLSearchParams({
    provider: 'keycloak',
    redirect_to: REDIRECT,
    scopes: appScopes(),
    code_challenge: challenge,
    code_challenge_method: 's256',
  });
  const response = await fetch(`${AUTH}/authorize?${query}`, { redirect: 'manual' });
  expect(response.status, await response.clone().text()).toBe(302);
  return new URL(response.headers.get('location') ?? '');
}

/** Signs the persona in on Keycloak's page and follows GoTrue's callback to the app's redirect. */
async function signIn(keycloak: URL, username: string): Promise<URL> {
  const jar = new Map<string, string>();
  const page = await fetch(keycloak, { redirect: 'manual' });
  const html = await page.text();
  expect(page.status, `${username}: login page`).toBe(200);
  const action = /<form[^>]*id="kc-form-login"[^>]*action="([^"]+)"/.exec(html)?.[1];
  if (action === undefined) throw new Error(`${username}: no login form`);
  const login = await fetch(action.replaceAll('&amp;', '&'), {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: cookies(page, jar) },
    body: new URLSearchParams({ username, password: PERSONA_PASSWORD, credentialId: '' }),
  });
  const callback = login.headers.get('location') ?? '';
  expect(login.status, `${username}: sign-in`).toBe(302);
  expect(callback.startsWith(`${CALLBACK}?`), callback).toBe(true);
  const back = await fetch(callback, { redirect: 'manual' });
  expect(back.status).toBe(302);
  return new URL(back.headers.get('location') ?? '');
}

async function exchange(code: string, verifier: string): Promise<Response> {
  return fetch(`${AUTH}/token?grant_type=pkce`, {
    method: 'POST',
    headers: { apikey: KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
  });
}

async function post(
  path: string,
  body: object,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await fetch(`${AUTH}${path}`, {
    method: 'POST',
    headers: { apikey: KEY, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, json: (await response.json()) as Record<string, unknown> };
}

describe("GoTrue's keycloak provider, live (01 §8.2; 08 §5.4)", () => {
  it('asks Keycloak for openid, profile and email only, never offline_access (08 §5.2)', async () => {
    expect(appScopes().split(' ')).not.toContain('offline_access');
    const keycloak = await authorize(pkce().challenge);
    expect(`${keycloak.origin}${keycloak.pathname}`).toBe(`${ISSUER}/protocol/openid-connect/auth`);
    expect(keycloak.searchParams.get('client_id')).toBe('cousj-supabase');
    expect(keycloak.searchParams.get('redirect_uri')).toBe(CALLBACK);
    const scopes = new Set((keycloak.searchParams.get('scope') ?? '').split(/[ +]/));
    expect([...scopes].sort()).toEqual(['email', 'openid', 'profile']);
    // No PKCE on the GoTrue ↔ Keycloak leg (01 §8.2; spike S-AUTH-1 (a)).
    expect(keycloak.searchParams.has('code_challenge')).toBe(false);
  });

  it('signs a persona in: the PKCE code exchange yields a session with the flat claims', async () => {
    const { verifier, challenge } = pkce();
    const back = await signIn(await authorize(challenge), persona.username);
    expect(`${back.protocol}//${back.host}${back.pathname}`).toBe(REDIRECT);
    // The app reads only `code` (08 §5.4 step 4): no token travels in the redirect.
    expect([...back.searchParams.keys()]).toEqual(['code']);
    expect(back.hash).toBe('');
    const code = back.searchParams.get('code') ?? '';

    const response = await exchange(code, verifier);
    const session = (await response.json()) as {
      access_token?: string;
      refresh_token?: string;
      user?: {
        app_metadata: { provider: string };
        identities: { identity_data: Record<string, unknown> }[];
      };
    };
    expect(response.status, JSON.stringify(Object.keys(session))).toBe(200);
    expect(session.access_token).toMatch(/^ey/);
    expect(session.refresh_token).toBeTruthy();
    expect(session.user?.app_metadata.provider).toBe('keycloak');
    expect(session.user?.identities).toHaveLength(1);
    const claims = session.user?.identities[0]?.identity_data['custom_claims'] as Record<
      string,
      unknown
    >;
    expect({
      tid: claims['tid'],
      oid: claims['oid'],
      acct: claims['acct'],
      xms_edov: claims['xms_edov'],
    }).toEqual({
      tid: persona.tid,
      oid: persona.oid,
      acct: persona.acct,
      xms_edov: persona.xms_edov,
    });

    // A used code, or a code without its verifier, gives no second session.
    expect((await exchange(code, verifier)).ok).toBe(false);
  });

  it('refuses a code exchange with the wrong verifier (PKCE, PT-AUTH-04)', async () => {
    const { challenge } = pkce();
    const back = await signIn(await authorize(challenge), persona.username);
    const response = await exchange(back.searchParams.get('code') ?? '', pkce().verifier);
    expect(response.ok).toBe(false);
    expect(await response.json()).not.toHaveProperty('access_token');
  });

  it('publishes keycloak as the one sign-in method in /auth/v1/settings (08 §5.3)', async () => {
    const response = await fetch(`${AUTH}/settings`, { headers: { apikey: KEY } });
    const settings = (await response.json()) as { external: Record<string, boolean> };
    const enabled = Object.entries(settings.external)
      .filter(([, on]) => on)
      .map(([name]) => name);
    // E-mail and phone are off too (no phone number is ever used in a test, so this is their proof).
    expect(enabled).toEqual(['keycloak']);
  });

  it('serves get_public_config() to the signed-out app, with auth.provider keycloak (05 §6.1, M01)', async () => {
    const response = await fetch(`${API}/rest/v1/rpc/get_public_config`, {
      method: 'POST',
      headers: { apikey: KEY, 'content-type': 'application/json' },
      body: '{}',
    });
    expect(response.status).toBe(200);
    const config = (await response.json()) as Record<string, unknown>;
    expect(config['auth.provider']).toBe('keycloak');
    const min = config['app.min_version'] as Record<string, unknown>;
    expect(Object.keys(min).sort()).toEqual(['android', 'ios']);
    expect(typeof min['android'] === 'string' && typeof min['ios'] === 'string').toBe(true);
    expect(typeof config['app.maintenance']).toBe('boolean');
  });

  it('refuses an e-mail sign-up (PT-AUTH-01)', async () => {
    const { status, json } = await post('/signup', {
      email: 'pt-auth-01@net.demo.usj.test',
      password: 'pt-auth-01-password',
    });
    // GoTrue answers 400 here, not the 422 of its other refusals: changed from 422 after the red commit,
    // when the first green run showed the real status (B08a record; to be confirmed by the student).
    expect(status).toBe(400);
    expect(json['error_code']).toBe('email_provider_disabled');
    expect(json).not.toHaveProperty('access_token');
  });

  it('refuses an anonymous sign-in (PT-AUTH-02)', async () => {
    const { status, json } = await post('/signup', { data: {} });
    expect(status).toBe(422);
    expect(json['error_code']).toBe('anonymous_provider_disabled');
    expect(json).not.toHaveProperty('access_token');
  });

  it('refuses a magic link or an e-mail one-time code (08 §5.3)', async () => {
    const { status, json } = await post('/otp', {
      email: 'pt-auth-01@net.demo.usj.test',
      create_user: true,
    });
    expect(status).toBe(422);
    expect(json['error_code']).toBe('email_provider_disabled');
  });
});
