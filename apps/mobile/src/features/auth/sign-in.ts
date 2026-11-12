// The SSO calls of 05 §6.1 (steps 3 and 5; 08 §5.2, §5.4, §5.7). The browser and the screens come with
// B08b: this module builds the authorise URL the system browser opens and exchanges the returned code.
import type { Session, SupabaseClient } from '@cousj/api-client';

/** The scopes the app asks for: no offline_access, no Microsoft Graph permission (08 §5.2). */
export const SIGN_IN_SCOPES = 'openid profile email';

/** The providers `auth.provider` may name (B03b's app_settings row). */
export type Provider = 'keycloak' | 'azure';

type Auth = Pick<SupabaseClient['auth'], 'signInWithOAuth' | 'exchangeCodeForSession'>;

/**
 * GoTrue's authorise URL for the provider, with an S256 PKCE challenge whose verifier supabase-js keeps in
 * LargeSecureStore. Nothing is opened here: the caller hands the URL to the system browser.
 */
export async function authorizeUrl(
  auth: Pick<Auth, 'signInWithOAuth'>,
  provider: Provider,
  redirectTo: string,
): Promise<string> {
  const { data, error } = await auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true, scopes: SIGN_IN_SCOPES },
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
