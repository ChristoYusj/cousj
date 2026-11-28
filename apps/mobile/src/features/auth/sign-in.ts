// The SSO calls of 05 §6.1 (steps 3–6 and Sign-out; 08 §5.2, §5.4, §5.7): the authorise URL, opened in the
// system browser's auth session (never a WebView), the callback read with @cousj/schemas, the code
// exchanged once, and Sign out in the app only (Q85 A). Every failure is an errors.* code (lib/errors.ts):
// nothing of the URL, the code, a token or the server's words goes into a result.
import type { Session, SupabaseClient } from '@cousj/api-client';
import { parseAuthCallback } from '@cousj/schemas';
import type { AppError } from '../../lib/errors';

/** The scopes the app asks for: no offline_access, no Microsoft Graph permission (08 §5.2). */
export const SIGN_IN_SCOPES = 'openid profile email';

/**
 * Sent on every authorise request (05 §6.1 step 3; 08 §5.4 step 2). Sign out ends the session in the app
 * only (08 §5.7), so the provider may still hold its own session in the phone's browser: the provider must
 * ask who signs in, never reuse that session silently (tools/keycloak/select-account.int.test.ts).
 */
export const SIGN_IN_PROMPT = 'select_account';

/** The providers `auth.provider` may name (B03b's app_settings row). */
export type Provider = 'keycloak' | 'azure';

type Auth = Pick<
  SupabaseClient['auth'],
  'signInWithOAuth' | 'exchangeCodeForSession' | 'getSession'
>;

/**
 * GoTrue's authorise URL for the provider, with an S256 PKCE challenge whose verifier supabase-js keeps in
 * LargeSecureStore, and the prompt GoTrue passes on to the provider's authorise endpoint. Nothing is opened
 * here: the caller hands the URL to the system browser.
 */
export async function authorizeUrl(
  auth: Pick<Auth, 'signInWithOAuth'>,
  provider: Provider,
  redirectTo: string,
): Promise<string> {
  const { data, error } = await auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      scopes: SIGN_IN_SCOPES,
      queryParams: { prompt: SIGN_IN_PROMPT },
    },
  });
  if (error !== null) throw error;
  return data.url;
}

/** Exchanges the callback's code for a session and drops the IdP's provider tokens from it (08 §5.7). */
export async function exchangeCode(
  auth: Pick<Auth, 'exchangeCodeForSession'>,
  code: string,
): Promise<Session> {
  const { data, error } = await auth.exchangeCodeForSession(code);
  if (error !== null) throw error;
  const session: Session = { ...data.session };
  delete session.provider_token;
  delete session.provider_refresh_token;
  return session;
}

/** What the sign-in needs of expo-web-browser: its auth session (Custom Tabs, ASWebAuthenticationSession). */
export interface AuthBrowser {
  openAuthSessionAsync(
    url: string,
    redirectUrl: string,
    options: { preferEphemeralSession: boolean },
  ): Promise<{ type: string; url?: string }>;
}

export type SignInResult = { kind: 'signedIn' } | { kind: 'failed'; error: AppError };

export interface SignInDeps {
  auth: Auth;
  browser: AuthBrowser;
  provider: Provider;
  /** The build's callback, `<scheme>://auth/callback` (05 §6.1 step 2; 01 §7.3). */
  redirectTo: string;
  /** True in the e2e build only, so each run starts with no browser session (05 §6.1 step 4, PLAN F3). */
  ephemeral: boolean;
}

const failed = (code: AppError['code']): SignInResult => ({ kind: 'failed', error: { code } });

/** A failed Auth call: `network` when the request never reached the server, `unknown` for anything else. */
function authFailure(error: unknown): SignInResult {
  const offline = error instanceof Error && error.name === 'AuthRetryableFetchError';
  return failed(offline ? 'network' : 'unknown');
}

/** M02's Sign in: steps 3 to 5 of 05 §6.1. Never throws. */
export async function signIn(deps: SignInDeps): Promise<SignInResult> {
  let url: string;
  try {
    url = await authorizeUrl(deps.auth, deps.provider, deps.redirectTo);
  } catch (error) {
    return authFailure(error);
  }
  let answer: { type: string; url?: string };
  try {
    answer = await deps.browser.openAuthSessionAsync(url, deps.redirectTo, {
      preferEphemeralSession: deps.ephemeral,
    });
  } catch {
    return failed('unknown');
  }
  // cancel, dismiss, and a browser that is busy or did not come back: the member is back on M02.
  if (answer.type !== 'success') return failed('auth.cancelled');
  return completeCallback(deps.auth, answer.url);
}

// The exchange of each code that is running: on Android the browser's answer and M03's route may hand the
// same URL over at once, and a code is good for one exchange only.
const running = new Map<string, Promise<SignInResult>>();

/** The callback URL, from the browser or from M03's route: step 5 of 05 §6.1, idempotent. Never throws. */
export function completeCallback(auth: Auth, url: unknown): Promise<SignInResult> {
  const callback = parseAuthCallback(url);
  // access_denied or not_eligible from B09's hooks: one generic refusal, with no reason (08 §5.4 step 6).
  if (callback.kind === 'refused') return Promise.resolve(failed('not_eligible'));
  if (callback.kind !== 'code') return Promise.resolve(failed('unknown'));
  const { code } = callback;
  const existing = running.get(code);
  if (existing !== undefined) return existing;
  const attempt = exchangeOnce(auth, code).finally(() => running.delete(code));
  running.set(code, attempt);
  return attempt;
}

async function exchangeOnce(auth: Auth, code: string): Promise<SignInResult> {
  try {
    // A session already made for this attempt: a second exchange of the used code would only fail.
    if ((await auth.getSession()).data.session !== null) return { kind: 'signedIn' };
    await exchangeCode(auth, code);
    return { kind: 'signedIn' };
  } catch (error) {
    return authFailure(error);
  }
}

/** What Sign out needs of the client. */
export interface SignOutClient {
  auth: Pick<SupabaseClient['auth'], 'signOut'>;
  removeAllChannels(): Promise<unknown>;
}

/**
 * Sign out (05 §6.1; 08 §5.7, the student's answer Q85 A): the session ends in the app only. GoTrue ends
 * this session's refresh token; supabase-js removes the stored session even when GoTrue cannot be reached;
 * the provider's own session stays in the phone's browser, so this does not protect a phone shared with
 * someone else. The push token, the query cache and the user's preferences join with their steps.
 */
export async function signOut(client: SignOutClient): Promise<void> {
  try {
    await client.removeAllChannels();
  } catch {
    // A closed socket must not keep the member signed in.
  }
  await client.auth.signOut({ scope: 'local' });
}
