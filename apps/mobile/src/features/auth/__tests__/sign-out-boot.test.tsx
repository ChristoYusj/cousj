// Issue #209: when supabase-js cannot end the session (an expired access token whose refresh cannot reach
// GoTrue), signOut removes the stored session itself and auth-js emits no SIGNED_OUT, so the boot gate
// (BootProvider, 05 §6.1 "Any time: SIGNED_OUT → signedOut") must still run again and land on signedOut,
// with no restart and no Try again tap.
import { act, render, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { BootProvider, useBoot, type BootValue } from '../../boot';
import {
  fakeBootClient,
  memoryStore,
  none,
  online,
  present,
} from '../../boot/__tests__/boot-fakes';
import { signOut, type SignOutDeps } from '../sign-in';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('../../../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

const KEY = 'sb-cousj-auth-token';

const report = jest.fn((value: BootValue) => value);
function Probe() {
  const value = useBoot();
  useEffect(() => {
    report(value);
  }, [value]);
  return null;
}
const current = () => report.mock.lastCall?.[0];

describe('signOut and the boot gate (#209)', () => {
  it('lands on signedOut after the fallback removal, though no SIGNED_OUT fired', async () => {
    const boot = fakeBootClient(present, online());
    await render(
      <BootProvider client={boot.client} cache={memoryStore().store}>
        <Probe />
      </BootProvider>,
    );
    await waitFor(() => expect(current()?.state?.kind).toBe('active'));

    const stored = new Map([[KEY, 'sealed session']]);
    const deps: SignOutDeps = {
      client: {
        removeAllChannels: () => Promise.resolve([]),
        auth: {
          // auth-js 2.118: the refresh fails before _removeSession, so nothing is removed or emitted.
          signOut: () => {
            const error = new Error('fetch failed');
            error.name = 'AuthRetryableFetchError';
            return Promise.resolve({ error }) as never;
          },
        },
      },
      store: {
        getItem: (key: string) => Promise.resolve(stored.get(key) ?? null),
        removeItem: (key: string) => {
          stored.delete(key);
          // With the ciphertext gone, auth-js's getSession() reads no session.
          if (key === KEY) boot.session = none;
          return Promise.resolve();
        },
      },
      storageKey: KEY,
      endSession: null,
      rerunBoot: () => current()?.retry() ?? Promise.resolve(null),
    };

    await act(() => signOut(deps));
    await waitFor(() => expect(current()?.state?.kind).toBe('signedOut'));
    expect(stored.size).toBe(0);
  });
});
