// B08b, proved before any sign-in screen is built (05 §6.1 step 3; 08 §5.4 step 2, §5.7): Sign out ends the
// session in the app only, so the identity provider's own session stays in the phone's browser. If the next
// sign-in reused it silently, a second person on the same phone would be signed in as the first. The app
// therefore sends `prompt=select_account` on every authorise request. This test keeps one browser's cookies
// across two sign-ins through the local GoTrue and its built-in `keycloak` provider, against the running
// realm `usj-dev`: with the prompt, Keycloak must ask who signs in, and a second persona then gets its own
// session; without it (the control), the first persona is signed in again with no question, which is the
// risk the prompt answers. Needs `pnpm dev:up` (or the CI `db` job). Fictitious personas only; the output
// carries statuses and page shapes, never a token, a code or an e-mail. Usage: pnpm idp:test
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

/** A constant of the app's sign-in module, so this test asks GoTrue exactly what the app asks. */
function appConstant(name: string, declaration: RegExp): string {
  const value = declaration.exec(read('apps/mobile/src/features/auth/sign-in.ts'))?.[1];
  if (value === undefined) throw new Error(`apps/mobile/src/features/auth/sign-in.ts: no ${name}`);
  return value;
}
const SCOPES = appConstant('SIGN_IN_SCOPES', /export const SIGN_IN_SCOPES = '([^']+)'/);
const PROMPT = appConstant('SIGN_IN_PROMPT', /export const SIGN_IN_PROMPT = '([^']+)'/);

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

// Two student personas that no other integration test signs in through GoTrue, so no other file's
// sign-in or clean-up meets theirs.
const personas = loadPersonas().personas;
function persona(username: string): Persona {
  const found = personas.find((p) => p.username === username);
  if (found === undefined) throw new Error(`personas.json: no ${username}`);
  return found;
}
const first = persona('rita.hamdan');
const second = persona('charbel.moussa');

/** A PKCE pair as supabase-js makes it: a random verifier and its S256 challenge. */
function pkce(): { verifier: string; challenge: string } {
  const verifier = randomBytes(56).toString('hex');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}

/** One browser's cookies for Keycloak, kept from one request to the next and from one sign-in to the next. */
type Jar = Map<string, string>;

/** True for a cookie the server takes back (Max-Age of 0 or less, or an Expires in the past). */
function expired(attributes: string[]): boolean {
  return attributes.some((attribute) => {
    const at = attribute.indexOf('=');
    if (at < 0) return false;
    const name = attribute.slice(0, at).trim().toLowerCase();
    const value = attribute.slice(at + 1).trim();
    if (name === 'max-age') return value !== '' && Number(value) <= 0;
    return name === 'expires' && Date.parse(value) <= Date.now();
  });
}

/** Takes a response's Set-Cookie lines into the jar, as a browser would: an expired cookie leaves it. */
function keep(response: Response, jar: Jar): void {
  for (const line of response.headers.getSetCookie()) {
    const [pair = '', ...attributes] = line.split(';');
    const at = pair.indexOf('=');
    if (at <= 0) continue;
    if (expired(attributes)) jar.delete(pair.slice(0, at));
    else jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
}

/** One request of this browser to Keycloak: a page, or a posted form; the redirect is never followed. */
async function visit(jar: Jar, url: string | URL, form?: URLSearchParams): Promise<Response> {
  const headers: Record<string, string> = {};
  if (jar.size > 0)
    headers['cookie'] = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
  if (form !== undefined) headers['content-type'] = 'application/x-www-form-urlencoded';
  const response = await fetch(url, {
    method: form === undefined ? 'GET' : 'POST',
    redirect: 'manual',
    headers,
    ...(form === undefined ? {} : { body: form }),
  });
  keep(response, jar);
  return response;
}

/** GoTrue's /authorize, as signInWithOAuth builds it for the app; returns the redirect to Keycloak. */
async function authorize(challenge: string, prompt?: string): Promise<URL> {
  const query = new URLSearchParams({
    provider: 'keycloak',
    redirect_to: REDIRECT,
    scopes: SCOPES,
    code_challenge: challenge,
    code_challenge_method: 's256',
  });
  if (prompt !== undefined) query.set('prompt', prompt);
  const response = await fetch(`${AUTH}/authorize?${query}`, { redirect: 'manual' });
  expect(response.status, await response.clone().text()).toBe(302);
  return new URL(response.headers.get('location') ?? '');
}

/** The action of Keycloak's sign-in form, when the page has one. */
function loginForm(html: string): string | undefined {
  return /<form[^>]*id="kc-form-login"[^>]*action="([^"]+)"/
    .exec(html)?.[1]
    ?.replaceAll('&amp;', '&');
}

/** A persona's name and the dev password, posted to Keycloak's sign-in form in this browser. */
async function submit(jar: Jar, action: string, username: string): Promise<Response> {
  return visit(
    jar,
    action,
    new URLSearchParams({ username, password: PERSONA_PASSWORD, credentialId: '' }),
  );
}

/** True when Keycloak sends the browser on, with no page in between. */
const redirects = (response: Response): boolean => response.status >= 300 && response.status < 400;

/** Where a redirect goes, without its query: a code or a state is never printed. */
function where(location: string): string {
  if (!URL.canParse(location)) return 'no redirect';
  const url = new URL(location);
  return `${url.origin}${url.pathname}`;
}

/** A Keycloak page for a failure message: its status, its forms and what it says, never an e-mail. */
function shape(status: number, html: string): string {
  const forms = [...html.matchAll(/<form[^>]*\bid="([^"]+)"/g)].map((match) => match[1]);
  const said = /class="[^"]*\b(?:kc-feedback-text|instruction)\b[^"]*"[^>]*>([^<]*)</.exec(
    html,
  )?.[1];
  const text = (said ?? '')
    .replaceAll(/\S+@\S+/g, '<e-mail>')
    .trim()
    .slice(0, 160);
  return `status ${String(status)}, forms [${forms.join(', ')}], says "${text}"`;
}

