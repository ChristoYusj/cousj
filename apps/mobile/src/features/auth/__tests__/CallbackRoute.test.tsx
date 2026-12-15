// M03 wired (05 §3.2 `auth/callback`, §6.1 step 5, S0-73; B24): when the phone hands the callback to the
// router (Android may, beside the browser's auth session; or the app restarted during sign-in), the route shows
// "Signing you in…" and completes the sign-in once with the URL's own parameters. Signed in, it goes where the
// gate's new state lands (the path is unguarded, so the gate would leave it there); refused or broken, it goes
// back to M02. The codes are fictitious.
import { screen, waitFor } from '@testing-library/react-native';
import type { BootState } from '../../boot/boot-machine';
import { renderWithI18n } from '../../../test/render';
import { CallbackRoute } from '../screens/CallbackRoute';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockAuth = {
  signInWithOAuth: jest.fn(),
  exchangeCodeForSession: jest.fn(() =>
    Promise.resolve({ data: { session: { access_token: 'a', refresh_token: 'r' } }, error: null }),
  ),
  getSession: jest.fn(() => Promise.resolve({ data: { session: null }, error: null })),
};
jest.mock('../../../lib/supabase', () => ({ getSupabase: () => ({ auth: mockAuth }) }));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { scheme: 'cousj-dev', extra: { appEnv: 'development' } } },
}));

let mockParams: Record<string, string | string[]> = {};
const mockReplace = jest.fn<undefined, [string]>();
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ replace: mockReplace }),
}));

let mockBoot: BootState | null = null;
jest.mock('../../boot', () => ({
  ...jest.requireActual<object>('../../boot'),
  useBoot: () => ({ state: mockBoot, retry: jest.fn() }),
}));

const signedOut: BootState = {
  kind: 'signedOut',
  provider: 'keycloak',
  offline: false,
  reason: null,
};

beforeEach(() => {
  mockBoot = signedOut;
  mockReplace.mockClear();
  mockAuth.exchangeCodeForSession.mockClear();
});

describe('CallbackRoute: M03 completes the sign-in (05 §6.1 step 5)', () => {
  it('shows "Signing you in…", exchanges the code once, then goes where the new boot state lands', async () => {
    mockParams = { code: 'fixture-code-cb-1' };
    const view = await renderWithI18n(<CallbackRoute />);
    expect(screen.getByText('Signing you in…')).toBeOnTheScreen();
    await waitFor(() =>
      expect(mockAuth.exchangeCodeForSession).toHaveBeenCalledWith('fixture-code-cb-1'),
    );
    // The gate still says signed out until SIGNED_IN's run answers: the route waits.
    expect(mockReplace).not.toHaveBeenCalled();
    mockBoot = { kind: 'needsOnboarding', offline: false };
    await view.rerender(<CallbackRoute />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/charter'));
    expect(mockAuth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
  });

  it('a refused account goes back to M02 without an exchange', async () => {
    mockParams = { error: 'access_denied' };
    await renderWithI18n(<CallbackRoute />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome'));
    expect(mockAuth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it('a callback with no code, or two codes, goes back to M02 without an exchange', async () => {
    mockParams = {};
    await renderWithI18n(<CallbackRoute />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome'));
    mockReplace.mockClear();
    mockParams = { code: ['fixture-a', 'fixture-b'] };
    await renderWithI18n(<CallbackRoute />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome'));
    expect(mockAuth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it('a token in the callback (an implicit flow answer) is refused, never exchanged', async () => {
    mockParams = { access_token: 'fixture-token' };
    await renderWithI18n(<CallbackRoute />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome'));
    expect(mockAuth.exchangeCodeForSession).not.toHaveBeenCalled();
  });
});
