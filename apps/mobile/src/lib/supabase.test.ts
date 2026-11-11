// The app's one Supabase client (05 §7.1, §6.1 step 1; 08 §5.4, §5.7): PKCE, LargeSecureStore, no session in
// the URL (T-AUTH-UNIT-01), the token refresh tied to the app being in front, and the Web Crypto that
// supabase-js needs for an S256 PKCE challenge on a phone, where Hermes has none.
import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';
import { LargeSecureStore } from './large-secure-store';
import {
  authOptions,
  bindAutoRefresh,
  createSupabase,
  getSupabase,
  installWebCrypto,
} from './supabase';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digest: jest.fn(),
  getRandomValues: jest.fn(),
}));
jest.mock('expo-constants', () => ({ expoConfig: { extra: { appEnv: 'development' } } }));
jest.mock('./env', () => ({
  getEnv: jest.fn(() => ({
    supabaseUrl: 'http://api.127.0.0.1.sslip.io:54321',
    supabasePublishableKey: 'sb_publishable_0000000000000000',
    glitchtipDsn: undefined,
  })),
}));

const env = {
  supabaseUrl: 'http://api.127.0.0.1.sslip.io:54321',
  supabasePublishableKey: 'sb_publishable_0000000000000000',
};

describe('authOptions (T-AUTH-UNIT-01; 05 §7.1)', () => {
  it('uses PKCE, persists the session in the store it is given and never reads one from a URL', () => {
    const storage = new LargeSecureStore();
    expect(authOptions(storage)).toEqual({
      flowType: 'pkce',
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    });
  });
});

describe('createSupabase', () => {
  it('builds a client on the configured URL whose auth uses LargeSecureStore by default', () => {
    const client = createSupabase(env);
    expect(client.auth).toBeDefined();
    // supabase-js keeps the options it was given; the storage is a LargeSecureStore.
    expect((client.auth as unknown as { storage: unknown }).storage).toBeInstanceOf(
      LargeSecureStore,
    );
    expect((client.auth as unknown as { flowType: string }).flowType).toBe('pkce');
  });
});

describe('getSupabase', () => {
  it('makes one client for the app, from the build-time values of its profile', () => {
    const first = getSupabase();
    expect(getSupabase()).toBe(first);
    expect(jest.requireMock<{ getEnv: jest.Mock }>('./env').getEnv).toHaveBeenCalledWith(
      'development',
    );
  });
});

describe('bindAutoRefresh (08 §5.7)', () => {
  it('refreshes the session only while the app is in front', () => {
    let listener: ((state: string) => void) | undefined;
    const remove = jest.fn();
    const appState = {
      addEventListener: jest.fn((_type: 'change', l: (state: string) => void) => {
        listener = l;
        return { remove };
      }),
    };
    const auth = { startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() };
    const subscription = bindAutoRefresh(auth, appState);
    expect(appState.addEventListener).toHaveBeenCalledWith('change', expect.any(Function));
    listener?.('active');
    expect(auth.startAutoRefresh).toHaveBeenCalledTimes(1);
    listener?.('background');
    listener?.('inactive');
    expect(auth.stopAutoRefresh).toHaveBeenCalledTimes(2);
    subscription.remove();
    expect(remove).toHaveBeenCalled();
  });
});

describe('installWebCrypto (ADR 0006: SHA-256 for PKCE from the operating system)', () => {
  it('gives a bare runtime getRandomValues and a SHA-256 digest from expo-crypto', async () => {
    const target: { crypto?: Crypto } = {};
    jest.mocked(getRandomValues).mockImplementation((array) => array);
    jest.mocked(digest).mockResolvedValue(new Uint8Array([1, 2, 3]).buffer);
    installWebCrypto(target);

    const array = new Uint8Array(4);
    expect(target.crypto?.getRandomValues(array)).toBe(array);
    expect(getRandomValues).toHaveBeenCalledWith(array);

    const data = new TextEncoder().encode('verifier');
    const hash = await target.crypto?.subtle.digest('SHA-256', data);
    expect(new Uint8Array(hash ?? new ArrayBuffer(0))).toEqual(new Uint8Array([1, 2, 3]));
    expect(digest).toHaveBeenCalledWith(CryptoDigestAlgorithm.SHA256, data);
  });

  it('refuses any other digest, so PKCE cannot quietly fall back to plain', async () => {
    const target: { crypto?: Crypto } = {};
    installWebCrypto(target);
    await expect(target.crypto?.subtle.digest('SHA-1', new Uint8Array())).rejects.toThrow(
      /SHA-256/,
    );
  });

  it('keeps a runtime crypto that already has both, and fills in only what is missing', () => {
    const full = { crypto: { getRandomValues: jest.fn(), subtle: { digest: jest.fn() } } };
    const before = full.crypto;
    installWebCrypto(full as unknown as { crypto?: Crypto });
    expect(full.crypto).toBe(before);
    expect(full.crypto.subtle).toBe(before.subtle);

    const own = jest.fn();
    const half = { crypto: { getRandomValues: own } };
    installWebCrypto(half as unknown as { crypto?: Crypto });
    expect(half.crypto.getRandomValues).toBe(own);
    const { subtle } = half.crypto as unknown as { subtle: Record<string, unknown> };
    expect(typeof subtle['digest']).toBe('function');
  });
});
