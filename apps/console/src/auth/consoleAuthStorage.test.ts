// consoleAuthStorage (design 06 §4.3, R-5; 08 §5.7; T-AUTH-UNIT-02 for the console): the session lives in memory
// only, the PKCE verifier alone goes to sessionStorage (it must survive the redirect), the provider's tokens are
// dropped before the session is kept, and localStorage is never touched. supabase-js 2.118 keeps one verifier per
// sign-in flow (`<key>-flow-<id>-code-verifier`), an index of the flows (`<key>-flows-code-verifier`) and the
// older fixed key (`<key>-code-verifier`); the callback finds its flow by the `sb_flow_id` URL parameter, so all
// three must survive the redirect.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY, createConsoleAuthStorage } from './consoleAuthStorage';

const VERIFIER_KEY = `${AUTH_STORAGE_KEY}-code-verifier`;
const FLOW_ID = '0123456789abcdef0123456789abcdef';
const SLOT_KEY = `${AUTH_STORAGE_KEY}-flow-${FLOW_ID}-code-verifier`;
const INDEX_KEY = `${AUTH_STORAGE_KEY}-flows-code-verifier`;
// A fictitious session as supabase-js stores it (JSON), with the provider's tokens GoTrue hands back.
const session = JSON.stringify({
  access_token: 'access-placeholder',
  refresh_token: 'refresh-placeholder',
  provider_token: 'provider-placeholder',
  provider_refresh_token: 'provider-refresh-placeholder',
  user: { id: '00000000-0000-4000-8000-00000000a0d1' },
});

beforeEach(() => {
  window.sessionStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('consoleAuthStorage', () => {
  it('keeps the session in memory only, without the provider tokens (08 §5.7)', () => {
    const storage = createConsoleAuthStorage();
    const local = vi.spyOn(Storage.prototype, 'setItem');
    storage.setItem(AUTH_STORAGE_KEY, session);
    expect(local).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
    const kept = JSON.parse(storage.getItem(AUTH_STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    expect(kept['access_token']).toBe('access-placeholder');
    expect(kept['refresh_token']).toBe('refresh-placeholder');
    expect(kept).not.toHaveProperty('provider_token');
    expect(kept).not.toHaveProperty('provider_refresh_token');
  });

  it('puts the PKCE verifier alone in sessionStorage, and removes it', () => {
    const storage = createConsoleAuthStorage();
    storage.setItem(VERIFIER_KEY, 'verifier-placeholder');
    expect(window.sessionStorage.getItem(VERIFIER_KEY)).toBe('verifier-placeholder');
    expect(storage.getItem(VERIFIER_KEY)).toBe('verifier-placeholder');
    storage.removeItem(VERIFIER_KEY);
    expect(window.sessionStorage.getItem(VERIFIER_KEY)).toBeNull();
  });

  it('forgets the session on removeItem, and a new storage starts empty (a reload)', () => {
    const storage = createConsoleAuthStorage();
    storage.setItem(AUTH_STORAGE_KEY, session);
    storage.removeItem(AUTH_STORAGE_KEY);
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    storage.setItem(AUTH_STORAGE_KEY, session);
    expect(createConsoleAuthStorage().getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it('keeps any other key in memory, never in a browser store', () => {
    const storage = createConsoleAuthStorage();
    storage.setItem(`${AUTH_STORAGE_KEY}-user`, '{"id":"x"}');
    expect(window.sessionStorage.length).toBe(0);
    expect(storage.getItem(`${AUTH_STORAGE_KEY}-user`)).toBe('{"id":"x"}');
  });

  it('keeps a value that is not JSON as it is (nothing to drop)', () => {
    const storage = createConsoleAuthStorage();
    storage.setItem(AUTH_STORAGE_KEY, 'not json');
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBe('not json');
  });

  it("treats only this console's verifier key as a verifier", () => {
    const storage = createConsoleAuthStorage();
    storage.setItem('other-code-verifier', 'v');
    storage.setItem(`other-flow-${FLOW_ID}-code-verifier`, 'v');
    storage.setItem(`${AUTH_STORAGE_KEY}-flow-not-an-id-code-verifier`, 'v');
    storage.setItem(`${AUTH_STORAGE_KEY}-user-code-verifier`, 'v');
    expect(window.sessionStorage.length).toBe(0);
  });

  it("keeps a flow's verifier and the flow index in sessionStorage too (supabase-js 2.118)", () => {
    const storage = createConsoleAuthStorage();
    storage.setItem(SLOT_KEY, 'verifier-placeholder');
    storage.setItem(INDEX_KEY, JSON.stringify([FLOW_ID]));
    expect(window.sessionStorage.getItem(SLOT_KEY)).toBe('verifier-placeholder');
    expect(window.sessionStorage.getItem(INDEX_KEY)).toBe(JSON.stringify([FLOW_ID]));
    // A fresh store (the page after the redirect) still reads them.
    const after = createConsoleAuthStorage();
    expect(after.getItem(SLOT_KEY)).toBe('verifier-placeholder');
    after.removeItem(SLOT_KEY);
    expect(window.sessionStorage.getItem(SLOT_KEY)).toBeNull();
  });

  it('clearVerifiers removes every verifier of this console and nothing else', () => {
    const storage = createConsoleAuthStorage();
    storage.setItem(SLOT_KEY, 'a');
    storage.setItem(INDEX_KEY, JSON.stringify([FLOW_ID]));
    storage.setItem(VERIFIER_KEY, 'a');
    window.sessionStorage.setItem('unrelated', 'kept');
    storage.clearVerifiers();
    expect(window.sessionStorage.length).toBe(1);
    expect(window.sessionStorage.getItem('unrelated')).toBe('kept');
  });
});
