// The console's session store for supabase-js (design 06 §4.3, R-5; 08 §5.7): the session lives in this tab's
// memory only, so a reload or a new tab signs in again (a quick redirect while the IdP session lasts). The PKCE
// verifier alone goes to sessionStorage, because it must survive the redirect to the IdP and back. The provider's
// tokens that GoTrue hands back are dropped before the session is kept: the console never needs them. Nothing is
// ever written to localStorage.

/** supabase-js's storageKey for the console (its verifier key is this plus `-code-verifier`). */
export const AUTH_STORAGE_KEY = 'cousj-console-auth';
const VERIFIER_KEY = `${AUTH_STORAGE_KEY}-code-verifier`;
const PROVIDER_FIELDS = ['provider_token', 'provider_refresh_token'] as const;

/** The synchronous storage shape supabase-js accepts (SupportedStorage). */
export interface ConsoleAuthStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function withoutProviderTokens(value: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return value;
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return value;
  const kept: Record<string, unknown> = { ...(parsed as Record<string, unknown>) };
  for (const field of PROVIDER_FIELDS) delete kept[field];
  return JSON.stringify(kept);
}

/** A new, empty store: one per page load (06 §4.3). */
export function createConsoleAuthStorage(): ConsoleAuthStorage {
  const memory = new Map<string, string>();
  return {
    getItem(key) {
      if (key === VERIFIER_KEY) return window.sessionStorage.getItem(key);
      return memory.get(key) ?? null;
    },
    setItem(key, value) {
      if (key === VERIFIER_KEY) {
        window.sessionStorage.setItem(key, value);
        return;
      }
      memory.set(key, withoutProviderTokens(value));
    },
    removeItem(key) {
      if (key === VERIFIER_KEY) {
        window.sessionStorage.removeItem(key);
        return;
      }
      memory.delete(key);
    },
  };
}
