// The console's session store for supabase-js (design 06 §4.3, R-5; 08 §5.7): the session lives in this tab's
// memory only, so a reload or a new tab signs in again (a quick redirect while the IdP session lasts). The PKCE
// verifier alone goes to sessionStorage, because it must survive the redirect to the IdP and back. The provider's
// tokens that GoTrue hands back are dropped before the session is kept: the console never needs them. Nothing is
// ever written to localStorage. supabase-js 2.118 keeps one verifier per sign-in flow
// (`<key>-flow-<32 hex>-code-verifier`), an index of those flows (`<key>-flows-code-verifier`) and the older
// fixed key (`<key>-code-verifier`), which mirrors the newest flow and is what the callback reads (the flow id
// rides on the redirect only with `experimental.appendPkceFlowIdToRedirects`, which the console leaves off): all
// three are verifier keys here, and only this console's.

/** supabase-js's storageKey for the console (its verifier key is this plus `-code-verifier`). */
export const AUTH_STORAGE_KEY = 'cousj-console-auth';
const LEGACY_VERIFIER_KEY = `${AUTH_STORAGE_KEY}-code-verifier`;
const FLOW_INDEX_KEY = `${AUTH_STORAGE_KEY}-flows-code-verifier`;
const FLOW_SLOT_KEY = new RegExp(`^${AUTH_STORAGE_KEY}-flow-[0-9a-f]{32}-code-verifier$`);

function isVerifierKey(key: string): boolean {
  return key === LEGACY_VERIFIER_KEY || key === FLOW_INDEX_KEY || FLOW_SLOT_KEY.test(key);
}
const PROVIDER_FIELDS = ['provider_token', 'provider_refresh_token'] as const;

/** The synchronous storage shape supabase-js accepts (SupportedStorage). */
export interface ConsoleAuthStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** Removes every PKCE verifier of this console from sessionStorage (the callback, whatever the outcome). */
  clearVerifiers(): void;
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
      if (isVerifierKey(key)) return window.sessionStorage.getItem(key);
      return memory.get(key) ?? null;
    },
    setItem(key, value) {
      if (isVerifierKey(key)) {
        window.sessionStorage.setItem(key, value);
        return;
      }
      memory.set(key, withoutProviderTokens(value));
    },
    removeItem(key) {
      if (isVerifierKey(key)) {
        window.sessionStorage.removeItem(key);
        return;
      }
      memory.delete(key);
    },
    clearVerifiers() {
      const keys: string[] = [];
      for (let index = 0; index < window.sessionStorage.length; index += 1) {
        const key = window.sessionStorage.key(index);
        if (key !== null && isVerifierKey(key)) keys.push(key);
      }
      for (const key of keys) window.sessionStorage.removeItem(key);
    },
  };
}
