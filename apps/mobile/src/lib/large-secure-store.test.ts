// LargeSecureStore (05 §2, §6.1, §7.6; 08 §5.7; ADR 0006): the session is AES-GCM ciphertext in AsyncStorage,
// its key alone sits in SecureStore (this device only, when unlocked), and the IdP's provider tokens never
// reach either (T-AUTH-UNIT-02, storage part).
import { AESKeySize } from 'expo-crypto';
import { WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { secureStoreFakes } from '../test/secure-store-fakes';
import { LargeSecureStore, aesGcm, dropProviderTokens } from './large-secure-store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockGenerate = jest.fn();
const mockImport = jest.fn();
const mockFromCombined = jest.fn();
const mockEncrypt = jest.fn();
const mockDecrypt = jest.fn();
jest.mock('expo-crypto', () => ({
  AESKeySize: { AES128: 128, AES192: 192, AES256: 256 },
  AESEncryptionKey: {
    generate: (...args: unknown[]): unknown => mockGenerate(...args),
    import: (...args: unknown[]): unknown => mockImport(...args),
  },
  AESSealedData: { fromCombined: (...args: unknown[]): unknown => mockFromCombined(...args) },
  aesEncryptAsync: (...args: unknown[]): unknown => mockEncrypt(...args),
  aesDecryptAsync: (...args: unknown[]): unknown => mockDecrypt(...args),
}));

const STORAGE_KEY = 'sb-api-auth-token';
const session = {
  access_token: 'eyJ.fictitious.access',
  refresh_token: 'fictitious-refresh',
  expires_at: 4102444800,
  user: { id: '5b000000-0000-4000-8000-000000000001' },
  provider_token: 'fictitious-provider-token',
  provider_refresh_token: 'fictitious-provider-refresh-token',
};

describe('LargeSecureStore (05 §6.1; 08 §5.7)', () => {
  it('keeps only ciphertext in AsyncStorage and only the key in SecureStore, this device only', async () => {
    const { keys, blobs, cipher } = secureStoreFakes();
    const store = new LargeSecureStore({ keys, blobs, cipher });
    await store.setItem(STORAGE_KEY, JSON.stringify(session));

    const blob = blobs.map.get(STORAGE_KEY) ?? '';
    expect(blob).not.toBe('');
    expect(blob).not.toContain('fictitious-refresh');
    expect([...keys.map.values()]).toHaveLength(1);
    expect(keys.options.length).toBeGreaterThan(0);
    for (const option of keys.options) {
      expect(option).toEqual({ keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    }
  });

  it('reads back what it wrote, with a fresh key for every write', async () => {
    const { keys, blobs, cipher } = secureStoreFakes();
    const store = new LargeSecureStore({ keys, blobs, cipher });
    await store.setItem(STORAGE_KEY, '{"a":1}');
    const first = [...keys.map.values()][0];
    await store.setItem(STORAGE_KEY, '{"a":2}');
    expect([...keys.map.values()][0]).not.toBe(first);
    expect(await store.getItem(STORAGE_KEY)).toBe('{"a":2}');
  });

  it('T-AUTH-UNIT-02: never writes the provider tokens (08 §5.7)', async () => {
    const { keys, blobs, cipher } = secureStoreFakes();
    const store = new LargeSecureStore({ keys, blobs, cipher });
    await store.setItem(STORAGE_KEY, JSON.stringify(session));
    const stored = JSON.parse((await store.getItem(STORAGE_KEY)) ?? '{}') as Record<
      string,
      unknown
    >;
    expect(stored).not.toHaveProperty('provider_token');
    expect(stored).not.toHaveProperty('provider_refresh_token');
    expect(stored['refresh_token']).toBe('fictitious-refresh');
    const everything = [...blobs.map.values(), ...keys.map.values()].join('\n');
    expect(everything).not.toContain('fictitious-provider');
  });

  it('stores a value that is not a JSON object (the PKCE verifier) as it is', async () => {
    const { keys, blobs, cipher } = secureStoreFakes();
    const store = new LargeSecureStore({ keys, blobs, cipher });
    await store.setItem(`${STORAGE_KEY}-code-verifier`, 'abc123/PASSWORD_RECOVERY');
    expect(await store.getItem(`${STORAGE_KEY}-code-verifier`)).toBe('abc123/PASSWORD_RECOVERY');
  });

  it('answers null when nothing is stored, when the key is gone, or when the ciphertext does not open', async () => {
    const { keys, blobs, cipher } = secureStoreFakes();
    const store = new LargeSecureStore({ keys, blobs, cipher });
    expect(await store.getItem(STORAGE_KEY)).toBeNull();
    await store.setItem(STORAGE_KEY, '{"a":1}');
    keys.map.clear();
    expect(await store.getItem(STORAGE_KEY)).toBeNull();
    await store.setItem(STORAGE_KEY, '{"a":1}');
    blobs.map.set(STORAGE_KEY, 'key-0|e30=');
    expect(await store.getItem(STORAGE_KEY)).toBeNull();
  });

  it('removes both the ciphertext and its key', async () => {
    const { keys, blobs, cipher } = secureStoreFakes();
    const store = new LargeSecureStore({ keys, blobs, cipher });
    await store.setItem(STORAGE_KEY, '{"a":1}');
    await store.removeItem(STORAGE_KEY);
    expect(blobs.map.size).toBe(0);
    expect(keys.map.size).toBe(0);
    expect(await store.getItem(STORAGE_KEY)).toBeNull();
  });

  it('names its SecureStore entry with the characters SecureStore accepts', async () => {
    const { keys, blobs, cipher } = secureStoreFakes();
    const store = new LargeSecureStore({ keys, blobs, cipher });
    await store.setItem('sb:odd key/name', '{"a":1}');
    for (const name of keys.map.keys()) expect(name).toMatch(/^[\w.-]+$/);
    expect(await store.getItem('sb:odd key/name')).toBe('{"a":1}');
  });

  it('uses SecureStore and AsyncStorage by default', () => {
    expect(new LargeSecureStore()).toBeInstanceOf(LargeSecureStore);
  });
});

describe('dropProviderTokens (08 §5.7)', () => {
  it('deletes provider_token and provider_refresh_token from a session', () => {
    expect(JSON.parse(dropProviderTokens(JSON.stringify(session)))).toEqual({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: session.expires_at,
      user: session.user,
    });
  });

  it('leaves any other value unchanged', () => {
    for (const value of ['abc123/PKCE', '"a string"', '[1,2]', 'null', '{broken']) {
      expect(dropProviderTokens(value)).toBe(value);
    }
  });
});

describe('aesGcm: expo-crypto AES-256-GCM (ADR 0006)', () => {
  it('makes a 256-bit key and seals and opens through expo-crypto', async () => {
    const key = { encoded: jest.fn().mockResolvedValue('a2V5') };
    mockGenerate.mockResolvedValue(key);
    mockImport.mockResolvedValue(key);
    const sealed = { combined: jest.fn().mockResolvedValue('c2VhbGVk') };
    mockEncrypt.mockResolvedValue(sealed);
    mockFromCombined.mockReturnValue(sealed);
    mockDecrypt.mockResolvedValue(new TextEncoder().encode('{"a":1}'));

    expect(await aesGcm.newKey()).toBe('a2V5');
    expect(mockGenerate).toHaveBeenCalledWith(AESKeySize.AES256);
    expect(key.encoded).toHaveBeenCalledWith('base64');

    expect(await aesGcm.seal('a2V5', '{"a":1}')).toBe('c2VhbGVk');
    expect(mockImport).toHaveBeenCalledWith('a2V5', 'base64');
    const [plaintext, usedKey] = mockEncrypt.mock.calls[0] as [Uint8Array, unknown];
    expect(new TextDecoder().decode(plaintext)).toBe('{"a":1}');
    expect(usedKey).toBe(key);
    expect(sealed.combined).toHaveBeenCalledWith('base64');

    expect(await aesGcm.open('a2V5', 'c2VhbGVk')).toBe('{"a":1}');
    expect(mockFromCombined).toHaveBeenCalledWith('c2VhbGVk');
    expect(mockDecrypt).toHaveBeenCalledWith(sealed, key);
  });
});
