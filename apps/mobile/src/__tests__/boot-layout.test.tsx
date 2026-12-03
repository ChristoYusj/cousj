// The root layout's boot gate (05 §3.1: "Root Stack (app/_layout.tsx: providers, boot gate, …)"; B24): the
// real _layout.tsx wraps the Stack in BootProvider and mounts BootRedirect, so each boot state lands on its
// route. The app's client is the boot fakes' (getSupabase() stubbed), and the real boot runner reads its two
// RPCs. Review R4-1: the provider makes that client in its effect, so its onAuthStateChange listener is in
// place before the first session read answers, and a cold start's dropped session is auth.session_expired.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { useEffect } from 'react';
import About from '../app/(app)/settings/about';
import RootLayout from '../app/_layout';
import Index from '../app/index';
import { useBoot, type BootValue } from '../features/boot';
import {
  accountRow,
  config,
  fakeBootClient,
  none,
  ok,
  online,
  present,
  type FakeBootClient,
  type SessionAnswer,
} from '../features/boot/__tests__/boot-fakes';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

// The app's client: the fake of the running test, made on first use as getSupabase() makes the real one.
let mockFake: FakeBootClient | undefined;
let mockMade = 0;
jest.mock('../lib/supabase', () => ({
  ...jest.requireActual<object>('../lib/supabase'),
  getSupabase: () => {
    if (mockFake === undefined) throw new Error('no client in this test');
    mockMade += 1;
    return mockFake.client;
  },
}));

const Blank = () => null;

/** M02's stand-in: it reports the boot value it reads, to show the reason it was sent there. */
const welcomeSaw = jest.fn((value: BootValue) => value);
function Welcome() {
  const value = useBoot();
  useEffect(() => {
    welcomeSaw(value);
  }, [value]);
  return null;
}

const routes = {
  _layout: RootLayout,
  index: Index,
  '(app)/settings/about': About,
  '(auth)/welcome': Welcome,
  'update-required': Blank,
  restricted: Blank,
  '(onboarding)/charter': Blank,
};

beforeEach(async () => {
  await AsyncStorage.clear();
  mockFake = undefined;
  mockMade = 0;
  welcomeSaw.mockClear();
});

async function open(fake: FakeBootClient, initialUrl: string) {
  mockFake = fake;
  const rendered = renderRouter(routes, { initialUrl });
  // SDK 57: renderRouter is React Native Testing Library 14's render promise with the router helpers on it.
  await Promise.resolve(rendered);
  return { getPathname: () => rendered.getPathname() };
}

/**
 * Waits for the boot to have read the account state, then lets the run and any navigation it starts settle.
 * renderRouter turns on Jest's fake timers (expo/expo#46864), so time is advanced, not waited.
 */
async function booted(fake: FakeBootClient) {
  await waitFor(() => expect(fake.calls).toContain('get_my_account_state'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(100);
  });
}

describe('the root layout hooks up the boot gate (05 §3.1)', () => {
  it.each<[string, Parameters<typeof fakeBootClient>, string]>([
    [
      'updateRequired (maintenance) → M10',
      [present, online(accountRow(), config({ 'app.maintenance': true }))],
      '/update-required',
    ],
    [
      'restricted → M09',
      [
        present,
        online(accountRow({ status: 'suspended', suspended_until: '2026-12-20T10:00:00+02:00' })),
      ],
      '/restricted',
    ],
    [
      'needsOnboarding → the charter',
      [present, online(accountRow({ onboarded: false, onboarded_at: null }))],
      '/charter',
    ],
  ])('%s, from Home', async (_name, args, to) => {
    const rendered = await open(fakeBootClient(...args), '/');
    await waitFor(() => expect(rendered.getPathname()).toBe(to));
  });

  it('active stays where Home sends it (the About stub until the tabs exist)', async () => {
    const fake = fakeBootClient(present, online());
    const rendered = await open(fake, '/');
    await booted(fake);
    expect(rendered.getPathname()).toBe('/settings/about');
  });

  it("unreachable moves nowhere: M01's splash draws it (B08b)", async () => {
    const fake = fakeBootClient(present, {
      get_public_config: () => Promise.resolve(ok(config())),
      get_my_account_state: () =>
        Promise.resolve({ data: null, error: { message: 'boom' }, status: 500 }),
    });
    const rendered = await open(fake, '/settings/about');
    await booted(fake);
    expect(rendered.getPathname()).toBe('/settings/about');
  });
});

describe('the root layout keeps review R4-1’s order', () => {
  it('makes the app’s client only once mounted, with the listener on before the first session read answers', async () => {
    // auth-js 2.118's initialize() refreshes the stored session; refused, it removes it, emits SIGNED_OUT and
    // swallows the error, so getSession() then answers no session and no error.
    const fake = fakeBootClient(none, online());
    let release: (answer: SessionAnswer) => void = () => undefined;
    fake.session = () => new Promise((resolve) => (release = resolve));
    expect(mockMade).toBe(0);
    const rendered = await open(fake, '/');
    await waitFor(() => expect(fake.sessionReads).toBe(1));
    expect(fake.subscribers).toBe(1);
    expect(mockMade).toBeGreaterThan(0);
    fake.session = none;
    await act(() => {
      fake.emit('SIGNED_OUT');
      release(none);
    });
    await waitFor(() => expect(rendered.getPathname()).toBe('/welcome'));
    expect(welcomeSaw.mock.lastCall?.[0].state).toMatchObject({
      kind: 'signedOut',
      reason: 'auth.session_expired',
    });
  });
});
