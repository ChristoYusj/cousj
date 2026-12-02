// The boot gate's redirect (05 §3.1: "redirects happen by the guard falling through to the first allowed
// screen"): when the boot state does not allow the current path, it replaces it with the state's route. Run
// with expo-router's renderRouter in a TEST layout (BootProvider with a fake client, BootRedirect, a Slot),
// never the real _layout.tsx, whose hook-up is a follow-up step. The screens draw nothing.
import { Slot } from 'expo-router';
import { act, renderRouter, waitFor } from 'expo-router/testing-library';
import { BootProvider } from '../BootProvider';
import { BootRedirect } from '../BootRedirect';
import {
  accountRow,
  config,
  fakeBootClient,
  memoryStore,
  none,
  ok,
  online,
  present,
  type FakeBootClient,
} from './boot-fakes';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

const Blank = () => null;
const routes = {
  index: Blank,
  '(auth)/welcome': Blank,
  'update-required': Blank,
  restricted: Blank,
  '(onboarding)/charter': Blank,
  '(account)/privacy/export': Blank,
  '(public)/legal/[doc]': Blank,
  '(public)/help': Blank,
  '(app)/trips': Blank,
};

async function open(fake: FakeBootClient, initialUrl: string) {
  const { store } = memoryStore();
  function TestLayout() {
    return (
      <BootProvider client={fake.client} cache={store}>
        <BootRedirect />
        <Slot />
      </BootProvider>
    );
  }
  const rendered = renderRouter({ _layout: TestLayout, ...routes }, { initialUrl });
  // SDK 57: renderRouter is React Native Testing Library 14's render promise with the router helpers on it.
  await Promise.resolve(rendered);
  return rendered;
}

/** Lets every pending run and navigation settle. */
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 50)));

describe('BootRedirect: the guard falls through to the state’s route (05 §3.1)', () => {
  it.each<[string, Parameters<typeof fakeBootClient>, string, string]>([
    ['signedOut, from Home → M02', [none, online()], '/', '/welcome'],
    ['signedOut, from a deep link → M02', [none, online()], '/trips', '/welcome'],
    [
      'updateRequired (maintenance) → M10',
      [present, online(accountRow(), config({ 'app.maintenance': true }))],
      '/',
      '/update-required',
    ],
    [
      'restricted, from a deep link into (app) → M09 (M09 Accept)',
      [
        present,
        online(accountRow({ status: 'suspended', suspended_until: '2026-12-20T10:00:00+02:00' })),
      ],
      '/trips',
      '/restricted',
    ],
    [
      'needsOnboarding → the charter',
      [present, online(accountRow({ onboarded: false, onboarded_at: null }))],
      '/',
      '/charter',
    ],
    ['active, on M02 → Home', [present, online()], '/welcome', '/'],
  ])('%s', async (_name, args, from, to) => {
    const rendered = await open(fakeBootClient(...args), from);
    await waitFor(() => expect(rendered.getPathname()).toBe(to));
  });

  it.each<[string, Parameters<typeof fakeBootClient>, string]>([
    ['active stays on a tab route', [present, online()], '/trips'],
    ['signedOut stays on a legal text', [none, online()], '/legal/charter'],
    ['signedOut stays on Help', [none, online()], '/help'],
    [
      'restricted stays on the data export',
      [present, online(accountRow({ status: 'banned' }))],
      '/privacy/export',
    ],
    [
      'restricted stays on a legal text',
      [present, online(accountRow({ status: 'banned' }))],
      '/legal/charter',
    ],
  ])('%s', async (_name, args, path) => {
    const fake = fakeBootClient(...args);
    const rendered = await open(fake, path);
    await waitFor(() => expect(fake.sessionReads).toBe(1));
    await settle();
    expect(rendered.getPathname()).toBe(path);
  });

  it("unreachable moves nowhere: M01's splash draws it", async () => {
    const fake = fakeBootClient(present, {
      get_public_config: () => Promise.resolve(ok(config())),
      get_my_account_state: () =>
        Promise.resolve({ data: null, error: { message: 'boom' }, status: 500 }),
    });
    const rendered = await open(fake, '/trips');
    await waitFor(() => expect(fake.calls).toHaveLength(2));
    await settle();
    expect(rendered.getPathname()).toBe('/trips');
  });

  it('a sign-out while on a tab route lands on M02', async () => {
    const fake = fakeBootClient(present, online());
    const rendered = await open(fake, '/trips');
    await waitFor(() => expect(fake.calls).toHaveLength(2));
    await settle();
    expect(rendered.getPathname()).toBe('/trips');
    fake.session = none;
    act(() => fake.emit('SIGNED_OUT'));
    await waitFor(() => expect(rendered.getPathname()).toBe('/welcome'));
  });
});
