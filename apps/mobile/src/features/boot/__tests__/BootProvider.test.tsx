// The boot gate's provider (05 §6.1, M01): on mount it reads the session (supabase-js's getSession: a session,
// none, or a stored one whose refresh failed), runs the boot runner with this build's version and platform,
// and hands the state to useBoot(). onAuthStateChange's SIGNED_IN and SIGNED_OUT run it again ("Any time:
// onAuthStateChange SIGNED_OUT → signedOut"); retry() is M01's Try again; a run that a newer one superseded
// is dropped, and unmounting unsubscribes.
import { act, render, waitFor } from '@testing-library/react-native';
import { BootProvider, useBoot, type BootValue } from '../BootProvider';
import {
  accountRow,
  config,
  expired,
  fakeBootClient,
  memoryStore,
  none,
  noNetwork,
  ok,
  online,
  present,
  refreshNoNetwork,
  type FakeBootClient,
  type SessionAnswer,
} from './boot-fakes';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockBuild: { version: string | null } = { version: '1.0.0' };
jest.mock('../../../lib/buildInfo', () => ({
  getBuildInfo: () => ({
    version: mockBuild.version,
    build: '7',
    commit: 'abc1234',
    environment: 'test',
  }),
}));

let seen: BootValue | undefined;
function Probe() {
  seen = useBoot();
  return null;
}

function mount(fake: FakeBootClient, cache = memoryStore().store) {
  return render(
    <BootProvider client={fake.client} cache={cache}>
      <Probe />
    </BootProvider>,
  );
}

const kind = () => seen?.state?.kind;

beforeEach(() => {
  seen = undefined;
  mockBuild.version = '1.0.0';
});

describe('BootProvider: the first run of the boot (05 §6.1)', () => {
  it('is booting (null) until the run lands, then active with a session and a warm server', async () => {
    const fake = fakeBootClient(present, online());
    mount(fake);
    expect(seen?.state).toBeNull();
    await waitFor(() => expect(seen?.state).toEqual({ kind: 'active', offline: false }));
    expect(fake.calls.sort()).toEqual(['get_my_account_state', 'get_public_config']);
  });

  it('without a session reads only get_public_config() and lands on signedOut', async () => {
    const fake = fakeBootClient(none, online());
    mount(fake);
    await waitFor(() =>
      expect(seen?.state).toEqual({
        kind: 'signedOut',
        provider: 'keycloak',
        offline: false,
        reason: null,
      }),
    );
    expect(fake.calls).toEqual(['get_public_config']);
  });

  it('a stored session whose refresh the server refused is M02 with auth.session_expired (M01 Accept)', async () => {
    const fake = fakeBootClient(expired, online());
    mount(fake);
    await waitFor(() =>
      expect(seen?.state).toEqual({
        kind: 'signedOut',
        provider: 'keycloak',
        offline: false,
        reason: 'auth.session_expired',
      }),
    );
  });

  it('a refresh that found no network keeps the session: offline, it enters on the account_state_cache', async () => {
    const fake = fakeBootClient(refreshNoNetwork, {
      get_public_config: () => Promise.resolve(noNetwork),
      get_my_account_state: () => Promise.resolve(noNetwork),
    });
    const { store } = memoryStore({
      status: 'active',
      onboarded: true,
      driver_attested: false,
      checked_at: '2026-12-02T08:00:00.000Z',
    });
    mount(fake, store);
    await waitFor(() => expect(seen?.state).toEqual({ kind: 'active', offline: true }));
  });

  it("hands the runner this build's version: below app.min_version is updateRequired", async () => {
    mockBuild.version = '0.9.0';
    const fake = fakeBootClient(present, online(accountRow(), config()));
    mount(fake);
    await waitFor(() => expect(seen?.state).toEqual({ kind: 'updateRequired', reason: 'version' }));
  });

  it('a build with no version is too old, never let through', async () => {
    mockBuild.version = null;
    const fake = fakeBootClient(present, online());
    mount(fake);
    await waitFor(() => expect(seen?.state).toEqual({ kind: 'updateRequired', reason: 'version' }));
  });

  it('a session read that throws is unreachable (Try again), not a boot stuck on the splash', async () => {
    const fake = fakeBootClient(present, online());
    fake.session = () => Promise.reject(new Error('storage failed'));
    mount(fake);
    await waitFor(() => expect(seen?.state).toEqual({ kind: 'unreachable' }));
  });
});

