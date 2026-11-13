// B12, round 1 of the review: createClient's own token hand-over (PLAN F14; 05 §8). supabase-js also calls
// realtime.setAuth on a refresh, so a test through the real client cannot tell whether createClient binds the
// hand-over itself. Here supabase-js's createClient is replaced by a client that does nothing on its own, so
// only @cousj/api-client's binding can move the token: removing it turns this file red.
import { describe, expect, it, vi } from 'vitest';

type Listener = (event: string, session: { access_token: string } | null) => void;

const stub = vi.hoisted(() => {
  const state: { listeners: Listener[] } = { listeners: [] };
  const setAuth = vi.fn((token?: string | null) => Promise.resolve(token));
  const createClient = vi.fn((...args: [string, string, unknown?]) => ({
    args,
    auth: {
      onAuthStateChange: (callback: Listener) => {
        state.listeners.push(callback);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
    realtime: { setAuth },
  }));
  return { state, setAuth, createClient };
});

vi.mock('@supabase/supabase-js', () => ({ createClient: stub.createClient }));

const { createClient } = await import('../index.ts');

describe("createClient binds the token hand-over itself (PLAN F14; 05 §8), not only supabase-js's", () => {
  it('hands a refreshed token to the socket of a client it made, with nothing from supabase-js', () => {
    createClient('http://127.0.0.1:54321', 'sb_publishable_unit-test-only');
    expect(stub.createClient).toHaveBeenCalledOnce();
    expect(stub.state.listeners).toHaveLength(1);
    for (const listener of stub.state.listeners)
      listener('TOKEN_REFRESHED', { access_token: 'next' });
    expect(stub.setAuth).toHaveBeenCalledExactlyOnceWith('next');
  });
});
