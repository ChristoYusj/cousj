// M10's route (05 §3.2 `update-required.tsx`, §3.1 "[guard: updateRequired]"; B24): it reads the boot gate.
// updateRequired with reason `version` draws M10's Update: in a production build on Android it opens the
// app's Play Store page; on the iPhone, in staging and in development no store link is known yet, so Update
// runs the boot again. Reason `maintenance` draws Try again, which runs the boot again and is busy while it
// runs. A re-run that cannot reach the server keeps the page, its button free. Any other state draws nothing:
// BootRedirect moves it away. Run inside the real BootProvider with the suites' fake client.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import type { BootState } from '../boot-machine';
import { BootProvider, UpdateRequiredRoute, useBoot } from '../index';
import {
  config,
  fakeBootClient,
  memoryStore,
  online,
  present,
  accountRow,
  type FakeBootClient,
  type SessionAnswer,
} from './boot-fakes';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockBuild: { environment: string | null } = { environment: 'production' };
jest.mock('../../../lib/buildInfo', () => ({
  getBuildInfo: () => ({
    version: '1.0.0',
    build: '7',
    commit: 'abc1234',
    environment: mockBuild.environment,
  }),
}));

// Getters: the factory runs before the value below is assigned (as buildInfo.test.ts does).
const mockApp: { applicationId: string | null } = { applicationId: 'test.cousj.fake' };
jest.mock('expo-application', () => ({
  get applicationId() {
    return mockApp.applicationId;
  },
}));

jest.mock('expo-linking', () => ({
  ...jest.requireActual<object>('expo-linking'),
  openURL: jest.fn(() => Promise.resolve(true)),
}));
const openURL = jest.mocked(Linking.openURL);

const STORE_URL = 'https://play.google.com/store/apps/details?id=test.cousj.fake';
const UPDATE_LINE = 'Update CoUSJ to continue.';
const UPDATE = 'Update';
const RETRY = 'Try again';

/** A build below the minimum: the boot lands on updateRequired, reason `version`. */
const tooOld = () =>
  online(accountRow(), config({ 'app.min_version': { android: '2.0.0', ios: '2.0.0' } }));
/** The server under maintenance: updateRequired, reason `maintenance`. */
const underMaintenance = () => online(accountRow(), config({ 'app.maintenance': true }));

/** Every boot state the tree read, reported after each commit; it draws nothing itself. */
const report = jest.fn((state: BootState | null) => state);
function StateProbe() {
  const { state } = useBoot();
  useEffect(() => {
    report(state);
  }, [state]);
  return null;
}

async function mount(fake: FakeBootClient) {
  report.mockClear();
  return await renderWithI18n(
    <BootProvider client={fake.client} cache={memoryStore().store}>
      <StateProbe />
      <UpdateRequiredRoute />
    </BootProvider>,
  );
}

const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  mockBuild.environment = 'production';
  mockApp.applicationId = 'test.cousj.fake';
  openURL.mockClear();
});

describe('UpdateRequiredRoute: reason version (05 M10)', () => {
  it('on Android in production, Update opens the Play Store page of the app', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      const fake = fakeBootClient(present, tooOld());
      await mount(fake);
      expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
      await fireEvent.press(button(UPDATE));
      expect(openURL).toHaveBeenCalledWith(STORE_URL);
      // The boot is not run again: the store page is the way out.
      expect(fake.sessionReads).toBe(1);
    } finally {
      os.restore();
    }
  });

  it.each<[string, 'android' | 'ios', string | null, string | null]>([
    ['on the iPhone (no App Store link yet)', 'ios', 'production', 'test.cousj.fake'],
    ['in staging (no test build link yet)', 'android', 'staging', 'test.cousj.fake'],
    ['in development', 'android', 'development', 'test.cousj.fake'],
    ['when the phone reports no application id', 'android', 'production', null],
  ])('%s, Update runs the boot again and opens nothing', async (_name, platform, env, id) => {
    const os = jest.replaceProperty(Platform, 'OS', platform);
    try {
      mockBuild.environment = env;
      mockApp.applicationId = id;
      const fake = fakeBootClient(present, tooOld());
      await mount(fake);
      expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
      await fireEvent.press(button(UPDATE));
      await waitFor(() => expect(fake.sessionReads).toBe(2));
      expect(openURL).not.toHaveBeenCalled();
    } finally {
      os.restore();
    }
  });

  // Round 2 of the cloud lane's review (07 §5.1: a button that starts a call disables itself until it settles).
  it('where Update runs the boot again, it is busy and disabled while the boot runs', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'ios');
    try {
      const fake = fakeBootClient(present, tooOld());
      await mount(fake);
      expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
      expect(button(UPDATE)).not.toBeBusy();
      let release: (answer: SessionAnswer) => void = () => undefined;
      fake.session = () => new Promise((resolve) => (release = resolve));
      await fireEvent.press(button(UPDATE));
      expect(fake.sessionReads).toBe(2);
      expect(button(UPDATE)).toBeBusy();
      expect(button(UPDATE)).toBeDisabled();
      await act(() => {
        release(present);
      });
      await waitFor(() => expect(button(UPDATE)).not.toBeBusy());
    } finally {
      os.restore();
    }
  });
});

