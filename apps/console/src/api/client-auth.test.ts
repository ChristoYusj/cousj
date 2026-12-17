// The console's client with the real supabase-js 2.118 (design 06 §4.2, §4.3; R-5; 08 §5.7): a PKCE sign-in
// puts only its verifiers in sessionStorage, the exchanged session stays in memory without the provider's
// tokens, nothing reaches localStorage, and no session crosses to another tab over a BroadcastChannel (06 §4.3:
// each tab signs in on its own). The token endpoint is a stub: no network.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY, createConsoleAuthStorage } from '../auth/consoleAuthStorage';
import { createConsoleClient, type ConsoleClient } from './client';

const config = { apiUrl: 'http://127.0.0.1:54321', publishableKey: 'sb_publishable_x' };
const REDIRECT = 'http://localhost:5173/auth/callback';
const LEGACY_KEY = `${AUTH_STORAGE_KEY}-code-verifier`;
const INDEX_KEY = `${AUTH_STORAGE_KEY}-flows-code-verifier`;
// A fictitious token answer, with the provider's tokens GoTrue hands back.
const tokenAnswer = {
  access_token: 'access-placeholder',
  refresh_token: 'refresh-placeholder',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  provider_token: 'provider-placeholder',
  provider_refresh_token: 'provider-refresh-placeholder',
  user: { id: '00000000-0000-4000-8000-00000000a0d1', aud: 'authenticated', app_metadata: {} },
};

function sessionKeys(): string[] {
  const keys: string[] = [];
  for (let index = 0; index < window.sessionStorage.length; index += 1) {
    const key = window.sessionStorage.key(index);
    if (key !== null) keys.push(key);
  }
  return keys.sort();
}

const clients: ConsoleClient[] = [];
function newClient(storage = createConsoleAuthStorage()): ConsoleClient {
  const client = createConsoleClient(config, storage);
  clients.push(client);
  return client;
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(async () => {
  for (const client of clients.splice(0)) await client.auth.stopAutoRefresh();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function startFlow(storage = createConsoleAuthStorage()) {
  const { data, error } = await newClient(storage).auth.signInWithOAuth({
    provider: 'keycloak',
    options: { redirectTo: REDIRECT, skipBrowserRedirect: true },
  });
  expect(error).toBeNull();
  const url = new URL(data.url ?? '');
  // supabase-js keeps one slot per flow and an index of them; the flow id goes on the redirect only when opted
  // in (experimental.appendPkceFlowIdToRedirects), which the console leaves off.
  const index = JSON.parse(window.sessionStorage.getItem(INDEX_KEY) ?? '[]') as string[];
  return { storage, url, flowId: index[0] ?? '' };
}

describe('createConsoleClient with supabase-js', () => {
  it('starts a PKCE flow with its verifiers in sessionStorage and nothing in localStorage', async () => {
    const { url, flowId } = await startFlow();
    expect(url.searchParams.get('code_challenge_method')).toBe('s256');
    expect(url.searchParams.get('redirect_to')).toBe(REDIRECT);
    expect(flowId).toMatch(/^[0-9a-f]{32}$/);
    expect(sessionKeys()).toEqual(
      [LEGACY_KEY, `${AUTH_STORAGE_KEY}-flow-${flowId}-code-verifier`, INDEX_KEY].sort(),
    );
    expect(window.localStorage.length).toBe(0);
  });

  it('keeps the exchanged session in memory only, without the provider tokens, and broadcasts it to no tab', async () => {
    expect(typeof BroadcastChannel).toBe('function');
    const posted = vi.spyOn(BroadcastChannel.prototype, 'postMessage');
    const { storage } = await startFlow();
    // The callback page is a new page load: a new client over a new store reads the verifier back.
    const client = newClient();
    const fetchStub = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify(tokenAnswer), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchStub);
    // The callback has no flow id (above), so supabase-js reads the legacy key and removes it.
    const { error } = await client.auth.exchangeCodeForSession('code-placeholder');
    expect(error).toBeNull();
    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(posted).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(sessionKeys()).not.toContain(LEGACY_KEY);
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    const { data } = await client.auth.getSession();
    expect(data.session?.access_token).toBe('access-placeholder');
    expect(data.session).not.toHaveProperty('provider_token');
    expect(data.session).not.toHaveProperty('provider_refresh_token');
  });

  it("takes no session from another tab's channel", async () => {
    const client = newClient();
    const events: string[] = [];
    client.auth.onAuthStateChange((event) => {
      events.push(event);
    });
    await client.auth.getSession();
    events.length = 0;
    const otherTab = new BroadcastChannel(AUTH_STORAGE_KEY);
    otherTab.postMessage({ event: 'SIGNED_IN', session: tokenAnswer });
    await new Promise((resolve) => setTimeout(resolve, 50));
    otherTab.close();
    expect(events).toEqual([]);
  });

  it('drops the provider tokens on a refresh, and a local sign-out leaves no verifier or session', async () => {
    const storage = createConsoleAuthStorage();
    await startFlow(storage);
    const client = newClient(storage);
    const answer = (body: object) =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    vi.stubGlobal(
      'fetch',
      vi.fn(() => answer(tokenAnswer)),
    );
    expect((await client.auth.exchangeCodeForSession('code-placeholder')).error).toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => answer({ ...tokenAnswer, access_token: 'refreshed-placeholder' })),
    );
    expect((await client.auth.refreshSession()).error).toBeNull();
    const kept = JSON.parse(storage.getItem(AUTH_STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    expect(kept['access_token']).toBe('refreshed-placeholder');
    expect(kept).not.toHaveProperty('provider_token');
    expect(kept).not.toHaveProperty('provider_refresh_token');
    // The flow's slot and the index are still there (the exchange removed only the fixed key) until sign-out.
    expect(window.sessionStorage.length).toBeGreaterThan(0);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))),
    );
    expect((await client.auth.signOut({ scope: 'local' })).error).toBeNull();
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
  });
});
