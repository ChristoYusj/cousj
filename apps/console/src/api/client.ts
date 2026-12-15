// The console's Supabase client (design 06 §3.1, §4.3, §5.2): an ordinary API client with the publishable key
// only (R-1), built through @cousj/api-client (09 §2.6). PKCE sign-in; the session lives in memory through
// consoleAuthStorage (only the PKCE verifier in sessionStorage, R-5) and is refreshed while the tab lives. The
// console reads the callback itself (06 §4.2 step 3), so supabase-js never reads the URL.
import { createClient } from '@cousj/api-client';
import { AUTH_STORAGE_KEY, type ConsoleAuthStorage } from '../auth/consoleAuthStorage';
import type { Config } from '../config';

export function createConsoleClient(
  config: Pick<Config, 'apiUrl' | 'publishableKey'>,
  storage: ConsoleAuthStorage,
) {
  return createClient(config.apiUrl, config.publishableKey, {
    auth: {
      flowType: 'pkce',
      storage,
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
}

export type ConsoleClient = ReturnType<typeof createConsoleClient>;
