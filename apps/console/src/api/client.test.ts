// The console's Supabase client (design 06 §3.1, §4.3, §5.2): built through @cousj/api-client with the
// publishable key only (R-1); PKCE, the session in memory through consoleAuthStorage (only the verifier in
// sessionStorage, R-5), refreshed while the tab lives, and the callback read by the console itself, never by
// supabase-js from the URL (06 §4.2 step 3).
import { describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY } from '../auth/consoleAuthStorage';

const close = vi.fn();
const auth: { broadcastChannel: { close: () => void } | null } = { broadcastChannel: { close } };
const createClient = vi.fn<(url: string, key: string, options: unknown) => object>(() => ({
  auth,
}));
vi.mock('@cousj/api-client', () => ({ createClient }));

describe('createConsoleClient', () => {
  it('uses the build-time API URL and publishable key, PKCE and the in-memory session store', async () => {
    const { createConsoleClient } = await import('./client');
    const { createConsoleAuthStorage } = await import('../auth/consoleAuthStorage');
    const storage = createConsoleAuthStorage();
    createConsoleClient(
      { apiUrl: 'http://127.0.0.1:54321', publishableKey: 'sb_publishable_x' },
      storage,
    );
    expect(createClient).toHaveBeenCalledTimes(1);
    const [url, key, options] = createClient.mock.calls[0] ?? [];
    expect(url).toBe('http://127.0.0.1:54321');
    expect(key).toBe('sb_publishable_x');
    expect(options).toEqual({
      auth: {
        flowType: 'pkce',
        storage,
        storageKey: AUTH_STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
    // Each tab signs in on its own (06 §4.3): supabase-js's tab channel is closed and dropped.
    expect(close).toHaveBeenCalledTimes(1);
    expect(auth.broadcastChannel).toBeNull();
  });
});
