// Test doubles for the boot gate's suites (BootProvider, BootRedirect): a client with supabase-js's auth
// surface (getSession, onAuthStateChange) and the two boot RPCs, and an in-memory account_state_cache. Not a
// test file: jest's testMatch is *.test.*, and boot-imports.test.ts skips __tests__.
import type { CacheStore } from '../account-cache';
import type { BootSessionClient } from '../BootProvider';

export type Answer = { data: unknown; error: unknown; status: number };
type Name = 'get_public_config' | 'get_my_account_state';

/** getSession's answer: what auth-js 2.118's __loadSession returns. */
export type SessionAnswer = {
  data: { session: { access_token: string } | null };
  error: { name: string; message: string } | null;
};

export const config = (overrides: Record<string, unknown> = {}) => ({
  'auth.provider': 'keycloak',
  'app.min_version': { android: '1.0.0', ios: '1.0.0' },
  'app.maintenance': false,
  'app.environment_label': '',
  'map.tiles_url': '',
  ...overrides,
});

export const accountRow = (overrides: Record<string, unknown> = {}) => ({
  status: 'active',
  suspended_until: null,
  status_changed_at: '2026-11-20T10:00:00+02:00',
  onboarded: true,
  onboarded_at: '2026-11-20T10:00:00+02:00',
  age_confirmed: true,
  documents_awaiting: [],
  driver_attested: false,
  locale: 'en',
  accept_invites: true,
  deletion_requested_at: null,
  ...overrides,
});

export const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });
// postgrest-js's answer when the fetch itself fails: status 0 and the error's message.
export const noNetwork: Answer = {
  data: null,
  error: { message: 'TypeError: Network request failed' },
  status: 0,
};

export const present: SessionAnswer = {
  data: { session: { access_token: 'fake-access-token' } },
  error: null,
};
export const none: SessionAnswer = { data: { session: null }, error: null };
/**
 * A running client's stored session whose refresh the server refused: getSession() answers the error and
 * auth-js removes the session. At a cold start auth-js refreshes inside initialize() instead: it emits
 * SIGNED_OUT, swallows the error, and getSession() answers `none` (the cold-start tests emit that order).
 */
export const expired: SessionAnswer = {
  data: { session: null },
  error: { name: 'AuthApiError', message: 'Invalid Refresh Token: Refresh Token Not Found' },
};
/** A stored session whose refresh found no network: auth-js keeps it in storage. */
export const refreshNoNetwork: SessionAnswer = {
  data: { session: null },
  error: { name: 'AuthRetryableFetchError', message: 'Network request failed' },
};

type AuthCallback = (event: string, session: unknown) => void;

export interface FakeBootClient {
  client: BootSessionClient;
  /** What the next getSession() answers; a function lets a test hold the answer back. */
  session: SessionAnswer | (() => Promise<SessionAnswer>);
  answers: Partial<Record<Name, () => Promise<Answer>>>;
  calls: string[];
  sessionReads: number;
  /** Fires an onAuthStateChange event to every live subscriber. */
  emit(event: string): void;
  subscribers: number;
  unsubscribed: number;
}

export function fakeBootClient(
  session: SessionAnswer,
  answers: Partial<Record<Name, () => Promise<Answer>>> = {},
): FakeBootClient {
  const callbacks = new Set<AuthCallback>();
  const fake: FakeBootClient = {
    session,
    answers,
    calls: [],
    sessionReads: 0,
    subscribers: 0,
    unsubscribed: 0,
    emit: (event) => {
      for (const callback of callbacks) callback(event, null);
    },
    client: {
      rpc: (name: string) => ({
        abortSignal: () => {
          fake.calls.push(name);
          const answer = fake.answers[name as Name];
          return answer === undefined ? Promise.reject(new Error(`unexpected ${name}`)) : answer();
        },
      }),
      auth: {
        getSession: () => {
          fake.sessionReads += 1;
          const next = fake.session;
          return typeof next === 'function' ? next() : Promise.resolve(next);
        },
        onAuthStateChange: (callback: AuthCallback) => {
          callbacks.add(callback);
          fake.subscribers += 1;
          return {
            data: {
              subscription: {
                unsubscribe: () => {
                  callbacks.delete(callback);
                  fake.unsubscribed += 1;
                },
              },
            },
          };
        },
      },
    },
  };
  return fake;
}

/** Answers both boot RPCs: the given config and account rows. */
export const online = (
  account: Record<string, unknown> = accountRow(),
  publicConfig: Record<string, unknown> = config(),
) => ({
  get_public_config: () => Promise.resolve(ok(publicConfig)),
  get_my_account_state: () => Promise.resolve(ok(account)),
});

export function memoryStore(initial?: Record<string, unknown>) {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set('account_state_cache', JSON.stringify(initial));
  const store: CacheStore = {
    getItem: (key) => Promise.resolve(map.get(key) ?? null),
    setItem: (key, value) => {
      map.set(key, value);
      return Promise.resolve();
    },
    removeItem: (key) => {
      map.delete(key);
      return Promise.resolve();
    },
  };
  return { map, store };
}