/**
 * The end of a sign-in: Keycloak's redirect to GoTrue's callback, GoTrue's redirect to the app with a
 * one-time code, and the code with its PKCE verifier exchanged for a session. Returns the `oid` claim of
 * the session's one identity: who was signed in.
 */
async function signedInOid(location: string, verifier: string): Promise<unknown> {
  expect(location.startsWith(`${CALLBACK}?`), where(location)).toBe(true);
  const back = await fetch(location, { redirect: 'manual' });
  expect(back.status).toBe(302);
  const app = new URL(back.headers.get('location') ?? '');
  expect(`${app.protocol}//${app.host}${app.pathname}`).toBe(REDIRECT);
  expect(app.searchParams.get('error'), 'GoTrue refused the sign-in').toBeNull();
  const response = await fetch(`${AUTH}/token?grant_type=pkce`, {
    method: 'POST',
    headers: { apikey: KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      auth_code: app.searchParams.get('code') ?? '',
      code_verifier: verifier,
    }),
  });
  const session = (await response.json()) as {
    user?: { identities: { identity_data: Record<string, unknown> }[] };
  };
  expect(response.status, JSON.stringify(Object.keys(session))).toBe(200);
  expect(session.user?.identities).toHaveLength(1);
  const claims = session.user?.identities[0]?.identity_data['custom_claims'] as Record<
    string,
    unknown
  >;
  return claims['oid'];
}

/**
 * A persona's whole sign-in in this browser, with the app's prompt as on every attempt: Keycloak's page,
 * its form, GoTrue's callback and the code exchange. The jar keeps Keycloak's session cookies afterwards,
 * as the phone's browser does after an app-only sign-out. Returns who was signed in.
 */
async function signIn(jar: Jar, who: Persona): Promise<unknown> {
  const { verifier, challenge } = pkce();
  const page = await visit(jar, await authorize(challenge, PROMPT));
  const html = await page.text();
  expect(page.status, `${who.username}: login page`).toBe(200);
  const action = loginForm(html);
  if (action === undefined) throw new Error(`${who.username}: no login form`);
  const login = await submit(jar, action, who.username);
  expect(login.status, `${who.username}: sign-in`).toBe(302);
  return signedInOid(login.headers.get('location') ?? '', verifier);
}

describe('the provider session left by an app-only sign-out, live (05 §6.1 step 3; 08 §5.4, §5.7)', () => {
  it("forwards the app's prompt=select_account to Keycloak's authorise endpoint, through GoTrue", async () => {
    // The design's value (05 §6.1 step 3): Entra shows its account picker for it.
    expect(PROMPT).toBe('select_account');
    const asked = await authorize(pkce().challenge, PROMPT);
    expect(`${asked.origin}${asked.pathname}`).toBe(`${ISSUER}/protocol/openid-connect/auth`);
    expect(asked.searchParams.getAll('prompt')).toEqual(['select_account']);
    // GoTrue adds no prompt of its own: the control below differs from the app by this one parameter.
    expect((await authorize(pkce().challenge)).searchParams.has('prompt')).toBe(false);
  });

  it('the control: without the prompt, the same browser signs the first persona in again, with no question', async () => {
    const jar: Jar = new Map();
    expect(await signIn(jar, first)).toBe(first.oid);

    const { verifier, challenge } = pkce();
    const again = await visit(jar, await authorize(challenge));
    // Keycloak's session cookie alone signs the persona in: a redirect to GoTrue's callback, no page.
    expect(
      redirects(again),
      `the control proves nothing: Keycloak asked even without the prompt (${shape(again.status, await again.clone().text())})`,
    ).toBe(true);
    expect(await signedInOid(again.headers.get('location') ?? '', verifier)).toBe(first.oid);
  });

  it('with prompt=select_account, the same browser is asked who signs in, and a second persona gets its own session', async () => {
    const jar: Jar = new Map();
    expect(await signIn(jar, first)).toBe(first.oid);

    // The app signs out in the app only: no request reaches Keycloak, whose cookies stay in the jar.
    const { verifier, challenge } = pkce();
    const asked = await visit(jar, await authorize(challenge, PROMPT));
    const html = await asked.text();
    expect(
      redirects(asked),
      `Keycloak reused its session with no question, to ${where(asked.headers.get('location') ?? '')}: prompt=select_account does not protect the next person on this phone`,
    ).toBe(false);
    expect(asked.status, shape(asked.status, html)).toBe(200);

    // The page asks who signs in: Keycloak's sign-in form, with a free username field (a form that only
    // asks the first persona's password again would not let a second person in).
    const action = loginForm(html);
    if (action === undefined)
      throw new Error(
        `Keycloak asked with a page that is not its sign-in form (${shape(asked.status, html)}): if it is an account chooser, this test must learn its markup before B08b goes on`,
      );
    expect(
      /<input\b[^>]*\bname="username"/.test(html),
      `the sign-in form has no username field (${shape(asked.status, html)})`,
    ).toBe(true);

    const login = await submit(jar, action, second.username);
    expect(
      login.status,
      `${second.username}: sign-in after the question (${shape(login.status, await login.clone().text())})`,
    ).toBe(302);
    const oid = await signedInOid(login.headers.get('location') ?? '', verifier);
    expect(oid === first.oid, 'the first persona was signed in again, under the second one').toBe(
      false,
    );
    expect(oid).toBe(second.oid);
  });
});