describe('UpdateRequiredRoute: reason maintenance (05 M10)', () => {
  it('Try again runs the boot again, is busy while it runs, and is free once it lands', async () => {
    const fake = fakeBootClient(present, underMaintenance());
    await mount(fake);
    expect(await screen.findByRole('button', { name: RETRY })).toBeOnTheScreen();
    expect(button(RETRY)).not.toBeBusy();
    // Hold the next run's session read, so the boot stays booting (state null).
    let release: (answer: SessionAnswer) => void = () => undefined;
    fake.session = () => new Promise((resolve) => (release = resolve));
    await fireEvent.press(button(RETRY));
    expect(fake.sessionReads).toBe(2);
    expect(button(RETRY)).toBeBusy();
    expect(button(RETRY)).toBeDisabled();
    expect(openURL).not.toHaveBeenCalled();
    await act(() => {
      release(present);
    });
    await waitFor(() => expect(button(RETRY)).not.toBeBusy());
  });
});

// Review of the cloud lane (Tue 8 Dec 2026): a re-run that lands on `unreachable` must not leave a blank page.
// BootRedirect does not move away from it and M01's unreachable splash is not drawn yet (B08b), so the page
// keeps the last reason with its button free, and the member can try again.
describe('UpdateRequiredRoute: a re-run that cannot reach the server', () => {
  it.each<[string, () => ReturnType<typeof online>, string, 'android' | 'ios']>([
    ['maintenance, Try again', underMaintenance, RETRY, 'android'],
    ['version on the iPhone, Update', tooOld, UPDATE, 'ios'],
  ])(
    '%s: the page and its button stay, free, and run the boot again',
    async (_n, answer, name, platform) => {
      const os = jest.replaceProperty(Platform, 'OS', platform);
      try {
        const fake = fakeBootClient(present, answer());
        await mount(fake);
        expect(await screen.findByRole('button', { name })).toBeOnTheScreen();
        fake.session = () => Promise.reject(new Error('the server cannot be reached'));
        await fireEvent.press(button(name));
        await waitFor(() => expect(report.mock.lastCall?.[0]?.kind).toBe('unreachable'));
        expect(screen.getByTestId('update.page')).toBeOnTheScreen();
        expect(button(name)).not.toBeBusy();
        expect(button(name)).not.toBeDisabled();
        await fireEvent.press(button(name));
        await waitFor(() => expect(fake.sessionReads).toBe(3));
      } finally {
        os.restore();
      }
    },
  );

  it('draws nothing when the first boot cannot reach the server (no reason was shown)', async () => {
    const fake = fakeBootClient(present, online());
    fake.session = () => Promise.reject(new Error('the server cannot be reached'));
    await mount(fake);
    await waitFor(() => expect(report.mock.lastCall?.[0]?.kind).toBe('unreachable'));
    expect(screen.queryByTestId('update.page')).toBeNull();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('UpdateRequiredRoute: any other state', () => {
  it('draws nothing while the first boot runs', async () => {
    const fake = fakeBootClient(present, online());
    // Held, then released at the end, so the boot's 10 s limit timer does not outlive the test (round 2).
    let release: (answer: SessionAnswer) => void = () => undefined;
    fake.session = () => new Promise<SessionAnswer>((resolve) => (release = resolve));
    await mount(fake);
    expect(report).toHaveBeenLastCalledWith(null);
    expect(screen.queryByTestId('update.page')).toBeNull();
    // renderWithI18n's providers draw empty views: the route itself adds no text and no control.
    expect(visibleTexts()).toEqual([]);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    await act(() => {
      release(present);
    });
    await waitFor(() => expect(report.mock.lastCall?.[0]?.kind).toBe('active'));
  });

  it.each<[BootState['kind'], Parameters<typeof fakeBootClient>]>([
    ['active', [present, online()]],
    ['restricted', [present, online(accountRow({ status: 'banned' }))]],
    ['needsOnboarding', [present, online(accountRow({ onboarded: false, onboarded_at: null }))]],
  ])('draws nothing when the boot lands on %s (BootRedirect moves it away)', async (kind, args) => {
    await mount(fakeBootClient(...args));
    await waitFor(() => expect(report.mock.lastCall?.[0]?.kind).toBe(kind));
    expect(screen.queryByTestId('update.page')).toBeNull();
    // renderWithI18n's providers draw empty views: the route itself adds no text and no control.
    expect(visibleTexts()).toEqual([]);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
