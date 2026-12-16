// The console's Supabase client (design 06 §3.1, §5.2): an ordinary API client with the publishable key
// only (R-1), built through @cousj/api-client (09 §2.6). Until B19 brings sign-in and consoleAuthStorage
// (06 §4.3: the session in memory, only the PKCE verifier in sessionStorage), it keeps no session at all, so
// nothing reaches browser storage (R-5).
import { createClient } from '@cousj/api-client';
import type { Config } from '../config';

export function createConsoleClient(config: Pick<Config, 'apiUrl' | 'publishableKey'>) {
  return createClient(config.apiUrl, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export type ConsoleClient = ReturnType<typeof createConsoleClient>;