describe('BootProvider: retry (M01 Try again)', () => {
  it('runs the boot again: booting, then the new answer', async () => {
    const fake = fakeBootClient(present, {
      get_public_config: () => Promise.resolve(ok(config())),
      get_my_account_state: () =>
        Promise.resolve({ data: null, error: { message: 'boom' }, status: 500 }),
    });
    mount(fake);
    await waitFor(() => expect(kind()).toBe('unreachable'));
    fake.answers.get_my_account_state = () => Promise.resolve(ok(accountRow()));
    let release: (answer: SessionAnswer) => void = () => undefined;
    fake.session = () => new Promise((resolve) => (release = resolve));
    act(() => seen?.retry());
    expect(seen?.state).toBeNull();
    await act(async () => release(present));
    await waitFor(() => expect(seen?.state).toEqual({ kind: 'active', offline: false }));
  });
});

describe('BootProvider: onAuthStateChange (05 §6.1 "Any time")', () => {
  it('SIGNED_OUT runs the boot again and lands on signedOut', async () => {
    const fake = fakeBootClient(present, online());
    mount(fake);
    await waitFor(() => expect(kind()).toBe('active'));
    fake.session = none;
    act(() => fake.emit('SIGNED_OUT'));
    await waitFor(() => expect(kind()).toBe('signedOut'));
  });

  it('SIGNED_IN runs the boot again: the new session is read and routed', async () => {
    const fake = fakeBootClient(none, online(accountRow({ onboarded: false, onboarded_at: null })));
    mount(fake);
    await waitFor(() => expect(kind()).toBe('signedOut'));
    fake.session = present;
    act(() => fake.emit('SIGNED_IN'));
    await waitFor(() => expect(seen?.state).toEqual({ kind: 'needsOnboarding', offline: false }));
  });

  it('the other events (INITIAL_SESSION, TOKEN_REFRESHED, USER_UPDATED) do not run it again', async () => {
    const fake = fakeBootClient(present, online());
    mount(fake);
    await waitFor(() => expect(kind()).toBe('active'));
    const reads = fake.sessionReads;
    act(() => {
      fake.emit('INITIAL_SESSION');
      fake.emit('TOKEN_REFRESHED');
      fake.emit('USER_UPDATED');
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(fake.sessionReads).toBe(reads);
  });

  it('subscribes once and unsubscribes on unmount', async () => {
    const fake = fakeBootClient(present, online());
    const view = mount(fake);
    await waitFor(() => expect(kind()).toBe('active'));
    expect(fake.subscribers).toBe(1);
    view.unmount();
    expect(fake.unsubscribed).toBe(1);
  });
});

describe('BootProvider: a run that a newer run superseded is dropped', () => {
  it('a slow first run that lands after a SIGNED_OUT run does not overwrite it', async () => {
    const fake = fakeBootClient(present, online());
    let releaseFirst: (answer: SessionAnswer) => void = () => undefined;
    fake.session = () => new Promise((resolve) => (releaseFirst = resolve));
    mount(fake);
    expect(seen?.state).toBeNull();
    fake.session = none;
    act(() => fake.emit('SIGNED_OUT'));
    await waitFor(() => expect(kind()).toBe('signedOut'));
    await act(async () => releaseFirst(present));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(kind()).toBe('signedOut');
  });

  it('a run that lands after unmount sets nothing', async () => {
    const fake = fakeBootClient(present, online());
    let release: (answer: SessionAnswer) => void = () => undefined;
    fake.session = () => new Promise((resolve) => (release = resolve));
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const view = mount(fake);
    view.unmount();
    await act(async () => release(present));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(seen?.state).toBeNull();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe('useBoot', () => {
  it('outside BootProvider is a mistake, said at once', () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow('useBoot must be used inside BootProvider');
    errors.mockRestore();
  });
});
