// M01's cover over the routes (05 M01, S0-82; issue #208): the real _layout.tsx draws the splash while the
// first boot runs ("Starting…" once it is slow) and the unreachable state ("We can't reach CoUSJ right now.",
// Try again, Get help) over any guarded route, so a signed-out member never sits on the tabs. The routes under
// the cover are hidden from screen readers. The public pages (help, legal) stay reachable from it.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Pressable, Text } from 'react-native';
import RootLayout from '../app/_layout';
import { useBoot } from '../features/boot';
import {
  accountRow,
  config,
  fakeBootClient,
  ok,
  online,
  present,
  type Answer,
  type FakeBootClient,
  type SessionAnswer,
} from '../features/boot/__tests__/boot-fakes';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

type MockClientState = { fake: FakeBootClient | undefined };
jest.mock('../lib/supabase', () => {
  const mockClient: MockClientState = { fake: undefined };
  return {
    ...jest.requireActual<object>('../lib/supabase'),
    mockClient,
    getSupabase: () => {
      if (mockClient.fake === undefined) throw new Error('no client in this test');
      return mockClient.fake.client;
    },
  };
});
const { mockClient } = jest.requireMock<{ mockClient: MockClientState }>('../lib/supabase');

const HOME = 'Home stand-in';
const CONTINUE = 'Charter continue';

/** Home's stand-in: a button a screen reader could reach, unless the cover hides it. */
function Home() {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={HOME} onPress={() => undefined}>
      <Text>{HOME}</Text>
    </Pressable>
  );
}
/** M06's stand-in: Continue runs the boot again (useBoot().retry), as the first-run page does. */
function Charter() {
  const { retry } = useBoot();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={CONTINUE}
      onPress={() => void retry()}
    >
      <Text>{CONTINUE}</Text>
    </Pressable>
  );
}
const Page = (label: string) =>
  function PageStandIn() {
    return <Text accessibilityRole="header">{label}</Text>;
  };

const routes = {
  _layout: RootLayout,
  '(app)/(tabs)/index': Home,
  '(auth)/welcome': Page('Welcome stand-in'),
  '(onboarding)/charter': Charter,
  '(public)/help': Page('Help stand-in'),
  '(public)/legal/[doc]': Page('Legal stand-in'),
};

const serverError: Answer = { data: null, error: { message: 'boom' }, status: 500 };
const unreachable = {
  get_public_config: () => Promise.resolve(ok(config())),
  get_my_account_state: () => Promise.resolve(serverError),
};

beforeEach(async () => {
  await AsyncStorage.clear();
  mockClient.fake = undefined;
});

async function open(fake: FakeBootClient, initialUrl: string) {
  mockClient.fake = fake;
  const rendered = renderRouter(routes, { initialUrl });
  await Promise.resolve(rendered);
  return { getPathname: () => rendered.getPathname() };
}

/** renderRouter turns on Jest's fake timers (expo/expo#46864): time is advanced, not waited. */
async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function booted(fake: FakeBootClient, reads = 1) {
  await waitFor(() =>
    expect(fake.calls.filter((c) => c === 'get_my_account_state').length).toBe(reads),
  );
  await advance(100);
}

const message = "We can't reach CoUSJ right now.";

describe("M01's cover over the routes (#208)", () => {
  it('draws the splash, with no route under it, while the first boot runs; "Starting…" once it is slow', async () => {
    const fake = fakeBootClient(present, online());
    fake.session = () => new Promise<SessionAnswer>(() => undefined); // never answers within the test
    await open(fake, '/');
    await waitFor(() => expect(fake.sessionReads).toBe(1));
    expect(screen.getByTestId('boot.splash')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Home stand-in' })).toBeNull();
    expect(screen.queryByText('Starting…')).toBeNull();
    await advance(3000);
    expect(screen.getByText('Starting…')).toBeOnTheScreen();
  });

  it('draws the unreachable state over Home: the sentence, Try again and Get help; Home is hidden', async () => {
    const fake = fakeBootClient(present, unreachable);
    const rendered = await open(fake, '/');
    await booted(fake);
    expect(rendered.getPathname()).toBe('/');
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Get help' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Home stand-in' })).toBeNull();
    expect(screen.queryByTestId('boot.splash')).toBeNull();
  });

  it('Try again runs the boot again, busy meanwhile, and lifts the cover once the server answers', async () => {
    const fake = fakeBootClient(present, unreachable);
    await open(fake, '/');
    await booted(fake);
    let release: (answer: Answer) => void = () => undefined;
    fake.answers = {
      ...online(),
      get_my_account_state: () => new Promise<Answer>((resolve) => (release = resolve)),
    };
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
    await user.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() =>
      expect(fake.calls.filter((c) => c === 'get_my_account_state').length).toBe(2),
    );
    // While the run waits, the same page stays, its Try again busy (no flash back to the bare splash).
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeBusy();
    expect(screen.queryByTestId('boot.splash')).toBeNull();
    await act(async () => {
      release(ok(accountRow()));
      await jest.advanceTimersByTimeAsync(100);
    });
    await waitFor(() => expect(screen.queryByText(message)).toBeNull());
    expect(screen.getByRole('button', { name: 'Home stand-in' })).toBeOnTheScreen();
  });

  it('Get help opens the help page, which the cover leaves visible', async () => {
    const fake = fakeBootClient(present, unreachable);
    const rendered = await open(fake, '/');
    await booted(fake);
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
    await user.press(screen.getByRole('button', { name: 'Get help' }));
    await waitFor(() => expect(rendered.getPathname()).toBe('/help'));
    expect(screen.getByRole('header', { name: 'Help stand-in' })).toBeOnTheScreen();
    expect(screen.queryByText(message)).toBeNull();
  });

  it('leaves a public page (legal) visible while unreachable', async () => {
    const fake = fakeBootClient(present, unreachable);
    await open(fake, '/legal/charter');
    await booted(fake);
    expect(screen.getByRole('header', { name: 'Legal stand-in' })).toBeOnTheScreen();
    expect(screen.queryByText(message)).toBeNull();
  });

  it("does not cover a page that runs the boot again once it has a state (M06's Continue)", async () => {
    const fake = fakeBootClient(
      present,
      online(accountRow({ onboarded: false, onboarded_at: null })),
    );
    const rendered = await open(fake, '/');
    await booted(fake);
    await waitFor(() => expect(rendered.getPathname()).toBe('/charter'));
    fake.answers = {
      ...online(),
      get_my_account_state: () => new Promise<Answer>(() => undefined),
    };
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
    await user.press(screen.getByRole('button', { name: 'Charter continue' }));
    await waitFor(() =>
      expect(fake.calls.filter((c) => c === 'get_my_account_state').length).toBe(2),
    );
    await advance(3000);
    expect(screen.queryByTestId('boot.splash')).toBeNull();
    expect(screen.getByRole('button', { name: 'Charter continue' })).toBeOnTheScreen();
  });
});
