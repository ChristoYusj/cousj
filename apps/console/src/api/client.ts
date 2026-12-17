// The console's Supabase client (design 06 §3.1, §4.3, §5.2): an ordinary API client with the publishable key
// only (R-1), built through @cousj/api-client (09 §2.6). PKCE sign-in; the session lives in memory through
// consoleAuthStorage (only the PKCE verifier in sessionStorage, R-5) and is refreshed while the tab lives. The
// console reads the callback itself (06 §4.2 step 3), so supabase-js never reads the URL. Each tab signs in on
// its own (06 §4.3): supabase-js 2.118 opens a BroadcastChannel named after the storage key whenever it persists
// a session, and posts every auth event there with the whole session (its tokens and the provider's), so the
// console closes that channel at once. Tested with the real library in client-auth.test.ts.
import { createClient } from '@cousj/api-client';
import { AUTH_STORAGE_KEY, type ConsoleAuthStorage } from '../auth/consoleAuthStorage';
import type { Config } from '../config';

export function createConsoleClient(
  config: Pick<Config, 'apiUrl' | 'publishableKey'>,
  storage: ConsoleAuthStorage,
) {
  const client = createClient(config.apiUrl, config.publishableKey, {
    auth: {
      flowType: 'pkce',
      storage,
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  // A protected field of GoTrueClient: client-auth.test.ts fails if a supabase-js update renames it.
  const auth = client.auth as unknown as { broadcastChannel?: BroadcastChannel | null };
  auth.broadcastChannel?.close();
  auth.broadcastChannel = null;
  return client;
}

export type ConsoleClient = ReturnType<typeof createConsoleClient>;
