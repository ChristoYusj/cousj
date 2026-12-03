// The restricted route (05 §3.2, M09; B24): the real route file `restricted.tsx` resolves `/restricted` to
// M09 wired to its read. A suspension's Beirut date shows only once get_my_account_state() has answered, so
// a route that drew the pure screen alone would fail here. The account state is fictitious.
import { renderRouter, screen } from 'expo-router/testing-library';
import RootLayout from '../app/_layout';
import Restricted from '../app/restricted';

const mockRpc = jest.fn();
mockRpc.mockImplementation(() => ({
  abortSignal: () =>
    Promise.resolve({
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
    }),
}));

jest.mock('../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: mockRpc,
    auth: { signOut: () => Promise.resolve({ error: null }) },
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
