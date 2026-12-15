// The sign-in routes (05 §3.2; B24): the real route files resolve `/welcome` to M02 and `/auth/callback` to
// M03. A signed-out member at start lands on M02 (the gate's bootHref), not on M68's "This page isn't
// available"; a callback with nothing to exchange goes back to M02.
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import RootLayout from '../app/_layout';
import Welcome from '../app/(auth)/welcome';
import Callback from '../app/auth/callback';
import NotFound from '../app/+not-found';
import { config, fakeBootClient, none, ok } from '../features/boot/__tests__/boot-fakes';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The build's scheme (app.config.ts): the callback is `cousj-dev://auth/callback` in a development build.
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { scheme: 'cousj-dev', extra: { appEnv: 'development' } } },
}));
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

const mockRpc = jest.fn((name: string) => ({
  abortSignal: () => Promise.resolve(name === 'get_public_config' ? ok(config()) : ok(null)),
}));
const mockGateAuth = fakeBootClient(none).client.auth;
jest.mock('../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: mockRpc,
    auth: { ...mockGateAuth, exchangeCodeForSession: jest.fn() },
  }),
}));

const routes = {
  _layout: RootLayout,
  '(auth)/welcome': Welcome,
  'auth/callback': Callback,
  '+not-found': NotFound,
};

describe('the sign-in routes (05 §3.2, M02, M03)', () => {
  it('a signed-out member lands on M02 at /welcome', async () => {
    const rendered = renderRouter(routes, { initialUrl: '/' });
    await Promise.resolve(rendered);
    expect(
      await screen.findByRole('button', { name: 'Sign in with your USJ account' }),
    ).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/welcome');
  });

  it('/auth/callback with nothing to exchange goes back to M02', async () => {
    const rendered = renderRouter(routes, { initialUrl: '/auth/callback' });
    await Promise.resolve(rendered);
    await waitFor(() => expect(rendered.getPathname()).toBe('/welcome'));
  });
});
