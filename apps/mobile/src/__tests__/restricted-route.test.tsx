// The restricted route (05 §3.2, M09; B24): the real route file `restricted.tsx` resolves `/restricted` to
// M09 wired to its read. A suspension's Beirut date shows only once get_my_account_state() has answered, so
// a route that drew the pure screen alone would fail here. The account state is fictitious.
import { renderRouter, screen } from 'expo-router/testing-library';
import RootLayout from '../app/_layout';
import Restricted from '../app/restricted';
import { config, fakeBootClient, ok, present } from '../features/boot/__tests__/boot-fakes';

// The root layout's boot gate (B24, 05 §3.1) keeps the account_state_cache in AsyncStorage: its Jest stand-in,
// as router.test.tsx and boot-layout.test.tsx take it.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The gate lets through only a build at or above the config's app.min_version (1.0.0): a 1.0.0 build here.
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

const mockRpc = jest.fn();
mockRpc.mockImplementation((name: string) => ({
  abortSignal: () =>
    Promise.resolve(
      name === 'get_public_config'
        ? ok(config())
        : {
            data: {
              status: 'suspended',
              // 00:30 on Mon 12 Oct in Beirut (UTC+3 in October), still Sun 11 Oct in UTC.
              suspended_until: '2026-10-11T21:30:00Z',
              status_changed_at: '2026-10-05T09:00:00Z',
              onboarded: true,
              onboarded_at: '2026-09-14T08:00:00Z',
              age_confirmed: true,
              documents_awaiting: [],
              driver_attested: false,
              locale: 'en',
              accept_invites: true,
              deletion_requested_at: null,
            },
            error: null,
            status: 200,
          },
    ),
}));
// The gate reads the session (a signed-in member's) and listens for its changes, through the boot fakes' auth;
// with the public config above and this suspended account it is `restricted`, which stays on /restricted.
const mockGateAuth = fakeBootClient(present).client.auth;

jest.mock('../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: mockRpc,
    auth: { ...mockGateAuth, signOut: () => Promise.resolve({ error: null }) },
  }),
}));

describe('the restricted route (05 §3.2, M09)', () => {
  it('resolves /restricted to M09, drawn from the account state it reads', async () => {
    // Research 13's trap: keep renderRouter's promise and await it (router.test.tsx).
    const rendered = renderRouter(
      { _layout: RootLayout, restricted: Restricted },
      { initialUrl: '/restricted' },
    );
    await Promise.resolve(rendered);
    expect(await screen.findByRole('header', { name: 'Account suspended' })).toBeOnTheScreen();
    expect(screen.getByText('Until Mon 12 Oct')).toBeOnTheScreen();
    expect(mockRpc).toHaveBeenCalledWith('get_my_account_state');
    expect(rendered.getPathname()).toBe('/restricted');
  });
});
