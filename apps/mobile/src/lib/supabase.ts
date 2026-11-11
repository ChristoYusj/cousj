// The app's one Supabase client (05 §2, §7.1; 08 §5.4, §5.7): PKCE, the session in LargeSecureStore, no
// session read from a URL, and the token refresh running only while the app is in front.
import { createClient, type SupportedStorage } from '@cousj/api-client';
import Constants from 'expo-constants';
import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';
import { AppState } from 'react-native';
import { getEnv, type AppEnv, type Env } from './env';
import { LargeSecureStore } from './large-secure-store';

/** The auth options of 05 §7.1 (T-AUTH-UNIT-01). */
export function authOptions(storage: SupportedStorage) {
  return {
    flowType: 'pkce',
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  } as const;
}

/**
 * supabase-js makes the PKCE challenge with Web Crypto and quietly falls back to the `plain` method when the
 * runtime has none, as Hermes has none. This gives it the operating system's random numbers and SHA-256
 * through expo-crypto (ADR 0006), only where they are missing, so the challenge is always S256.
 */
export function installWebCrypto(target: { crypto?: Crypto }): void {
  const existing = target.crypto as Partial<Crypto> | undefined;
  const crypto: Partial<Crypto> = existing ?? {};
  if (typeof crypto.getRandomValues !== 'function') {
    crypto.getRandomValues = getRandomValues as Crypto['getRandomValues'];
  }
  if (typeof crypto.subtle?.digest !== 'function') {
    const subtle = {
      digest(algorithm: AlgorithmIdentifier, data: BufferSource): Promise<ArrayBuffer> {
        const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
        if (name !== 'SHA-256') return Promise.reject(new Error('Only SHA-256 is available'));
        return digest(CryptoDigestAlgorithm.SHA256, data);
      },
    };
    Object.defineProperty(crypto, 'subtle', { value: subtle, configurable: true });
  }
  if (existing === undefined) target.crypto = crypto as Crypto;
}

/** Starts the token refresh when the app comes to the front and stops it when it leaves (05 §7.1). */
export function bindAutoRefresh(
  auth: { startAutoRefresh(): unknown; stopAutoRefresh(): unknown },
  appState: {
    addEventListener(type: 'change', listener: (state: string) => void): { remove(): void };
  },
): { remove(): void } {
  return appState.addEventListener('change', (state) => {
    if (state === 'active') void auth.startAutoRefresh();
    else void auth.stopAutoRefresh();
  });
}

export function createSupabase(
  env: Pick<Env, 'supabaseUrl' | 'supabasePublishableKey'>,
  options: { storage?: SupportedStorage; fetch?: typeof fetch } = {},
) {
  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: authOptions(options.storage ?? new LargeSecureStore()),
    ...(options.fetch === undefined ? {} : { global: { fetch: options.fetch } }),
  });
}

type Client = ReturnType<typeof createSupabase>;
let client: Client | undefined;

/** The app's client, made on first use from this build's values (05 §18.2). */
export function getSupabase(): Client {
  if (client === undefined) {
    installWebCrypto(globalThis);
    const extra: Record<string, unknown> = Constants.expoConfig?.extra ?? {};
    client = createSupabase(getEnv(extra['appEnv'] as AppEnv));
    bindAutoRefresh(client.auth, AppState);
  }
  return client;
}
