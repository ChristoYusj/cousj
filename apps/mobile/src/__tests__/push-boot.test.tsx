// Push registers only once the boot gate lets the member into the shell (B25 part 3, critical review round 1,
// finding 1, cross-checked): the real root layout and tabs layout, the boot fakes' client and a registrar that
// records its calls. The boot renders the shell's routes while it runs, so the shell must not register
// before the gate's answer, nor for a signed-out, restricted or onboarding member, whose token would
// otherwise leave the phone.
import { act, cleanup, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Platform, Text } from 'react-native';
import TabsLayout from '../app/(app)/(tabs)/_layout';
import Home from '../app/(app)/(tabs)/index';
import RootLayout from '../app/_layout';
import {
  accountRow,
  fakeBootClient,
  none,
  online,
  present,
} from '../features/boot/__tests__/boot-fakes';

const mockCalls: string[] = [];
jest.mock('../lib/push-native', () => ({
  appPushTaps: () => ({
    onTap: () => ({ remove: () => undefined }),
    takeLaunchTap: () => Promise.resolve(null),
  }),
  appPushRegistrar: () => ({
    createChannels: () => Promise.resolve(),
    register: () => {
      mockCalls.push('register');
      return Promise.resolve({ kind: 'registered' });
    },
    ask: () => Promise.resolve({ kind: 'registered' }),
    watch: () => {
      mockCalls.push('watch');
      return { remove: () => undefined };
    },
    unregister: () => Promise.resolve(),
  }),
  unregisterPush: () => Promise.resolve(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));
let mockFake: ReturnType<typeof fakeBootClient>;
jest.mock('../lib/supabase', () => ({
  ...jest.requireActual<object>('../lib/supabase'),
  getSupabase: () => mockFake.client,
}));

const Stub = (name: string) =>
  function StubPage() {
    return <Text>{name}</Text>;
  };
const ROUTES = {
  _layout: RootLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': Home,
  restricted: Stub('restricted page'),
  welcome: Stub('welcome page'),
  charter: Stub('charter page'),
};

/** Lets every pending promise chain run (renderRouter's clock is fake, so no timer is used). */
async function settled() {
  await act(async () => {
    for (let round = 0; round < 50; round += 1) await Promise.resolve();
  });
}

describe('push registration waits for the boot gate', () => {
  beforeEach(() => {
    mockCalls.length = 0;
    jest.replaceProperty(Platform, 'OS', 'android');
  });
  afterEach(async () => {
    await cleanup();
  });

  it('registers nothing while the boot runs', async () => {
    mockFake = fakeBootClient(present, online());
    mockFake.session = () => new Promise(() => undefined);
    await renderRouter(ROUTES, { initialUrl: '/' });
    await settled();
    expect(mockCalls).toEqual([]);
  });

  it('registers nothing for a signed-out phone', async () => {
    mockFake = fakeBootClient(none, online());
    await renderRouter(ROUTES, { initialUrl: '/' });
    await screen.findByText('welcome page');
    await settled();
    expect(mockCalls).toEqual([]);
  });

  it('registers nothing for a suspended member', async () => {
    mockFake = fakeBootClient(
      present,
      online(accountRow({ status: 'suspended', suspended_until: '2027-01-01T00:00:00+02:00' })),
    );
    await renderRouter(ROUTES, { initialUrl: '/' });
    await screen.findByText('restricted page');
    await settled();
    expect(mockCalls).toEqual([]);
  });

  it('registers nothing for a member who has not accepted the charter', async () => {
    mockFake = fakeBootClient(
      present,
      online(accountRow({ onboarded: false, onboarded_at: null })),
    );
    await renderRouter(ROUTES, { initialUrl: '/' });
    await screen.findByText('charter page');
    await settled();
    expect(mockCalls).toEqual([]);
  });

  it('watches, then registers, once the gate lets an active member in', async () => {
    mockFake = fakeBootClient(present, online());
    await renderRouter(ROUTES, { initialUrl: '/' });
    await waitFor(() => expect(mockCalls).toEqual(['watch', 'register']));
  });
});
