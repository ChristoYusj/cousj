// The console's Supabase client (design 06 §3.1, §5.2): built through @cousj/api-client with the publishable
// key only; until B19 brings consoleAuthStorage (06 §4.3) it keeps no session at all, so nothing can reach
// browser storage (R-5).
import { describe, expect, it, vi } from 'vitest';

const createClient = vi.fn<(url: string, key: string, options: unknown) => object>(() => ({}));
vi.mock('@cousj/api-client', () => ({ createClient }));

describe('createConsoleClient', () => {
  it('uses the build-time API URL and publishable key and keeps no session', async () => {
    const { createConsoleClient } = await import('./client');
    createConsoleClient({ apiUrl: 'http://127.0.0.1:54321', publishableKey: 'sb_publishable_x' });
    expect(createClient).toHaveBeenCalledTimes(1);
    const [url, key, options] = createClient.mock.calls[0] ?? [];
    expect(url).toBe('http://127.0.0.1:54321');
    expect(key).toBe('sb_publishable_x');
    expect(options).toMatchObject({
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  });
});
